import { ApiRequestError } from "../../../lib/api/errors/api-error";
import { mapBackendOnlyNameConflict } from "../../../lib/api/errors/backend-conflict";

export interface CategoryFormErrors {
  readonly fields: Readonly<Partial<Record<"name" | "description" | "sortAt" | "image", string>>>;
  readonly form?: string;
}

export function mapCategorySaveError(error: unknown): CategoryFormErrors {
  if (!(error instanceof ApiRequestError)) {
    return { fields: {}, form: "The category could not be saved. Please try again." };
  }

  const backendOnlyConflict = mapBackendOnlyNameConflict(error.details.code);
  if (backendOnlyConflict) {
    return { fields: {}, form: backendOnlyConflict };
  }

  if (error.details.code === "CATEGORY_NAME_ALREADY_EXISTS") {
    return { fields: { name: "A category with this name already exists." } };
  }
  if (error.details.code === "CATEGORY_SORT_ALREADY_EXISTS") {
    return { fields: { sortAt: "This order value is already used by another category." } };
  }
  if (error.details.code === "CATEGORY_UNIQUE_CONFLICT") {
    return { fields: {}, form: "This category conflicts with existing category data. Check the name and order value, then try again." };
  }

  const fields: Record<string, string> = {};
  let hiddenFieldError = false;
  for (const fieldError of error.details.fieldErrors) {
    switch (fieldError.field) {
      case "name":
        fields.name = fieldMessage("Category Name", fieldError.code);
        break;
      case "description":
        fields.description = fieldMessage("Description", fieldError.code);
        break;
      case "sortAt":
        fields.sortAt = fieldMessage("Order", fieldError.code);
        break;
      case "image":
        fields.image = fieldMessage("Category Image", fieldError.code);
        break;
      case "nameAr":
      case "descriptionAr":
        hiddenFieldError = true;
        break;
    }
  }

  return {
    fields,
    ...(hiddenFieldError
      ? { form: "The category could not be saved because required internal compatibility data was rejected. Try a different English name." }
      : Object.keys(fields).length > 0
        ? {}
        : { form: safeRequestMessage(error) }),
  };
}

/**
 * Reorder failures need their own copy: the same `CATEGORY_SORT_ALREADY_EXISTS`
 * that is a field error on the Category form means something different here —
 * the ordering on screen no longer matches the server.
 */
export function mapCategoryReorderError(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return "The new order could not be saved.";
  }

  switch (error.details.code) {
    case "CATEGORY_SORT_ALREADY_EXISTS":
    case "CATEGORY_UNIQUE_CONFLICT":
      return "Another change to the category order landed first, so this one was rejected.";
    case "CATEGORY_NOT_FOUND":
      return "One of the categories was deleted while the order was being saved.";
    default:
      return safeRequestMessage(error);
  }
}

export function mapCategoryDeleteError(error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.details.status === 409) {
      return "This category cannot be deleted because it is currently in use.";
    }
    if (error.details.status === 404) {
      return "This category no longer exists.";
    }
    return safeRequestMessage(error);
  }
  return "The category could not be deleted. Please try again.";
}

export function mapCategoryLoadError(error: unknown): string {
  if (error instanceof ApiRequestError) {
    return safeRequestMessage(error);
  }
  return "Categories could not be loaded. Please try again.";
}

function fieldMessage(label: string, code: string | undefined): string {
  switch (code) {
    case "REQUIRED":
      return `${label} is required.`;
    case "MAX_LENGTH":
      return `${label} is too long.`;
    case "INVALID_INTEGER":
    case "INVALID_FORMAT":
    case "INVALID_VALUE":
      return `Enter a valid ${label.toLowerCase()}.`;
    default:
      return `Check the ${label.toLowerCase()} value.`;
  }
}

function safeRequestMessage(error: ApiRequestError): string {
  if (error.details.kind === "network") {
    return "The API could not be reached. Check your connection and try again.";
  }
  if (error.details.status === 429) {
    return "Too many requests. Please wait a moment and try again.";
  }
  if (error.details.status >= 500 || error.details.kind === "protocol") {
    return "The service is temporarily unavailable. Please try again.";
  }
  return "The request could not be completed. Please try again.";
}
