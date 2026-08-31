"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  appendToast,
  MAX_VISIBLE_TOASTS,
  removeToast,
  resolveToastDuration,
  type ToastTone,
} from "./toast-queue";

export type { ToastTone };

export interface ToastInput {
  readonly tone: ToastTone;
  /** Short outcome, e.g. "Product created". */
  readonly title: string;
  /** Optional second line with the useful detail. */
  readonly message?: string;
  /** Override the tone's default lifetime, in milliseconds. `0` never auto-dismisses. */
  readonly duration?: number;
}

interface Toast extends ToastInput {
  readonly id: string;
}

interface ToastContextValue {
  readonly notify: (input: ToastInput) => void;
  readonly dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { readonly children: ReactNode }) {
  const [toasts, setToasts] = useState<readonly Toast[]>([]);
  const timers = useRef(new Map<string, number>());
  const sequence = useRef(0);

  const clearTimer = useCallback((id: string) => {
    const handle = timers.current.get(id);
    if (handle !== undefined) {
      window.clearTimeout(handle);
      timers.current.delete(id);
    }
  }, []);

  const dismiss = useCallback(
    (id: string) => {
      clearTimer(id);
      setToasts((current) => removeToast(current, id));
    },
    [clearTimer],
  );

  const notify = useCallback(
    (input: ToastInput) => {
      sequence.current += 1;
      const id = `toast-${sequence.current}`;
      const toast: Toast = { ...input, id };

      setToasts((current) => {
        const { visible, evicted } = appendToast(current, toast, MAX_VISIBLE_TOASTS);
        for (const dropped of evicted) {
          clearTimer(dropped.id);
        }
        return visible;
      });

      const duration = resolveToastDuration(input.tone, input.duration);
      if (duration > 0) {
        timers.current.set(
          id,
          window.setTimeout(() => dismiss(id), duration),
        );
      }
    },
    [clearTimer, dismiss],
  );

  useEffect(() => {
    const handles = timers.current;
    return () => {
      for (const handle of handles.values()) {
        window.clearTimeout(handle);
      }
      handles.clear();
    };
  }, []);

  const value = useMemo(() => ({ notify, dismiss }), [dismiss, notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

/**
 * Confirms that a backend operation actually completed.
 *
 * This is deliberately separate from a form's own status line: the action bar
 * describes the state of the form in front of you, a toast confirms that the
 * server accepted the work. Never call this before a success response.
 */
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside a ToastProvider.");
  }
  return context;
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  readonly toasts: readonly Toast[];
  readonly onDismiss: (id: string) => void;
}) {
  return (
    <div
      className="nash-toast-viewport"
      // The region exists at all times so insertions are announced, and it never
      // takes pointer events except on the notifications themselves.
      aria-live="polite"
      aria-atomic="false"
      aria-label="Notifications"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

const TONE_LABEL: Record<ToastTone, string> = {
  success: "Success",
  error: "Error",
  warning: "Warning",
  info: "Note",
};

function ToastCard({
  toast,
  onDismiss,
}: {
  readonly toast: Toast;
  readonly onDismiss: (id: string) => void;
}) {
  return (
    <div
      className="nash-toast"
      data-tone={toast.tone}
      // Errors interrupt; everything else is announced politely.
      role={toast.tone === "error" ? "alert" : "status"}
    >
      <span className="nash-toast__icon" aria-hidden="true">
        <ToneIcon tone={toast.tone} />
      </span>
      <div className="nash-toast__body">
        {/* Meaning is never carried by colour alone. */}
        <span className="sr-only">{TONE_LABEL[toast.tone]}: </span>
        <p className="nash-toast__title">{toast.title}</p>
        {toast.message ? <p className="nash-toast__message">{toast.message}</p> : null}
      </div>
      <button
        type="button"
        className="nash-toast__dismiss"
        onClick={() => onDismiss(toast.id)}
      >
        <span aria-hidden="true">&times;</span>
        <span className="sr-only">Dismiss {toast.title}</span>
      </button>
    </div>
  );
}

function ToneIcon({ tone }: { readonly tone: ToastTone }) {
  if (tone === "success") {
    return (
      <svg viewBox="0 0 16 16" focusable="false">
        <path d="M3.4 8.6l3 3 6.2-7" />
      </svg>
    );
  }
  if (tone === "error") {
    return (
      <svg viewBox="0 0 16 16" focusable="false">
        <path d="M4 4l8 8M12 4l-8 8" />
      </svg>
    );
  }
  if (tone === "warning") {
    return (
      <svg viewBox="0 0 16 16" focusable="false">
        <path d="M8 2.6l5.6 10.2H2.4L8 2.6z" />
        <path d="M8 6.6v3.1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" focusable="false">
      <circle cx="8" cy="8" r="6" />
      <path d="M8 5.4v.1M8 7.6v3.2" />
    </svg>
  );
}
