"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiRequestError } from "@/lib/api/errors/api-error";

export interface RecordRequestSnapshot<TRecord> {
  readonly record: TRecord | null;
  readonly error: string | null;
  /** The record does not exist — distinct from a transient load failure. */
  readonly notFound: boolean;
  readonly loading: boolean;
  reload(): void;
}

interface RecordRequestState<TRecord> {
  readonly key: string;
  readonly record: TRecord | null;
  /** Wrapped so a caught `undefined` stays distinguishable from "no failure". */
  readonly failure: { readonly cause: unknown } | null;
  readonly notFound: boolean;
}

/**
 * Loads a single record by id for an edit screen.
 *
 * A `404` is surfaced as `notFound` rather than as an error, because "this no
 * longer exists" and "the request failed" need different affordances: one offers
 * a way back, the other offers a retry.
 *
 * As in `useListRequest`, the raw failure is stored and `mapError` is applied
 * while rendering, so the display-only mapper stays out of the load effect and
 * its identity can never trigger a request.
 */
export function useRecordRequest<TRecord>(
  id: number | null,
  load: (id: number, signal: AbortSignal) => Promise<TRecord>,
  mapError: (error: unknown) => string,
): RecordRequestSnapshot<TRecord> {
  const [reloadToken, setReloadToken] = useState(0);
  const [state, setState] = useState<RecordRequestState<TRecord> | null>(null);

  const requestKey = id === null ? "invalid" : `${id}::${reloadToken}`;
  const isCurrent = state?.key === requestKey;

  useEffect(() => {
    if (id === null) {
      return;
    }

    const controller = new AbortController();
    let active = true;

    void load(id, controller.signal)
      .then((record) => {
        if (active && !controller.signal.aborted) {
          setState({ key: requestKey, record, failure: null, notFound: false });
        }
      })
      .catch((caught: unknown) => {
        if (!active || controller.signal.aborted) {
          return;
        }
        if (caught instanceof ApiRequestError && caught.details.status === 404) {
          setState({ key: requestKey, record: null, failure: null, notFound: true });
          return;
        }
        setState({
          key: requestKey,
          record: null,
          failure: { cause: caught },
          notFound: false,
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [id, load, requestKey]);

  const reload = useCallback(() => {
    setReloadToken((token) => token + 1);
  }, []);

  const failure = isCurrent ? (state?.failure ?? null) : null;

  return {
    record: isCurrent ? (state?.record ?? null) : null,
    error: failure ? mapError(failure.cause) : null,
    notFound: id === null || (isCurrent && (state?.notFound ?? false)),
    loading: id !== null && !isCurrent,
    reload,
  };
}

/** Parses a dynamic route segment into a positive integer id, or `null`. */
export function parseRouteId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/u.test(raw)) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}
