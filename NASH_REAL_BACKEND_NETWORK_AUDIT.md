# NASH Unified — Real Backend Connectivity & Network Request Audit

Scope: source, configuration and network only. No visual design, business feature,
dependency, deployment or database change. No business data was created, modified
or deleted; every backend call made during this audit was a read.

Environment values are referred to by variable name. No configured host, credential
or token value is reproduced in this document.

---

## 1. Verdict

| Item | Result |
| --- | --- |
| Real backend audit | **PASS** |
| Real backend API | **CONFIGURED** (resolved from environment, never hardcoded) |
| Admin feature API destination | **REAL BACKEND** (verified in browser) |
| Public server API destination | **REAL BACKEND** (verified in browser) |
| Auth relay upstream | **REAL BACKEND** (verified in source + configuration) |
| Active production backend localhost dependencies | **0** |
| Public auth refresh browser requests | **0** |
| Public frontend `/api/menu/*` browser requests | **0** |
| Products page duplicate API issue | **RESOLVED** (root cause found and fixed) |
| Request storm | **RESOLVED** |
| N+1 | **PASS** |
| Canceled requests | **EXPECTED** (all remaining cancellations explained) |

One item is deliberately left open and requires an owner decision — see
§13, *Open item: browser transport deadline*.

---

## 2. Current architecture, as read from source

```
PUBLIC SITE  (src/app/(site)/...)                  ADMIN PORTAL  (src/app/(portal)/...)
---------------------------------                  ------------------------------------
Browser                                            Browser
  | document request only                            |
  v                                                  +-- same-origin auth relay
Next.js server component                             |   POST /api/auth/{login,refresh,
  |  resolvePublicMenuApiBaseUrl()                   |        logout,logout-all,
  |  API_BASE_URL -> NEXT_PUBLIC_API_BASE_URL        |        password/change}
  v                                                  |     |
createPublicMenuServerApi()                          |     v
  |  GET menu/categories                             |   Next.js route handler
  |  GET menu/products     (parallel, no-store)      |   resolveRelayBackendConfig()
  v                                                  |   API_BASE_URL -> NEXT_PUBLIC_API_BASE_URL
REAL BACKEND  <base>/api                             |     |
  |                                                  |     v
  v                                                  |   REAL BACKEND <base>/api/admin/auth/*
Server-rendered HTML                                 |
(catalogue snapshot inlined; the browser             +-- direct feature calls, Bearer token
 makes no catalogue request at all)                      GET/POST/PUT/DELETE
                                                         REAL BACKEND <base>/api/admin/*
```

Key source boundaries:

| Concern | File |
| --- | --- |
| Base URL normalization / joining | `src/lib/api/config/api-config.ts` |
| Enforcement that the base is rooted exactly at `/api` | `src/lib/api/config/backend-api-config.ts` |
| Single HTTP transport | `src/lib/api/transport/http-transport.ts` |
| Browser runtime: relay transport + direct backend transport | `src/features/auth/runtime/browser-auth-runtime.ts` |
| Relay backend resolution (server-only) | `src/lib/auth/relay/relay-config.ts` |
| Relay forwarding (fixed allowlist of 5 operations) | `src/lib/auth/relay/relay-forward.ts` |
| Public server transport | `src/features/public-menu/api/public-menu-server-api.ts` |
| Public base URL resolution | `src/features/public-menu/api/public-menu-runtime-config.ts` |

This is the architecture the directive describes, and it is the architecture the
source actually implements. Nothing was restructured.

---

## 3. Environment resolution

Two variables, with documented precedence:

| Variable | Visibility | Consumers | Precedence |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Browser + server | Admin feature transport (browser); fallback for both server consumers | Browser: only source |
| `API_BASE_URL` | Server only | Auth relay upstream; Public server reads | Server: **wins** when set |

- Auth relay: `process.env.API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL`
  (`relay-config.ts:15`).
