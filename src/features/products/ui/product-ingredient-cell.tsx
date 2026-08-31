"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { IngredientListItem } from "@/features/ingredients/model/ingredient";
import { summarizeRowIngredients } from "../model/product-ingredient-summary";

/** Kept in step with the panel's `max-width` in `admin.css`. */
const PANEL_MAX_WIDTH = 240;
const PANEL_OFFSET = 6;
const VIEWPORT_MARGIN = 8;

interface PanelPosition {
  readonly top: number;
  readonly left: number;
}

/**
 * The Ingredients column of the catalogue table.
 *
 * Ingredients are metadata that help identify a Product, so a row spends a
 * fixed amount of space on them: the first few as chips, the remainder behind
 * a `+N` control. A Product with twenty Ingredients costs exactly as much row
 * height as a Product with two.
 */
export function ProductIngredientCell({
  ingredients,
  productName,
}: {
  readonly ingredients: readonly IngredientListItem[];
  readonly productName: string;
}) {
  if (ingredients.length === 0) {
    return <span className="nash-muted">No ingredients</span>;
  }

  const { visible, hidden } = summarizeRowIngredients(ingredients);

  return (
    <div className="nash-ingredient-summary">
      <ul className="nash-ingredient-summary__list">
        {visible.map((ingredient) => (
          <li className="nash-ingredient-tag" key={ingredient.id} title={ingredient.name}>
            {ingredient.name}
          </li>
        ))}
      </ul>
      {hidden.length > 0 ? (
        <IngredientOverflow hidden={hidden} productName={productName} />
      ) : null}
    </div>
  );
}

/**
 * The `+N` control and the panel that reveals what it folded away.
 *
 * The full list is always in the accessibility tree through `aria-describedby`,
 * so assistive technology never depends on the panel being open. The panel
 * itself is portalled to the document body and positioned against the viewport,
 * because the horizontally scrolling `.nash-table-wrap` would otherwise clip it.
 */
function IngredientOverflow({
  hidden,
  productName,
}: {
  readonly hidden: readonly IngredientListItem[];
  readonly productName: string;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const descriptionId = useId();
  // Pointer and keyboard can hold the panel open independently, and neither
  // should close it while the other still wants it.
  const hoveredRef = useRef(false);
  const focusedRef = useRef(false);
  const [panel, setPanel] = useState<PanelPosition | null>(null);

  const names = hidden.map((ingredient) => ingredient.name).join(", ");
  const isOpen = panel !== null;

  function show() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      setPanel(toPanelPosition(rect));
    }
  }

  function hide() {
    if (!hoveredRef.current && !focusedRef.current) {
      setPanel(null);
    }
  }

  // A viewport-positioned panel drifts once anything scrolls, so it follows its
  // trigger for as long as it is open.
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const track = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (rect) {
        setPanel(toPanelPosition(rect));
      }
    };

    // Capture phase, so the table's own horizontal scrolling is tracked too.
    window.addEventListener("scroll", track, true);
    window.addEventListener("resize", track);
    return () => {
      window.removeEventListener("scroll", track, true);
      window.removeEventListener("resize", track);
    };
  }, [isOpen]);

  return (
    <span
      className="nash-ingredient-overflow"
      onPointerEnter={() => {
        hoveredRef.current = true;
        show();
      }}
      onPointerLeave={() => {
        hoveredRef.current = false;
        hide();
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className="nash-ingredient-tag nash-ingredient-tag--more"
        aria-describedby={descriptionId}
        onFocus={() => {
          focusedRef.current = true;
          show();
        }}
        onBlur={() => {
          focusedRef.current = false;
          hide();
        }}
        onKeyDown={(event) => {
          // Hover content must be dismissible without moving focus.
          if (event.key === "Escape") {
            setPanel(null);
          }
        }}
      >
        <span aria-hidden="true">+{hidden.length}</span>
      </button>
      <span id={descriptionId} className="sr-only">
        {hidden.length} more {hidden.length === 1 ? "ingredient" : "ingredients"} for{" "}
        {productName}: {names}
      </span>
      {panel
        ? createPortal(
            <span
              className="nash-ingredient-overflow__panel"
              style={{ top: panel.top, left: panel.left }}
              aria-hidden="true"
            >
              {names}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}

/** Anchors the panel under its trigger, clamped inside the viewport. */
function toPanelPosition(rect: DOMRect): PanelPosition {
  const maxLeft = Math.max(
    VIEWPORT_MARGIN,
    window.innerWidth - PANEL_MAX_WIDTH - VIEWPORT_MARGIN,
  );

  return {
    top: rect.bottom + PANEL_OFFSET,
    left: Math.min(Math.max(rect.left, VIEWPORT_MARGIN), maxLeft),
  };
}
