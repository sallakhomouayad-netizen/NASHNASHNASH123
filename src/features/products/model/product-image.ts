/** Contract: "JPEG, PNG or WEBP image strictly smaller than 15 MB." */
export const PRODUCT_IMAGE_MAX_BYTES = 15 * 1024 * 1024;
export const PRODUCT_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export interface ProductImageCandidate {
  readonly type: string;
  readonly size: number;
}

/**
 * Client-side validation is a usability courtesy only — the backend is the
 * authority and re-checks everything.
 */
export function validateProductImageCandidate(
  candidate: ProductImageCandidate,
): string | undefined {
  if (!ALLOWED_TYPES.has(candidate.type)) {
    return "Choose a JPEG, PNG, or WEBP image.";
  }

  if (
    !Number.isFinite(candidate.size) ||
    candidate.size <= 0 ||
    candidate.size >= PRODUCT_IMAGE_MAX_BYTES
  ) {
    return "Choose an image smaller than 15 MB.";
  }

  return undefined;
}
