# NASH Admin — Delivery Checklist

Legend: `[ ]` not done · `[x]` implemented **and** verified · `[BLOCKED]` cannot
proceed, reason stated.

Nothing is marked `[x]` before it has actually been implemented and exercised.

---

## AUTH

- [x] API base validated as exactly `/api`; `/apis` rejected as configuration
- [x] Access token held in memory only — no `localStorage` / `sessionStorage` / `indexedDB` / cookie readable by JS / URL
- [x] Refresh token remains an HttpOnly cookie the frontend never reads
- [x] Login → access token in memory, refresh session established, redirect to `/admin`
- [x] Single-flight refresh — concurrent 401s trigger exactly one refresh
- [x] Cross-tab / rapid-reload refresh coalescing in the relay — two page loads presenting the same refresh token share one upstream rotation instead of the second being rejected
- [x] Each original request retries at most once after recovery
- [x] No recursive refresh, no unbounded retry
- [x] Logout termination barrier — no new refresh / login / bootstrap / protected request after termination begins
- [x] Refresh that began before logout settles before cookie revocation
- [x] `returnTo` redirect validated against open-redirect and encoding attacks
- [x] Diagnosed why the browser cannot participate in the backend refresh cookie (Secure over http, SameSite=Lax cross-site) — evidence in `BACKEND_CONTRACT_MATRIX.md` §9
- [x] Auth-only same-origin relay implemented under §17 evidence gate — 5 hard-coded routes, no catch-all, no open proxy
- [x] Relay keeps the refresh token server-side; browser JS never sees it
- [x] Hard-reload session persistence works in the browser
- [x] Logout — refresh cannot restore the session
- [x] Logout All Devices — separate, confirmed operation, all sessions revoked
- [x] Password change three-step flow (`change-request` → `verify` → `change`)
- [x] No password, OTP, access token, refresh token, `Authorization` or `Set-Cookie` value is ever logged

## SHELL

- [x] Fixed left sidebar on desktop with stable proportions
- [x] Real NASH logo used from `public/brand/nash-logo.png` at true aspect ratio
- [x] Active navigation states with `aria-current="page"`
- [x] Management grouping and account/security region
- [x] Mobile/tablet compact header + drawer
- [x] Drawer focus trap, Escape, background scroll lock, focus restoration
- [x] Skip link to main content
- [x] No horizontal page overflow at any tested width
- [x] English-only Admin — no Arabic fields, columns, language switch or RTL layout

## DASHBOARD

- [x] Products / Categories / Ingredients totals from real `meta.totalItems`
- [x] **`System Status` / `Backend API` / `Connected` card removed** — no developer
      diagnostics in the Admin UI, and the dashboard no longer calls `/health` at all
      (`DashboardApi.checkHealth` is retained for internal use only)
- [x] No `.nash-status-card` markup or CSS remains
- [x] Layout recomposed after removal — no empty column: metrics (3 across),
      Quick operations (3 across, full width), Menu order (full width)
- [x] Menu order panel shows the real stored `sortAt` sequence, with a link to
      the reorderable list
- [x] Bounded requests — `pageSize=1` per total, no dataset download
- [x] Independent calls issued in parallel
- [x] Quick actions to the three create routes
- [x] Contextual guidance derived only from real values
- [x] Per-tile loading, error and retry states
- [x] No fabricated revenue, orders, customers, conversion, traffic or trend chart
- [x] No invented admin identity

## CATEGORIES

- [x] List with server pagination
- [x] Server search, URL-owned `page` / `search` / `pageSize`
- [x] Search focus is never lost mid-typing (regression test in place)
- [x] Browser Back/Forward updates the search field correctly
- [x] Create / Edit / Delete
- [x] Image upload, replace, and remove (`image: null` — contract permits it)
- [x] `409` conflict mapping (`CATEGORY_NAME_ALREADY_EXISTS`, `CATEGORY_SORT_ALREADY_EXISTS`, `CATEGORY_UNIQUE_CONFLICT`, `CATEGORY_HAS_PRODUCTS`)
- [x] Field validation from `errors[]`
- [x] Loading / empty / no-results / error / retry states
- [x] Accessible dialog for delete and for discard-changes
- [x] No fabricated Product count
- [x] **Drag-to-reorder** with a visible handle and live position renumbering
- [x] **Keyboard reorder** — Arrow Up / Arrow Down on the focused handle, focus follows the row
- [x] **Move up / Move down buttons**, always visible, so ordering never depends on a drag gesture
- [x] Every move announced through a polite live region
- [x] Local order draft — dirty state, `Reset Order`, `Save Order`, duplicate save blocked
- [x] Persistence uses the park-then-place plan; final values reuse stored `sortAt`, never invented
- [x] Non-atomic reorder reported honestly; parked rows named on partial failure; list re-read from the server
- [x] Reorder offered only when the view holds every row (no search, one page), with a note explaining how otherwise
- [x] Verified end-to-end against a backend that **enforces `sortAt` uniqueness with `409`**

