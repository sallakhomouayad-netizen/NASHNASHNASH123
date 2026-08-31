"use client";

import Image from "next/image";
import { useState } from "react";
import { isAbsoluteHttpUrl } from "@/lib/api/adapters/parse";

interface ProductImageProps {
  readonly src: string | null;
  readonly name: string;
  readonly variant?: "thumbnail" | "preview";
}

/**
 * Renders a Product image from a backend-managed absolute URL.
 *
 * The protocol is re-checked here even though the response adapter already
 * validated it, so nothing but `http:`/`https:` can ever reach `src` — a
 * `javascript:` or unexpected `data:` URL is treated as a missing image.
 */
export function ProductImage({ src, name, variant = "thumbnail" }: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const safeSrc = src !== null && isAbsoluteHttpUrl(src) ? src : null;
  const failed = safeSrc !== null && failedSrc === safeSrc;
  const className = `nash-product-image nash-product-image--${variant}`;

  if (safeSrc === null || failed) {
    return (
      <div
        className={`${className} nash-product-image--fallback`}
        role="img"
        aria-label={`No image available for ${name}`}
      >
        <span aria-hidden="true">N</span>
      </div>
    );
  }

  if (variant === "preview") {
    return (
      <div className={className}>
        <Image
          src={safeSrc}
          alt={`${name} product image`}
          fill
          sizes="(max-width: 56rem) 100vw, 22rem"
          unoptimized
          loader={passthroughImageLoader}
          onError={() => setFailedSrc(safeSrc)}
        />
      </div>
    );
  }

  return (
    <div className={className}>
      <Image
        src={safeSrc}
        // Decorative next to the product name in a table row.
        alt=""
        width={48}
        height={48}
        unoptimized
        loader={passthroughImageLoader}
        onError={() => setFailedSrc(safeSrc)}
      />
    </div>
  );
}

/**
 * Backend upload URLs must be used exactly as returned. The optimizer would
 * rewrite them, and the contract forbids modifying the managed URL.
 */
function passthroughImageLoader({ src }: { readonly src: string }): string {
  return src;
}