- Public server reads: `API_BASE_URL` first, then `NEXT_PUBLIC_API_BASE_URL`
  (`public-menu-runtime-config.ts:16-27`). Blank / whitespace-only values are treated
  as unset.

Validation checks performed against the local configuration:

| Check | Result |
| --- | --- |
| Variable present and non-empty | Pass |
| Leading / trailing whitespace | None |
| Surrounding quotes | None |
| Trailing slash | None |
| Malformed `/api/api` | Not present |
| CRLF / stray line terminator | None |
| Pathname is exactly `/api` | Pass — `createBackendApiConfig` throws otherwise |
| Fallback to localhost when the variable exists | **Impossible — there is no localhost fallback anywhere in source** |
| Hardcoded alternate base taking precedence | None |

`normalizeApiBaseUrl` rejects an empty value, a protocol-relative `//host`, a
non-HTTP(S) protocol, embedded credentials, and any query or fragment; it collapses
duplicate slashes and trims trailing ones. `joinApiUrl` rejects an absolute endpoint
path, a query/fragment in the path, backslashes (raw or `%5c`), and any path that
would escape the configured base. `undefined/api/...`, `/api/api/...` and
double-slash composition defects are therefore not reachable.

**Environment reload:** Next.js reads `.env.local` at server start, so a fresh
production server was started on a separate port before any conclusion was drawn.
No finding in this report is a stale-environment artifact.

---

## 4. Real backend verification (read-only)

| Request | Result |
| --- | --- |
| `GET <base>/health` | `200`, ~0.12 s |
| `GET <base>/menu/categories` (`Accept-Language: en`) | `200`, ~0.13 s, real category rows |
| `GET <base>/menu/products` (`Accept-Language: en`) | `200`, ~0.18 s, real product rows with ingredients |
| `GET <base>/admin/products?page=1&pageSize=1` without a token | `401` — endpoint real and protected |

No write was issued. No credential was used or transmitted.

---

## 5. Localhost inventory

Searched across the whole project for `localhost`, `127.0.0.1`, `::1`,
`http://localhost`, `https://localhost`, `localhost:3000`, `localhost:4300`,
`localhost:3500`, the configured backend IP, `API_BASE_URL` and
`NEXT_PUBLIC_API_BASE_URL`.

| Reference | File(s) | Purpose | Allowed? | Active in production? | Action |
| --- | --- | --- | --- | --- | --- |
| Dev frontend port `4300` | `package.json` (`dev` script) | Local dev server port | Yes | No — `dev` only | None |
| `/api/auth` relay base (same-origin, **no host**) | `src/lib/auth/relay/relay-operations.ts:92` | Same-origin auth relay path | Yes | Yes, and correct — it is host-less, so it is same-origin on any deployed domain | None |
| `http://localhost:3500/uploads/...` | `tests/phase6/product-api.test.mjs`, `tests/phase6/product-contract.test.mjs` | Test fixtures for image-URL passthrough | Yes | No — tests | None |
| `http://localhost:3500/uploads/...` | `docs/e-menu-openapi.json`, `docs/E-MENU_FRONTEND_PRODUCT_CHANGES_2026-08-20.md` | Vendor OpenAPI examples / contract doc | Yes | No — documentation | None |
| `http://localhost:4300` in CORS/cookie discussion | `docs/implementation/AUTH_SESSION_ARCHITECTURE.md`, `docs/implementation/BACKEND_CONTRACT_MATRIX.md` | Explains why the relay exists | Yes | No — documentation | None |
| `NEXT_PUBLIC_API_BASE_URL=` / `API_BASE_URL=` | `.env.example` | Names only, no values | Yes | N/A | None |

**Hardcoded backend localhost in application source: none found.**
**Production API base with a localhost fallback: none found.**
**Frontend proxy routes (`/api/products`, `/api/categories`, `/api/ingredients`,
`/api/backend/*`, `/api/proxy/*`): none exist, and none were created.**

The only route handlers under `src/app/api/` are the five auth relay operations.

