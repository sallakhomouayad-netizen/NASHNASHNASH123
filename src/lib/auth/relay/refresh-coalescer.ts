/**
 * Server-side single-flight for refresh-token rotation.
 *
 * The backend rotates the refresh token on every successful refresh and
 * immediately invalidates the previous one. That is correct and desirable, but
 * it means two refreshes that both present the *same* token cannot both succeed:
 * the first rotates it, the second arrives with a value the backend has already
 * retired and is rejected with 401 — ending the session.
 *
 * The in-tab `AuthSessionController` already guarantees one refresh per tab, but
 * it cannot see other tabs. Two tabs opened together, or a hard reload issued
 * while an earlier reload's refresh is still in flight, will each bootstrap
 * their own refresh with the same cookie and log the user out.
 *
 * The relay is the one place that sees all of them, so it coalesces by token
 * value: the first caller performs the upstream rotation and every concurrent
 * caller presenting that same token awaits the same result.
 */

export interface CoalescedRefresh {
  readonly status: number;
  readonly body: string | null;
  readonly setCookie: string | undefined;
  readonly isJson: boolean;
}

type Entry = {
  readonly promise: Promise<CoalescedRefresh>;
  readonly startedAt: number;
};

const inFlight = new Map<string, Entry>();

/**
 * A safety valve: an entry is never reused beyond this age, so a hung upstream
 * request cannot pin a stale result. It only bounds *reuse* — the underlying
 * request still settles and clears its own entry.
 */
const MAX_SHARE_WINDOW_MS = 15_000;

/** Bounds memory if many distinct tokens are refreshed at once. */
const MAX_TRACKED = 256;

export function coalesceRefresh(
  token: string,
  perform: () => Promise<CoalescedRefresh>,
): Promise<CoalescedRefresh> {
  const existing = inFlight.get(token);
  if (existing && Date.now() - existing.startedAt < MAX_SHARE_WINDOW_MS) {
    return existing.promise;
  }

  if (inFlight.size >= MAX_TRACKED) {
    evictOldest();
  }

  const promise = perform().finally(() => {
    if (inFlight.get(token)?.promise === promise) {
      inFlight.delete(token);
    }
  });

  inFlight.set(token, { promise, startedAt: Date.now() });
  return promise;
}

/** Test seam — the map is module state that would otherwise leak between tests. */
export function resetRefreshCoalescer(): void {
  inFlight.clear();
}

export function inFlightRefreshCount(): number {
  return inFlight.size;
}

function evictOldest(): void {
  let oldestKey: string | undefined;
  let oldestAt = Number.POSITIVE_INFINITY;

  for (const [key, entry] of inFlight) {
    if (entry.startedAt < oldestAt) {
      oldestAt = entry.startedAt;
      oldestKey = key;
    }
  }

  if (oldestKey !== undefined) {
    inFlight.delete(oldestKey);
  }
}
