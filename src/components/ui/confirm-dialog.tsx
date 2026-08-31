"use client";

import { useEffect, useId, useRef, type SyntheticEvent } from "react";
import { Button, type ButtonVariant } from "./button";

interface ConfirmDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly confirmVariant?: ButtonVariant;
  readonly pending?: boolean;
  readonly errorMessage?: string;
  readonly onOpenChange: (open: boolean) => void;
  readonly onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmVariant = "danger",
  pending = false,
  errorMessage,
  onOpenChange,
  onConfirm,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const id = useId();
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      dialog.querySelector<HTMLButtonElement>("[data-dialog-initial-focus]")?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  /**
   * A native modal blocks pointer and keyboard interaction with the page behind
   * it, but the browser will still scroll that page. Locking the root while the
   * dialog is open keeps the background visibly inert. `scrollbar-gutter` is
   * reserved so removing the scrollbar does not shift the layout underneath.
   */
  useEffect(() => {
    if (!open) {
      return;
    }

    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    const previousGutter = root.style.scrollbarGutter;
    root.style.overflow = "hidden";
    root.style.scrollbarGutter = "stable";

    return () => {
      root.style.overflow = previousOverflow;
      root.style.scrollbarGutter = previousGutter;
    };
  }, [open]);

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    if (pending) {
      event.preventDefault();
      return;
    }
    onOpenChange(false);
  }

  function handleClose() {
    if (open) {
      onOpenChange(false);
    }
    queueMicrotask(() => returnFocusRef.current?.focus());
  }

  return (
    <dialog
      ref={dialogRef}
      className="nash-dialog"
      // `showModal()` already makes this modal to assistive technology; the
      // attribute is stated anyway so the intent is visible in the markup.
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={handleCancel}
      onClose={handleClose}
    >
      <div className="nash-dialog__content">
        <h2 id={titleId} className="nash-dialog__title">
          {title}
        </h2>
        <p id={descriptionId} className="nash-dialog__description">
          {description}
        </p>
        {errorMessage ? (
          <p className="nash-inline-alert nash-inline-alert--danger" role="alert">
            {errorMessage}
          </p>
        ) : null}
        <div className="nash-dialog__actions">
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            data-dialog-initial-focus="true"
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={confirmVariant}
            disabled={pending}
            aria-busy={pending}
            onClick={() => void onConfirm()}
          >
            {pending ? "Working..." : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
