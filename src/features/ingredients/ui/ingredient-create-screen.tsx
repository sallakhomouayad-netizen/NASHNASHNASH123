"use client";

import { useMemo } from "react";
import { PageContainer } from "@/components/shell/page-container";
import { useAuthenticatedTransport } from "@/features/auth/ui/auth-provider";
import { createIngredientApi } from "../api/ingredient-api";
import { IngredientForm } from "./ingredient-form";

export function IngredientCreateScreen() {
  const transport = useAuthenticatedTransport();
  const api = useMemo(() => createIngredientApi(transport), [transport]);

  return (
    <PageContainer>
      <IngredientForm mode="create" api={api} />
    </PageContainer>
  );
}
