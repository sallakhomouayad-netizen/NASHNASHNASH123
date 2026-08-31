import { ApiRequestError } from "../../../lib/api/errors/api-error";
import { mapBackendOnlyNameConflict } from "../../../lib/api/errors/backend-conflict";
import {
  safeRequestMessage,
  validationFieldMessage,
} from "../../../lib/api/errors/error-copy";

export type ProductFormField =
  | "name"
  | "description"
  | "categoryId"
  | "price"
  | "image"
  | "ingredientIds";

export interface ProductFormErrors {
  readonly fields: Readonly<Partial<Record<ProductFormField, string>>>;
  readonly form?: string;
}

const FIELD_LABELS: Readonly<Record<ProductFormField, string>> = {
  name: "Product Name",
  description: "Description",
  categoryId: "Category",
  price: "Price",
  image: "Product Image",
  ingredientIds: "Ingredients",
};

export function mapProductSaveError(error: unknown): ProductFormErrors {
  if (!(error instanceof ApiRequestError)) {
    return { fields: {}, form: "The product could not be saved. Please try again." };
  }

  const { code, fieldErrors } = error.details;

  const backendOnlyConflict = mapBackendOnlyNameConflict(code);
  if (backendOnlyConflict) {
    return { fields: {}, form: backendOnlyConflict };
  }

  if (code === "PRODUCT_NAME_ALREADY_EXISTS") {
    return {
      fields: { name: "A product with this name already exists in this category." },
    };
  }

  if (code === "PRODUCT_UNIQUE_CONFLICT") {
    return {
      fields: {},
      form: "This product conflicts with existing product data. Check the name and category, then try again.",
    };
  }

  if (code === "PRODUCT_CATEGORY_NOT_FOUND") {
    return {
      fields: { categoryId: "This category no longer exists. Choose another category." },
    };
  }

  if (code === "INGREDIENT_NOT_FOUND") {
    return {
      fields: {
        ingredientIds:
          "One or more selected ingredients no longer exist. Reload the page and select again.",
      },
    };
  }

  if (isImageReferenceCode(code)) {
    return {
      fields: {
        image:
          "The uploaded image is no longer accepted by the server. Upload the image again.",
      },
    };
  }

  const fields: Record<string, string> = {};
  let hiddenFieldError = false;

  for (const fieldError of fieldErrors) {
    if (fieldError.field === "nameAr" || fieldError.field === "descriptionAr") {
      hiddenFieldError = true;
      continue;
    }

    if (isProductFormField(fieldError.field)) {
      fields[fieldError.field] = validationFieldMessage(
        FIELD_LABELS[fieldError.field],
        fieldError.code,
      );
    }
  }

  if (hiddenFieldError) {
    return {
      fields,
      form: "The product could not be saved because required internal compatibility data was rejected. Try a different English name.",
    };
  }

  return Object.keys(fields).length > 0
    ? { fields }
    : { fields: {}, form: safeRequestMessage(error) };
}

/** Distinguishes the restrictive delete's specific 409 from every other failure. */
export function isProductHasAssignedIngredientsError(error: unknown): boolean {
  return (
    error instanceof ApiRequestError &&
    error.details.code === "PRODUCT_HAS_ASSIGNED_INGREDIENTS"
  );
}

export function mapProductDeleteError(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return "The product could not be deleted. Please try again.";
  }

  if (error.details.status === 404) {
    return "This product no longer exists.";
  }

  if (error.details.status === 409) {
    return "The product could not be deleted because related data changed. Reload and try again.";
  }

  return safeRequestMessage(error);
}

export function mapProductLoadError(error: unknown): string {
  return error instanceof ApiRequestError
    ? safeRequestMessage(error)
    : "Products could not be loaded. Please try again.";
}

export function mapAvailabilityError(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return "Availability could not be updated. Please try again.";
  }
  if (error.details.status === 404) {
    return "This product no longer exists.";
  }
  return safeRequestMessage(error);
}

export function mapProductImageUploadError(error: unknown): string {
  if (error instanceof Error && error.name === "AbortError") {
    return "The image upload was cancelled.";
  }

  if (!(error instanceof ApiRequestError)) {
    return "The product image could not be uploaded. Please try again.";
  }

  const { code, status } = error.details;

  if (code === "IMAGE_FILE_TOO_LARGE" || status === 413) {
    return "Choose an image smaller than 15 MB.";
  }
  if (code === "IMAGE_FILE_TYPE_UNSUPPORTED") {
    return "Choose a JPEG, PNG, or WEBP image.";
  }
  if (code === "IMAGE_FILE_REQUIRED" || code === "IMAGE_FILE_INVALID") {
    return "That file could not be read as an image. Choose a different file.";
  }

  return safeRequestMessage(error);
}

function isImageReferenceCode(code: string | undefined): boolean {
  return (
    code === "PRODUCT_IMAGE_REFERENCE_NOT_FOUND" ||
    code === "IMAGE_URL_INVALID" ||
    code === "IMAGE_URL_PROTOCOL_UNSUPPORTED" ||
    code === "IMAGE_URL_COMPONENTS_NOT_ALLOWED" ||
    code === "IMAGE_URL_ORIGIN_MISMATCH" ||
    code === "IMAGE_URL_NOT_MANAGED"
  );
}

function isProductFormField(field: string): field is ProductFormField {
  return Object.prototype.hasOwnProperty.call(FIELD_LABELS, field);
}
