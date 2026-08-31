export interface CategoryCreateInput {
  readonly name: string;
  readonly description?: string;
  readonly sortAt: number;
  readonly image?: string;
}

export interface CategoryUpdateInput {
  readonly name: string;
  readonly description?: string;
  readonly sortAt: number;
  readonly image?: string | null;
}

export interface CategoryBackendSnapshot {
  readonly nameAr?: string | null;
  readonly descriptionAr?: string | null;
}

export interface CreateCategoryRequest {
  readonly name: string;
  readonly nameAr: string;
  readonly description?: string;
  readonly descriptionAr?: string;
  readonly sortAt: number;
  readonly image?: string;
}

export interface UpdateCategoryRequest {
  readonly name: string;
  readonly nameAr: string;
  readonly description?: string;
  readonly descriptionAr?: string;
  readonly sortAt: number;
  readonly image?: string | null;
}
