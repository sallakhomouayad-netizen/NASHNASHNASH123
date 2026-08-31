# NASH Unified — Real Backend Network Audit: Change Manifest

**SOURCE MODIFICATIONS: 3**
**TEST MODIFICATIONS: 2** (1 new file, 1 extended — both additive)
**CONFIGURATION MODIFICATIONS: 0**
**DEPENDENCY MODIFICATIONS: 0**
**VISUAL / DESIGN MODIFICATIONS: 0**
**BUSINESS-FEATURE MODIFICATIONS: 0**
**BUSINESS-DATA MODIFICATIONS: 0**

No `localhost` string in the project required replacement: no application source
file contained a hardcoded backend host. Every change below fixes a
request-lifecycle defect, not a routing or configuration defect.

---

## 1. `src/hooks/use-list-request.ts`

**DEFECT**
Unbounded request storm. An idle `/admin` issued roughly 214 backend requests per
second (1712 in 8 s); an idle `/admin/products` roughly 97 per second (1014 in 12 s).
The loop never converged or backed off. Each iteration also produced a canceled
request, which is the source of the `(canceled)` entries in the owner's Network
panel.

**ROOT CAUSE**
The load effect listed `mapError` in its dependency array:

```ts
}, [effectiveKey, load, mapError]);
```

`mapError` is a display-only formatter — it converts a caught value into a message
string and cannot affect which data is requested. But three call sites passed an
inline arrow, so its identity changed on every render:

- `src/features/dashboard/ui/dashboard-screen.tsx:54` — `() => "Catalogue totals could not be loaded."`
- `src/features/dashboard/ui/dashboard-screen.tsx:64` — `() => "The menu order could not be loaded."`
- `src/features/products/ui/product-list-screen.tsx:164` — `() => ""`

Every committed response therefore re-rendered the component, produced a fresh
arrow, invalidated the dependency array, and re-ran the effect — one more request,
forever.

**CHANGE**
The mapper was taken out of the request path. The effect now stores the raw failure
in state, and `mapError` is applied while rendering:

- state field `error: string | null` became `failure: { cause: unknown } | null`
  (wrapped so a caught `undefined` stays distinguishable from "no failure")
- effect dependencies became `[effectiveKey, load]`
- the returned value became `error: failure ? mapError(failure.cause) : null`

`useRef` was not used: an initial attempt to hold the mapper in a ref was correctly
rejected by ESLint's `react-hooks/refs` rule, because it mutated a ref during render.

**WHY**
Fixing the hook rather than the three call sites removes the whole class of defect:
a display-only formatter can no longer trigger a request from any call site, present
or future. It is also the smaller change — one file instead of two — and it keeps
the error copy fresh, because the message is produced from the mapper the caller
passed on the current render rather than from a snapshot taken when the request
failed.

The public API of the hook is unchanged: same parameters, same
`ListRequestSnapshot` shape, same `loading` / `refreshing` / `reload` semantics.
No call site needed editing.

**VALIDATION**

- Before: `/admin` 1712 requests in 8 s idle; `/admin/products` 1014 in 12 s idle.
- After, `next dev`: `/admin` 8 requests total, `/admin/products` 4 total, then
  silent across 10 s idle.
- After, production build: every request exactly 1; silent across 10 s idle.
- Typing 9 characters in Admin search produced exactly 1 request, then 6 s of
  silence — debounce and cancellation semantics intact.
- Error path exercised: a failing load still renders its message and Retry control.
- `npm run lint`, `npm run typecheck`, `npm test` (439/439), `npm run build` all pass.

---

## 2. `src/hooks/use-record-request.ts`

**DEFECT**
The identical latent defect: `mapError` in the load effect's dependency array
(`[id, load, mapError, requestKey]`). Not storming today, because both call sites —
`product-edit-screen.tsx` and `ingredient-edit-screen.tsx` — pass imported mappers
whose identity is stable. An inline arrow at either call site would have produced
the same unbounded loop on an edit screen.

**ROOT CAUSE**
Same as §1.

**CHANGE**
Same treatment as §1: `error: string | null` became
`failure: { cause: unknown } | null`, effect dependencies became `[id, load, requestKey]`,
and the returned `error` is mapped at render time. `404` handling is untouched — it
still resolves to `notFound: true` rather than to an error, so "this no longer
exists" and "the request failed" keep their different affordances.

**WHY**
This is the sibling of the hook fixed in §1 and carries the same defect from the
same cause. Closing it here is what makes the added regression test a real
invariant across both data-loading hooks, rather than a guard on one of them.

**VALIDATION**
Edit screens load, report `notFound` for a missing id, and show a mapped error with
Retry on failure. Covered by the regression test in §4. All four quality gates pass.

---

## 3. `src/features/public-menu/api/public-menu-server-api.ts`

