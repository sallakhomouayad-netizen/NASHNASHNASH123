"use client";

import Link from "next/link";
import { useCallback, useMemo } from "react";
import { PageContainer } from "@/components/shell/page-container";
import { Button } from "@/components/ui/button";
import {
  useAuthenticatedTransport,
  usePublicTransport,
} from "@/features/auth/ui/auth-provider";
import { useListRequest } from "@/hooks/use-list-request";
import { createDashboardApi } from "../api/dashboard-api";
import {
  buildCatalogueGuidance,
  formatMetric,
  type CatalogueTotals,
  type MenuOrderState,
  type MetricState,
} from "../model/dashboard-summary";

const LOADING_TOTALS: CatalogueTotals = {
  products: { status: "loading" },
  categories: { status: "loading" },
  ingredients: { status: "loading" },
};

/**
 * The Admin dashboard shows catalogue management information only.
 *
 * Backend connectivity is developer diagnostics, not something a bakery
 * administrator needs on their landing page, so no health/status card is
 * rendered here and the health endpoint is not called from this screen. The
 * capability still exists on `DashboardApi` for internal use.
 *
 * Every number on this page is a real `meta.totalItems` from the backend. The
 * API exposes no revenue, orders, customers, conversion or activity data, so
 * none is shown.
 */
export function DashboardScreen() {
  const transport = useAuthenticatedTransport();
  const publicTransport = usePublicTransport();
  const api = useMemo(
    () => createDashboardApi(transport, publicTransport),
    [publicTransport, transport],
  );

  const loadTotals = useCallback(
    (signal: AbortSignal) => api.loadCatalogueTotals(signal),
    [api],
  );
  const totalsRequest = useListRequest<CatalogueTotals>(
    "dashboard-totals",
    loadTotals,
    () => "Catalogue totals could not be loaded.",
  );

  const loadMenuOrder = useCallback(
    (signal: AbortSignal) => api.loadMenuOrder(signal),
    [api],
  );
  const menuOrderRequest = useListRequest<MenuOrderState>(
    "dashboard-menu-order",
    loadMenuOrder,
    () => "The menu order could not be loaded.",
  );

  const totals = totalsRequest.data ?? LOADING_TOTALS;
  const guidance = totalsRequest.data ? buildCatalogueGuidance(totals) : null;
  const menuOrder: MenuOrderState = menuOrderRequest.data ?? { status: "loading" };

  return (
    <PageContainer className="nash-dashboard">
      <header className="nash-dashboard__header">
        <div className="nash-dashboard__header-copy">
          <p className="nash-page-eyebrow">NASH management</p>
          <h1 className="nash-dashboard__title">Overview</h1>
          <p className="nash-dashboard__lede">
            Everything in the NASH catalogue, at a glance.
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="nash-button nash-button--primary nash-button--md"
        >
          <span aria-hidden="true">+</span>
          Add New Product
        </Link>
      </header>

      <section className="nash-dashboard__section" aria-labelledby="catalogue-heading">
        <div className="nash-dashboard__section-head">
          <h2 id="catalogue-heading">Catalogue</h2>
          {totalsRequest.error ? (
            <Button type="button" variant="ghost" size="sm" onClick={totalsRequest.reload}>
              Retry
            </Button>
          ) : null}
        </div>

        <div className="nash-metric-grid">
          <MetricModule
            label="Products"
            metric={totals.products}
            href="/admin/products"
            linkLabel="Manage products"
          />
          <MetricModule
            label="Categories"
            metric={totals.categories}
            href="/admin/categories"
            linkLabel="Manage categories"
          />
          <MetricModule
            label="Ingredients"
            metric={totals.ingredients}
            href="/admin/ingredients"
            linkLabel="Manage ingredients"
          />
        </div>

        {guidance ? <p className="nash-dashboard__guidance">{guidance}</p> : null}
      </section>

      <section
        className="nash-dashboard__section"
        aria-labelledby="quick-operations-heading"
      >
        <div className="nash-dashboard__section-head">
          <h2 id="quick-operations-heading">Quick operations</h2>
        </div>
        <ul className="nash-quick-actions">
          <QuickAction
            href="/admin/products/new"
            title="Add a product"
            description="Name, price, image, and ingredients in one step."
          />
          <QuickAction
            href="/admin/categories/new"
            title="Add a category"
            description="Group products and control their menu order."
          />
          <QuickAction
            href="/admin/ingredients/new"
            title="Add an ingredient"
            description="Extend the library products are composed from."
          />
        </ul>
      </section>

      <section className="nash-dashboard__section" aria-labelledby="menu-order-heading">
        <div className="nash-dashboard__section-head">
          <h2 id="menu-order-heading">Menu order</h2>
          <Link className="nash-metric__link" href="/admin/categories">
            Change order
            <span aria-hidden="true"> &#8594;</span>
          </Link>
        </div>
        <MenuOrderPanel state={menuOrder} onRetry={menuOrderRequest.reload} />
      </section>
    </PageContainer>
  );
}

