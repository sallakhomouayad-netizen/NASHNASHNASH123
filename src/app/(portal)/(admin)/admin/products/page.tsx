import { Suspense } from "react";
import { PageContainer } from "@/components/shell/page-container";
import { PageHeader } from "@/components/shell/page-header";
import { ListSkeleton } from "@/components/ui/list-primitives";
import { ProductListScreen } from "@/features/products/ui/product-list-screen";

export default function ProductsPage() {
  return (
    <Suspense fallback={<ProductsRouteFallback />}>
      <ProductListScreen />
    </Suspense>
  );
}

function ProductsRouteFallback() {
  return (
    <PageContainer>
      <PageHeader
        eyebrow="Catalogue / Management"
        title="Products"
        description="Manage the products in the NASH menu, their pricing, ingredients, and availability."
      />
      <ListSkeleton label="Loading products..." />
    </PageContainer>
  );
}