**DEFECT**
Unbounded wait on the Public server read. The backend has been observed accepting a
TCP connection and then returning zero HTTP bytes. `fetch` applies no timeout, so
the server component's `await` would never settle: the Public route would hang
instead of reaching the branded error / Retry surface it already has for exactly
this situation.

**ROOT CAUSE**
`createNoStoreFetch` set `cache: "no-store"` and nothing else. No deadline existed
anywhere between the server component and the socket.

**CHANGE**
Added `PUBLIC_MENU_SERVER_TIMEOUT_MS = 10_000` and a deadline in the fetch wrapper:

```ts
const deadline = AbortSignal.timeout(timeoutMs);
const signal = init?.signal ? AbortSignal.any([init.signal, deadline]) : deadline;
```

The timeout is an optional second parameter, so tests can use a short budget. A
caller-supplied signal is preserved rather than replaced — the deadline only adds an
upper bound.

**WHY**
This is the narrowest change that makes the already-required behaviour actually
reachable: on timeout, `fetch` rejects, `http-transport` normalizes it to a network
`ApiRequestError`, `src/app/(site)/page.tsx` catches it, and the branded recovery
surface renders — no raw URL, no stack trace, no hardcoded catalogue fallback. Ten
seconds is far above a healthy response for these two small catalogue GETs (measured
at ~0.13 s and ~0.18 s) and well inside a reader's patience.

The equivalent gap in the **browser** transport was deliberately left alone: that
transport also carries multipart image uploads, and the timeout budget there is a
product decision. It is documented as an open item in §13 of
`NASH_REAL_BACKEND_NETWORK_AUDIT.md` for the owner to authorize separately. No
storm or retry risk arises from leaving it, only an indefinite wait.

**VALIDATION**

- Two new tests: a backend that accepts and never responds rejects with
  `TimeoutError`; a caller's own abort still wins over the deadline.
- `/` re-verified live after the change: 18 product cards, 21 images from the real
  backend host, **0** browser API requests.
- All four quality gates pass.

---

## 4. `tests/phase10/request-loop-invariants.test.mjs` — NEW

**PURPOSE**
Regression guard so the storm cannot return silently.

Two tests, following the existing source-invariant idiom in `tests/phase10`:

1. No effect dependency array in either data-loading hook contains `mapError`.
2. Both hooks store the raw failure and map it while rendering
   (`failure: { cause: … }` and `failure ? mapError(failure.cause) : null`).

**WHY**
The defect was invisible in review: a correct-looking dependency array plus a
correct-looking inline arrow at a call site. A unit test of the hook's behaviour
would need a React renderer, which this project does not have. This asserts the
structural invariant that actually prevents the loop, in the harness that already
exists.

**VALIDATION** Both tests pass; both fail against the pre-fix source.

---

## 5. `tests/phase3/public-menu-api.test.mjs` — EXTENDED

**PURPOSE**
Cover the bounded Public server read added in §3.

Two tests appended; no existing test in the file was altered:

1. A backend that accepts and never responds is rejected with `TimeoutError`.
2. A caller's own abort wins over the deadline.

**VALIDATION** Both pass. The pre-existing `no-store` assertion in the same file
still passes unchanged.

---

## Explicitly not changed

| Area | Reason |
| --- | --- |
| Auth relay architecture, routes, cookie handling | Correct as designed; upstream already resolves to the configured real backend |
| `next.config.ts`, `package.json`, `.env.example`, `.gitignore`, dependencies | No defect found |
| `.env.local` | Local private configuration; read for verification only, never modified or reproduced |
| Any Admin or Public visual design, layout, table, sidebar, category fan, dashboard | Out of scope; no visual change was required to stop the loop |
| Dashboard count semantics (`pageSize=1`) and menu-order preview (`pageSize=8`) | Both requests are genuinely required and mean different things; collapsing them would misreport totals |
| `loadCategoryOptions` / `loadIngredientOptions` paging | Already bounded at 5 pages of 100 with a `truncated` flag |
| Admin search debounce (325 ms) | Already correct: 9 keystrokes produce 1 request |
| Public local search | Already correct: no backend call |
| Category / Product SVG support | Working; backend now serves `.svg` category art. Untouched per directive |
| Browser transport request deadline | Owner decision — see §13 of the audit report |
| Backend CORS allowlist | Backend-side configuration, outside this repository. Production origin must be added at deploy time |

## Diagnostic tooling note

Authenticated Admin routes were observed by stubbing **only** the same-origin
`/api/auth/refresh` relay response in the browser session, so a session existed
without using any real credential. Feature endpoints were then observed both
unmocked (to prove the real destination and confirm no localhost target) and with
local 200 stubs (to count requests without loading the real backend during a
storm). No credential was used, no token was logged, and no write reached the real
backend. Playwright's `.playwright-mcp/` scratch directory was removed from the
project afterwards.