/**
 * The order categories appear in on the NASH menu, straight from their stored
 * `sortAt` sequence. Nothing here is computed or ranked.
 */
function MenuOrderPanel({
  state,
  onRetry,
}: {
  readonly state: MenuOrderState;
  readonly onRetry: () => void;
}) {
  if (state.status === "loading") {
    return (
      <div className="nash-menu-order" aria-busy="true">
        <p className="sr-only" role="status">
          Loading the menu order
        </p>
        {Array.from({ length: 4 }, (_, index) => (
          <span className="nash-menu-order__skeleton" key={index} aria-hidden="true" />
        ))}
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="nash-inline-alert nash-inline-alert--danger" role="alert">
        <span>{state.message}</span>
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }

  if (state.entries.length === 0) {
    return (
      <p className="nash-dashboard__empty">
        No categories yet, so the menu has no sections to order.
      </p>
    );
  }

  return (
    <div className="nash-menu-order">
      <ol className="nash-menu-order__list">
        {state.entries.map((entry, index) => (
          <li key={entry.id}>
            <span className="nash-menu-order__position">{index + 1}</span>
            <span className="nash-menu-order__name">{entry.name}</span>
          </li>
        ))}
      </ol>
      {state.remaining > 0 ? (
        <p className="nash-dashboard__empty">
          and {state.remaining} more {state.remaining === 1 ? "category" : "categories"}
        </p>
      ) : null}
    </div>
  );
}

function MetricModule({
  label,
  metric,
  href,
  linkLabel,
}: {
  readonly label: string;
  readonly metric: MetricState;
  readonly href: string;
  readonly linkLabel: string;
}) {
  return (
    <article className="nash-metric" aria-busy={metric.status === "loading"}>
      <p className="nash-metric__label">{label}</p>
      <p className="nash-metric__value">
        {metric.status === "loading" ? (
          <>
            {/* A quiet placeholder bar reads better than a bare dash. */}
            <span className="nash-metric__skeleton" aria-hidden="true" />
            <span className="sr-only">Loading</span>
          </>
        ) : (
          formatMetric(metric)
        )}
      </p>
      {metric.status === "error" ? (
        <p className="nash-metric__error" role="status">
          {metric.message}
        </p>
      ) : null}
      <Link className="nash-metric__link" href={href}>
        {linkLabel}
        <span aria-hidden="true"> &#8594;</span>
      </Link>
    </article>
  );
}

function QuickAction({
  href,
  title,
  description,
}: {
  readonly href: string;
  readonly title: string;
  readonly description: string;
}) {
  return (
    <li>
      <Link className="nash-quick-action" href={href}>
        <span className="nash-quick-action__title">{title}</span>
        <span className="nash-quick-action__description">{description}</span>
      </Link>
    </li>
  );
}
