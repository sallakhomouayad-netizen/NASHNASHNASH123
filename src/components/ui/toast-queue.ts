/**
 * Queue rules for the notification system, kept separate from the component so
 * they can be reasoned about and tested without a DOM.
 */

export type ToastTone = "success" | "error" | "warning" | "info";

/**
 * Errors linger, because they usually need reading. Successes confirm something
 * the admin just did, so they clear quickly.
 */
export const TOAST_DURATION_MS: Readonly<Record<ToastTone, number>> = {
  success: 4000,
  info: 4000,
  warning: 5500,
  error: 7000,
};

/** Notifications must never fill the viewport. */
export const MAX_VISIBLE_TOASTS = 3;

export function resolveToastDuration(tone: ToastTone, override?: number): number {
  if (override === undefined) {
    return TOAST_DURATION_MS[tone];
  }
  if (!Number.isFinite(override) || override < 0) {
    throw new TypeError("Toast duration must be a non-negative finite number.");
  }
  // Zero is meaningful: it pins a notification until it is dismissed by hand.
  return override;
}

export interface ToastQueueUpdate<T> {
  /** What should now be on screen, oldest first. */
  readonly visible: readonly T[];
  /** Entries pushed out by the cap, whose timers the caller must clear. */
  readonly evicted: readonly T[];
}

/**
 * Appends one entry and enforces the cap by dropping the OLDEST entries, so the
 * notification the admin just triggered is always the one they can see.
 */
export function appendToast<T>(
  current: readonly T[],
  next: T,
  max: number = MAX_VISIBLE_TOASTS,
): ToastQueueUpdate<T> {
  if (!Number.isInteger(max) || max < 1) {
    throw new TypeError("Toast cap must be a positive integer.");
  }

  const combined = [...current, next];
  const overflowCount = Math.max(0, combined.length - max);

  return {
    visible: combined.slice(overflowCount),
    evicted: combined.slice(0, overflowCount),
  };
}

export function removeToast<T extends { readonly id: string }>(
  current: readonly T[],
  id: string,
): readonly T[] {
  return current.filter((toast) => toast.id !== id);
}
