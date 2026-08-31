"use client";

import { useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useMenu } from "@/components/menu/menu-context";
import { ProductDetailsDesktop } from "@/components/menu/ProductDetailsDesktop";
import { ProductDetailsMobile } from "@/components/menu/ProductDetailsMobile";
import { useIsDesktop } from "@/hooks/useMediaQuery";
import { EASE, gsap, Observer, useGSAP } from "@/lib/gsap";

const TITLE_ID = "nash-product-title";

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * FLIP measurements between the product card image and the panel image, so the
 * detail view grows out of the card the user actually clicked. Uniform scale
 * keeps the photo from squashing mid-flight.
 */
function flipFrom(productId: number, target: HTMLElement | null) {
  if (!target) return null;
  const source = document.querySelector<HTMLElement>(
    `[data-product-id="${productId}"] [data-product-image]`,
  );
  if (!source) return null;

  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!from.width || !to.width) return null;

  const scale = from.width / to.width;
  return {
    x: from.left - to.left,
    y: from.top - to.top + (from.height - to.height * scale) / 2,
    scale,
    transformOrigin: "top left" as const,
  };
}

/**
 * Product details experience: a centred modal on desktop, a bottom sheet on
 * mobile. Owns every animation for open, close and product-to-product moves,
 * plus dialog semantics (inert background, Escape, arrow keys, focus return).
 */
