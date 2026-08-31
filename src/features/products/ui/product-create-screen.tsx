"use client";

import { useMemo } from "react";
import { PageContainer } from "@/components/shell/page-container";
import { useAuthenticatedTransport } from "@/features/auth/ui/auth-provider";
import { createCategoryApi } from "@/features/categories/api/category-api";
import { createIngredientApi } from "@/features/ingredients/api/ingredient-api";
import { createProductApi } from "../api/product-api";
import { ProductForm } from "./product-form";

export function ProductCreateScreen() {
  const transport = useAuthenticatedTransport();
  const productApi = useMemo(() => createProductApi(transport), [transport]);
  const categoryApi = useMemo(() => createCategoryApi(transport), [transport]);
  const ingredientApi = useMemo(() => createIngredientApi(transport), [transport]);

  return (
    <PageContainer>
      <ProductForm
        mode="create"
        productApi={productApi}
        categoryApi={categoryApi}
        ingredientApi={ingredientApi}
      />
    </PageContainer>
  );
}
