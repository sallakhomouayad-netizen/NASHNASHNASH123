"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import type { CategoryApi } from "../api/category-api";
import { applyCategoryReorder } from "../api/category-reorder";
import type { CategoryListItem } from "../model/category";
import { mapCategoryReorderError } from "../model/category-errors";
import {
  describeReorderFailure,
  isSameOrder,
  planCategoryReorder,
} from "../model/category-reorder";
import { CategoryReorderTable } from "./category-reorder-table";

interface CategoryReorderPanelProps {
  readonly api: CategoryApi;
  /**
   * The complete, unfiltered Category set in server order. The caller only
   * renders this component when the current view genuinely holds every row —
   * renumbering from a filtered or paginated subset would move rows it cannot
   * see.
   */
  readonly items: readonly CategoryListItem[];
  /** Re-reads the authoritative list; called after every save attempt. */
  readonly onSaved: () => void;
  readonly onDelete: (category: CategoryListItem) => void;
}

type SaveState =
  | { readonly kind: "idle" }
  | { readonly kind: "saving" }
  | { readonly kind: "saved" }
  | { readonly kind: "failed"; readonly message: string };

export function CategoryReorderPanel({
  api,
  items,
  onSaved,
  onDelete,
}: CategoryReorderPanelProps) {
  const { notify } = useToast();
  const [draftOrder, setDraftOrder] = useState<readonly number[] | null>(null);
  const [saveState, setSaveState] = useState<SaveState>({ kind: "idle" });
  const savingRef = useRef(false);

  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const serverOrder = useMemo(() => items.map((item) => item.id), [items]);

  // A draft only stays meaningful while it still describes the loaded rows.
  // After a save or an external refresh the row set changes, and the draft is
  // dropped rather than replayed onto different data.
  const draftMatchesServer =
    draftOrder !== null &&
    draftOrder.length === serverOrder.length &&
    draftOrder.every((id) => itemsById.has(id));
  const order: readonly number[] = draftMatchesServer
    ? (draftOrder as readonly number[])
    : serverOrder;
  const dirty = draftMatchesServer && !isSameOrder(serverOrder, order);
  const saving = saveState.kind === "saving";

  const handleOrderChange = useCallback((next: readonly number[]) => {
    setSaveState((current) => (current.kind === "saved" ? { kind: "idle" } : current));
    setDraftOrder(next);
  }, []);

  async function saveOrder() {
    if (savingRef.current || !dirty) {
      return;
    }

    let plan;
    try {
      plan = planCategoryReorder(
        items.map((item) => ({ id: item.id, sortAt: item.sortAt })),
        order,
      );
    } catch (error) {
      setSaveState({
        kind: "failed",
        message: `The new order could not be prepared, so nothing was saved. ${
          error instanceof Error ? error.message : "Unexpected error."
        }`,
      });
      return;
    }

    savingRef.current = true;
    setSaveState({ kind: "saving" });

    const outcome = await applyCategoryReorder(api, itemsById, plan);
    savingRef.current = false;

    if (outcome.status === "saved") {
      setSaveState({ kind: "saved" });
      setDraftOrder(null);
      notify({
        tone: "success",
        title: "Category order saved",
        message: "The NASH menu now uses this order.",
      });
      // The saved order is re-read from the backend rather than assumed.
      onSaved();
      return;
    }

    setSaveState({
      kind: "failed",
      message: describeReorderFailure({
        completedSteps: outcome.completedSteps,
        totalSteps: outcome.totalSteps,
        parkedCategoryNames: outcome.parkedCategoryIds.map(
          (id) => itemsById.get(id)?.name ?? `Category ${id}`,
        ),
        reason: mapCategoryReorderError(outcome.error),
      }),
    });
    setDraftOrder(null);
    onSaved();
  }

  return (
    <>
      {saveState.kind === "failed" ? (
        <div className="nash-inline-alert nash-inline-alert--danger" role="alert">
          <span>{saveState.message}</span>
        </div>
      ) : null}

      <CategoryReorderTable
        itemsById={itemsById}
        order={order}
        disabled={saving}
        onOrderChange={handleOrderChange}
        onDelete={onDelete}
      />

      <div className="nash-reorder-bar" data-dirty={dirty ? "true" : undefined}>
        <p className="nash-reorder-bar__status" role="status" aria-live="polite">
          {saving
            ? "Saving order…"
            : dirty
              ? "Unsaved order changes"
              : saveState.kind === "saved"
                ? "Order saved"
                : "Drag a category, or use the move buttons, to change the menu order"}
        </p>
        <div className="nash-reorder-bar__actions">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!dirty || saving}
            onClick={() => {
              setDraftOrder(null);
              setSaveState({ kind: "idle" });
            }}
          >
            Reset Order
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!dirty || saving}
            aria-busy={saving}
            onClick={() => void saveOrder()}
          >
            {saving ? "Saving…" : "Save Order"}
          </Button>
        </div>
      </div>
    </>
  );
}