`.gitignore` ignores `.env*` with an explicit `!.env.example` exception, so
`.env.local` remains untracked. `.env.example` carries variable names with empty
values and no secrets.

---

## 6. Why the auth relay is same-origin, and why that is not a localhost dependency

The backend issues its refresh cookie as `Secure; SameSite=Lax` from a plain-HTTP,
cross-site origin. A browser will not store a `Secure` cookie from a non-secure
origin, and will not attach a `Lax` cookie to a cross-site `fetch()`. The refresh
cookie therefore cannot work as a direct browser-to-backend cookie in this topology.

The relay solves that by making the cookie same-origin with the frontend, and by
replaying it server-side to the backend. It is an allowlist of five fixed
operations, not a path-passthrough proxy: no request value ever contributes to the
outbound path, header set, or method.

The browser-facing half is `/api/auth/...` with **no host in the source at all**.
During local development the browser renders that as
`http://localhost:4300/api/auth/...` purely because the frontend itself is served
from `localhost:4300`. Deploy the frontend to a real domain and the same source
produces `https://<that-domain>/api/auth/...` with no code change.

The relay's *upstream* half resolves through `resolveRelayBackendConfig()` to the
configured real backend. That is the half that matters for this audit, and it is
correct.

---

## 7. Request storm: root cause

### 7.1 What was observed (before the fix)

Measured with the page loaded and completely idle — no typing, clicking or
navigation:

| Route | Request | Count while idle | Rate |
| --- | --- | --- | --- |
| `/admin` | `admin/products?page=1&pageSize=1` | 428 in 8 s | ~54/s |
| `/admin` | `admin/categories?page=1&pageSize=1` | 428 in 8 s | ~54/s |
| `/admin` | `admin/ingredients?page=1&pageSize=1` | 428 in 8 s | ~54/s |
| `/admin` | `admin/categories?page=1&pageSize=8` | 428 in 8 s | ~54/s |
| **`/admin` total** | | **1712 in 8 s** | **~214/s** |
| `/admin/products` | `admin/categories?page=1&pageSize=100` | 432 in 6 s, 1014 in 12 s | ~97/s |
| `/admin/products` | `admin/products/details?page=1&pageSize=20` | 2, then quiet | correct |
| `/admin/categories` | `admin/categories?page=1&pageSize=20` | 2, then quiet | correct |
| `/admin/ingredients` | `admin/ingredients?page=1&pageSize=20` | 2, then quiet | correct |
| any Admin route | `POST /api/auth/refresh` | 1 | correct |

These are exactly the URLs the owner's Network panel showed. The loop was
unbounded: it did not converge, back off or stop.

### 7.2 The cause

`useListRequest(requestKey, load, mapError)` listed `mapError` in its load effect's
dependency array:

```ts
}, [effectiveKey, load, mapError]);
```

`mapError` only turns a caught value into a display string. It cannot change *which*
data is requested. But three call sites passed an **inline arrow**, which is a new
function identity on every render:

| Call site | Inline mapper | Storming request(s) |
| --- | --- | --- |
| `src/features/dashboard/ui/dashboard-screen.tsx:54` | `() => "Catalogue totals could not be loaded."` | `products`, `categories`, `ingredients` at `pageSize=1` |
| `src/features/dashboard/ui/dashboard-screen.tsx:64` | `() => "The menu order could not be loaded."` | `categories?pageSize=8` |
| `src/features/products/ui/product-list-screen.tsx:164` | `() => ""` | `categories?pageSize=100` |

The loop:

```
effect runs -> request -> response -> setState (new object, always a re-render)
  -> render -> inline arrow gets a NEW identity
  -> dependency array changed -> effect re-runs
  -> request -> ...  (forever, as fast as the network allows)
```

The other pages were quiet because they pass an *imported* mapper
(`mapProductLoadError`, `mapIngredientLoadError`), whose identity is stable.

