import { ApiRequestError } from "../../../lib/api/errors/api-error";
import { mapBackendOnlyNameConflict } from "../../../lib/api/errors/backend-conflict";
import { safeRequestMessage, validationFieldMessage } from "../../../lib/api/errors/error-copy";

export interface IngredientFormErrors {
  readonly fields: Readonly<Partial<Record<"name", string>>>;
  readonly form?: string;
}

/**
 * Behaviour is driven by the stable backend `code` and by `errors[]`, never by
 * localized `message` text.
 */
export function mapIngredientSaveError(error: unknown): IngredientFormErrors {
  if (!(error instanceof ApiRequestError)) {
    return { fields: {}, form: "The ingredient could not be saved. Please try again." };
  }

  const backendOnlyConflict = mapBackendOnlyNameConflict(error.details.code);
  if (backendOnlyConflict) {
    return { fields: {}, form: backendOnlyConflict };
  }

  if (error.details.code === "INGREDIENT_NAME_ALREADY_EXISTS") {
    return { fields: { name: "An ingredient with this name already exists." } };
  }

  if (error.details.code === "INGREDIENT_UNIQUE_CONFLICT") {
    return {
      fields: {},
      form: "This ingredient conflicts with existing ingredient data. Try a different name.",
    };
  }

  const fields: Record<string, string> = {};
  let hiddenFieldError = false;

  for (const fieldError of error.details.fieldErrors) {
    if (fieldError.field === "name") {
      fields.name = validationFieldMessage("Ingredient Name", fieldError.code);
    } else if (fieldError.field === "nameAr") {
      hiddenFieldError = true;
    }
  }

  if (hiddenFieldError) {
    return {
      fields,
      form: "The ingredient could not be saved because required internal compatibility data was rejected. Try a different name.",
    };
  }

  return Object.keys(fields).length > 0
    ? { fields }
    : { fields: {}, form: safeRequestMessage(error) };
}

export function mapIngredientDeleteError(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return "The ingredient could not be deleted. Please try again.";
  }

  if (error.details.code === "INGREDIENT_IN_USE" || error.details.status === 409) {
    return "This ingredient is still assigned to one or more products, so it cannot be deleted. Remove it from those products first.";
  }

  if (error.details.status === 404) {
    return "This ingredient no longer exists.";
  }

  return safeRequestMessage(error);
}

export function mapIngredientLoadError(error: unknown): string {
  return error instanceof ApiRequestError
    ? safeRequestMessage(error)
    : "Ingredients could not be loaded. Please try again.";
}
