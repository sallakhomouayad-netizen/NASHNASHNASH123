"use client";

import Image from "next/image";
import { useState } from "react";

interface CategoryImageProps {
  readonly src: string | null;
  readonly name: string;
  readonly variant?: "thumbnail" | "preview";
}

export function CategoryImage({ src, name, variant = "thumbnail" }: CategoryImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = src !== null && failedSrc === src;

  const className = `nash-category-image nash-category-image--${variant}`;
  if (!src || failed) {
    return (
      <div className={`${className} nash-category-image--fallback`} aria-label={`${name} category image unavailable`}>
        <span aria-hidden="true">N</span>
      </div>
    );
  }

  if (variant === "preview") {
    return (
      <div className={className}>
        <Image
          src={src}
          alt={`${name} category`}
          fill
          sizes="(max-width: 56rem) 100vw, 20rem"
          unoptimized
          loader={passthroughImageLoader}
          onError={() => setFailedSrc(src)}
        />
      </div>
    );
  }

  return (
    <div className={className}>
      <Image
        src={src}
        alt={`${name} category`}
        width={48}
        height={48}
        unoptimized
        loader={passthroughImageLoader}
        onError={() => setFailedSrc(src)}
      />
    </div>
  );
}

function passthroughImageLoader({ src }: { readonly src: string }): string {
  return src;
}
