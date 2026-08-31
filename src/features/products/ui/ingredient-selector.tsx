"use client";

import { useId, useMemo, useState } from "react";
import type { IngredientListItem } from "@/features/ingredients/model/ingredient";

interface IngredientSelectorProps {
  readonly available: readonly IngredientListItem[];
  readonly selectedIds: readonly number[];
  readonly disabled: boolean;
  readonly loading: boolean;
  readonly loadError?: string;
  readonly truncated: boolean;
  readonly error?: string;
  readonly onToggle: (ingredientId: number, selected: boolean) => void;
  readonly onRetry: () => void;
  /**
   * Navigates to ingredient creation *through the unsaved-changes guard*, so
   * leaving a dirty product form still prompts first.
   */
  readonly onAddNew?: () => void;
}

/**
 * Compact ingredient picker: selected ingredients read as removable chips, and
 * unselected ones are chosen from a short searchable list.
 *
 * Filtering is local because the whole option set has already been read in
 * bounded pages — this is a picker over known options, not a stand-in for a
 * server search over an unbounded table.
 */
export function IngredientSelector({
  available,
  selectedIds,
  disabled,
  loading,
  loadError,
  truncated,
  error,
  onToggle,
  onRetry,
  onAddNew,
}: IngredientSelectorProps) {
  const [query, setQuery] = useState("");
  const searchId = `${useId()}-ingredient-search`;
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedItems = useMemo(
    () => available.filter((item) => selected.has(item.id)),
    [available, selected],
  );

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return available.filter(
      (item) =>
        !selected.has(item.id) &&
        (needle.length === 0 || item.name.toLowerCase().includes(needle)),
    );
  }, [available, query, selected]);

  if (loading) {
    return (
      <p className="nash-field-help" role="status">
        Loading ingredients…
      </p>
    );
  }

  if (loadError) {
    return (
      <div className="nash-inline-alert nash-inline-alert--danger" role="alert">
        <span>{loadError}</span>
        <button type="button" className="nash-link-button" onClick={onRetry}>
          Retry
        </button>
      </div>
    );
  }

  if (available.length === 0) {
    return (
      <div className="nash-ingredient-picker">
        <p className="nash-field-help">
          The ingredient library is empty. Products can still be saved without
          ingredients.
        </p>
        {onAddNew ? (
          <button type="button" className="nash-link-button" onClick={onAddNew}>
            Add an ingredient
          </button>
        ) : null}
      </div>
    );
  }

  const unselectedCount = available.length - selectedItems.length;

  return (
    <div className="nash-ingredient-picker">
      <div className="nash-ingredient-picker__search">
        <label className="nash-search-field nash-search-field--inline" htmlFor={searchId}>
          <span className="sr-only">Search ingredients</span>
          <span aria-hidden="true" className="nash-search-field__icon">
            <svg viewBox="0 0 24 24" focusable="false">
              <circle cx="11" cy="11" r="6" />
              <path d="m16 16 4 4" />
            </svg>
          </span>
          <input
            id={searchId}
            type="search"
            value={query}
            placeholder="Search ingredient…"
            disabled={disabled}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {onAddNew ? (
          <button
            type="button"
            className="nash-link-button nash-ingredient-picker__add"
            onClick={onAddNew}
          >
            <span aria-hidden="true">+</span> Add New
          </button>
        ) : null}
      </div>

      {selectedItems.length > 0 ? (
        <ul className="nash-chip-set" aria-label="Selected ingredients">
          {selectedItems.map((item) => (
            <li key={item.id}>
              <span className="nash-chip">
                <span className="nash-chip__label">{item.name}</span>
                <button
                  type="button"
                  className="nash-chip__remove"
                  disabled={disabled}
                  onClick={() => onToggle(item.id, false)}
                >
                  <span aria-hidden="true">&times;</span>
                  <span className="sr-only">Remove {item.name}</span>
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="nash-ingredient-picker__empty">No ingredients selected yet.</p>
      )}

      {unselectedCount === 0 ? (
        <p className="nash-field-help">Every ingredient in the library is selected.</p>
      ) : matches.length === 0 ? (
        <p className="nash-field-help">No unselected ingredients match “{query.trim()}”.</p>
      ) : (
        <ul className="nash-ingredient-options" aria-label="Available ingredients">
          {matches.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="nash-ingredient-option"
                disabled={disabled}
                onClick={() => onToggle(item.id, true)}
              >
                <span aria-hidden="true" className="nash-ingredient-option__plus">
                  +
                </span>
                <span>{item.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="nash-selection-count" role="status">
        {selectedItems.length} of {available.length} selected
      </p>

      {truncated ? (
        <p className="nash-field-help">
          Showing the first {available.length} ingredients. Search to narrow the list.
        </p>
      ) : null}

      {error ? (
        <p className="nash-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
