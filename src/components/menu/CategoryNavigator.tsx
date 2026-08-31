"use client";

import { useCallback, useEffect, useRef } from "react";
import { CategoryIcon } from "@/components/icons/CategoryIcon";
import { useMenu } from "@/components/menu/menu-context";
import {
  canRotateCategoryFan,
  getCategoryFanSlot,
  getCircularCategoryOffset,
  getNextCategoryIndex,
} from "@/features/public-menu/presentation/category-fan";
import { EASE, gsap, Observer, useGSAP } from "@/lib/gsap";

/**
 * Five-position circular category navigator.
 *
 *      -2        -1        ACTIVE        +1        +2
 *
 * Two categories to the left, the active one dead centre, two to the right,
 * arranged on a shallow fan. Everything else is parked off-stage until the
 * rotation brings it into range.
 *
 * The collection is treated as a ring: index 0 is not an endpoint, so the
 * first category still shows two predecessors (wrapping to the end). Nothing
 * assumes nine categories — every calculation goes through `categories.length`,
 * so API-driven data of any size drops straight in.
 *
 * Geometry lives in CSS custom properties (`--fan-*` in globals.css) and is
 * read back here, so the pre-hydration frame and the animated states use one
 * single source of numbers, and slots are predefined rather than measured on
 * every scroll frame.
 */

interface FanPosition {
  x: number;
  y: number;
  scale: number;
  opacity: number;
}

function readFanGeometry(stage: HTMLElement): FanPosition[] {
  const styles = getComputedStyle(stage);
  const value = (name: string) => parseFloat(styles.getPropertyValue(name)) || 0;
  return [0, 1, 2, 3].map((slot) => ({
    x: value(`--fan-x-${slot}`),
    y: value(`--fan-y-${slot}`),
    scale: value(`--fan-s-${slot}`),
    opacity: value(`--fan-o-${slot}`),
  }));
}

