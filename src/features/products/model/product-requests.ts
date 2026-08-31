export interface ProductCreateInput {
  readonly name: string;
  readonly categoryId: number;
  readonly description?: string;
  readonly price: string;
  readonly image: string;
}

export interface ProductCreateWithIngredientsInput extends ProductCreateInput {
  readonly ingredientIds: readonly number[];
}

export interface ProductUpdateInput {
  readonly name: string;
  readonly categoryId: number;
  readonly description?: string;
  readonly price: string;
  readonly image?: string;
}

export interface ProductBackendSnapshot {
  readonly nameAr?: string | null;
  readonly descriptionAr?: string | null;
}

export interface CreateProductRequest {
  readonly name: string;
  readonly nameAr: string;
  readonly categoryId: number;
  readonly description?: string;
  readonly descriptionAr?: string;
  readonly price: string;
  readonly image: string;
}

export interface CreateProductWithIngredientsRequest extends CreateProductRequest {
  readonly ingredientIds: readonly number[];
}

export interface UpdateProductRequest {
  readonly name: string;
  readonly nameAr: string;
  readonly categoryId: number;
  readonly description?: string;
  readonly descriptionAr?: string;
  readonly price: string;
  readonly image?: string;
}
