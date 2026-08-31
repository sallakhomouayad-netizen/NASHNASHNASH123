import { ArrowLeftIcon, ArrowRightIcon } from "@/components/icons/ui";
import { PublicProductImage } from "@/components/menu/PublicProductImage";
import type { PublicMenuProductView } from "@/features/public-menu/presentation/public-menu-presentation";

interface ProductNavigatorProps {
  prev: PublicMenuProductView;
  next: PublicMenuProductView;
  onStep: (delta: 1 | -1) => void;
  /** Mobile keeps the labels short; desktop spells the relationship out. */
  compact?: boolean;
}

/**
 * Previous / next control. Adjacent products are previewed by thumbnail and
 * name so moving through a category feels discoverable rather than blind.
 */
export function ProductNavigator({
  prev,
  next,
  onStep,
  compact = false,
}: ProductNavigatorProps) {
  // The compact (sheet) variant has ~350px to work with, so the chrome shrinks
  // and long names truncate instead of colliding.
  const arrow = compact ? "size-7" : "size-8";
  const thumb = compact ? "size-8" : "size-9";
  const label = compact
    ? "max-w-[5.5rem] truncate text-[0.8rem] text-ink"
    : "truncate text-[0.85rem] text-ink";

  return (
    <nav
      aria-label="Browse products in this category"
      className="flex items-center justify-between gap-2 lg:gap-3"
    >
      <button
        type="button"
        onClick={() => onStep(-1)}
        className="group flex min-w-0 cursor-pointer items-center gap-2 rounded-full py-1 text-left transition-colors duration-300 ease-nash hover:text-olive-dark lg:gap-3 lg:pr-3"
      >
        <span
          className={`grid ${arrow} shrink-0 place-items-center rounded-full border border-olive/30 text-olive transition-all duration-400 ease-nash group-hover:-translate-x-0.5 group-hover:border-olive/70 group-hover:bg-cream-soft`}
        >
          <ArrowLeftIcon className="size-3.5" />
        </span>
        <span
          data-nav-thumb
          className={`relative ${thumb} shrink-0 overflow-hidden rounded-full bg-cream-deep`}
        >
          <PublicProductImage
            src={prev.image}
            name={prev.name}
            alt=""
            sizes="36px"
          />
        </span>
        <span className="flex min-w-0 flex-col">
          {!compact && (
            <span className="nash-label text-[0.6rem] text-ink-faint">
              Previous product
            </span>
          )}
          <span className={label}>{prev.name}</span>
        </span>
      </button>

      <button
        type="button"
        onClick={() => onStep(1)}
        className="group flex min-w-0 cursor-pointer items-center gap-2 rounded-full py-1 text-right transition-colors duration-300 ease-nash hover:text-olive-dark lg:gap-3 lg:pl-3"
      >
        <span className="flex min-w-0 flex-col items-end">
          {!compact && (
            <span className="nash-label text-[0.6rem] text-ink-faint">
              Next product
            </span>
          )}
          <span className={label}>{next.name}</span>
        </span>
        <span
          data-nav-thumb
          className={`relative ${thumb} shrink-0 overflow-hidden rounded-full bg-cream-deep`}
        >
          <PublicProductImage
            src={next.image}
            name={next.name}
            alt=""
            sizes="36px"
          />
        </span>
        <span
          className={`grid ${arrow} shrink-0 place-items-center rounded-full border border-olive/30 text-olive transition-all duration-400 ease-nash group-hover:translate-x-0.5 group-hover:border-olive/70 group-hover:bg-cream-soft`}
        >
          <ArrowRightIcon className="size-3.5" />
        </span>
      </button>
    </nav>
  );
}
