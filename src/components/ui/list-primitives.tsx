"use client";

import type { ReactNode } from "react";
import { Button } from "./button";

export interface PaginationMetaView {
  readonly page: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly totalPages: number;
}

interface PaginationProps {
  readonly meta: PaginationMetaView;
  readonly itemNounSingular: string;
  readonly itemNounPlural: string;
  readonly onPage: (page: number) => void;
}

export function Pagination({
  meta,
  itemNounSingular,
  itemNounPlural,
  onPage,
}: PaginationProps) {
  const total = `${meta.totalItems} ${meta.totalItems === 1 ? itemNounSingular : itemNounPlural}`;

  if (meta.totalPages <= 1) {
    return <p className="nash-list-total">{total}</p>;
  }

  return (
    <nav className="nash-pagination" aria-label={`${itemNounPlural} pages`}>
      <p>{total}</p>
      <div className="nash-pagination__controls">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={meta.page <= 1}
          onClick={() => onPage(meta.page - 1)}
        >
          Previous
        </Button>
        <span>
          Page {meta.page} of {meta.totalPages}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPage(meta.page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}

interface PageSizeSelectProps {
  readonly value: number;
  readonly options: readonly number[];
  readonly onChange: (pageSize: number) => void;
}

export function PageSizeSelect({ value, options, onChange }: PageSizeSelectProps) {
  return (
    <label className="nash-page-size-control">
      <span>Rows per page</span>
      <select value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {options.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
    </label>
  );
}

interface EmptyStateProps {
  readonly title: string;
  readonly description: string;
  readonly action?: ReactNode;
  readonly alert?: boolean;
}

export function EmptyState({ title, description, action, alert = false }: EmptyStateProps) {
  return (
    <section className="nash-empty-state" role={alert ? "alert" : undefined}>
      <h2>{title}</h2>
      <p>{description}</p>
      {action ? <div>{action}</div> : null}
    </section>
  );
}

interface ListErrorStateProps {
  readonly title: string;
  readonly message: string;
  readonly onRetry: () => void;
}

export function ListErrorState({ title, message, onRetry }: ListErrorStateProps) {
  return (
    <EmptyState
      title={title}
      description={message}
      action={
        <Button type="button" variant="secondary" onClick={onRetry}>
          Retry
        </Button>
      }
      alert
    />
  );
}

interface ListSkeletonProps {
  readonly label: string;
  readonly rows?: number;
}

export function ListSkeleton({ label, rows = 5 }: ListSkeletonProps) {
  return (
    <section className="nash-data-surface" aria-label={label} aria-busy="true">
      <p className="sr-only" role="status">
        {label}
      </p>
      <div className="nash-skeleton" aria-hidden="true">
        {Array.from({ length: rows }, (_, index) => (
          <div className="nash-skeleton__row" key={index} />
        ))}
      </div>
    </section>
  );
}

interface InlineErrorProps {
  readonly message: string;
  readonly onRetry?: () => void;
}

/** Non-blocking failure shown above data that is still on screen. */
export function InlineListError({ message, onRetry }: InlineErrorProps) {
  return (
    <div
      className="nash-inline-alert nash-inline-alert--danger nash-list-inline-error"
      role="alert"
    >
      <span>{message}</span>
      {onRetry ? (
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}

/** Availability and similar binary states, always with text as well as colour. */
export function StatusBadge({
  tone,
  children,
}: {
  readonly tone: "positive" | "muted" | "warning";
  readonly children: ReactNode;
}) {
  return <span className={`nash-badge nash-badge--${tone}`}>{children}</span>;
}

export function formatListDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}
