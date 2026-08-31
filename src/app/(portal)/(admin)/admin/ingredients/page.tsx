import { Suspense } from "react";
import { PageContainer } from "@/components/shell/page-container";
import { PageHeader } from "@/components/shell/page-header";
import { ListSkeleton } from "@/components/ui/list-primitives";
import { IngredientListScreen } from "@/features/ingredients/ui/ingredient-list-screen";

export default function IngredientsPage() {
  return (
    <Suspense fallback={<IngredientsRouteFallback />}>
      <IngredientListScreen />
    </Suspense>
  );
}

function IngredientsRouteFallback() {
  return (
    <PageContainer>
      <PageHeader
        eyebrow="Catalogue / Management"
        title="Ingredients"
        description="Maintain the ingredient library that NASH products are composed from."
      />
      <ListSkeleton label="Loading ingredients..." />
    </PageContainer>
  );
}
