// No "use client" directive: this module is a hook, only ever imported by the
// client intro component, and `@/lib/gsap` already marks the boundary. Keeping
// it off the client entry list also keeps its ref-object argument out of the
// serializable-props check Next applies to client entry files.

import { useCallback, useRef, type RefObject } from "react";
import { EASE, EASE_INOUT, gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";

/**
 * While this attribute is on <html>, the real header mark and the header's
 * secondary items are laid out (and therefore measurable) but invisible. That
 * is what lets the flying copy hand over without a duplicate-logo moment and
 * without the header ever shifting.
 */
const ACTIVE_ATTR = "data-nash-intro-active";

const HEADER_LOGO = "[data-nash-header-logo]";
const HEADER_ITEM = "[data-nash-header-item]";
const HEADER_DIVIDER = "[data-nash-header-divider]";
const SUPPORTING = "[data-nash-supporting]";

/**
 * One timeline, one clock. Every phase below is a position on it, so the rise,
 * the sweep, the flight and the curtain are causally connected rather than
 * chained through stray timeouts. Total ~3.2s, measured at 3.14s from the
 * mark's first movement to the overlay leaving the document.
 *
 * The curtain AND the mark are already painted by the server, the mark posed
 * below its final centre (see `[data-nash-intro-logo]` in globals.css). t=0
 * here is hydration, not first paint — so the timeline opens by lifting a mark
 * the viewer is already looking at, with no delay that would read as a stall.
 *
 *   0.00  NASH rises from below its final centre — the signature entrance
 *   0.55  EST. 2018 / ARTISANAL BAKERY fade up around it
 *   0.82  NASH arrives and settles
 *   1.05  the light sweep travels left to right INSIDE the letterforms
 *   1.98  supporting copy leaves, so what remains is the header's own mark
 *   2.00  sweep out
 *   2.12  handoff — NASH flies and shrinks onto the real header target
 *   2.25  the curtain starts lifting away behind it
 *   2.69  mark, divider and nav are painted back in — still under the curtain
 *   2.84  NASH lands, exactly on top of the real header mark
 *   ~2.9  the curtain's edge wipes the ivory copy off the ink one underneath
 *   3.05  curtain gone; the gutter takes the page's cream
 *   3.17  scroll released, focus restored, overlay unmounted
 */
const T = {
  riseAt: 0,
  riseDuration: 0.82,
  supportingAt: 0.55,
  supportingDuration: 0.45,
  sweepAt: 1.05,
  sweepDuration: 0.95,
  supportingOutAt: 1.98,
  supportingOutDuration: 0.32,
  chromeOutAt: 2.05,
  handoffAt: 2.12,
  handoffDuration: 0.72,
  curtainAt: 2.25,
  curtainDuration: 0.8,
  /** Under the curtain when it starts, emerging from it as the edge passes. */
  headerRevealAt: 2.69,
  headerRevealDuration: 0.36,
  headerRevealStagger: 0.03,
  skipDuration: 0.28,
} as const;

/** The sweep band is 55% of the mark's width; this clears it on both sides. */
const SWEEP_FROM = -180;
const SWEEP_TO = 280;

export type NashIntroRefs = {
  root: RefObject<HTMLDivElement | null>;
  curtain: RefObject<HTMLDivElement | null>;
  markLayer: RefObject<HTMLDivElement | null>;
  wordmark: RefObject<HTMLSpanElement | null>;
  sweep: RefObject<HTMLSpanElement | null>;
  chrome: RefObject<HTMLDivElement | null>;
  skip: RefObject<HTMLButtonElement | null>;
};

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Drives the whole intro: scroll lock, the GSAP choreography, the shared-element
 * logo handoff, Skip / Escape, and the guarantee that the page is always left
 * usable — released scroll, visible header mark, no leftover transforms — no
 * matter how the intro ends.
 *
 * Returns `finish`, the single exit door used by the Skip control, Escape, and
 * a mid-intro resize.
 */
export function useNashIntroTimeline({
  refs,
  onFinished,
}: {
  refs: NashIntroRefs;
  onFinished: () => void;
}) {
  const finishRef = useRef<(() => void) | null>(null);

  useGSAP(() => {
    const root = refs.root.current;
    const curtain = refs.curtain.current;
    const wordmark = refs.wordmark.current;
    if (!root || !curtain || !wordmark) return;

    const html = document.documentElement;
    const body = document.body;
    const page = document.getElementById("nash-page");
    const headerLogo = document.querySelector<HTMLElement>(HEADER_LOGO);
    const headerItems = gsap.utils.toArray<HTMLElement>(HEADER_ITEM);
    const divider = document.querySelector<HTMLElement>(HEADER_DIVIDER);
    const supporting = gsap.utils.toArray<HTMLElement>(root.querySelectorAll(SUPPORTING));

    // Reduced motion: CSS already hid the overlay at first paint, so there is
    // nothing to animate or unwind — release the page and drop the layer.
    if (prefersReducedMotion()) {
      onFinished();
      return;
    }

    html.setAttribute(ACTIVE_ATTR, "");

    // The canvas — and with it the reserved scrollbar gutter the overlay cannot
    // reach — is dark for the run and is handed back to cream with the curtain.
    // The destination is read from the token rather than written twice.
    const cream = getComputedStyle(html).getPropertyValue("--color-cream").trim();

    // A previous run left cream inline, which would outrank the stylesheet's
    // intro colour and show a cream gutter beside a dark curtain. Clearing it
    // here is safe because this hook runs in a layout effect: the reset lands
    // before the browser paints the newly mounted overlay, so a replay never
    // flashes. It is deliberately not done on the way out — clearing while the
    // overlay is still mounted would let the dark rule match again for a frame.
    gsap.set(html, { clearProps: "backgroundColor" });

    const previousOverflow = body.style.overflow;
    body.style.overflow = "hidden";
    page?.setAttribute("inert", "");

    // The overlay is modal, so focus moves into it — and has to come back. On a
    // normal load nothing held focus and this is <body>, which is exactly where
    // focus should end up; on a replay it is the header mark the visitor just
    // activated, so the keyboard lands back on the control they used.
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    refs.skip.current?.focus({ preventScroll: true });

    let released = false;
    /**
     * The only way out. Idempotent, and called from the timeline's end, from
     * `finish`, and from cleanup — so an interrupted animation can never leave
     * `overflow: hidden`, an inert page, or a hidden header logo behind.
     */
    const release = () => {
      if (released) return;
      released = true;
      // Order matters: the attribute goes first, so clearing the inline paint
      // below can never leave the header hidden for a frame.
      html.removeAttribute(ACTIVE_ATTR);
      gsap.set([headerLogo, ...headerItems, divider], { clearProps: "opacity,transform" });
      gsap.set([curtain, refs.markLayer.current], { clearProps: "willChange" });
      body.style.overflow = previousOverflow;
      page?.removeAttribute("inert");
      // After `inert` is lifted, or the element would refuse the focus.
      if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
      // The page was laid out under a locked body; re-measure the category and
      // card triggers against the real scroll height.
      ScrollTrigger.refresh();
    };

    /**
     * The rise pose, adopted rather than restated.
     *
     * CSS owns the opening keyframe — it has to, because the server paints it
     * before any script runs, and it is expressed in viewport units so the
     * entrance keeps its proportions from a phone to a 1920 desktop. Reading it
     * back off the computed transform means GSAP starts from exactly what is on
     * screen, with no second copy of those numbers to drift out of sync.
     */
    const pose = {
      y: gsap.getProperty(wordmark, "y") as number,
      scale: gsap.getProperty(wordmark, "scaleX") as number,
      opacity: gsap.getProperty(wordmark, "opacity") as number,
    };

    /**
     * Shared-element geometry, read from the DOM once — never per frame.
     *
     * The rise has settled by the time the flight runs, so the box's transform
     * is identity and its rect *is* its layout rect. With `transformOrigin` at
     * the top-left corner, translating by the corner delta and scaling by the
     * width ratio puts the copy exactly over the header mark. Both boxes carry
     * the NASH band's aspect ratio, so one scale number is right on both axes.
     */
    let geometry: { x: number; y: number; scale: number } | null = null;
    const flight = () => {
      if (geometry) return geometry;
      const from = wordmark.getBoundingClientRect();
      const to = headerLogo?.getBoundingClientRect();
      geometry =
        to && from.width && to.width
          ? { x: to.left - from.left, y: to.top - from.top, scale: to.width / from.width }
          : // No measurable target: stay put rather than fly somewhere wrong.
            { x: 0, y: 0, scale: 1 };
      return geometry;
    };

    const timeline = gsap.timeline({
      paused: true,
      defaults: { ease: EASE },
      onComplete: () => {
        release();
        onFinished();
      },
    });

    /**
     * The colour handoff, and why it needs no timing at all.
     *
     * Ivory NASH reads on the dark curtain; ink NASH reads on the cream page.
     * Neither reads on the other, so a timed swap would always risk a frame
     * with half the mark against the wrong ground.
     *
     * Instead both marks are on screen together from the moment the flight
     * lands, in exactly the same place: the real ink one on the page, the ivory
     * copy inside the curtain. The curtain clips the copy, so wherever the
     * curtain still covers you see ivory and wherever it has passed you see
     * ink — one complete NASH on every frame, and the colour change is the
     * curtain's own edge travelling across it. Nothing to synchronise, and
     * nothing that can drift on a slow frame.
     *
     * So the header simply stops being suppressed at a point where the curtain
     * still covers it completely — the real mark, the divider and the nav all
     * come back under cover, and the curtain's edge is what puts them on
     * screen. That also lets the divider draw itself in and the nav settle
     * while they are being revealed, rather than after.
     *
     * They are un-hidden with inline styles rather than by dropping
     * `ACTIVE_ATTR`. The attribute lives on <html>, so removing it invalidates
     * style for the whole document — a 149ms recalc, measured, landing in the
     * middle of the flight. The attribute therefore stays until the very end,
     * when nothing is moving any more.
     */
    const revealHeader = () => {
      gsap.set(headerLogo, { opacity: 1 });
    };

    /** The copy has been fully wiped away by now; drop it and stand down. */
    const dropCopy = () => {
      gsap.set(wordmark, { autoAlpha: 0 });
      gsap.set(root, { pointerEvents: "none" });
      // The gutter's turn. One repaint of a 15px strip, on the frame the last
      // of the dark leaves the screen — rather than the full-viewport canvas
      // repaint per frame that tweening this colour used to cost.
      gsap.set(html, { backgroundColor: cream });
    };

    const curtainEnd = T.curtainAt + T.curtainDuration;

    timeline
      // ---- The signature entrance. NASH rises from below its final centre and
      // arrives with weight: one long decelerating move, no bounce, no flip.
      // The `.set` re-states the pose CSS already painted, so it is a no-op
      // visually and purely hands the transform to GSAP.
      // Promotion is requested here, not at the lift: creating a composited
      // layer costs a frame, and the calm opening has one to spare where the
      // flight does not.
      .set([curtain, refs.markLayer.current], { willChange: "transform" })
      .set(wordmark, { ...pose, transformOrigin: "50% 50%" })
      .to(wordmark, { y: 0, scale: 1, opacity: 1, duration: T.riseDuration }, T.riseAt)

      // ---- The lockup completes around the arriving mark.
      .fromTo(
        supporting,
        { opacity: 0, y: 6 },
        { opacity: 1, y: 0, duration: T.supportingDuration, stagger: 0.08 },
        T.supportingAt,
      )

      // ---- The signature light. A single pass, left to right, clipped to the
      // letterforms by the mark's own mask — transform only, so the whole effect
      // is one composited element travelling behind NASH.
      .fromTo(
        refs.sweep.current,
        { xPercent: SWEEP_FROM },
        { xPercent: SWEEP_TO, duration: T.sweepDuration, ease: EASE_INOUT },
        T.sweepAt,
      )

      // ---- The supporting copy leaves first, so what flies is already exactly
      // what the header shows.
      .to(
        supporting,
        { opacity: 0, y: -4, duration: T.supportingOutDuration, stagger: 0.06 },
        T.supportingOutAt,
      )
      .to(refs.chrome.current, { opacity: 0, duration: 0.35 }, T.chromeOutAt)

      // ---- Handoff. The origin switch is free here: the transform is identity,
      // so nothing moves, and the tween's end values resolve on its first frame.
      .set(wordmark, { transformOrigin: "0% 0%" }, T.handoffAt)
      .to(
        wordmark,
        {
          x: () => flight().x,
          y: () => flight().y,
          scale: () => flight().scale,
          duration: T.handoffDuration,
        },
        T.handoffAt,
      )

      // ---- Reveal. The curtain lifts *behind* the travelling mark, so the menu
      // opens around the logo instead of the logo waiting for a wipe to end.
      //
      // Both moving layers are promoted (see the opening `.set`). The curtain is
      // a full-viewport gradient and the mark layer is clipped by it, so without
      // promotion this stretch re-rasterises and drops frames; with it, two
      // ready-made layers simply slide past each other.
      .to(curtain, { yPercent: -100, duration: T.curtainDuration, ease: EASE_INOUT }, T.curtainAt)
      // The mark layer rides the curtain in reverse. Same ease, same duration,
      // same position on the clock, opposite distance — so the two cancel to
      // the pixel on every frame and the mark simply does not move, while the
      // curtain's edge sweeps up across it.
      .to(
        refs.markLayer.current,
        {
          y: () => curtain.offsetHeight,
          duration: T.curtainDuration,
          ease: EASE_INOUT,
        },
        T.curtainAt,
      )
      .call(revealHeader, undefined, T.headerRevealAt)
      // Both carry their own inline opacity so they are visible while
      // `ACTIVE_ATTR` is still suppressing them; `release` clears the inline
      // paint once the attribute is gone.
      .fromTo(
        divider,
        { opacity: 0, scaleX: 0 },
        {
          opacity: 1,
          scaleX: 1,
          transformOrigin: "0% 50%",
          duration: T.headerRevealDuration,
        },
        T.headerRevealAt,
      )
      .fromTo(
        headerItems,
        { opacity: 0, y: -6 },
        {
          opacity: 1,
          y: 0,
          duration: T.headerRevealDuration,
          stagger: T.headerRevealStagger,
        },
        T.headerRevealAt,
      )
      .call(dropCopy, undefined, curtainEnd);

    /**
     * Start the clock on a frame that actually arrived on time.
     *
     * GSAP advances by wall-clock, so starting while hydration still has the
     * main thread means the first *painted* frame is already deep in the rise
     * and the mark jumps off the CSS pose. Waiting for one frame delivered
     * inside a normal budget makes the rise's opening step a real frame (~16ms)
     * rather than the browser's backlog. Bounded, so a genuinely slow device
     * starts anyway instead of stalling on the pose.
     */
    let startFrame: number | null = null;
    let lastFrameAt = performance.now();
    let waited = 0;
    const startWhenSmooth = () => {
      const now = performance.now();
      const delta = now - lastFrameAt;
      lastFrameAt = now;
      if (delta <= 34 || waited >= 6) {
        startFrame = null;
        timeline.play(0);
        return;
      }
      waited += 1;
      startFrame = requestAnimationFrame(startWhenSmooth);
    };
    startFrame = requestAnimationFrame(startWhenSmooth);

    const cancelStart = () => {
      if (startFrame !== null) {
        cancelAnimationFrame(startFrame);
        startFrame = null;
      }
    };

    let finishing = false;
    /**
     * Skip / Escape / resize. Hands the mark over immediately and crossfades the
     * whole layer out, so the exit is short and never leaves a stuck overlay.
     */
    const finish = () => {
      if (finishing || released) return;
      finishing = true;
      cancelStart();
      timeline.kill();
      gsap.set(root, { pointerEvents: "none" });

      // The copy leaves *before* the real mark is un-hidden, so even an exit
      // taken mid-flight never puts two Nash marks on screen at once.
      gsap.to(wordmark, {
        autoAlpha: 0,
        duration: T.skipDuration * 0.45,
        ease: EASE,
        onComplete: () => {
          html.removeAttribute(ACTIVE_ATTR);
          gsap.set([headerLogo, ...headerItems, divider], { clearProps: "all" });
        },
      });
      gsap.to(root, {
        opacity: 0,
        duration: T.skipDuration,
        ease: EASE,
        onComplete: () => {
          release();
          onFinished();
        },
      });
    };
    finishRef.current = finish;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    // A width change invalidates the measured target mid-flight. Rather than
    // chase it, hand over immediately — height-only changes (mobile URL bars)
    // are ignored so a browser-chrome nudge never cuts the intro short.
    const startWidth = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth !== startWidth) finish();
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelStart();
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      finishRef.current = null;
      release();
    };
  });

  return { finish: useCallback(() => finishRef.current?.(), []) };
}