This also explains the `(canceled)` entries in the owner's panel: each loop
iteration's effect cleanup called `controller.abort()` on the request that iteration
had just started, so roughly one cancellation was produced per iteration.

### 7.3 The fix

The mapper was removed from the request path entirely. The load effect now stores
the **raw failure**, and `mapError` is applied while rendering:

```ts
// state
failure: { cause: unknown } | null

// effect dependencies
}, [effectiveKey, load]);

// returned value
error: failure ? mapError(failure.cause) : null,
```

This is a root-cause fix rather than three call-site patches: a display-only
formatter can no longer trigger a request from *any* call site, present or future.
The error copy stays fresh, because it is produced from the mapper the caller passed
on the current render.

The identical latent defect existed in the sibling hook `useRecordRequest`
(`[id, load, mapError, requestKey]`). Its two call sites pass imported mappers, so it
was not storming today, but the same inline arrow would have produced the same
unbounded loop on the edit screens. It was closed the same way.

An earlier attempt held the mapper in a ref; ESLint's `react-hooks/refs` correctly
rejected mutating a ref during render, and the render-time mapping above is the
cleaner answer.

### 7.4 After the fix

Development (`next dev`, React Strict Mode active), each page loaded then left idle
for 10 s:

| Route | Requests | Note |
| --- | --- | --- |
| `/admin` | refresh 1; products/categories/ingredients `pageSize=1` 2 each; categories `pageSize=8` 2 | **8 backend requests total** — was 1712 in 8 s |
| `/admin/products` | refresh 1; `products/details` 2; `categories?pageSize=100` 2 | **4 backend requests total** |
| `/admin/categories` | refresh 1; `categories?pageSize=20` 2 | |
| `/admin/ingredients` | refresh 1; `ingredients?pageSize=20` 2 | |

Production build (`next build && next start`), same routes, 10 s idle each:

| Route | Requests |
| --- | --- |
| `/` | **0 browser requests** |
| `/admin` | refresh 1; each of the 4 catalogue reads **exactly 1** |
| `/admin/products` | refresh 1; `products/details` 1; `categories?pageSize=100` 1 |
| `/admin/categories` | refresh 1; `categories?pageSize=20` 1 |
| `/admin/ingredients` | refresh 1; `ingredients?pageSize=20` 1 |

The `2` in development versus `1` in production is the difference the directive asked
to separate: React Strict Mode intentionally double-invokes effects in `next dev`
only. It is not a defect and was not "fixed" by weakening production logic.

**Network is silent while idle on every Admin route, in both dev and production.**

---

## 8. Network matrix

Measured in Chrome (via CDP), cache disabled, network cleared, one reload per route.
"Actual destination" is the observed Request URL. `<dev-host>` is the local frontend
origin; `<backend>` is the configured real backend origin.

