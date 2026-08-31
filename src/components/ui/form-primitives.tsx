"use client";

import type { ReactNode, Ref } from "react";

interface FieldShellProps {
  readonly id: string;
  readonly label: string;
  readonly required?: boolean;
  readonly help?: string;
  readonly error?: string;
  readonly compact?: boolean;
  readonly children: (props: {
    readonly id: string;
    readonly "aria-required"?: true;
    readonly "aria-invalid"?: true;
    readonly "aria-describedby"?: string;
  }) => ReactNode;
}

/**
 * Wires label, help text and error message to a control with the correct
 * `aria-describedby` chain. The control itself is passed as a render prop so
 * inputs, textareas and selects all share one accessibility contract without a
 * single component trying to be all of them.
 */
export function Field({
  id,
  label,
  required = false,
  help,
  error,
  compact = false,
  children,
}: FieldShellProps) {
  const helpId = help ? `${id}-help` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [helpId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={compact ? "nash-field nash-field--compact" : "nash-field"}>
      <label htmlFor={id}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      {children({
        id,
        ...(required ? { "aria-required": true as const } : {}),
        ...(error ? { "aria-invalid": true as const } : {}),
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
      })}
      {help ? (
        <p id={helpId} className="nash-field-help">
          {help}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="nash-field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface FormErrorSummaryProps {
  readonly ref?: Ref<HTMLDivElement>;
  readonly heading: string;
  readonly message: string;
}

/** Focus target after a failed submit, so screen readers announce the failure. */
export function FormErrorSummary({ ref, heading, message }: FormErrorSummaryProps) {
  return (
    <div ref={ref} tabIndex={-1} className="nash-form-error-summary" role="alert">
      <strong>{heading}</strong>
      <p>{message}</p>
    </div>
  );
}

interface FormCardProps {
  readonly headingId: string;
  readonly title: string;
  readonly description?: string;
  readonly aside?: boolean;
  /** Placement hook, so the owning form controls the grid, not the card. */
  readonly className?: string;
  readonly children: ReactNode;
}

export function FormCard({
  headingId,
  title,
  description,
  aside = false,
  className = "",
  children,
}: FormCardProps) {
  const Element = aside ? "aside" : "section";
  return (
    <Element
      className={["nash-form-card", className].filter(Boolean).join(" ")}
      aria-labelledby={headingId}
    >
      <div className="nash-form-card__heading">
        <h2 id={headingId}>{title}</h2>
        {description ? <p>{description}</p> : null}
      </div>
      {children}
    </Element>
  );
}

interface StickyActionBarProps {
  /** Announced politely; describes dirty / pending / saved state. */
  readonly status: string;
  /** `dirty` gives the status a visible marker, not colour alone. */
  readonly tone?: "neutral" | "dirty";
  readonly children: ReactNode;
}

export function StickyActionBar({
  status,
  tone = "neutral",
  children,
}: StickyActionBarProps) {
  return (
    <div className="nash-form-actions" data-tone={tone}>
      <p className="nash-form-actions__status" role="status" aria-live="polite">
        {tone === "dirty" ? (
          <span className="nash-form-actions__marker" aria-hidden="true" />
        ) : null}
        {status}
      </p>
      <div className="nash-form-actions__buttons">{children}</div>
    </div>
  );
}

interface BackLinkProps {
  readonly label: string;
  readonly onClick: () => void;
}

/**
 * A button rather than a link, because leaving a dirty form must be intercepted
 * by the unsaved-changes guard before any navigation happens.
 */
export function GuardedBackButton({ label, onClick }: BackLinkProps) {
  return (
    <button type="button" className="nash-back-button" onClick={onClick}>
      <span aria-hidden="true">&#8592;</span>
      {label}
    </button>
  );
}
