"use client";

import Link from "next/link";
import { useCallback, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { CategoryListItem } from "../model/category";
import { moveOrderEntry } from "../model/category-reorder";
import { CategoryImage } from "./category-image";

interface CategoryReorderTableProps {
  /** Rows keyed by id; `order` decides what is rendered and in what sequence. */
  readonly itemsById: ReadonlyMap<number, CategoryListItem>;
  readonly order: readonly number[];
  readonly disabled: boolean;
  readonly onOrderChange: (next: readonly number[]) => void;
  readonly onDelete: (category: CategoryListItem) => void;
}

/**
 * The Category table, reorderable in place.
 *
 * Three independent mechanisms, none of which needs a dependency:
 *
 * 1. **Pointer drag** from the handle. The draft reorders live on drag-over, so
 *    the position numbers update as the row moves rather than on drop.
 * 2. **Keyboard** — the handle is a real button; Arrow Up / Arrow Down move the
 *    focused row and focus follows it, so several moves chain naturally.
 * 3. **Move up / Move down buttons**, always rendered. These are what make
 *    ordering usable on touch, where precise row dragging is not a reasonable
 *    requirement, and they give assistive technology a plain labelled control.
 *
 * Every move is announced through a polite live region, so the change is never
 * communicated by visual movement alone.
 */
export function CategoryReorderTable({
  itemsById,
  order,
  disabled,
  onOrderChange,
  onDelete,
}: CategoryReorderTableProps) {
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const handleRefs = useRef(new Map<number, HTMLButtonElement | null>());
  const hintId = `${useId()}-reorder-hint`;

  const rows = order
    .map((id) => itemsById.get(id))
    .filter((item): item is CategoryListItem => item !== undefined);

  const moveBy = useCallback(
    (index: number, delta: number, options: { readonly refocus: boolean }) => {
      const target = index + delta;
      if (disabled || target < 0 || target >= order.length) {
        return;
      }

      const categoryId = order[index] as number;
      const next = moveOrderEntry(order, index, target);
      onOrderChange(next);
      setAnnouncement(
        `${itemsById.get(categoryId)?.name ?? "Category"} moved to position ${
          target + 1
        } of ${next.length}.`,
      );

      if (options.refocus) {
        // The row lands in a new DOM position, so focus is re-applied after the
        // commit to keep chained keyboard moves working.
        window.requestAnimationFrame(() => {
          handleRefs.current.get(categoryId)?.focus();
        });
      }
    },
    [disabled, itemsById, onOrderChange, order],
  );

  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="nash-table-wrap">
        <table className="nash-table nash-table--reorder">
          <caption className="sr-only">
            Categories in the order they appear on the NASH menu. Use the move
            buttons, or a drag handle with the arrow keys, to change a
            category&rsquo;s position.
          </caption>
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Category</th>
              <th scope="col">Last updated</th>
              <th scope="col" className="nash-table__actions-heading">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item, index) => (
              <tr
                key={item.id}
                data-dragging={draggingIndex === index ? "true" : undefined}
                draggable={draggingIndex === index}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  // Firefox will not start a drag without payload.
                  event.dataTransfer.setData("text/plain", String(item.id));
                }}
                onDragOver={(event) => {
                  if (draggingIndex === null || draggingIndex === index) {
                    return;
                  }
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  const movedId = order[draggingIndex] as number;
                  const next = moveOrderEntry(order, draggingIndex, index);
                  setDraggingIndex(index);
                  onOrderChange(next);
                  setAnnouncement(
                    `${itemsById.get(movedId)?.name ?? "Category"} moved to position ${
                      index + 1
                    } of ${next.length}.`,
                  );
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setDraggingIndex(null);
                }}
                onDragEnd={() => setDraggingIndex(null)}
              >
                <td>
                  <div className="nash-order-cell">
                    <button
                      type="button"
                      ref={(node) => {
                        handleRefs.current.set(item.id, node);
                      }}
                      className="nash-drag-handle"
                      disabled={disabled}
                      aria-describedby={hintId}
                      onPointerDown={() => setDraggingIndex(index)}
                      onPointerUp={() => setDraggingIndex(null)}
                      onKeyDown={(event) => {
                        if (event.key === "ArrowUp") {
                          event.preventDefault();
                          moveBy(index, -1, { refocus: true });
                        } else if (event.key === "ArrowDown") {
                          event.preventDefault();
                          moveBy(index, 1, { refocus: true });
                        }
                      }}
                    >
                      <span className="sr-only">
                        Reorder {item.name}, position {index + 1} of {rows.length}
                      </span>
                      <DragDots />
                    </button>
                    <span className="nash-order-cell__position">{index + 1}</span>
                    <span className="nash-order-cell__nudge">
                      <MoveButtons
                        item={item}
                        index={index}
                        total={rows.length}
                        disabled={disabled}
                        onMove={(delta) => moveBy(index, delta, { refocus: false })}
                      />
                    </span>
                  </div>
                </td>
                <td>
                  <div className="nash-item-identity">
                    <CategoryImage src={item.image} name={item.name} />
                    <div>
                      <strong>{item.name}</strong>
                      {item.description ? (
                        <p>{item.description}</p>
                      ) : (
                        <p className="nash-muted">No description</p>
                      )}
                    </div>
                  </div>
                </td>
                <td>{formatDate(item.updatedAt)}</td>
                <td>
                  <div className="nash-row-actions">
                    <Link
                      href={`/admin/categories/${item.id}/edit`}
                      className="nash-button nash-button--secondary nash-button--sm"
                    >
                      Edit
                    </Link>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onDelete(item)}
                    >
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Touch and narrow viewports get the same ordering through buttons, which
          do not depend on a precise drag gesture. */}
      <div className="nash-mobile-list">
        {rows.map((item, index) => (
          <article className="nash-mobile-card" key={item.id}>
            <div className="nash-item-identity">
              <CategoryImage src={item.image} name={item.name} />
              <div>
                <h2>{item.name}</h2>
                {item.description ? (
                  <p>{item.description}</p>
                ) : (
                  <p className="nash-muted">No description</p>
                )}
              </div>
            </div>
            <dl>
              <div>
                <dt>Order</dt>
                <dd>
                  {index + 1} of {rows.length}
                </dd>
              </div>
              <div>
                <dt>Updated</dt>
                <dd>{formatDate(item.updatedAt)}</dd>
              </div>
            </dl>
            <div className="nash-mobile-card__reorder">
              <MoveButtons
                item={item}
                index={index}
                total={rows.length}
                disabled={disabled}
                onMove={(delta) => moveBy(index, delta, { refocus: false })}
              />
            </div>
            <div className="nash-row-actions">
              <Link
                href={`/admin/categories/${item.id}/edit`}
                className="nash-button nash-button--secondary nash-button--sm"
              >
                Edit
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onDelete(item)}
              >
                Delete
              </Button>
            </div>
          </article>
        ))}
      </div>

      <p id={hintId} className="sr-only">
        Drag the handle to move this category, or press the up and down arrow keys
        while it is focused.
      </p>
    </>
  );
}

