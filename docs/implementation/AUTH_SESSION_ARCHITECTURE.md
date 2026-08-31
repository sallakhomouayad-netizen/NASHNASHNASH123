# NASH Admin — Auth Session Architecture

Why the auth-only same-origin relay exists, what it does, and what it deliberately
does not do.

---

## 1. The problem, with evidence

The backend implements the documented contract correctly. Captured live against
`<configured backend origin>` on 2026-08-25 (values redacted):

```text
POST /api/admin/auth/login  ->  200
Set-Cookie: e_menu_refresh_token=<redacted>; Path=/api/admin/auth;
            Expires=<+30d>; HttpOnly; Secure; SameSite=Lax
Access-Control-Allow-Origin: http://localhost:4300
Access-Control-Allow-Credentials: true
```

Replaying that cookie server-to-server to `POST /api/admin/auth/refresh` returns
`200` with a rotated cookie, and the rotated access token authenticates every
Admin read. **The contract works.**

A browser at `http://localhost:4300`, however, cannot participate in that cookie,
for two independent reasons:

| Attribute | Consequence in this topology |
|---|---|
| `Secure` | The cookie arrives over plain **HTTP** from a bare IP. Browsers refuse to store a `Secure` cookie from a non-secure origin. Only `localhost` is exempt from that rule, and the cookie's origin is `<configured backend host>`, not `localhost`. |
| `SameSite=Lax` | `localhost:4300` → `<configured backend host>` is **cross-site**. `Lax` cookies are never attached to cross-site `fetch()` subresource requests. |

Either alone breaks refresh. Neither is fixable from the frontend:

- Removing `Secure` or setting `SameSite=None` are **backend response decisions**.
- §16 of the implementation directive forbids weakening security to make a test
  pass, and doing so would be the wrong trade regardless.

Without a fix, a hard reload drops the in-memory access token and the session
cannot be re-established — the release blocker in §12.

§17 authorises an **auth-only same-origin relay** on exactly this evidence.

---

## 2. What CORS already allows

The backend sends, on preflight for every Admin path:

```text
Access-Control-Allow-Origin: http://localhost:4300
Access-Control-Allow-Credentials: true
Access-Control-Allow-Methods: GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS
Access-Control-Allow-Headers: Authorization,Content-Type,Accept-Language
```

So **Bearer-authenticated feature calls work directly from the browser**. Only
the cookie is blocked. That is why the relay is scoped to auth alone: §17 states
"Do not proxy all APIs", and proxying the rest would add a pointless hop.

---

## 3. The resulting split

```text
Browser
  ├── Categories / Ingredients / Products / Images / Health
  │      └── direct → NEXT_PUBLIC_API_BASE_URL  (Bearer, no cookie)
  │
  └── login · refresh · logout · logout-all · password/change
         └── same-origin → /api/auth/*  (relay holds the cookie)
                └── server-to-server → <backend>/api/admin/auth/*
```

- **Access token**: memory only, in `AuthSessionController`. Never in
  `localStorage`, `sessionStorage`, IndexedDB, a readable cookie, or a URL.
- **Refresh token**: never reaches browser JavaScript. The relay stores it in its
  own `HttpOnly` cookie and replays it server-side.

---

## 4. The relay's cookie

```text
nash_admin_refresh=<value>; Path=/api/auth; HttpOnly; SameSite=Lax[; Max-Age=…][; Secure]
```

| Choice | Reason |
|---|---|
| Distinct name from `e_menu_refresh_token` | A stray value can never be mistaken for the other side's. |
| `Path=/api/auth` | Never attached to any other same-origin request, including page loads. |
| `HttpOnly` | Browser JavaScript cannot read it — the property that made the original design safe is preserved. |
| `SameSite=Lax` | Now genuinely same-site, so it is sent. |
| `Secure` only when the request is HTTPS | Setting it over `http://localhost` would make the browser drop the cookie — the exact failure being fixed. Derived from the request scheme and `X-Forwarded-Proto`. |
| `Max-Age` from the backend's own cookie | The relay never invents a session lifetime. |

---

