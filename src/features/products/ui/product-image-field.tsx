"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { PRODUCT_IMAGE_ACCEPT, validateProductImageCandidate } from "../model/product-image";
import { mapProductImageUploadError } from "../model/product-errors";
import { ProductImage } from "./product-image";

interface ProductImageFieldProps {
  readonly productName: string;
  /** The image currently stored on the Product, if any. */
  readonly currentImageUrl: string | null;
  /** A newly uploaded absolute URL awaiting save. */
  readonly uploadedImageUrl: string | null;
  readonly disabled: boolean;
  readonly error?: string;
  readonly upload: (file: File, signal: AbortSignal) => Promise<{ readonly url: string }>;
  readonly onUploaded: (url: string) => void;
  readonly onRevert: () => void;
}

/**
 * Product images support **replace only**.
 *
 * `UpdateProductDto.image` is a non-nullable string documented as "Omit to
 * preserve the current image", and `CreateProductDto` requires `image`. There is
 * no removal semantics in the contract, so no Remove control is offered — unlike
 * Category images, where `image` is `nullable` and `null` genuinely removes it.
 */
export function ProductImageField({
  productName,
  currentImageUrl,
  uploadedImageUrl,
  disabled,
  error,
  upload,
  onUploaded,
  onRevert,
}: ProductImageFieldProps) {
  const [uploadPending, setUploadPending] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => controllerRef.current?.abort();
  }, []);

  const previewUrl = uploadedImageUrl ?? currentImageUrl;
  const busy = disabled || uploadPending;

  async function handleSelection(file: File | undefined) {
    if (!file || uploadPending) {
      return;
    }

    const validationError = validateProductImageCandidate(file);
    if (validationError) {
      setUploadError(validationError);
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setUploadError(null);
    setUploadPending(true);

    try {
      const uploaded = await upload(file, controller.signal);
      // The absolute `url` from the response is used verbatim. The relative
      // `path` is never sent, and the URL is never reconstructed by hand.
      onUploaded(uploaded.url);
    } catch (caught) {
      if (!controller.signal.aborted) {
        setUploadError(mapProductImageUploadError(caught));
      }
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setUploadPending(false);
      }
    }
  }

  return (
    <>
      <ProductImage src={previewUrl} name={productName} variant="preview" />

      <div className="nash-image-actions">
        <label
          className="nash-button nash-button--secondary nash-button--sm nash-file-button"
          data-disabled={busy ? "true" : undefined}
        >
          <span>
            {uploadPending ? "Uploading..." : previewUrl ? "Replace Image" : "Choose Image"}
          </span>
          <input
            type="file"
            accept={PRODUCT_IMAGE_ACCEPT}
            disabled={busy}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              // Reset so re-selecting the same file fires a change event again.
              event.currentTarget.value = "";
              void handleSelection(file);
            }}
          />
        </label>

        {uploadedImageUrl ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => {
              setUploadError(null);
              onRevert();
            }}
          >
            {currentImageUrl ? "Keep Current Image" : "Clear Image"}
          </Button>
        ) : null}
      </div>

      <p className="nash-field-help">
        JPEG, PNG, or WEBP, smaller than 15 MB. Every product must have an image, so
        it can be replaced but not removed.
      </p>

      {uploadedImageUrl ? (
        <p className="nash-field-help" role="status">
          Image uploaded. Save the product to apply it.
        </p>
      ) : null}

      {uploadError ? (
        <p className="nash-field-error" role="alert">
          {uploadError}
        </p>
      ) : null}

      {error ? (
        <p className="nash-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
