"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useMemo, type ReactNode } from "react";
import { PageContainer } from "@/components/shell/page-container";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/list-primitives";
import { useAuthenticatedTransport } from "@/features/auth/ui/auth-provider";
import { createCategoryApi } from "@/features/categories/api/category-api";
import { createIngredientApi } from "@/features/ingredients/api/ingredient-api";
import { parseRouteId, useRecordRequest } from "@/hooks/use-record-request";
import { createProductApi } from "../api/product-api";
import { mapProductLoadError } from "../model/product-errors";
import { ProductForm, type ProductFormInitialState } from "./product-form";

export function ProductEditScreen() {
  const params = useParams<{ id: string }>();
  const transport = useAuthenticatedTransport();
  const productApi = useMemo(() => createProductApi(transport), [transport]);
  const categoryApi = useMemo(() => createCategoryApi(transport), [transport]);
  const ingredientApi = useMemo(() => createIngredientApi(transport), [transport]);
  const productId = parseRouteId(params.id);

  // The Product and its assignments are independent reads, so they run in
  // parallel rather than sequentially.
  const load = useCallback(
    async (id: number, signal: AbortSignal): Promise<ProductFormInitialState> => {
      const [product, assigned] = await Promise.all([
        productApi.getProduct(id, signal),
        productApi.listProductIngredients(id, signal),
      ]);

      return {
        product,
        assignedIngredientIds: assigned.map((ingredient) => ingredient.id),
      };
    },
    [productApi],
  );

  const { record, error, notFound, loading, reload } =
    useRecordRequest<ProductFormInitialState>(productId, load, mapProductLoadError);

  if (loading) {
    return (
      <EditFrame>
        <EmptyState
          title="Loading product..."
          description="Retrieving the current product details and ingredient assignments."
        />
      </EditFrame>
    );
  }

  if (notFound) {
    return (
      <EditFrame>
        <EmptyState
          title="Product not found"
          description="This product does not exist or is no longer available."
          action={
            <Link
              href="/admin/products"
              className="nash-button nash-button--secondary nash-button--md"
            >
              Back to Products
            </Link>
          }
        />
      </EditFrame>
    );
  }

  if (error || !record) {
    return (
      <EditFrame>
        <EmptyState
          alert
          title="Product could not be loaded"
          description={error ?? "The product response was unavailable."}
          action={
            <Button type="button" variant="secondary" onClick={reload}>
              Retry
            </Button>
          }
        />
      </EditFrame>
    );
  }

  return (
    <PageContainer>
      <ProductForm
        // Remounting on the authoritative `updatedAt` is what adopts reloaded
        // state after a partial save, instead of leaving stale form values.
        key={`${record.product.id}:${record.product.updatedAt}`}
        mode="edit"
        productApi={productApi}
        categoryApi={categoryApi}
        ingredientApi={ingredientApi}
        initial={record}
        onReloaded={reload}
      />
    </PageContainer>
  );
}

function EditFrame({ children }: { readonly children: ReactNode }) {
  return (
    <PageContainer>
      <PageHeader eyebrow="Catalogue / Products" title="Edit Product" />
      {children}
    </PageContainer>
  );
}