## INGREDIENTS

- [x] `/admin/ingredients` list with server pagination
- [x] Server search with `Accept-Language: en` (contract-required on this endpoint)
- [x] URL-owned `page` / `search` / `pageSize`
- [x] `/admin/ingredients/new` create
- [x] `/admin/ingredients/[id]/edit` edit
- [x] Delete with `409 INGREDIENT_IN_USE` handled as an in-use explanation
- [x] Name conflict mapping (`INGREDIENT_NAME_ALREADY_EXISTS`, `INGREDIENT_UNIQUE_CONFLICT`)
- [x] Loading / empty / no-results / error / retry / success states
- [x] English-only UI; `nameAr` produced by the compatibility mapper and never shown

## PRODUCTS

- [x] `/admin/products` catalogue using `GET /admin/products/details`
- [x] Columns: Product, Category, Price, Availability, Last Updated, Actions
- [x] Category name resolved via one bounded Categories lookup (no N+1)
- [x] Normal search (Product EN/AR) and advanced search (`q`, + Ingredient names) as an explicit two-mode control
- [x] Superseded search responses cannot overwrite current results
- [x] Server pagination and page size
- [x] `/admin/products/new` — `POST /with-ingredients` when Ingredients are selected, `POST /admin/products` when none
- [x] `/admin/products/[id]/edit` — Product `PUT` plus Ingredient assignment diff
- [x] Partial-save outcome reported truthfully with authoritative re-fetch
- [x] Price kept as a decimal string end to end
- [x] Image upload sends the returned absolute `url`, never `path`
- [x] Image replace supported; **no** Remove control (contract has no removal)
- [x] Availability via `PATCH /{id}/availability`, reconciled from the response, duplicate mutation blocked
- [x] Two-stage delete: restrictive first, aggregate only after a second explicit confirmation
- [x] Aggregate-delete dialog states Ingredient library records are not deleted
- [x] Loading / empty / no-results / error / retry states
- [x] No Category filter, availability filter, column sort or bulk action (none exist in the contract)

## SECURITY

- [x] `/admin/security` area
- [x] Logout current session
- [x] Logout all devices behind its own confirmation, visually distinct from Logout
- [x] Password change: request OTP → verify code → set new password
- [x] `newPassword` client rules match the contract (12–128 characters)
- [x] OTP and verification token never rendered, logged or persisted
- [x] Successful change treated as a full sign-out (backend revokes all sessions)
- [x] Rate-limit (`429`) surfaced as a clear, non-alarming message

## RESPONSIVE

- [x] 1440 px
- [x] 1280 px
- [x] 1024 px
- [x] 768 px
- [x] 390 px
- [x] 360 px
- [x] 200 % browser zoom
- [x] Tables transform intentionally (labelled cards on narrow widths)
- [x] Sticky action bar never obscures the last field
- [x] No page-level horizontal scrolling

## ACCESSIBILITY

- [x] Skip link
- [x] Semantic landmarks and one `h1` per page
- [x] Every control labelled
- [x] Full keyboard operation
- [x] Visible focus everywhere; no removed outlines
- [x] Dialog focus management, Escape, focus restoration
- [x] Live regions for async status
- [x] Status never conveyed by colour alone
- [x] Meaningful `alt` text; decorative images `alt=""`
- [x] `prefers-reduced-motion` respected

## TESTS