export function CategoryNavigator({ compact = false }: { compact?: boolean }) {
  const { categories, activeCategory, goToCategory } = useMenu();
  const stageRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef(new Map<number, HTMLLIElement>());
  const circlesRef = useRef(new Map<number, HTMLSpanElement>());
  /** Where each item sat last time, so entries can come from the right edge. */
  const previousOffsets = useRef(new Map<number, number>());
  /**
   * Previous compact state. Rotating the ring and morphing into the compact
   * rail are different gestures and deserve different timings, so `layout`
   * needs to know which one it is being asked for.
   */
  const wasCompact = useRef(compact);

  const activeIndex = Math.max(
    0,
    categories.findIndex((category) => category.id === activeCategory),
  );

  /** Rotates the ring by `delta` and takes the page to that section. */
  const rotate = useCallback(
    (delta: number) => {
      const total = categories.length;
      if (!canRotateCategoryFan(total)) return;
      const next = getNextCategoryIndex(activeIndex, delta, total);
      goToCategory(categories[next].id);
    },
    [activeIndex, categories, goToCategory],
  );

  const rotateRef = useRef(rotate);
  useEffect(() => {
    rotateRef.current = rotate;
  }, [rotate]);

  /** Writes every item to its slot, animated or immediate. */
  const layout = useCallback(
    (animate: boolean) => {
      const stage = stageRef.current;
      if (!stage) return;

      const geometry = readFanGeometry(stage);
      const total = categories.length;
      // Rotating the ring is a journey (0.7s). Morphing into the compact rail
      // is a change of mode and should feel deliberate but brief, so it runs at
      // the same 340ms as the veil and the container transform in MenuNavigator
      // — the whole bar then resolves as one gesture instead of three.
      const modeChange = wasCompact.current !== compact;
      wasCompact.current = compact;
      const duration = animate ? (modeChange ? 0.34 : 0.7) : 0;

      categories.forEach((category, index) => {
        const item = itemsRef.current.get(category.id);
        const circle = circlesRef.current.get(category.id);
        if (!item || !circle) return;

        const offset = getCircularCategoryOffset(index, activeIndex, total);
        const slot = getCategoryFanSlot(offset);
        const direction = Math.sign(offset) || 1;
        const position = geometry[slot];
        const previous = previousOffsets.current.get(category.id);
        previousOffsets.current.set(category.id, offset);

        const to = {
          xPercent: -50,
          x: direction * position.x,
          y: position.y,
          opacity: position.opacity,
        };

        // Parked items are invisible: place them, never animate them. That also
        // keeps a category that swaps sides off-stage from sliding across.
        //
        // `overwrite` matters here: a plain set would leave an in-flight tween
        // running, which on a fast rotation drags the item — and its label —
        // back into view.
        if (slot === 3 || !animate) {
          gsap.set(item, { ...to, overwrite: "auto" });
          gsap.set(circle, { scale: position.scale, overwrite: "auto" });
          return;
        }

        // Coming back on stage from the opposite side? Jump to the parked spot
        // on the correct side first, so it emerges from that edge rather than
        // flying past the active category.
        //
        // The active item is exempt: its `direction` is a placeholder (offset 0
        // has no side), so it simply travels in from wherever it was.
        const parked = geometry[3];
        if (
          offset !== 0 &&
          previous !== undefined &&
          Math.abs(previous) >= 3 &&
          Math.sign(previous) !== direction
        ) {
          gsap.set(item, {
            xPercent: -50,
            x: direction * parked.x,
            y: parked.y,
            opacity: 0,
          });
          gsap.set(circle, { scale: parked.scale });
        }

        gsap.to(item, { ...to, duration, ease: EASE, overwrite: "auto" });
        gsap.to(circle, {
          scale: position.scale,
          duration,
          ease: EASE,
          overwrite: "auto",
        });
      });
    },
    [activeIndex, categories, compact],
  );

  // Mount: place everything from the CSS geometry before the first paint, wire
  // up the swipe/drag gesture, and keep the fan correct across resizes.
  useGSAP(
    () => {
      const stage = stageRef.current;
      if (!stage) return;

      layout(false);

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduced) {
        gsap.from(stage, { opacity: 0, y: 12, duration: 0.8, delay: 0.1, ease: EASE });
      }

      // One category per gesture: a swipe should never fly through three.
      // A single real Category is deliberately non-rotating.
      let committed = false;
      const observer = canRotateCategoryFan(categories.length)
        ? Observer.create({
            target: stage,
            type: "touch,pointer",
            lockAxis: true,
            dragMinimum: 18,
            tolerance: 24,
            allowClicks: true,
            // Vertical page scrolling stays native — nothing is prevented here.
            onPress: () => {
              committed = false;
            },
            onLeft: () => {
              if (committed) return;
              committed = true;
              rotateRef.current(1);
            },
            onRight: () => {
              if (committed) return;
              committed = true;
              rotateRef.current(-1);
            },
          })
        : null;

      const onResize = () => layout(false);
      window.addEventListener("resize", onResize);

      return () => {
        window.removeEventListener("resize", onResize);
        observer?.kill();
      };
    },
    { scope: stageRef },
  );

  // Any change of active category (click, swipe, keyboard or the scroll spy)
  // animates the whole fan to its next arrangement. Same for sticking, which
  // only shrinks the composition.
  useGSAP(
    () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      layout(!reduced);
    },
    { dependencies: [activeCategory, compact, layout] },
  );

  return (
    <nav
      aria-label="Menu categories"
      onKeyDown={(event) => {
        if (!canRotateCategoryFan(categories.length)) return;
        if (event.key === "ArrowRight") {
          event.preventDefault();
          rotate(1);
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          rotate(-1);
        }
      }}
    >
      <div
        ref={stageRef}
        data-nash-fan
        data-stuck={compact}
        // The rail bleeds through the page gutter on phones only. The fan
        // spreads outward, and the widest label at the outer slot needs those
        // 20px on each side — without them the wider outer step would clip
        // against `overflow-hidden` instead of breathing. From md the gutter
        // is far wider than the fan needs, so the rail sits inside it again.
        className="drag-none relative -mx-5 h-[7.75rem] overflow-hidden md:mx-0 md:h-[9rem] lg:h-[9.75rem]"
      >
        <ul className="relative h-full">
          {categories.map((category, index) => {
            const offset = getCircularCategoryOffset(index, activeIndex, categories.length);
            const slot = getCategoryFanSlot(offset);
            const parked = slot === 3;
            const isActive = offset === 0;

            return (
              <li
                key={category.id}
                ref={(node) => {
                  if (node) itemsRef.current.set(category.id, node);
                  else itemsRef.current.delete(category.id);
                }}
                data-fan-item
                data-slot={slot}
                data-dir={Math.sign(offset) || 1}
                className={`group/item absolute top-0 left-1/2 will-change-transform ${
                  parked ? "pointer-events-none" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => goToCategory(category.id)}
                  aria-current={isActive ? "true" : undefined}
                  aria-hidden={parked || undefined}
                  tabIndex={parked ? -1 : 0}
                  className="flex w-[4.75rem] cursor-pointer flex-col items-center gap-2 text-center outline-offset-8 md:w-28 lg:w-32"
                >
                  <span
                    ref={(node) => {
                      if (node) circlesRef.current.set(category.id, node);
                      else circlesRef.current.delete(category.id);
                    }}
                    data-fan-circle
                    className="grid size-[4.25rem] place-items-center rounded-full border border-olive/15 bg-cream-soft/30 transition-colors duration-500 ease-nash will-change-transform group-data-[slot=0]/item:border-olive/45 group-data-[slot=0]/item:bg-cream-soft/75 group-data-[slot=0]/item:shadow-card md:size-[5.25rem] lg:size-24"
                  >
                    {/* Icon box is a share of the circle, so the artwork keeps
                        the same confident fill at every breakpoint. */}
                    <span className="block size-[68%]">
                      <CategoryIcon name={category.name} image={category.image} />
                    </span>
                  </span>
                  <span
                    title={category.name}
                    className="nash-label block max-w-full truncate text-[0.6rem] text-ink-faint transition-colors duration-500 ease-nash group-data-[slot=0]/item:font-semibold group-data-[slot=0]/item:text-ink md:text-[0.68rem] lg:text-[0.72rem]">
                    {category.name}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
