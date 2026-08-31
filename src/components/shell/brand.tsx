"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * The delivered brand asset. The directive named `nash-logo.svg`, but the only
 * logo in the repository is this PNG, so the real file is used rather than a
 * generated or traced substitute.
 */
const NASH_LOGO_SRC = "/brand/nash-logo.png";
const NASH_LOGO_INTRINSIC_WIDTH = 670;
const NASH_LOGO_INTRINSIC_HEIGHT = 315;

interface BrandProps {
  readonly compact?: boolean;
}

export function Brand({ compact = false }: BrandProps) {
  const [logoLoaded, setLogoLoaded] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const showFallback = !logoLoaded || logoFailed;

  return (
    <div className={compact ? "nash-brand nash-brand--compact" : "nash-brand"}>
      <Image
        src={NASH_LOGO_SRC}
        // Intrinsic dimensions match the asset exactly; CSS constrains height and
        // leaves width auto, so the logo is never stretched or distorted.
        width={NASH_LOGO_INTRINSIC_WIDTH}
        height={NASH_LOGO_INTRINSIC_HEIGHT}
        // The logo is the only visible brand identifier once it loads, so it
        // carries meaningful alternative text rather than being decorative.
        alt="NASH"
        priority
        aria-hidden={showFallback}
        className={showFallback ? "nash-brand__image nash-brand__image--pending" : "nash-brand__image"}
        onLoad={() => {
          setLogoLoaded(true);
          setLogoFailed(false);
        }}
        onError={() => {
          setLogoLoaded(false);
          setLogoFailed(true);
        }}
      />
      {showFallback ? <span className="nash-brand__fallback">NASH</span> : null}
    </div>
  );
}
