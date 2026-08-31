"use client";

import Image, { type ImageLoaderProps } from "next/image";
import { useState } from "react";
import { isAbsoluteHttpUrl } from "@/lib/api/adapters/parse";

export function passthroughImageLoader({ src }: ImageLoaderProps): string {
  return src;
}

interface PublicProductImageProps {
  readonly src: string;
  readonly name: string;
  readonly alt: string;
  readonly sizes: string;
  readonly className?: string;
  readonly eager?: boolean;
}

/**
 * Stable Public Product media boundary. Backend URLs stay unchanged, no
 * environment-specific host is configured, and browser failures fall back to
 * reserved-size NASH artwork rather than a legacy placeholder Product.
 */
export function PublicProductImage({
  src,
  name,
  alt,
  sizes,
  className = "object-cover",
  eager = false,
}: PublicProductImageProps) {
  const safeRemote = isAbsoluteHttpUrl(src) ? src : null;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (safeRemote === null || failedSrc === safeRemote) {
    const informative = alt.length > 0;
    return (
      <span
        data-public-product-image-fallback
        role={informative ? "img" : undefined}
        aria-label={informative ? alt : undefined}
        aria-hidden={informative ? undefined : true}
        className="absolute inset-0 grid place-items-center bg-cream-deep"
      >
        <span className="nash-label max-w-[80%] rounded-full border border-olive/20 bg-cream-soft/75 px-3 py-2 text-center text-[0.62rem] text-olive">
          {name}
        </span>
      </span>
    );
  }

  return (
    <Image
      src={safeRemote}
      alt={alt}
      fill
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      loader={passthroughImageLoader}
      unoptimized
      onError={() => setFailedSrc(safeRemote)}
      className={className}
    />
  );
}
