"use client";

import { useCallback, useEffect, useState } from "react";

export interface ListRequestSnapshot<TData> {
  /** The most recent successfully loaded data, kept while a new request runs. */
  readonly data: TData | null;
  /** Error for the *current* request key only. */
  readonly error: string | null;
  /** First load with nothing to show yet. */
  readonly loading: boolean;
  /** A newer request is in flight while previous data is still displayed. */
  readonly refreshing: boolean;
  reload(): void;
}

interface ListRequestState<TData> {
  readonly key: string;
  readonly data: TData | null;
  /** Wrapped so a caught `undefined` stays distinguishable from "no failure". */
  readonly failure: { readonly cause: unknown } | null;
}

/**
 * Runs a keyed async load and guarantees a superseded response can never
 * overwrite the current one: every settled request is compared against the key
 * that is live at the time it resolves, and its own AbortController is torn down
 * when the key changes.
 *
 * The raw failure is stored and `mapError` is applied while rendering, so the
 * display-only mapper never reaches the load effect. Keeping it out is not a
 * style choice: it cannot change *which* data is requested, so a caller passing
 * an inline arrow — a new function identity on every render — must not be able
 * to turn each committed response into another request.
 */
export function useListRequest<TData>(
  requestKey: string,
  load: (signal: AbortSignal) => Promise<TData>,
  mapError: (error: unknown) => string,
): ListRequestSnapshot<TData> {
  const [reloadToken, setReloadToken] = useState(0);
  const [state, setState] = useState<ListRequestState<TData> | null>(null);

  const effectiveKey = `${requestKey}::${reloadToken}`;
  const isCurrent = state?.key === effectiveKey;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    void load(controller.signal)
      .then((result) => {
        if (!active || controller.signal.aborted) {
          return;
        }
        setState({ key: effectiveKey, data: result, failure: null });
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) {
          return;
        }
        setState((current) => ({
          key: effectiveKey,
          data: current?.data ?? null,
          failure: { cause: error },
        }));
      });

    return () => {
      active = false;
      controller.abort();
    };
    // `load` is captured per key by the caller's useCallback.
  }, [effectiveKey, load]);

  const reload = useCallback(() => {
    setReloadToken((token) => token + 1);
  }, []);

  const data = state?.data ?? null;
  const failure = isCurrent ? (state?.failure ?? null) : null;

  return {
    data,
    error: failure ? mapError(failure.cause) : null,
    loading: data === null && !isCurrent,
    refreshing: data !== null && !isCurrent,
    reload,
  };
}
