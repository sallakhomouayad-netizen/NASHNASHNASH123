"use client";

import { useMemo } from "react";
import { PageContainer } from "@/components/shell/page-container";
import { useAuthenticatedTransport } from "@/features/auth/ui/auth-provider";
import { createCategoryApi } from "../api/category-api";
import { CategoryForm } from "./category-form";

export function CategoryCreateScreen() {
  const transport = useAuthenticatedTransport();
  const api = useMemo(() => createCategoryApi(transport), [transport]);

  return (
    <PageContainer>
      <CategoryForm mode="create" api={api} />
    </PageContainer>
  );
}
