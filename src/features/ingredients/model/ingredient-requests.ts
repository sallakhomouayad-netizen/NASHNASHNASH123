export interface IngredientInput {
  readonly name: string;
}

export interface IngredientBackendSnapshot {
  readonly nameAr?: string | null;
}

export interface CreateIngredientRequest {
  readonly name: string;
  readonly nameAr: string;
}

export interface UpdateIngredientRequest {
  readonly name: string;
  readonly nameAr: string;
}
