"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useMemo, type ReactNode } from "react";
import { PageContainer } from "@/components/shell/page-container";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/list-primitives";
import { useAuthenticatedTransport } from "@/features/auth/ui/auth-provider";
import { parseRouteId, useRecordRequest } from "@/hooks/use-record-request";
import { createIngredientApi } from "../api/ingredient-api";
import type { IngredientRecord } from "../model/ingredient";
import { mapIngredientLoadError } from "../model/ingredient-errors";
import { IngredientForm } from "./ingredient-form";

export function IngredientEditScreen() {
  const params = useParams<{ id: string }>();
  const transport = useAuthenticatedTransport();
  const api = useMemo(() => createIngredientApi(transport), [transport]);
  const ingredientId = parseRouteId(params.id);

  const load = useCallback(
    (id: number, signal: AbortSignal) => api.getIngredient(id, signal),
    [api],
  );

  const { record, error, notFound, loading, reload } = useRecordRequest<IngredientRecord>(
    ingredientId,
    load,
    mapIngredientLoadError,
  );

  if (loading) {
    return (
      <EditFrame>
        <EmptyState
          title="Loading ingredient..."
          description="Retrieving the current ingredient details."
        />
      </EditFrame>
    );
  }

  if (notFound) {
    return (
      <EditFrame>
        <EmptyState
          title="Ingredient not found"
          description="This ingredient does not exist or is no longer available."
          action={
            <Link
              href="/admin/ingredients"
              className="nash-button nash-button--secondary nash-button--md"
            >
              Back to Ingredients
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
          title="Ingredient could not be loaded"
          description={error ?? "The ingredient response was unavailable."}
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
      <IngredientForm mode="edit" api={api} initial={record} />
    </PageContainer>
  );
}

function EditFrame({ children }: { readonly children: ReactNode }) {
  return (
    <PageContainer>
      <PageHeader eyebrow="Catalogue / Ingredients" title="Edit Ingredient" />
      {children}
    </PageContainer>
  );
}
