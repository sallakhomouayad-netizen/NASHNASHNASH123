export const CATEGORY_IMAGE_MAX_BYTES = 15 * 1024 * 1024;
export const CATEGORY_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/svg+xml,.svg";
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/svg+xml"]);

export interface CategoryImageCandidate {
  readonly type: string;
  readonly size: number;
}

export function validateCategoryImageCandidate(candidate: CategoryImageCandidate): string | undefined {
  if (!ALLOWED_TYPES.has(candidate.type)) {
    return "Choose a JPEG, PNG, WEBP, or SVG image.";
  }
  if (!Number.isFinite(candidate.size) || candidate.size < 0 || candidate.size >= CATEGORY_IMAGE_MAX_BYTES) {
    return "Choose an image smaller than 15 MB.";
  }
  return undefined;
}
