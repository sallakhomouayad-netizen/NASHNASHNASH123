"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageContainer } from "@/components/shell/page-container";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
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
import { useToast } from "@/components/ui/toast";
import { useAuthenticatedTransport } from "@/features/auth/ui/auth-provider";
import { createCategoryApi } from "@/features/categories/api/category-api";
import {
  loadCategoryOptions,
  toCategoryNameLookup,
} from "@/features/categories/api/category-options";
import { useListRequest } from "@/hooks/use-list-request";
import { createProductApi } from "../api/product-api";
import type {
  ProductDetailsListItem,
  ProductListItem,
  ProductRecord,
} from "../model/product";
import {
  isProductHasAssignedIngredientsError,
  mapAvailabilityError,
  mapProductDeleteError,
  mapProductLoadError,
} from "../model/product-errors";
import {
  buildProductListSearchParams,
  DEFAULT_PRODUCT_SEARCH_MODE,
  normalizeProductSearch,
  parseProductListState,
  PRODUCT_PAGE_SIZES,
  PRODUCT_SEARCH_MAX_LENGTH,
  usesAdvancedSearch,
  withProductPage,
  withProductPageSize,
  withProductSearch,
  withProductSearchMode,
  type ProductListState,
  type ProductSearchMode,
} from "../model/product-list-state";
import { formatPriceForDisplay } from "../model/product-price";
import { ProductAvailabilityControl } from "./product-availability-control";
import {
  ProductDeleteDialogs,
  type ProductDeleteStage,
  type ProductDeleteTarget,
} from "./product-delete-dialogs";
import { ProductImage } from "./product-image";
import { ProductIngredientCell } from "./product-ingredient-cell";

const EMPTY_OVERRIDES: ReadonlyMap<number, ProductRecord> = new Map();

/** A catalogue page, normalized across the two search endpoints. */
interface ProductPage {
  readonly items: readonly ProductDetailsListItem[];
  readonly meta: {
    readonly page: number;
    readonly pageSize: number;
    readonly totalItems: number;
    readonly totalPages: number;
  };
  /**
   * Advanced search returns `PaginatedProductsResponseDto`, which has no
   * `ingredients[]`. The rows are real; only the ingredient chips are unknown,
   * and they are omitted rather than invented.
   */
  readonly ingredientsKnown: boolean;
}

