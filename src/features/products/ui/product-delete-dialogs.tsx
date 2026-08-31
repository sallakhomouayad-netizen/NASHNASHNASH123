"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export type ProductDeleteStage = "restrictive" | "aggregate";

export interface ProductDeleteTarget {
  readonly id: number;
  readonly name: string;
}

interface ProductDeleteDialogsProps {
  readonly target: ProductDeleteTarget | null;
  readonly stage: ProductDeleteStage;
  readonly pending: boolean;
  readonly errorMessage?: string;
  readonly onCancel: () => void;
  readonly onConfirmRestrictive: () => void;
  readonly onConfirmAggregate: () => void;
}

/**
 * Two dialogs, never one.
 *
 * The first confirmation performs the restrictive `DELETE /admin/products/{id}`.
 * Only when the backend answers `409 PRODUCT_HAS_ASSIGNED_INGREDIENTS` is the
 * second dialog shown, and only that second, explicit confirmation reaches
 * `DELETE /admin/products/{id}/with-ingredients`.
 *
 * The distinction is stated in the copy rather than hidden behind a flag.
 */
export function ProductDeleteDialogs({
  target,
  stage,
  pending,
  errorMessage,
  onCancel,
  onConfirmRestrictive,
  onConfirmAggregate,
}: ProductDeleteDialogsProps) {
  const productName = target?.name ?? "this product";

  return (
    <>
      <ConfirmDialog
        open={target !== null && stage === "restrictive"}
        title={`Delete "${productName}"?`}
        description="This permanently removes the product from the catalogue."
        confirmLabel="Delete Product"
        pending={pending}
        {...(errorMessage ? { errorMessage } : {})}
        onOpenChange={(open) => {
          if (!open && !pending) {
            onCancel();
          }
        }}
        onConfirm={onConfirmRestrictive}
      />

      <ConfirmDialog
        open={target !== null && stage === "aggregate"}
        title={`"${productName}" still has assigned ingredients`}
        description={
          `Deleting now will remove the product and all of its ingredient assignments. ` +
          `The ingredients themselves stay in the ingredient library and are not deleted. ` +
          `This cannot be undone.`
        }
        cancelLabel="Keep Product"
        confirmLabel="Delete Product and Assignments"
        pending={pending}
        {...(errorMessage ? { errorMessage } : {})}
        onOpenChange={(open) => {
          if (!open && !pending) {
            onCancel();
          }
        }}
        onConfirm={onConfirmAggregate}
      />
    </>
  );
}