| Route | Request | Expected destination | Actual destination | Count after one reload (prod / dev) | Status | Initiator | Required? | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | document | Next.js server | `<dev-host>/` | 1 / 1 | 200 | navigation | Yes | PASS |
| `/` | `menu/categories` | real backend, **server-side** | server fetch, not in browser | 0 / 0 browser | — | server component | Yes (server) | PASS |
| `/` | `menu/products` | real backend, **server-side** | server fetch, not in browser | 0 / 0 browser | — | server component | Yes (server) | PASS |
| `/` | `/api/auth/refresh` | must not occur | not issued | **0 / 0** | — | — | No | PASS |
| `/` | product details open | no request | no request | 0 / 0 | — | in-memory snapshot | No | PASS |
| `/` | product/category images | real backend media | `<backend>/uploads/...` (21 images) | 21 | 200 | `<img>` | Yes | PASS |
| `/login` | document | Next.js server | `<dev-host>/login` | 1 / 1 | 200 | navigation | Yes | PASS |
| `/login` | `POST /api/auth/refresh` | same-origin relay to real backend | `<dev-host>/api/auth/refresh` | **1 / 1** | 401 (no cookie) | AuthProvider bootstrap | Yes | PASS — expected same-origin |
| `/login` | `POST /api/auth/login` | same-origin relay to real backend | `<dev-host>/api/auth/login` (source-verified; relay upstream = real backend) | 1 per submit | — | login form | Yes | PASS — expected same-origin |
| `/admin` | `POST /api/auth/refresh` | same-origin relay | `<dev-host>/api/auth/refresh` | 1 / 1 | 200 | AuthProvider bootstrap | Yes | PASS |
| `/admin` | `admin/products?page=1&pageSize=1` | real backend | `<backend>/api/admin/products?page=1&pageSize=1` | 1 / 2 | 200 | `DashboardScreen` -> `loadCatalogueTotals` | Yes (count) | PASS |
| `/admin` | `admin/categories?page=1&pageSize=1` | real backend | `<backend>/api/admin/categories?...` | 1 / 2 | 200 | same | Yes (count) | PASS |
| `/admin` | `admin/ingredients?page=1&pageSize=1` | real backend | `<backend>/api/admin/ingredients?...` | 1 / 2 | 200 | same | Yes (count) | PASS |
| `/admin` | `admin/categories?page=1&pageSize=8` | real backend | `<backend>/api/admin/categories?...` | 1 / 2 | 200 | `DashboardScreen` -> `loadMenuOrder` | Yes (menu-order panel) | PASS |
| `/admin/products` | `POST /api/auth/refresh` | same-origin relay | `<dev-host>/api/auth/refresh` | 1 / 1 | 200 | AuthProvider bootstrap | Yes | PASS |
| `/admin/products` | `admin/products/details?page=1&pageSize=20` | real backend | `<backend>/api/admin/products/details?...` | 1 / 2 | 200 | `ProductListScreen` -> `loadProducts` | Yes | PASS |
| `/admin/products` | `admin/categories?page=1&pageSize=100` | real backend | `<backend>/api/admin/categories?...` | 1 / 2 | 200 | `ProductListScreen` -> `loadCategoryOptions` | Yes (category column labels) | PASS |
| `/admin/products` | typing 9 characters in search | 1 debounced request | `.../details?...&search=<term>` | **1** | 200 | `SearchField` (325 ms debounce) -> URL -> `loadProducts` | Yes | PASS |
| `/admin/categories` | `admin/categories?page=1&pageSize=20` | real backend | `<backend>/api/admin/categories?...` | 1 / 2 | 200 | `CategoryListScreen` | Yes | PASS |
| `/admin/ingredients` | `admin/ingredients?page=1&pageSize=20` | real backend | `<backend>/api/admin/ingredients?...` | 1 / 2 | 200 | `IngredientListScreen` | Yes | PASS |

Every Admin feature request observed in the browser targeted the configured real
backend origin. **Zero Admin feature request went to a localhost backend.**

This was also confirmed with the feature endpoints left completely unmocked: the
browser addressed `<backend>/api/admin/...` on every Admin route, while the auth
relay stayed same-origin.

---

## 9. Auth matrix

| Concern | Destination | Verified |
| --- | --- | --- |
| Browser login route | same-origin auth relay (`/api/auth/login`) | Source + prior owner observation (`200 OK`) |
| Browser refresh route | same-origin auth relay (`/api/auth/refresh`) | Browser: 1 request per Admin page load |
| Browser logout / logout-all / password-change | same-origin auth relay | Source (`AUTH_RELAY_CLIENT_PATHS`) |
| Relay upstream | **real configured backend** (`API_BASE_URL` then `NEXT_PUBLIC_API_BASE_URL`) | Source (`relay-config.ts`) |
| Admin feature APIs | **real configured backend**, Bearer, no cookie | Browser Request URLs |
| Public catalogue | **real configured backend**, server-side only | Browser: 0 catalogue requests; page renders real data |

Refresh behaviour audited against the directive's checklist:

