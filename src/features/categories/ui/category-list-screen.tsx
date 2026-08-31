"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PageContainer } from "@/components/shell/page-container";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { useAuthenticatedTransport } from "@/features/auth/ui/auth-provider";
import { createCategoryApi, type CategoryApi } from "../api/category-api";
import type { CategoryListItem, CategoryListResult } from "../model/category";
import { mapCategoryDeleteError, mapCategoryLoadError } from "../model/category-errors";
import {
  CATEGORY_PAGE_SIZES,
  CATEGORY_SEARCH_MAX_LENGTH,
  buildCategoryListSearchParams,
  parseCategoryListState,
  type CategoryListState,
  normalizeCategorySearch,
  withCategoryPage,
  withCategoryPageSize,
  withCategorySearch,
} from "../model/category-list-state";
import { CategoryImage } from "./category-image";
import { CategoryReorderPanel } from "./category-reorder-panel";

const SEARCH_DEBOUNCE_MS = 325;

export function CategoryListScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchParamsKey = searchParams.toString();
  const transport = useAuthenticatedTransport();
  const { notify } = useToast();
  const api = useMemo(() => createCategoryApi(transport), [transport]);
  const listState = useMemo(
    () => parseCategoryListState(new URLSearchParams(searchParamsKey)),
    [searchParamsKey],
  );
  const [reloadKey, setReloadKey] = useState(0);
  const [requestState, setRequestState] = useState<CategoryListRequestState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CategoryListItem | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const requestKey = `${listState.page}:${listState.pageSize}:${listState.search ?? ""}:${reloadKey}`;
  const requestIsCurrent = requestState?.key === requestKey;
  const data = requestState?.data ?? null;
  const loadError = requestIsCurrent ? requestState.error : null;
  const loading = data === null && !requestIsCurrent;
  const refreshing = data !== null && !requestIsCurrent;

  const navigateToState = useCallback((nextState: CategoryListState) => {
    const query = buildCategoryListSearchParams(nextState).toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [pathname, router]);

  const commitSearch = useCallback((search: string) => {
    navigateToState(withCategorySearch(listState, search));
  }, [listState, navigateToState]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    void api
      .listCategories({ ...listState, signal: controller.signal })
      .then((result) => {
        if (!active || controller.signal.aborted) {
          return;
        }
        if (result.meta.totalPages > 0 && listState.page > result.meta.totalPages) {
          navigateToState(withCategoryPage(listState, result.meta.totalPages));
          return;
        }
        setRequestState({ key: requestKey, data: result, error: null });
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) {
          return;
        }
        setRequestState((current) => ({
          key: requestKey,
          data: current?.data ?? null,
          error: mapCategoryLoadError(error),
        }));
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [api, listState, navigateToState, requestKey]);

  function retry() {
    setReloadKey((value) => value + 1);
  }

  async function deleteCategory() {
    if (!deleteTarget || deletePending) {
      return;
    }
    setDeletePending(true);
    setDeleteError(null);
    try {
      await api.deleteCategory(deleteTarget.id);
      notify({
        tone: "success",
        title: "Category deleted",
        message: `"${deleteTarget.name}" was removed from the menu.`,
      });
      setDeleteTarget(null);
      if (data?.items.length === 1 && listState.page > 1) {
        navigateToState(withCategoryPage(listState, listState.page - 1));
      } else {
        retry();
      }
    } catch (error) {
      setDeleteError(mapCategoryDeleteError(error));
    } finally {
      setDeletePending(false);
    }
  }

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Catalogue / Management"
        title="Categories"
        description="Organize and manage the categories shown on the NASH website."
        actions={
          <Link href="/admin/categories/new" className="nash-button nash-button--primary nash-button--sm">
            <span aria-hidden="true">+</span>
            Add New Category
          </Link>
        }
      />

      <section className="nash-list-toolbar" aria-label="Category controls">
        <CategorySearchControl
          initialSearch={listState.search ?? ""}
          onSearch={commitSearch}
        />
        <label className="nash-page-size-control">
          <span>Rows per page</span>
          <select
            value={listState.pageSize}
            onChange={(event) => navigateToState(withCategoryPageSize(listState, Number(event.target.value)))}
          >
            {CATEGORY_PAGE_SIZES.map((size) => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </label>
      </section>

      {refreshing ? <p className="nash-list-status" role="status">Updating categories...</p> : null}
      {loadError && data ? (
        <div className="nash-inline-alert nash-inline-alert--danger nash-list-inline-error" role="alert">
          <span>{loadError}</span>
          <Button type="button" variant="secondary" size="sm" onClick={retry}>Retry</Button>
        </div>
      ) : null}

      {loading && !data ? <CategoryLoadingState /> : null}
      {!loading && !data && loadError ? <CategoryErrorState message={loadError} onRetry={retry} /> : null}
      {data ? (
        <CategoryResults
          api={api}
          data={data}
          hasSearch={Boolean(listState.search)}
          onReloaded={retry}
          onClearSearch={() => navigateToState(withCategorySearch(listState, ""))}
          onDelete={(category) => {
            setDeleteError(null);
            setDeleteTarget(category);
          }}
          onPage={(page) => navigateToState(withCategoryPage(listState, page))}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget ? `Delete "${deleteTarget.name}"?` : "Delete category?"}
        description="This permanently removes the category if it is not in use."
        confirmLabel="Delete Category"
        pending={deletePending}
        errorMessage={deleteError ?? undefined}
        onOpenChange={(open) => {
          if (!open && !deletePending) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={deleteCategory}
      />
    </PageContainer>
  );
}

interface CategoryListRequestState {
  readonly key: string;
  readonly data: CategoryListResult | null;
  readonly error: string | null;
}

function CategorySearchControl({
  initialSearch,
  onSearch,
}: {
  readonly initialSearch: string;
  readonly onSearch: (search: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const timeoutRef = useRef<number | null>(null);
  const pendingCommitRef = useRef<string | null>(null);
  const onSearchRef = useRef(onSearch);

  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) {
      return;
    }

    if (pendingCommitRef.current === initialSearch) {
      pendingCommitRef.current = null;
      const currentNormalized = normalizeCategorySearch(input.value) ?? "";
      if (currentNormalized === initialSearch) {
        input.value = initialSearch;
      }
      return;
    }

    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    pendingCommitRef.current = null;
    if (input.value !== initialSearch) {
      input.value = initialSearch;
    }
  }, [initialSearch]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <label className="nash-search-field">
      <span className="sr-only">Search categories</span>
      <span aria-hidden="true" className="nash-search-field__icon">
        <svg viewBox="0 0 24 24" focusable="false"><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" /></svg>
      </span>
      <input
        ref={inputRef}
        type="search"
        defaultValue={initialSearch}
        maxLength={CATEGORY_SEARCH_MAX_LENGTH}
        placeholder="Search categories..."
        onChange={(event) => {
          if (timeoutRef.current !== null) {
            window.clearTimeout(timeoutRef.current);
          }
          const nextSearch = event.currentTarget.value;
          timeoutRef.current = window.setTimeout(() => {
            timeoutRef.current = null;
            pendingCommitRef.current = normalizeCategorySearch(nextSearch) ?? "";
            onSearchRef.current(nextSearch);
          }, SEARCH_DEBOUNCE_MS);
        }}
      />
    </label>
  );
}

function CategoryResults({
  api,
  data,
  hasSearch,
  onClearSearch,
  onDelete,
  onPage,
  onReloaded,
}: {
  readonly api: CategoryApi;
  readonly data: CategoryListResult;
  readonly hasSearch: boolean;
  readonly onClearSearch: () => void;
  readonly onDelete: (category: CategoryListItem) => void;
  readonly onPage: (page: number) => void;
  readonly onReloaded: () => void;
}) {
  if (data.items.length === 0) {
    return hasSearch ? (
      <CategoryEmptyState
        title="No categories match your search."
        description="Try a different category name or clear the current search."
        action={<Button type="button" variant="secondary" onClick={onClearSearch}>Clear Search</Button>}
      />
    ) : (
      <CategoryEmptyState
        title="No categories yet."
        description="Add the first category to begin organizing the NASH menu."
        action={<Link href="/admin/categories/new" className="nash-button nash-button--primary nash-button--md">Add New Category</Link>}
      />
    );
  }

  // Reordering renumbers positions across the whole Category set, so it is only
  // offered when this view provably holds every row: no active search, and a
  // single page of results. On a filtered or paginated view the plain table is
  // shown instead, with a note explaining how to get the reorderable one.
  const reorderable =
    !hasSearch && data.meta.totalPages <= 1 && data.items.length >= 2;

  if (reorderable) {
    return (
      <section className="nash-data-surface" aria-label="Categories">
        <CategoryReorderPanel
          api={api}
          items={data.items}
          onSaved={onReloaded}
          onDelete={onDelete}
        />
        <CategoryPagination meta={data.meta} onPage={onPage} />
      </section>
    );
  }

  return (
    <section className="nash-data-surface" aria-label="Categories">
      {data.meta.totalPages > 1 ? (
        <p className="nash-reorder-note">
          Categories are shown newest order first across {data.meta.totalPages} pages.
          To rearrange the menu order, raise{" "}
          <strong>Rows per page</strong> until every category fits on one page.
        </p>
      ) : null}
      {hasSearch && data.items.length >= 2 ? (
        <p className="nash-reorder-note">
          Clear the search to rearrange the menu order.
        </p>
      ) : null}
      <div className="nash-table-wrap">
        <table className="nash-table">
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Category</th>
              <th scope="col">Last updated</th>
              <th scope="col" className="nash-table__actions-heading">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((category) => (
              <tr key={category.id}>
                <td className="nash-category-order">{category.sortAt}</td>
                <td>
                  <div className="nash-item-identity">
                    <CategoryImage src={category.image} name={category.name} />
                    <div>
                      <strong>{category.name}</strong>
                      {category.description ? <p>{category.description}</p> : <p className="nash-muted">No description</p>}
                    </div>
                  </div>
                </td>
                <td>{formatCategoryDate(category.updatedAt)}</td>
                <td>
                  <div className="nash-row-actions">
                    <Link href={`/admin/categories/${category.id}/edit`} className="nash-button nash-button--secondary nash-button--sm">Edit</Link>
                    <Button type="button" variant="ghost" size="sm" onClick={() => onDelete(category)}>Delete</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="nash-mobile-list">
        {data.items.map((category) => (
          <article className="nash-mobile-card" key={category.id}>
            <div className="nash-item-identity">
              <CategoryImage src={category.image} name={category.name} />
              <div>
                <h2>{category.name}</h2>
                {category.description ? <p>{category.description}</p> : <p className="nash-muted">No description</p>}
              </div>
            </div>
            <dl>
              <div><dt>Order</dt><dd>{category.sortAt}</dd></div>
              <div><dt>Updated</dt><dd>{formatCategoryDate(category.updatedAt)}</dd></div>
            </dl>
            <div className="nash-row-actions">
              <Link href={`/admin/categories/${category.id}/edit`} className="nash-button nash-button--secondary nash-button--sm">Edit</Link>
              <Button type="button" variant="ghost" size="sm" onClick={() => onDelete(category)}>Delete</Button>
            </div>
          </article>
        ))}
      </div>

      <CategoryPagination meta={data.meta} onPage={onPage} />
    </section>
  );
}

function CategoryPagination({ meta, onPage }: { readonly meta: CategoryListResult["meta"]; readonly onPage: (page: number) => void }) {
  if (meta.totalPages <= 1) {
    return <p className="nash-list-total">{meta.totalItems} {meta.totalItems === 1 ? "category" : "categories"}</p>;
  }
  return (
    <nav className="nash-pagination" aria-label="Category pages">
      <p>{meta.totalItems} categories</p>
      <div className="nash-pagination__controls">
        <Button type="button" variant="ghost" size="sm" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Previous</Button>
        <span>Page {meta.page} of {meta.totalPages}</span>
        <Button type="button" variant="ghost" size="sm" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>Next</Button>
      </div>
    </nav>
  );
}

function CategoryLoadingState() {
  return (
    <section className="nash-data-surface" aria-label="Loading categories" aria-busy="true">
      <p className="sr-only" role="status">Loading categories...</p>
      <div className="nash-skeleton" aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => <div className="nash-skeleton__row" key={index} />)}
      </div>
    </section>
  );
}

function CategoryErrorState({ message, onRetry }: { readonly message: string; readonly onRetry: () => void }) {
  return (
    <CategoryEmptyState
      title="Categories could not be loaded."
      description={message}
      action={<Button type="button" variant="secondary" onClick={onRetry}>Retry</Button>}
      alert
    />
  );
}

function CategoryEmptyState({ title, description, action, alert = false }: { readonly title: string; readonly description: string; readonly action: ReactNode; readonly alert?: boolean }) {
  return (
    <section className="nash-empty-state" role={alert ? "alert" : undefined}>
      <h2>{title}</h2>
      <p>{description}</p>
      <div>{action}</div>
    </section>
  );
}

function formatCategoryDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}
