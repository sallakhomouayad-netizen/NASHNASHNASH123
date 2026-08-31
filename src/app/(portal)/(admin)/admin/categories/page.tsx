import { Suspense } from "react";
import { PageContainer } from "@/components/shell/page-container";
import { PageHeader } from "@/components/shell/page-header";
import { CategoryListScreen } from "@/features/categories/ui/category-list-screen";

export default function CategoriesPage() {
  return (
    <Suspense fallback={<CategoriesRouteFallback />}>
      <CategoryListScreen />
    </Suspense>
  );
}

function CategoriesRouteFallback() {
  return (
    <PageContainer>
      <PageHeader
        eyebrow="Catalogue / Management"
        title="Categories"
        description="Organize and manage the categories shown on the NASH website."
      />
      <section className="nash-data-surface" aria-busy="true" aria-label="Loading categories">
        <p className="nash-list-status" role="status">Loading categories...</p>
      </section>
    </PageContainer>
  );
}