| Requirement | Result |
| --- | --- |
| Bootstrap refresh is controlled | Pass — one `session.bootstrap()` per provider mount; guarded by `snapshot.status !== "bootstrapping"` |
| Concurrent 401s use single-flight refresh | Pass — `performRefresh` returns the in-flight `refreshPromise`; the relay additionally coalesces by refresh-token value so a rotation is shared |
| One recovery attempt only | Pass — `authenticated-transport.ts` retries exactly once, then clears the session if the retry also 401s |
| No infinite refresh loop | Pass — a `generation` counter invalidates refreshes across session clears; verified 1 refresh per page load |
| No refresh on Public `/` | Pass — `AuthProvider` is mounted only in the `(portal)` layout; **0** observed |
| No refresh storm on Admin | Pass — exactly 1 per page load, dev and production |
| HttpOnly refresh-token behaviour preserved | Pass — untouched |

No token value appears in this report, and none was logged.

---

## 10. Duplicate-request and canceled-request analysis

### Duplicates

| Pattern | Verdict |
| --- | --- |
| Idle repetition of `products` / `categories` / `ingredients` | **Real defect — fixed** (§7) |
| Every request appearing exactly twice in `next dev` | **Development-only** React Strict Mode double-invoke. Confirmed absent in the production build (all counts 1). Not changed. |
| `categories` requested by both `/admin` and `/admin/products` | Correct — different pages, different page sizes, different purposes (count vs. label lookup) |
| `categories?pageSize=1` and `categories?pageSize=8` on `/admin` | Correct — a count metric and an ordered preview list. Reusing the 8-row response for the count would misreport the total once more than 8 categories exist; reusing the 1-row response for the preview would show one entry. Semantics were not changed to save a request. |
| Category options re-fetched on Admin search | Does **not** happen — its request key is constant, so search does not disturb it |

### Cancellations

| Pattern | Verdict |
| --- | --- |
| One abort per loop iteration on `/admin` and `/admin/products` | **Was a symptom of the storm — gone with the fix** |
| Abort when the request key changes (page, page size, search) | Correct — `useListRequest` aborts the superseded request so a stale response can never overwrite a newer one |
| Abort on unmount / route change | Correct — effect cleanup |
| Unexplained cancellations while idle | **None remaining** |

---

## 11. Unnecessary-request and N+1 audit

| Suspect pattern | Finding |
| --- | --- |
| One request per product | Not present — `admin/products/details` returns rows with their ingredients in one page |
| One request per category | Not present |
| One request per ingredient chip | Not present |
| Full ingredient list fetched where only a count is needed | Not present — `/admin` uses `pageSize=1` and reads `meta.totalItems`; the full ingredient library is read only by the Product form's picker, which genuinely needs it |
| Categories re-fetched per product row | Not present — resolved once per screen into a `Map` (`toCategoryNameLookup`) |
| Unbounded option downloads | Bounded — `loadCategoryOptions` / `loadIngredientOptions` page at `pageSize=100` with a hard `MAX_OPTION_PAGES = 5` ceiling and a `truncated` flag |
| Duplicate server + browser fetch of the Public catalogue | Not present — 0 browser catalogue requests |
| Unnecessary product-details request when opening Public details | Not present — served from the server-loaded in-memory snapshot |
| Per-keystroke Public backend search | Not present — Public search is local |
| Per-keystroke Admin backend search | Not present — 325 ms debounce; 9 keystrokes produced exactly 1 request |
| Request-on-focus / polling | None configured anywhere |

The counting calls use `pageSize=1`, which is the cheapest request that still
returns `meta.totalItems`. No backend contract was changed, and no aggregate
endpoint was invented.

---

## 12. Transport, retry and error behaviour

