"use client";

import { useEffect, useRef } from "react";

export const SEARCH_DEBOUNCE_MS = 325;

interface SearchFieldProps {
  /** The committed search value currently owned by the URL. */
  readonly value: string;
  readonly label: string;
  readonly placeholder: string;
  readonly maxLength: number;
  readonly onCommit: (search: string) => void;
  /** Must match the normalization the URL codec applies, or focus will be lost. */
  readonly normalize: (value: string) => string | undefined;
}

/**
 * A debounced search input that keeps focus and caret position across the URL
 * commit it triggers.
 *
 * The input is uncontrolled on purpose. A controlled input would be re-rendered
 * from the URL on every navigation, and React re-mounting or resetting the value
 * mid-typing is exactly what caused the original focus-loss defect. Instead the
 * committed value is written back imperatively, and only when it genuinely
 * differs from what the user has typed.
 */
export function SearchField({
  value,
  label,
  placeholder,
  maxLength,
  onCommit,
  normalize,
}: SearchFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const timeoutRef = useRef<number | null>(null);
  const pendingCommitRef = useRef<string | null>(null);
  const onCommitRef = useRef(onCommit);
  const normalizeRef = useRef(normalize);

  useEffect(() => {
    onCommitRef.current = onCommit;
    normalizeRef.current = normalize;
  }, [normalize, onCommit]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) {
      return;
    }

    // This URL change is the echo of our own debounced commit. The user may have
    // typed further since; leave their in-progress text and caret alone.
    if (pendingCommitRef.current === value) {
      pendingCommitRef.current = null;
      if ((normalizeRef.current(input.value) ?? "") === value) {
        input.value = value;
      }
      return;
    }

    // A genuinely external change (Back/Forward, cleared search, a link) wins:
    // drop any pending commit and adopt the URL value.
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    pendingCommitRef.current = null;
    if (input.value !== value) {
      input.value = value;
    }
  }, [value]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <label className="nash-search-field">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="nash-search-field__icon">
        <svg viewBox="0 0 24 24" focusable="false">
          <circle cx="11" cy="11" r="6" />
          <path d="m16 16 4 4" />
        </svg>
      </span>
      <input
        ref={inputRef}
        type="search"
        defaultValue={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => {
          if (timeoutRef.current !== null) {
            window.clearTimeout(timeoutRef.current);
          }
          const nextSearch = event.currentTarget.value;
          timeoutRef.current = window.setTimeout(() => {
            timeoutRef.current = null;
            pendingCommitRef.current = normalizeRef.current(nextSearch) ?? "";
            onCommitRef.current(nextSearch);
          }, SEARCH_DEBOUNCE_MS);
        }}
      />
    </label>
  );
}