export function ProductListScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchParamsKey = searchParams.toString();
  const transport = useAuthenticatedTransport();
  const { notify } = useToast();

  const productApi = useMemo(() => createProductApi(transport), [transport]);
  const categoryApi = useMemo(() => createCategoryApi(transport), [transport]);

  const listState = useMemo(
    () => parseProductListState(new URLSearchParams(searchParamsKey)),
    [searchParamsKey],
  );

  const [availabilityPendingId, setAvailabilityPendingId] = useState<number | null>(null);
  // Keyed by the request it belongs to, so a page change discards stale
  // overrides by derivation rather than by synchronising state in an effect.
  const [availabilityState, setAvailabilityState] = useState<{
    readonly key: string;
    readonly overrides: ReadonlyMap<number, ProductRecord>;
  }>({ key: "", overrides: new Map() });
  const [actionError, setActionError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ProductDeleteTarget | null>(null);
  const [deleteStage, setDeleteStage] = useState<ProductDeleteStage>("restrictive");
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const navigateToState = useCallback(
    (nextState: ProductListState) => {
      const query = buildProductListSearchParams(nextState).toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  const advanced = usesAdvancedSearch(listState);
  const requestKey = `${advanced ? "advanced" : "details"}:${listState.page}:${listState.pageSize}:${listState.search ?? ""}`;

  const loadProducts = useCallback(
    async (signal: AbortSignal): Promise<ProductPage> => {
      if (advanced && listState.search) {
        const result = await productApi.advancedSearchProducts({
          page: listState.page,
          pageSize: listState.pageSize,
          q: listState.search,
          signal,
        });
        return {
          items: result.items.map((item) => ({ ...item, ingredients: [] })),
          meta: result.meta,
          ingredientsKnown: false,
        };
      }

      const result = await productApi.listProductDetails({
        page: listState.page,
        pageSize: listState.pageSize,
        ...(listState.search ? { search: listState.search } : {}),
        signal,
      });
      return { items: result.items, meta: result.meta, ingredientsKnown: true };
    },
    [advanced, listState.page, listState.pageSize, listState.search, productApi],
  );

  const productRequest = useListRequest<ProductPage>(
    requestKey,
    loadProducts,
    mapProductLoadError,
  );

  // Category names are resolved once per screen, not once per row. The Product
  // DTOs only carry `categoryId`, and no Product endpoint accepts a Category
  // filter, so this bounded lookup is the documented way to label the column.
  const loadCategories = useCallback(
    (signal: AbortSignal) => loadCategoryOptions(categoryApi, signal),
    [categoryApi],
  );
  const categoryRequest = useListRequest("category-options", loadCategories, () => "");
  const categoryNames = useMemo(
    () => toCategoryNameLookup(categoryRequest.data?.options ?? []),
    [categoryRequest.data],
  );

  const { data, error, loading, refreshing, reload } = productRequest;

  const availabilityOverrides =
    availabilityState.key === requestKey ? availabilityState.overrides : EMPTY_OVERRIDES;

  useEffect(() => {
    if (data && data.meta.totalPages > 0 && listState.page > data.meta.totalPages) {
      navigateToState(withProductPage(listState, data.meta.totalPages));
    }
  }, [data, listState, navigateToState]);

  const commitSearch = useCallback(
    (search: string) => navigateToState(withProductSearch(listState, search)),
    [listState, navigateToState],
  );

  async function toggleAvailability(product: ProductListItem, isAvailable: boolean) {
    if (availabilityPendingId !== null) {
      return;
    }

    setAvailabilityPendingId(product.id);
    setActionError(null);

    try {
      const updated = await productApi.setProductAvailability(product.id, isAvailable);
      // Reconciled from the authoritative response, not from the requested value.
      setAvailabilityState((current) => ({
        key: requestKey,
        overrides: new Map(
          current.key === requestKey ? current.overrides : EMPTY_OVERRIDES,
        ).set(updated.id, updated),
      }));
      notify({
        tone: "success",
        title: updated.isAvailable ? "Product available" : "Product hidden",
        message: `"${updated.name}" is ${
          updated.isAvailable ? "showing on" : "no longer showing on"
        } the menu.`,
      });
    } catch (caught) {
      setActionError(mapAvailabilityError(caught));
    } finally {
      setAvailabilityPendingId(null);
    }
  }

  function openDelete(product: ProductListItem) {
    setActionError(null);
    setDeleteError(null);
    setDeleteStage("restrictive");
    setDeleteTarget({ id: product.id, name: product.name });
  }

  function closeDelete() {
    setDeleteTarget(null);
    setDeleteStage("restrictive");
    setDeleteError(null);
  }

  function afterDelete(name: string) {
    closeDelete();
    notify({
      tone: "success",
      title: "Product deleted",
      message: `"${name}" was removed from the catalogue.`,
    });

    if (data?.items.length === 1 && listState.page > 1) {
      navigateToState(withProductPage(listState, listState.page - 1));
    } else {
      reload();
    }
  }

  async function confirmRestrictiveDelete() {
    if (!deleteTarget || deletePending) {
      return;
    }

    setDeletePending(true);
    setDeleteError(null);

    try {
      await productApi.deleteProduct(deleteTarget.id);
      afterDelete(deleteTarget.name);
    } catch (caught) {
      // The one 409 that means "there is a safe second step to offer".
      if (isProductHasAssignedIngredientsError(caught)) {
        setDeleteStage("aggregate");
      } else {
        setDeleteError(mapProductDeleteError(caught));
      }
    } finally {
      setDeletePending(false);
    }
  }

  async function confirmAggregateDelete() {
    if (!deleteTarget || deletePending) {
      return;
    }

    setDeletePending(true);
    setDeleteError(null);

    try {
      await productApi.deleteProductWithIngredients(deleteTarget.id);
      afterDelete(deleteTarget.name);
    } catch (caught) {
      setDeleteError(mapProductDeleteError(caught));
    } finally {
      setDeletePending(false);
    }
  }

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Catalogue / Management"
        title="Products"
        description="Manage the products in the NASH menu, their pricing, ingredients, and availability."
        actions={
          <Link
            href="/admin/products/new"
            className="nash-button nash-button--primary nash-button--sm"
          >
            <span aria-hidden="true">+</span>
            Add New Product
          </Link>
        }
      />

      <section className="nash-list-toolbar" aria-label="Product controls">
        <SearchField
          value={listState.search ?? ""}
          label="Search products"
          placeholder={
            listState.mode === "ingredients"
              ? "Search products and ingredients..."
              : "Search products..."
          }
          maxLength={PRODUCT_SEARCH_MAX_LENGTH}
          onCommit={commitSearch}
          normalize={(value) => normalizeProductSearch(value)}
        />
        <SearchModeControl
          mode={listState.mode}
          onChange={(mode) => navigateToState(withProductSearchMode(listState, mode))}
        />
        <PageSizeSelect
          value={listState.pageSize}
          options={PRODUCT_PAGE_SIZES}
          onChange={(pageSize) => navigateToState(withProductPageSize(listState, pageSize))}
        />
      </section>

      {advanced ? (
        <p className="nash-scope-note">
          Searching product names and ingredient names. Category names are not
          searchable.
        </p>
      ) : null}

      {actionError ? <InlineListError message={actionError} /> : null}

      {refreshing ? (
        <p className="nash-list-status" role="status">
          Updating products...
        </p>
      ) : null}

      {error && data ? <InlineListError message={error} onRetry={reload} /> : null}

      {loading ? <ListSkeleton label="Loading products..." /> : null}

      {!loading && !data && error ? (
        <ListErrorState
          title="Products could not be loaded."
          message={error}
          onRetry={reload}
        />
      ) : null}

      {data ? (
        <ProductResults
          page={data}
          categoryNames={categoryNames}
          categoriesPending={categoryRequest.loading}
          availabilityOverrides={availabilityOverrides}
          availabilityPendingId={availabilityPendingId}
          hasSearch={Boolean(listState.search)}
          onClearSearch={() =>
            navigateToState(
              withProductSearchMode(
                withProductSearch(listState, ""),
                DEFAULT_PRODUCT_SEARCH_MODE,
              ),
            )
          }
          onToggleAvailability={toggleAvailability}
          onDelete={openDelete}
          onPage={(page) => navigateToState(withProductPage(listState, page))}
        />
      ) : null}

      <ProductDeleteDialogs
        target={deleteTarget}
        stage={deleteStage}
        pending={deletePending}
        {...(deleteError ? { errorMessage: deleteError } : {})}
        onCancel={closeDelete}
        onConfirmRestrictive={confirmRestrictiveDelete}
        onConfirmAggregate={confirmAggregateDelete}
      />
    </PageContainer>
  );
}

function SearchModeControl({
  mode,
  onChange,
}: {
  readonly mode: ProductSearchMode;
  readonly onChange: (mode: ProductSearchMode) => void;
}) {
  return (
    <fieldset className="nash-segmented">
      <legend className="sr-only">Search scope</legend>
      {(
        [
          { value: "products", label: "Products" },
          { value: "ingredients", label: "+ Ingredients" },
        ] as const
      ).map((option) => (
        <label key={option.value} className="nash-segmented__option">
          <input
            type="radio"
            name="product-search-mode"
            value={option.value}
            checked={mode === option.value}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

interface ProductResultsProps {
  readonly page: ProductPage;
  readonly categoryNames: ReadonlyMap<number, string>;
  readonly categoriesPending: boolean;
  readonly availabilityOverrides: ReadonlyMap<number, ProductRecord>;
  readonly availabilityPendingId: number | null;
  readonly hasSearch: boolean;
  readonly onClearSearch: () => void;
  readonly onToggleAvailability: (
    product: ProductListItem,
    isAvailable: boolean,
  ) => void;
  readonly onDelete: (product: ProductListItem) => void;
  readonly onPage: (page: number) => void;
}

function ProductResults({
  page,
  categoryNames,
  categoriesPending,
  availabilityOverrides,
  availabilityPendingId,
  hasSearch,
  onClearSearch,
  onToggleAvailability,
  onDelete,
  onPage,
}: ProductResultsProps) {
  if (page.items.length === 0) {
    return hasSearch ? (
      <EmptyState
        title="No products match your search."
        description="Try a different term, widen the search to include ingredients, or clear the search."
        action={
          <Button type="button" variant="secondary" onClick={onClearSearch}>
            Clear Search
          </Button>
        }
      />
    ) : (
      <EmptyState
        title="No products yet."
        description="Add the first product to begin building the NASH menu."
        action={
          <Link
            href="/admin/products/new"
            className="nash-button nash-button--primary nash-button--md"
          >
            Add New Product
          </Link>
        }
      />
    );
  }

  const rows = page.items.map((item) => {
    const override = availabilityOverrides.get(item.id);
    return override ? { ...item, isAvailable: override.isAvailable, updatedAt: override.updatedAt } : item;
  });

  return (
    <section className="nash-data-surface" aria-label="Products">
      <div className="nash-table-wrap">
        <table className="nash-table nash-table--products">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">Ingredients</th>
              <th scope="col">Category</th>
              <th scope="col">Price</th>
              <th scope="col">Availability</th>
              <th scope="col">Last updated</th>
              <th scope="col" className="nash-table__actions-heading">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((product) => (
              <tr key={product.id}>
                <td>
                  <div className="nash-item-identity">
                    <ProductImage src={product.image} name={product.name} />
                    <strong className="nash-item-identity__name" title={product.name}>
                      {product.name}
                    </strong>
                  </div>
                </td>
                <td>
                  {page.ingredientsKnown ? (
                    <ProductIngredientCell
                      ingredients={product.ingredients}
                      productName={product.name}
                    />
                  ) : (
                    <UnknownIngredients />
                  )}
                </td>
                <td>
                  <CategoryCell
                    categoryId={product.categoryId}
                    categoryNames={categoryNames}
                    pending={categoriesPending}
                  />
                </td>
                <td className="nash-numeric">{formatPriceForDisplay(product.price)}</td>
                <td>
                  <ProductAvailabilityControl
                    productId={product.id}
                    productName={product.name}
                    isAvailable={product.isAvailable}
                    pending={availabilityPendingId === product.id}
                    onChange={(next) => onToggleAvailability(product, next)}
                  />
                </td>
                <td>{formatListDate(product.updatedAt)}</td>
                <td>
                  <ProductRowActions product={product} onDelete={onDelete} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="nash-mobile-list">
        {rows.map((product) => (
          <li className="nash-mobile-card" key={product.id}>
            <div className="nash-item-identity">
              <ProductImage src={product.image} name={product.name} />
              <div>
                <h2>{product.name}</h2>
                {page.ingredientsKnown ? (
                  <IngredientChips ingredients={product.ingredients} />
                ) : null}
              </div>
            </div>
            <dl>
              <div>
                <dt>Category</dt>
                <dd>
                  <CategoryCell
                    categoryId={product.categoryId}
                    categoryNames={categoryNames}
                    pending={categoriesPending}
                  />
                </dd>
              </div>
              <div>
                <dt>Price</dt>
                <dd>{formatPriceForDisplay(product.price)}</dd>
              </div>
              <div>
                <dt>Updated</dt>
                <dd>{formatListDate(product.updatedAt)}</dd>
              </div>
            </dl>
            <ProductAvailabilityControl
              productId={product.id}
              productName={product.name}
              isAvailable={product.isAvailable}
              pending={availabilityPendingId === product.id}
              onChange={(next) => onToggleAvailability(product, next)}
            />
            <ProductRowActions product={product} onDelete={onDelete} />
          </li>
        ))}
      </ul>

      <Pagination
        meta={page.meta}
        itemNounSingular="product"
        itemNounPlural="products"
        onPage={onPage}
      />
    </section>
  );
}

function CategoryCell({
  categoryId,
  categoryNames,
  pending,
}: {
  readonly categoryId: number;
  readonly categoryNames: ReadonlyMap<number, string>;
  readonly pending: boolean;
}) {
  const name = categoryNames.get(categoryId);
  if (name) {
    // The column is single-line and truncates, so the full name stays
    // reachable through the native tooltip.
    return <span title={name}>{name}</span>;
  }

  // Never guess a name. Either it resolved, is still resolving, or could not be
  // read — and an unresolved name is reported as such rather than as a raw id.
  return (
    <span className="nash-muted">
      {pending ? "Loading…" : "Category name unavailable"}
    </span>
  );
}

/**
 * Advanced search returns rows without `ingredients[]`. The column stays in
 * place and reports the gap rather than implying the Product has none.
 */
function UnknownIngredients() {
  return (
    <span className="nash-muted">
      <span aria-hidden="true">&mdash;</span>
      <span className="sr-only">Ingredients are not returned by this search.</span>
    </span>
  );
}

function IngredientChips({
  ingredients,
}: {
  readonly ingredients: readonly { readonly id: number; readonly name: string }[];
}) {
  if (ingredients.length === 0) {
    return <p className="nash-muted">No ingredients assigned</p>;
  }

  return (
    <ul className="nash-chip-list">
      {ingredients.map((ingredient) => (
        <li className="nash-chip" key={ingredient.id}>
          {ingredient.name}
        </li>
      ))}
    </ul>
  );
}

function ProductRowActions({
  product,
  onDelete,
}: {
  readonly product: ProductListItem;
  readonly onDelete: (product: ProductListItem) => void;
}) {
  return (
    <div className="nash-row-actions">
      <Link
        href={`/admin/products/${product.id}/edit`}
        className="nash-button nash-button--secondary nash-button--sm"
      >
        Edit
        <span className="sr-only"> {product.name}</span>
      </Link>
      <Button type="button" variant="ghost" size="sm" onClick={() => onDelete(product)}>
        Delete
        <span className="sr-only"> {product.name}</span>
      </Button>
    </div>
  );
}