| Concern | Finding |
| --- | --- |
| Duplicated transport logic | None — one `createHttpTransport`; all feature APIs and the relay compose through it |
| Base URL normalization | Strict (§3); `/api/api`, `undefined/api`, `//` and double-slash defects unreachable |
| `AbortController` | Present in both data-loading hooks and threaded through every API signature |
| Credentials mode | `same-origin` on relay calls only; feature calls send no cookie |
| Authorization injection | Centralised in `authenticated-transport.ts`; a blank token is rejected rather than sent |
| Automatic retry of 400 / 403 / 404 | **None** — deterministic failures are surfaced, never retried |
| Automatic retry of 401 | Exactly one recovery attempt, then the session is cleared. Kept separate from general retry logic. |
| Network-error retry | **None** — a network failure surfaces immediately with a Retry affordance |
| Retry storm during an outage | Not possible — no automatic retry path exists |
| Error normalization | All failures pass through `normalizeApiError` / `normalizeNetworkError` / `normalizeProtocolError`; UI copy comes from feature-level mappers |
| Raw backend URL or stack trace shown to users | No — messages are fixed copy; the cause is retained on the error object, not rendered |

### Bounded failure behaviour

The directive notes the backend has previously accepted a TCP connection while
returning zero HTTP bytes. `fetch` applies no timeout of its own.

- **Public server reads — fixed.** A hang there meant the server render awaited
  forever and the Public route never reached its branded error/Retry surface, which
  contradicts the required behaviour. `createNoStoreFetch` now applies a 10 s
  deadline via `AbortSignal.timeout`, combined with any caller signal through
  `AbortSignal.any` so a caller's own abort still wins. Two tests cover both
  directions.
- **Auth relay upstream — bounded in effect.** A `fetch` rejection is already mapped
  to `502 "The authentication service could not be reached."`, with no retry. It has
  no explicit deadline; see the open item below.
- **Browser feature transport — see the open item below.**

---

## 13. Open item: browser transport deadline (owner decision required)

`createHttpTransport` sets no request deadline. If the backend accepts a connection
and never responds, an Admin request stays pending and the screen stays in its
loading state until the user navigates away (which does abort it). This produces
**no** storm and **no** retry — only an indefinite wait.

This was deliberately **not** changed, because the same transport carries multipart
image uploads for products and categories, and choosing a timeout budget that is
generous enough for a large upload but tight enough for a read is a product decision
the owner should make rather than one to assume mid-audit. The same applies to the
relay upstream.

Recommendation, for authorization as a separate change: a per-request `timeoutMs`
option on `HttpRequestOptions`, defaulting to roughly 15 s for reads and mutations,
with uploads opting into a longer budget. It fits the existing signal plumbing and
needs no call-site changes beyond the upload paths.

---

## 14. Images, media and Category SVG

| Check | Result |
| --- | --- |
| Managed image URLs are browser-reachable | Yes — all 21 Public images resolve to the configured real backend host |
| Image URL pointing at `localhost` / `127.0.0.1` / a container-only hostname | **None** |
| Image loads confused with API duplication | No — counted separately throughout this audit |
| Category SVG frontend support | Intact and untouched — `CATEGORY_IMAGE_ACCEPT` advertises `image/svg+xml` and `.svg`, with a 15 MB ceiling |
| Category SVG backend support | **No longer blocked** — `GET <base>/menu/categories` returned `.svg` upload URLs, so the backend is storing and serving SVG category art |
| Product images accept SVG | No, and unchanged — products remain JPEG/PNG/WEBP |
| SVG-related request loop | None |

No SVG change was made during this audit.

---

## 15. CORS

| Origin | Preflight `OPTIONS <base>/admin/products` | `Access-Control-Allow-Origin` |
| --- | --- | --- |
| `http://localhost:4300` | `204` | `http://localhost:4300` |
| `http://localhost:4301` | `204` | *(absent — origin not allowed)* |

The backend also returns `Access-Control-Allow-Credentials: true`, `Vary: Origin`,
`Access-Control-Allow-Methods: GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS` and
`Access-Control-Allow-Headers: Authorization,Content-Type,Accept-Language`.