export function ProductDetails() {
  const { selected, siblings, categories, close, step } = useMenu();
  const isDesktop = useIsDesktop();

  const backdropRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  /** Blocks overlapping open/close animations. */
  const busy = useRef(false);
  /** Running prev/next timeline, so a fast second press can interrupt it. */
  const stepTimeline = useRef<gsap.core.Timeline | null>(null);
  /** True while a prev/next swap is animating, so the open timeline stands down. */
  const stepping = useRef(false);
  /** Last product shown, so focus returns to the right card on close. */
  const lastOpenId = useRef<number | null>(null);

  const requestClose = useCallback(() => {
    if (!selected || busy.current) return;
    busy.current = true;

    // Closing mid-step: drop the step timeline and clear the flags it owns so
    // the next open still gets its full entrance.
    if (stepTimeline.current) {
      stepTimeline.current.kill();
      stepTimeline.current = null;
    }
    stepping.current = false;

    const reduced = prefersReducedMotion();

    const finish = () => {
      busy.current = false;
      close();
    };

    const timeline = gsap.timeline({ onComplete: finish });
    timeline.to(
      backdropRef.current,
      { opacity: 0, duration: reduced ? 0.12 : 0.4, ease: "power2.in" },
      0,
    );

    if (reduced) {
      timeline.to(panelRef.current, { opacity: 0, duration: 0.12 }, 0);
      return;
    }

    if (isDesktop) {
      const flip = flipFrom(selected.id, imageRef.current);
      if (flip) {
        timeline.to(
          imageRef.current,
          { ...flip, duration: 0.5, ease: "power3.inOut" },
          0,
        );
      }
      timeline.to(
        panelRef.current,
        { opacity: 0, duration: 0.32, ease: "power2.in" },
        0.1,
      );
    } else {
      timeline.to(
        panelRef.current,
        { yPercent: 100, duration: 0.45, ease: "power3.in" },
        0,
      );
    }
  }, [close, isDesktop, selected]);

  /**
   * Product-to-product move with spatial continuity: the open product leaves
   * against the travel direction, the incoming one arrives from the direction
   * you asked for, and the prev/next previews resolve last so the sequence
   * reads as movement rather than a state swap.
   */
  const navigate = useCallback(
    (delta: 1 | -1) => {
      if (!siblings || busy.current) return;
      const main = [imageRef.current, contentRef.current].filter(Boolean);
      const navigator = dialogRef.current?.querySelector("[data-navigator]");

      if (prefersReducedMotion()) {
        step(delta);
        return;
      }

      // A second press should not be swallowed: drop the in-flight timeline and
      // reset what it was mid-way through animating, then start fresh.
      if (stepTimeline.current) {
        stepTimeline.current.kill();
        stepTimeline.current = null;
        gsap.set(main, { clearProps: "x,opacity" });
        if (navigator) gsap.set(navigator, { clearProps: "y,opacity" });
      }

      stepping.current = true;
      const timeline = gsap.timeline({
        onComplete: () => {
          stepTimeline.current = null;
          stepping.current = false;
        },
      });
      stepTimeline.current = timeline;

      timeline.to(
        main,
        { x: delta * -30, opacity: 0, duration: 0.26, ease: "power2.in" },
        0,
      );
      if (navigator) {
        timeline.to(
          navigator,
          { opacity: 0, duration: 0.18, ease: "power2.in" },
          0.04,
        );
      }

      timeline.add(() => step(delta), 0.28);

      // `immediateRender: false` is essential: without it GSAP writes the
      // incoming "from" state at creation time, which would wipe out the
      // exit animation above and jump the panel sideways on click.
      timeline.fromTo(
        main,
        { x: delta * 30, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          duration: 0.52,
          stagger: 0.07,
          ease: EASE,
          immediateRender: false,
        },
        0.3,
      );
      if (navigator) {
        timeline.fromTo(
          navigator,
          { opacity: 0, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: 0.38,
            ease: EASE,
            immediateRender: false,
          },
          0.56,
        );
      }
    },
    [siblings, step],
  );

  // Keyboard + background handling. Keyed on open/closed only, so stepping
  // through products never re-runs it.
  const handlers = useRef({ requestClose, navigate });
  const isOpen = selected !== null;

  useEffect(() => {
    handlers.current = { requestClose, navigate };
  }, [requestClose, navigate]);

  useEffect(() => {
    if (selected) lastOpenId.current = selected.id;
  }, [selected]);

  useEffect(() => {
    if (!isOpen) return;

    const page = document.getElementById("nash-page");
    const bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    page?.setAttribute("inert", "");
    dialogRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handlers.current.requestClose();
      } else if (event.key === "ArrowRight") {
        handlers.current.navigate(1);
      } else if (event.key === "ArrowLeft") {
        handlers.current.navigate(-1);
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = bodyOverflow;
      page?.removeAttribute("inert");

      const id = lastOpenId.current;
      if (id) {
        document
          .querySelector<HTMLElement>(`[data-product-id="${id}"] button`)
          ?.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  // Open choreography.
  useGSAP(
    () => {
      if (!selected || stepping.current) return;
      const reduced = prefersReducedMotion();
      const timeline = gsap.timeline();

      timeline.fromTo(
        backdropRef.current,
        { opacity: 0 },
        { opacity: 1, duration: reduced ? 0.15 : 0.5, ease: "power2.out" },
        0,
      );

      if (reduced) {
        // No entrance for the panel itself — it is simply there.
        gsap.set(panelRef.current, { opacity: 1, clearProps: "transform" });
        return;
      }

      if (isDesktop) {
        timeline.fromTo(
          panelRef.current,
          { opacity: 0, y: 16, scale: 0.985 },
          { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: EASE },
          0.04,
        );
        const flip = flipFrom(selected.id, imageRef.current);
        if (flip) {
          timeline.from(
            imageRef.current,
            { ...flip, duration: 0.78, ease: "power3.inOut" },
            0.04,
          );
        }
      } else {
        timeline.fromTo(
          panelRef.current,
          { yPercent: 100 },
          { yPercent: 0, duration: 0.62, ease: "power3.out" },
          0,
        );
        timeline.from(
          imageRef.current,
          { scale: 1.08, opacity: 0.5, duration: 0.9, ease: EASE },
          0.08,
        );
      }

      const staggered = dialogRef.current?.querySelectorAll("[data-stagger]");
      if (staggered?.length) {
        timeline.from(
          staggered,
          { y: 16, opacity: 0, duration: 0.55, stagger: 0.06, ease: EASE },
          isDesktop ? 0.18 : 0.26,
        );
      }
    },
    { dependencies: [selected?.id ?? null, isDesktop] },
  );

  // Touch gestures: swipe sideways to browse, pull the photo down to close.
  useGSAP(
    () => {
      if (!selected || isDesktop) return;
      const swipe = Observer.create({
        target: panelRef.current,
        type: "touch,pointer",
        lockAxis: true,
        dragMinimum: 24,
        tolerance: 40,
        allowClicks: true,
        onLeft: () => handlers.current.navigate(1),
        onRight: () => handlers.current.navigate(-1),
      });
      const pull = Observer.create({
        target: imageRef.current,
        type: "touch,pointer",
        lockAxis: true,
        dragMinimum: 40,
        tolerance: 60,
        allowClicks: true,
        onDown: () => handlers.current.requestClose(),
      });
      return () => {
        swipe.kill();
        pull.kill();
      };
    },
    { dependencies: [selected?.id ?? null, isDesktop] },
  );

  // `selected` can only be set by a click, so this branch never runs during
  // SSR and `document` is always available here.
  if (!selected) return null;

  const category = categories.find((item) => item.id === selected.categoryId);
  const shared = {
    product: selected,
    category,
    position: siblings
      ? { index: siblings.index, total: siblings.total }
      : { index: 0, total: 1 },
    prev: siblings?.prev,
    next: siblings?.next,
    titleId: TITLE_ID,
    onStep: navigate,
    onClose: requestClose,
    panelRef,
    imageRef,
    contentRef,
  };

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={TITLE_ID}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-end justify-center outline-none lg:items-center lg:p-8"
    >
      <div
        ref={backdropRef}
        onPointerDown={requestClose}
        className="absolute inset-0 bg-cream-veil/80 backdrop-blur-[3px]"
      />
      <div className="relative z-10 flex w-full justify-center lg:px-6">
        {isDesktop ? (
          <ProductDetailsDesktop {...shared} />
        ) : (
          <ProductDetailsMobile {...shared} />
        )}
      </div>
    </div>,
    document.body,
  );
}
