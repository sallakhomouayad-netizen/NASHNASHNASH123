"use client";

import Image, { type ImageLoaderProps } from "next/image";
import { useState, type ReactNode } from "react";
import {
  categoryArtworkAssets,
  resolveKnownCategoryArtwork,
  type KnownCategoryArtworkName,
} from "@/features/public-menu/presentation/category-artwork";
import { isAbsoluteHttpUrl } from "@/lib/api/adapters/parse";

function passthroughImageLoader({ src }: ImageLoaderProps): string {
  return src;
}

const temporaryArtwork: Partial<Record<KnownCategoryArtworkName, ReactNode>> = {
  "ice-tea": (
    <>
      <path d="M16.5 13.5h15l-2.3 21.2a2 2 0 0 1-2 1.8h-6.4a2 2 0 0 1-2-1.8L16.5 13.5Z" />
      <path d="M17.4 21.5h13.2" />
      <path d="M28.5 9.5 26.4 21" />
      <path d="M21 25.5h2.5" />
      <path d="M26 29h2" />
    </>
  ),
  bread: (
    <>
      <path d="M9.5 29c0-8.2 6.5-13.5 14.5-13.5S38.5 20.8 38.5 29c0 2-1.6 3.5-3.6 3.5H13.1c-2 0-3.6-1.5-3.6-3.5Z" />
      <path d="M18.5 20.5c-1.4 3.2-1.6 6.7-.6 10" />
      <path d="M24 19.5v11" />
      <path d="M29.5 20.5c1.4 3.2 1.6 6.7.6 10" />
    </>
  ),
  donut: (
    <>
      <circle cx="24" cy="24" r="12.5" />
      <circle cx="24" cy="24" r="4.6" />
      <path d="M13.2 18.2c2.4 2.4 4.5 2 6.4.2s4-2.2 6 0 4.2 2.2 6.2.2 3.6-2.2 3-.4" />
    </>
  ),
  coffee: (
    <>
      <path d="M12.5 18.5h18.2v6.9a8 8 0 0 1-8 8h-2.2a8 8 0 0 1-8-8v-6.9Z" />
      <path d="M30.7 20.8h2.6a3.4 3.4 0 0 1 0 6.8h-2.6" />
      <path d="M14.5 36.5h14.2" />
      <path d="M19.6 11.8c-1.1 1.7-1.1 3.3 0 5" />
      <path d="M24.6 10.5c-1.1 1.8-1.1 3.5 0 5.2" />
    </>
  ),
};

function LocalCategoryArtwork({ name }: { name: KnownCategoryArtworkName }) {
  const { src, scale = 1 } = categoryArtworkAssets[name];
  const style = scale === 1 ? undefined : { transform: `scale(${scale})` };

  if (src) {
    return (
      <Image
        src={src}
        alt=""
        aria-hidden="true"
        width={96}
        height={96}
        unoptimized
        draggable={false}
        className="size-full object-contain"
        style={style}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="size-full text-olive"
      style={style}
    >
      {temporaryArtwork[name]}
    </svg>
  );
}

function CategoryFallback({ name }: { name: string }) {
  const knownArtwork = resolveKnownCategoryArtwork(name);
  if (knownArtwork !== null) {
    return <LocalCategoryArtwork name={knownArtwork} />;
  }

  return (
    <span
      data-generic-category-artwork
      aria-hidden="true"
      className="grid size-full place-items-center rounded-full bg-cream-deep/65"
    >
      <Image
        src="/brand/nash-logo.png"
        alt=""
        width={96}
        height={45}
        unoptimized
        draggable={false}
        className="h-auto w-[78%] opacity-65"
      />
    </span>
  );
}

/**
 * Priority: validated backend media, exact known-name local NASH art, generic
 * NASH fallback. Category name matching is visual only and never identity.
 */
export function CategoryIcon({
  name,
  image,
}: {
  readonly name: string;
  readonly image: string | null;
}) {
  const safeRemote = image !== null && isAbsoluteHttpUrl(image) ? image : null;
  const [failedImage, setFailedImage] = useState<string | null>(null);

  return (
    <span className="relative block size-full">
      {safeRemote !== null && failedImage !== safeRemote ? (
        <Image
          src={safeRemote}
          alt=""
          aria-hidden="true"
          fill
          sizes="96px"
          loader={passthroughImageLoader}
          unoptimized
          onError={() => setFailedImage(safeRemote)}
          className="object-contain"
        />
      ) : (
        <CategoryFallback name={name} />
      )}
    </span>
  );
}
