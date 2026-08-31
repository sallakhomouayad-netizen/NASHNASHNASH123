"use client";

import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { Draggable } from "gsap/Draggable";
import { Observer } from "gsap/Observer";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * Single registration point for every GSAP plugin the menu uses. Importing
 * from here guarantees `registerPlugin` ran before any tween is created.
 *
 * InertiaPlugin is deliberately left out: the category rail snaps the active
 * item to centre on release, which reads calmer than free-flowing inertia and
 * keeps the client bundle smaller.
 */
gsap.registerPlugin(useGSAP, Draggable, Observer, ScrollToPlugin, ScrollTrigger);

gsap.defaults({ ease: "power3.out", duration: 0.6 });

/** Matches the `--ease-nash` CSS token so JS and CSS motion feel identical. */
export const EASE = "power3.out";
export const EASE_INOUT = "power2.inOut";

export { gsap, useGSAP, Draggable, Observer, ScrollTrigger };