This is a **backend-side development origin allowance**, not a frontend dependency on
localhost. It is exactly the distinction the directive draws: "allow the local
frontend origin" is not "the backend depends on localhost".

Two consequences worth recording:

1. The allowlist is exact-origin, not a wildcard. A production deployment must have
   the real deployed frontend origin added to the backend's CORS configuration, or
   Admin feature calls will fail with an opaque `ERR_FAILED`.
2. This is why the production-build verification run on port `4301` showed
   `ERR_FAILED` on unmocked feature calls — port `4301` is not in the backend's
   allowlist. It is a CORS allowlist artifact of the test port, **not** a source
   defect. Destination and request-count evidence from that run remain valid.

---

## 16. Production configuration readiness

| Requirement | Status |
| --- | --- |
| Backend base comes from environment configuration | Yes |
| Production requires no source edit to replace a localhost base | Yes — there is no localhost base in source to replace |
| Any active production fallback that silently chooses localhost | **None** |
| Missing / invalid configuration behaviour | Fails loudly and safely: `AuthProvider` renders a configuration-error state; the Public route renders its branded recovery surface. Neither silently falls back. |
| `.env.example` documents names without values or secrets | Yes |
| `.env.local` remains git-ignored and unpackaged | Yes |

Remaining deployment-time actions (outside this task's authorization):

1. Supply `NEXT_PUBLIC_API_BASE_URL` (and optionally `API_BASE_URL` for an internal
   server route) in the production environment.
2. Add the real deployed frontend origin to the backend's CORS allowlist (§15).
3. Decide the browser transport deadline (§13).

---

## 17. Quality gates

| Gate | Command | Result |
| --- | --- | --- |
| Lint | `npm run lint` | **PASS** (0 problems) |
| Typecheck | `npm run typecheck` | **PASS** |
| Tests | `npm test` | **PASS — 439/439** (435 pre-existing + 4 added, 0 failures) |
| Build | `npm run build` | **PASS** — compiled successfully, 12/12 pages generated |
| Production runtime | `next start` | **PASS** — all routes served; network verified against the production build |

No test was weakened, skipped or modified to accommodate a change. Next.js version
was read from `package.json` (**16.3.2**, React **19.2.8**); nothing was upgraded.

---

## 18. Acceptance against the directive

| Acceptance criterion | Result |
| --- | --- |
| `/admin/products`: no continuous stream of products/categories/ingredients while idle | **PASS** — 4 requests total in production, 0 while idle |
| `/admin/products`: network quiet after settling unless the user interacts | **PASS** — 10 s idle, 0 requests; 6 s idle after typing, 0 requests |
| Fresh `/`: Public auth refresh browser requests = 0 | **PASS** |
| Fresh `/`: frontend menu API browser requests = 0 | **PASS** |
| Fresh `/`: no request storm | **PASS** — 0 browser API requests |
| Fresh `/`: no hardcoded catalogue fallback | **PASS** — failure yields the branded surface, never fixture data |
| Admin feature API to real backend | **PASS** |
| Public server API to real backend | **PASS** |
| Auth relay upstream to real backend | **PASS** |
| No active backend destination is localhost / 127.0.0.1 / ::1 | **PASS** |

---

## 19. Note on `localhost:4300` in the browser

`localhost:4300` is the **frontend's own address** while it runs on the developer
machine. `<backend>:3500` is the **backend API address**. They are different hosts
serving different things.

While developing locally, these are correct and expected in the Network panel:

- `http://localhost:4300/`, `/login`, `/admin`, `/admin/products` — the frontend pages
- `http://localhost:4300/api/auth/login`, `/refresh`, `/logout`, `/logout-all`,
  `/password/change` — the same-origin auth relay

These will not disappear while the frontend is served locally, and they should not.
They disappear on their own the moment the frontend is deployed to its real
domain — the source contains no host for them, only the path `/api/auth`, so they
follow whatever origin serves the app.

What must never happen — and does not happen — is a **backend API destination**
resolving to localhost. That count is **0**.