function MoveButtons({
  item,
  index,
  total,
  disabled,
  onMove,
}: {
  readonly item: CategoryListItem;
  readonly index: number;
  readonly total: number;
  readonly disabled: boolean;
  readonly onMove: (delta: number) => void;
}) {
  return (
    <>
      <button
        type="button"
        className="nash-nudge-button"
        disabled={disabled || index === 0}
        onClick={() => onMove(-1)}
      >
        <span aria-hidden="true">&#8593;</span>
        <span className="sr-only">Move {item.name} up</span>
      </button>
      <button
        type="button"
        className="nash-nudge-button"
        disabled={disabled || index === total - 1}
        onClick={() => onMove(1)}
      >
        <span aria-hidden="true">&#8595;</span>
        <span className="sr-only">Move {item.name} down</span>
      </button>
    </>
  );
}

function DragDots() {
  return (
    <svg viewBox="0 0 10 16" aria-hidden="true" focusable="false">
      <circle cx="3" cy="3.5" r="1.15" />
      <circle cx="7" cy="3.5" r="1.15" />
      <circle cx="3" cy="8" r="1.15" />
      <circle cx="7" cy="8" r="1.15" />
      <circle cx="3" cy="12.5" r="1.15" />
      <circle cx="7" cy="12.5" r="1.15" />
    </svg>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}