## 5. Why it is not an open proxy

- **Five hard-coded route files.** `src/app/api/auth/{login,refresh,logout,logout-all,password/change}/route.ts`.
  There is **no catch-all segment**, so no request value can contribute to the
  upstream path. Anything else under `/api/auth/*` is a 404.
- **A fixed operation table.** `relay-operations.ts` maps each operation to a
  literal backend path. Verified by test against the OpenAPI document.
- **Header allowlist.** Only `Accept`, `Content-Type`, `Authorization` (where the
  operation requires it) and the reconstructed `Cookie` go upstream. Origin,
  Referer, User-Agent and every other browser header are dropped.
- **Body limit and re-serialization.** JSON bodies are capped at 4 KB, must parse
  to a plain object, and are re-serialized from the parsed value.
- **`redirect: "manual"`.** A redirect can never carry the `Authorization` header
  to another host.
- **`Bearer` format validated** before forwarding; a malformed header is a 401
  that never reaches the backend.
- **`Cache-Control: no-store`** on every relay response.

Verified live:

```text
POST /api/auth/../admin/categories          -> 404
POST /api/auth/admin/categories             -> 404
POST /api/auth/login/../../admin/products   -> 404
POST /api/auth/health                       -> 404
GET  /api/auth/refresh                      -> 405
POST /api/auth/login  (8 KB body)           -> 400 VALIDATION_FAILED
POST /api/auth/logout-all  (no Bearer)      -> 401 AUTHENTICATION_REQUIRED
```

---

## 6. Cookie lifecycle

| Operation | On success | On failure |
|---|---|---|
| `login` | store the returned cookie | clear |
| `refresh` | store the rotated cookie; if the backend did not rotate, leave the existing one untouched | clear — a dead session must not linger |
| `logout` | clear | clear |
| `logout-all` | clear | clear |
| `password/change` | clear — the backend revokes **all** sessions | clear |

`refresh` with no stored cookie short-circuits to `401
REFRESH_TOKEN_INVALID_OR_EXPIRED` **without** a backend round trip, and clears any
stale cookie.

---

## 7. Session-controller guarantees (unchanged, still enforced)

- **Single-flight refresh** — concurrent 401s share one refresh promise. Verified
  in the browser: one hard reload produced exactly **one** `/api/auth/refresh`.
- **At most one retry** per original request after recovery.
- **Termination barrier** — once logout, logout-all, or a password change begins,
  no new refresh, login, bootstrap, recovery, or authenticated request may start.
  A refresh that genuinely began earlier settles first, so backend revocation
  happens after it.
- **Generation counter** — a refresh that resolves after the session was cleared
  cannot revive it.
- **Password change** is modelled as a third termination kind whose backend call
  has already happened; a *failed* change leaves the session intact so the user
  can correct their input.

---

## 8. Verified behaviour

Server-to-server and in a real headless Chrome against the live backend:

| Check | Result |
|---|---|
| `GET /api/health` | 200 |
| Login through the relay | 200, cookie stored |
| Refresh through the relay | 200, cookie rotated |
| Refresh with no cookie | 401, no backend call |
| Hard reload on `/admin` | stays authenticated, exactly 1 refresh |
| Hard reload on `/admin/categories` | stays authenticated, data re-renders |
| Logout, then refresh | 401 |
| Pre-logout token replayed straight at the backend | 401 — revocation is server-side, not just a local cookie clear |
| Two sessions, one calls logout-all | both refresh tokens **and** the access token rejected |
| `localStorage` / `sessionStorage` / `document.cookie` after login | all empty |
| Any request URL containing `/apis/` | none |

---

## 9. If the backend topology changes

The relay keeps working unchanged when the backend is served same-origin or over
HTTPS — it is strictly more reliable than direct cookie participation, which is
why no second code path exists to rot.

`API_BASE_URL` (server-only, optional) lets the relay reach the backend over an
internal address while the browser keeps using `NEXT_PUBLIC_API_BASE_URL`. Both
are validated to end in exactly `/api`, so an `/apis` typo fails at startup
rather than becoming a confusing 404.