- [x] All pre-existing tests preserved and passing
- [x] API path composition — never `/apis`
- [x] Auth login / refresh / single-flight / 401-retry / logout races
- [x] `returnTo` safety
- [x] Relay cookie handling and allowlist
- [x] Category parsing, list state, mappers, errors
- [x] Ingredient parsing, list state, mappers, errors
- [x] Product parsing, price rules, list state, search serialization
- [x] Product create endpoint choice
- [x] Ingredient assignment diff
- [x] Product delete semantics
- [x] Availability parsing
- [x] Image URL handling
- [x] Dashboard aggregation helpers

## BUILD

- [x] `npm ci` clean
- [x] `npm run lint` clean
- [x] `npm run typecheck` clean
- [x] `npm test` all passing
- [x] `npm run build` succeeds
- [x] `.env.local` git-ignored and excluded from the artifact
- [x] `.env.example` documents every variable
- [x] Zero new runtime dependencies

## RUNTIME QA

- [x] `GET /api/health` reachable
- [x] Login against the live backend
- [x] Every request URL contains `/api/`, never `/apis/`
- [x] Hard reload keeps the session (relay refresh)
- [x] Hard reload on a deep route keeps the session
- [x] Logout, then reload cannot restore the session
- [x] Logout All Devices revokes sessions
- [x] Categories, Ingredients, Products screens load live data
- [x] Product availability toggle round-trips
- [x] Dashboard totals match the backend
- [x] Live create / update / delete round trip against the backend (temporary Ingredient created, renamed, deleted; catalogue left unchanged)
- [x] Product availability toggle round-trips and was restored to its original value
- [x] Side-by-side visual comparison against the seven reference images supplied
      inline in the remediation directive (see `SCREEN_TO_API_MAP.md` source note).
      Reference 4 was the Product-form target; Reference 1 the ordering interaction;
      Reference 2 the developer card to remove.

### Remediation-round runtime QA (against a local contract-shaped stub)

The live backend at `<configured backend host>:3500` answers `/api/health` with `200`, but the
supplied Admin credentials are rejected with `401 AUTH_INVALID_CREDENTIALS`, and the
live catalogue holds a single Category — which cannot exercise reordering at all.
This round's browser QA therefore ran against a local stub shaped from
`docs/e-menu-openapi.json` that **enforces `sortAt` uniqueness with `409`**, i.e. the
strictest reading of the contract.

- [x] Login, hard reload, deep-route reload, cross-route navigation, second hard reload — session retained
- [x] No token in `localStorage` / `sessionStorage` / `document.cookie` after login
- [x] No request URL contains `/apis`
- [x] Dashboard: no System Status, three real totals, three quick actions, real menu order
- [x] Reorder: drag, Arrow keys, Move buttons, live renumbering, announcements
- [x] `Save Order` persisted a full six-row rotation through a uniqueness-enforcing backend
- [x] `Reset Order` restored the saved order; saved order survived a hard reload
- [x] Product form composition measured against Reference 4 (grid, card placement, sticky bar, chips)
- [x] Discard dialog: modal, focus moved in, background inert, real Escape closes, focus restored to the trigger
- [x] No horizontal overflow at 1440 / 1280 / 1024 / 768 / 390 / 360, or at 200% text zoom
- [x] One `h1`, one `main`, skip link, no unlabelled control, no image missing `alt`, on all seven routes
- [x] No uncaught console errors

## NOT RUN — stated explicitly rather than assumed

- **Anything against the live backend this round.** The supplied credentials are
  rejected (`401 AUTH_INVALID_CREDENTIALS`), so no live login, read, write or
  reorder was performed. The reorder persistence path is proven against a
  uniqueness-enforcing stub and by 720-permutation unit tests, **not** against the
  owner's real data.
- Live confirmation that the real backend accepts a **park value** for `sortAt`.
  The contract places no `maximum` on `sortAt` and the plan prefers gaps below the
  current maximum, but this specific write has not been observed on the real server.
- Screen-reader pass with an actual assistive technology (NVDA / VoiceOver). Semantics, labelling, landmarks, focus management and live regions were verified programmatically in a real browser, which is not the same as a screen-reader walkthrough.
- Product **create** and image **upload** against the live backend. Covered by unit tests and exercised in the browser against the stub; nothing was written to the owner's catalogue or storage.
- Password change flow against the live backend. Running it would revoke every Admin session and change the owner's password.
- Touch interaction on physical devices. Narrow viewports were emulated, not touched.
