"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageContainer } from "@/components/shell/page-container";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import {
  EmptyState,
  formatListDate,
  InlineListError,
  ListErrorState,
  ListSkeleton,
  PageSizeSelect,
  Pagination,
} from "@/components/ui/list-primitives";
import { SearchField } from "@/components/ui/search-field";
import { useAuthenticatedTransport } from "@/features/auth/ui/auth-provider";
import { useListRequest } from "@/hooks/use-list-request";
import { createIngredientApi } from "../api/ingredient-api";
import type { IngredientListItem, IngredientListResult } from "../model/ingredient";
import {
  mapIngredientDeleteError,
  mapIngredientLoadError,
} from "../model/ingredient-errors";
import {
  buildIngredientListSearchParams,
  INGREDIENT_PAGE_SIZES,
  INGREDIENT_SEARCH_MAX_LENGTH,
  normalizeIngredientSearch,
  parseIngredientListState,
  withIngredientPage,
  withIngredientPageSize,
  withIngredientSearch,
  type IngredientListState,
} from "../model/ingredient-list-state";

export function IngredientListScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchParamsKey = searchParams.toString();
  const transport = useAuthenticatedTransport();
  const { notify } = useToast();
  const api = useMemo(() => createIngredientApi(transport), [transport]);

  const listState = useMemo(
    () => parseIngredientListState(new URLSearchParams(searchParamsKey)),
    [searchParamsKey],
  );

  const [deleteTarget, setDeleteTarget] = useState<IngredientListItem | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const navigateToState = useCallback(
    (nextState: IngredientListState) => {
      const query = buildIngredientListSearchParams(nextState).toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  const requestKey = `${listState.page}:${listState.pageSize}:${listState.search ?? ""}`;
  const load = useCallback(
    (signal: AbortSignal) => api.listIngredients({ ...listState, signal }),
    [api, listState],
  );

  const request = useListRequest<IngredientListResult>(
    requestKey,
    load,
    mapIngredientLoadError,
  );
  const { data, error, loading, refreshing, reload } = request;

  // A page that no longer exists after deletions should not strand the user.
  useEffect(() => {
    if (data && data.meta.totalPages > 0 && listState.page > data.meta.totalPages) {
      navigateToState(withIngredientPage(listState, data.meta.totalPages));
    }
  }, [data, listState, navigateToState]);

  const commitSearch = useCallback(
    (search: string) => navigateToState(withIngredientSearch(listState, search)),
    [listState, navigateToState],
  );

  async function deleteIngredient() {
    if (!deleteTarget || deletePending) {
      return;
    }

    setDeletePending(true);
    setDeleteError(null);

    try {
      await api.deleteIngredient(deleteTarget.id);
      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      notify({
        tone: "success",
        title: "Ingredient deleted",
        message: `"${deletedName}" was removed from the library.`,
      });

      if (data?.items.length === 1 && listState.page > 1) {
        navigateToState(withIngredientPage(listState, listState.page - 1));
      } else {
        reload();
      }
    } catch (caught) {
      setDeleteError(mapIngredientDeleteError(caught));
    } finally {
      setDeletePending(false);
    }
  }

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Catalogue / Management"
        title="Ingredients"
        description="Maintain the ingredient library that NASH products are composed from."
        actions={
          <Link
            href="/admin/ingredients/new"
            className="nash-button nash-button--primary nash-button--sm"
          >
            <span aria-hidden="true">+</span>
            Add New Ingredient
          </Link>
        }
      />

      <section className="nash-list-toolbar" aria-label="Ingredient controls">
        <SearchField
          value={listState.search ?? ""}
          label="Search ingredients"
          placeholder="Search ingredients..."
          maxLength={INGREDIENT_SEARCH_MAX_LENGTH}
          onCommit={commitSearch}
          normalize={(value) => normalizeIngredientSearch(value)}
        />
        <PageSizeSelect
          value={listState.pageSize}
          options={INGREDIENT_PAGE_SIZES}
          onChange={(pageSize) =>
            navigateToState(withIngredientPageSize(listState, pageSize))
          }
        />
      </section>

      {refreshing ? (
        <p className="nash-list-status" role="status">
          Updating ingredients...
        </p>
      ) : null}

      {error && data ? <InlineListError message={error} onRetry={reload} /> : null}

      {loading ? <ListSkeleton label="Loading ingredients..." /> : null}

      {!loading && !data && error ? (
        <ListErrorState
          title="Ingredients could not be loaded."
          message={error}
          onRetry={reload}
        />
      ) : null}

      {data ? (
        <IngredientResults
          data={data}
          hasSearch={Boolean(listState.search)}
          onClearSearch={() => navigateToState(withIngredientSearch(listState, ""))}
          onDelete={(ingredient) => {
            setDeleteError(null);
            setDeleteTarget(ingredient);
          }}
          onPage={(page) => navigateToState(withIngredientPage(listState, page))}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget ? `Delete "${deleteTarget.name}"?` : "Delete ingredient?"}
        description="This removes the ingredient from the library. Ingredients that are still assigned to a product cannot be deleted."
        confirmLabel="Delete Ingredient"
        pending={deletePending}
        errorMessage={deleteError ?? undefined}
        onOpenChange={(open) => {
          if (!open && !deletePending) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={deleteIngredient}
      />
    </PageContainer>
  );
}

function IngredientResults({
  data,
  hasSearch,
  onClearSearch,
  onDelete,
  onPage,
}: {
  readonly data: IngredientListResult;
  readonly hasSearch: boolean;
  readonly onClearSearch: () => void;
  readonly onDelete: (ingredient: IngredientListItem) => void;
  readonly onPage: (page: number) => void;
}) {
  if (data.items.length === 0) {
    return hasSearch ? (
      <EmptyState
        title="No ingredients match your search."
        description="Try a different ingredient name, or clear the current search."
        action={
          <Button type="button" variant="secondary" onClick={onClearSearch}>
            Clear Search
          </Button>
        }
      />
    ) : (
      <EmptyState
        title="No ingredients yet."
        description="Add the first ingredient so it can be assigned to products."
        action={
          <Link
            href="/admin/ingredients/new"
            className="nash-button nash-button--primary nash-button--md"
          >
            Add New Ingredient
          </Link>
        }
      />
    );
  }

  return (
    <section className="nash-data-surface" aria-label="Ingredients">
      <div className="nash-table-wrap">
        <table className="nash-table">
          <thead>
            <tr>
              <th scope="col">Ingredient</th>
              <th scope="col">Added</th>
              <th scope="col">Last updated</th>
              <th scope="col" className="nash-table__actions-heading">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((ingredient) => (
              <tr key={ingredient.id}>
                <td>
                  <strong>{ingredient.name}</strong>
                </td>
                <td>{formatListDate(ingredient.createdAt)}</td>
                <td>{formatListDate(ingredient.updatedAt)}</td>
                <td>
                  <IngredientRowActions ingredient={ingredient} onDelete={onDelete} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="nash-mobile-list">
        {data.items.map((ingredient) => (
          <li className="nash-mobile-card" key={ingredient.id}>
            <h2>{ingredient.name}</h2>
            <dl>
              <div>
                <dt>Added</dt>
                <dd>{formatListDate(ingredient.createdAt)}</dd>
              </div>
              <div>
                <dt>Updated</dt>
                <dd>{formatListDate(ingredient.updatedAt)}</dd>
              </div>
            </dl>
            <IngredientRowActions ingredient={ingredient} onDelete={onDelete} />
          </li>
        ))}
      </ul>

      <Pagination
        meta={data.meta}
        itemNounSingular="ingredient"
        itemNounPlural="ingredients"
        onPage={onPage}
      />
    </section>
  );
}

function IngredientRowActions({
  ingredient,
  onDelete,
}: {
  readonly ingredient: IngredientListItem;
  readonly onDelete: (ingredient: IngredientListItem) => void;
}) {
  return (
    <div className="nash-row-actions">
      <Link
        href={`/admin/ingredients/${ingredient.id}/edit`}
        className="nash-button nash-button--secondary nash-button--sm"
      >
        Edit
        <span className="sr-only"> {ingredient.name}</span>
      </Link>
      <Button type="button" variant="ghost" size="sm" onClick={() => onDelete(ingredient)}>
        Delete
        <span className="sr-only"> {ingredient.name}</span>
      </Button>
    </div>
  );
}
