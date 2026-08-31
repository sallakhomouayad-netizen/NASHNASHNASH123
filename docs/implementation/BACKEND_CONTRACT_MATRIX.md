# NASH Admin — Backend Contract Matrix

Generated **only** from backend evidence in `docs/`:

- `docs/e-menu-openapi.json` — *E-Menu Backend API*, OpenAPI `3.0.0`, info version `2.0`
- `docs/E-MENU_FRONTEND_PRODUCT_CHANGES_2026-08-20.md` — owner-supplied Product integration note
- `docs/BACKEND_CONTRACT_ALIGNMENT.md` — prior repository alignment checkpoint

Anything the backend documents do not state is marked **NOT DOCUMENTED**. Nothing here
is inferred from screenshots, from the cancelled Angular admin, or from framework
convention.

---

## 1. Global contract facts

| Fact | Value | Evidence |
|---|---|---|
| API base path | exactly `/api` (never `/apis`) | every key in `paths` is prefixed `/api` |
| Access token transport | `Authorization: Bearer <token>` | `components.securitySchemes.bearer` = `{type: http, scheme: bearer, bearerFormat: JWT}` |
| Refresh token transport | HttpOnly cookie named `e_menu_refresh_token` | `components.securitySchemes.refresh-cookie` = `{type: apiKey, in: cookie, name: e_menu_refresh_token}` |
| `servers` | `[]` — empty. Host is environment configuration, not contract | the `servers` array is empty |
| Error envelope | `{statusCode, code?, message, errors?[], error?}`; only `statusCode` + `message` required | `ApiErrorResponseDto.required` |
| Field validation envelope | `errors[]` of `{field, code, message}` — all three required | `ApiValidationErrorDto.required` |
| Pagination envelope | `{items[], meta:{page,pageSize,totalItems,totalPages}}` | `PaginationMetaDto`, `Paginated*ResponseDto` |
| Pagination limits | `page >= 1`; `pageSize` 1..100, default 20 | query parameter schemas on every list endpoint |
| Search length limit | `maxLength: 150` on every `search` / `q` parameter | query parameter schemas |
| Image upload constraint | JPEG, PNG or WEBP, **strictly smaller than 15 MB** | `UploadImageDto.properties.image.description` |
| Money transport | Product `price` is a JSON **string**, non-negative decimal, ≤2 decimal places | `CreateProductDto.price`; §7 of the 2026-08-20 note |

### Stable error codes (`ApiErrorCode` enum, verbatim)

`VALIDATION_FAILED`, `ACCEPT_LANGUAGE_REQUIRED`, `ACCEPT_LANGUAGE_UNSUPPORTED`,
`CATEGORY_NOT_FOUND`, `CATEGORY_HAS_PRODUCTS`, `CATEGORY_NAME_ALREADY_EXISTS`,
`CATEGORY_ARABIC_NAME_ALREADY_EXISTS`, `CATEGORY_SORT_ALREADY_EXISTS`,
`CATEGORY_UNIQUE_CONFLICT`, `INGREDIENT_NOT_FOUND`, `INGREDIENT_IN_USE`,
`INGREDIENT_NAME_ALREADY_EXISTS`, `INGREDIENT_ARABIC_NAME_ALREADY_EXISTS`,
`INGREDIENT_UNIQUE_CONFLICT`, `PRODUCT_INGREDIENT_ALREADY_ASSIGNED`,
`PRODUCT_INGREDIENT_NOT_FOUND`, `PRODUCT_INGREDIENT_PARENT_NOT_FOUND`,
`PRODUCT_NOT_FOUND`, `PRODUCT_CATEGORY_NOT_FOUND`,
`PRODUCT_HAS_ASSIGNED_INGREDIENTS`, `PRODUCT_NAME_ALREADY_EXISTS`,
`PRODUCT_ARABIC_NAME_ALREADY_EXISTS`, `PRODUCT_UNIQUE_CONFLICT`,
`IMAGE_URL_INVALID`, `IMAGE_URL_PROTOCOL_UNSUPPORTED`,
`IMAGE_URL_COMPONENTS_NOT_ALLOWED`, `IMAGE_URL_ORIGIN_MISMATCH`,
`IMAGE_URL_NOT_MANAGED`, `REQUEST_HOST_REQUIRED`, `REQUEST_ORIGIN_INVALID`,
`CATEGORY_IMAGE_REFERENCE_NOT_FOUND`, `PRODUCT_IMAGE_REFERENCE_NOT_FOUND`,
`IMAGE_FILE_INVALID`, `IMAGE_FILE_REQUIRED`, `IMAGE_FILE_TYPE_UNSUPPORTED`,
`IMAGE_FILE_TOO_LARGE`, `AUTH_INVALID_CREDENTIALS`, `AUTHENTICATION_REQUIRED`,
`ACCESS_TOKEN_INVALID_OR_EXPIRED`, `AUTH_SESSION_INVALID`,
`REFRESH_TOKEN_INVALID_OR_EXPIRED`, `PASSWORD_OTP_INVALID_OR_EXPIRED`,
`PASSWORD_CHANGE_TOKEN_INVALID_OR_EXPIRED`, `PASSWORD_CHANGE_TOKEN_INVALID`,
`PASSWORD_VERIFICATION_EXPIRED_OR_USED`, `RATE_LIMIT_EXCEEDED`.

### Validation codes (`ApiValidationErrorCode` enum, verbatim)

`REQUIRED`, `UNKNOWN_PROPERTY`, `INVALID_STRING`, `INVALID_INTEGER`,
`INVALID_BOOLEAN`, `INVALID_EMAIL`, `MIN_LENGTH`, `MAX_LENGTH`, `MIN_VALUE`,
`MAX_VALUE`, `INVALID_FORMAT`, `INVALID_VALUE`.

### `Accept-Language`

Declared **required** on exactly two Admin endpoints, with `enum: [en, ar]`:

- `GET /api/admin/categories`
- `GET /api/admin/ingredients`

It is **not** declared on any other Admin endpoint. The 2026-08-20 note adds that it
is no longer required for Admin Product search (normal or advanced) and must not be
sent just to steer Product search. For every other Admin endpoint the requirement is
**NOT DOCUMENTED**, so NASH Admin sends the header only where the contract declares it.

---

## 2. HEALTH

| Domain | Capability | Method | Endpoint | Auth | Credentials | Request | Response | Important Errors | Frontend Consumer | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| HEALTH | Liveness probe | GET | `/api/health` | none | omit | — | `200 HealthResponseDto {status: string}` | NOT DOCUMENTED beyond 200 | `features/dashboard/api/dashboard-api.ts` → `/admin` System Status | IMPLEMENTED |

---

## 3. AUTH

| Domain | Capability | Method | Endpoint | Auth | Credentials | Request | Response | Important Errors | Frontend Consumer | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| AUTH | Login | POST | `/api/admin/auth/login` | none | **cookie participation** (server sets HttpOnly refresh cookie) | `LoginDto {email, password}` | `200 AuthTokenResponseDto {accessToken, tokenType, accessTokenExpiresIn, refreshTokenExpiresAt}` | `400` invalid body · `401 AUTH_INVALID_CREDENTIALS` · `429 RATE_LIMIT_EXCEEDED` | `features/auth/api/auth-api.ts#login` → `/login` | IMPLEMENTED |
| AUTH | Refresh / rotate | POST | `/api/admin/auth/refresh` | `refresh-cookie` | **cookie participation** (reads + rotates) | no body | `200 AuthTokenResponseDto` | `401 REFRESH_TOKEN_INVALID_OR_EXPIRED` (missing, invalid, revoked or expired) | `auth-api.ts#refresh` via `lib/auth/session/session-controller.ts` (single-flight) | IMPLEMENTED |
| AUTH | Logout current session | POST | `/api/admin/auth/logout` | none declared | **cookie participation** (cookie identifies the session) | no body | `204` no body — session revoked, cookie cleared | NOT DOCUMENTED | `auth-api.ts#logout` → sidebar + `/admin/security` | IMPLEMENTED |
| AUTH | Logout all devices | POST | `/api/admin/auth/logout-all` | `bearer` | cookie participation | no body | `204` no body — all Admin sessions revoked, current cookie cleared | `401` missing/invalid/expired/revoked access token | `auth-api.ts#logoutAll` → `/admin/security`, separate confirmed action | IMPLEMENTED |
| PASSWORD | Request change OTP | POST | `/api/admin/auth/password/change-request` | `bearer` | omit | no body | `202` — verification email queued, no body | `401` · `429 RATE_LIMIT_EXCEEDED` | `features/security/api/password-api.ts#requestPasswordChange` | IMPLEMENTED |
| PASSWORD | Verify OTP | POST | `/api/admin/auth/password/verify` | `bearer` | omit | `VerifyPasswordChangeDto {code: string}` | `200 PasswordChangeVerificationResponseDto {verificationToken, expiresIn}` | `400` invalid body · `401 PASSWORD_OTP_INVALID_OR_EXPIRED` **or** invalid access token · `429` | `password-api.ts#verifyPasswordChange` | IMPLEMENTED |
| PASSWORD | Change password | POST | `/api/admin/auth/password/change` | `bearer` | **cookie participation** (server clears the cookie) | `ChangePasswordDto {verificationToken, newPassword}` — `newPassword` minLength **12**, maxLength **128** | `204` no body — password changed, **all** sessions revoked, cookie cleared | `400 PASSWORD_CHANGE_TOKEN_INVALID_OR_EXPIRED` / `PASSWORD_CHANGE_TOKEN_INVALID` / `PASSWORD_VERIFICATION_EXPIRED_OR_USED` · `401` | `auth-api.ts#changePassword` → `/admin/security` | IMPLEMENTED |

Contract-driven notes:

- `password/change` revokes **all** Admin sessions on success (OpenAPI response
  description). The frontend therefore treats a successful change as a full sign-out
  and routes to `/login`.
- `logout` declares no security scheme — the refresh cookie identifies the session.
  `logout-all` is Bearer-protected and is a **different** operation, never a synonym.
- The `401` on `password/verify` covers both a bad OTP and a bad access token, so the
  frontend must not report 401 as "wrong code" unconditionally.

---

## 4. CATEGORIES

| Domain | Capability | Method | Endpoint | Auth | Credentials | Request | Response | Important Errors | Frontend Consumer | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| CATEGORIES | List / search | GET | `/api/admin/categories` | `bearer` | omit | query `page` (≥1, def 1), `pageSize` (1..100, def 20), `search` (≤150); header **`Accept-Language: en\|ar` required** | `200 PaginatedCategoriesResponseDto` | `400` bad pagination/search/Accept-Language · `401` | `features/categories/api/category-api.ts#listCategories` → `/admin/categories` | IMPLEMENTED |
| CATEGORIES | Read one | GET | `/api/admin/categories/{id}` | `bearer` | omit | path `id: number` | `200 CategoryResponseDto` | `400` invalid id · `401` · `404 CATEGORY_NOT_FOUND` | `#getCategory` → `/admin/categories/[id]/edit` | IMPLEMENTED |
| CATEGORIES | Create | POST | `/api/admin/categories` | `bearer` | omit | `CreateCategoryDto` — required `name` (≤150), `nameAr` (≤150), `sortAt`; optional `description`, `descriptionAr`, `image` (absolute upload URL, ≤500) | `201 CategoryResponseDto` | `400` body or image reference (`CATEGORY_IMAGE_REFERENCE_NOT_FOUND`, `IMAGE_URL_*`) · `401` · `409 CATEGORY_NAME_ALREADY_EXISTS` / `CATEGORY_ARABIC_NAME_ALREADY_EXISTS` / `CATEGORY_SORT_ALREADY_EXISTS` / `CATEGORY_UNIQUE_CONFLICT` | `#createCategory` → `/admin/categories/new` | IMPLEMENTED |
| CATEGORIES | Update | PUT | `/api/admin/categories/{id}` | `bearer` | omit | `UpdateCategoryDto` — required `name`, `nameAr`, `sortAt`; `image` is **`nullable: true`**: omit = keep, URL = replace, `null` = **remove** | `200 CategoryResponseDto` | `400` · `401` · `404` · `409` conflicts as above | `#updateCategory` → `/admin/categories/[id]/edit` | IMPLEMENTED |
| CATEGORIES | Delete | DELETE | `/api/admin/categories/{id}` | `bearer` | omit | path `id` | `204` no body | `400` · `401` · `404 CATEGORY_NOT_FOUND` · `409 CATEGORY_HAS_PRODUCTS` — "contains Products or is otherwise in use" | `#deleteCategory` → list row action | IMPLEMENTED |
| MEDIA | Upload Category image | POST | `/api/admin/categories/images` | `bearer` | omit | `multipart/form-data`, field `image`, JPEG/PNG/WEBP, **< 15 MB** | `201 ImageUploadResponseDto {path, url}` | `400 IMAGE_FILE_REQUIRED` / `IMAGE_FILE_TYPE_UNSUPPORTED` / `IMAGE_FILE_INVALID` · `401` · `413 IMAGE_FILE_TOO_LARGE` | `#uploadCategoryImage` → Category form | IMPLEMENTED |

**Category image removal is SUPPORTED.** `UpdateCategoryDto.image` is explicitly
`nullable: true` and documents: *"Omit to preserve the existing image, provide a URL
to replace it, or send null to remove it."*

`CategoryResponseDto` exposes `id`, `name`, `nameAr`, `description` (nullable),
`descriptionAr` (nullable), `sortAt`, `image` (nullable absolute URL), `createdAt`,
`updatedAt`. There is **no Product count** and **no reorder endpoint**.

### 4.1 Category ordering — the exact capability

This is the whole surface for changing a Category's position:

| Question | Answer, from the contract |
|---|---|
| Dedicated reorder / bulk-sort endpoint? | **No.** No `/reorder`, no `/sort`, no batch or PATCH-collection route exists anywhere in the document. |
| Only mechanism? | `PUT /api/admin/categories/{id}` with `UpdateCategoryDto`. |
| Required body fields | `name`, `nameAr`, `sortAt` — an order-only change must still restate identity. |
| `sortAt` type | `type: number`. No `minimum`, no `maximum`, no `format: int32`, no `multipleOf`. Fractional values are not forbidden by the schema. |
| Is `sortAt` unique? | **Yes.** The documented `ApiErrorCode` enum contains **`CATEGORY_SORT_ALREADY_EXISTS`** (and the broader `CATEGORY_UNIQUE_CONFLICT`). Two Categories cannot hold the same `sortAt`. |
| Atomic across rows? | **No.** N rows means N requests, with no transaction and no rollback. |

**Consequence — a park step is forced, not invented.** Reordering a list is a
permutation, so the set of occupied `sortAt` values is identical before and after.
Because those values are unique, *no* write order avoids a collision: the first
write must land on a value another row still holds, which is exactly
`CATEGORY_SORT_ALREADY_EXISTS`. Unwinding each cycle therefore requires first
moving one of its rows to a value outside the occupied set.

**The persistence algorithm** (`features/categories/model/category-reorder.ts`):

1. **Reuse, never invent, final values.** The existing `sortAt` multiset is sorted
   ascending and reassigned to the new row order. Every final value written is one
   the backend already stores, and rows that did not move are not written at all.
2. **Write whatever is already free**, repeatedly, in dependency order.
3. **When only a cycle remains, park one row** at the smallest positive integer
   that is neither currently occupied nor the target of a pending write — so a
   park can never collide with a later step. On a sparse ordering this reuses an
   existing gap and never exceeds the current maximum.
4. **Place the parked row** once its target frees up.

`tests/phase8/category-reorder.test.mjs` replays the plan for **all 720
permutations of six rows** and asserts that no step ever lands on a value another
row still holds.

**Non-atomicity is surfaced, never hidden.** `applyCategoryReorder` runs steps
strictly sequentially, stops at the first failure, and reports how many steps
succeeded plus which rows are left on a temporary value. The UI then re-reads the
authoritative list and says so in words. Nothing claims an atomic save.

**Scope guard.** Reordering renumbers across the whole Category set, so the UI only
offers it when the current view provably holds every row — no active search and a
single page of results. Otherwise the plain table is shown with a note explaining
how to get the reorderable one.

---

## 5. INGREDIENTS

| Domain | Capability | Method | Endpoint | Auth | Credentials | Request | Response | Important Errors | Frontend Consumer | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| INGREDIENTS | List / search | GET | `/api/admin/ingredients` | `bearer` | omit | query `page`, `pageSize` (1..100), `search` (≤150); header **`Accept-Language: en\|ar` required** | `200 PaginatedIngredientsResponseDto` | `400` · `401` | `features/ingredients/api/ingredient-api.ts#listIngredients` → `/admin/ingredients` | IMPLEMENTED |
| INGREDIENTS | Read one | GET | `/api/admin/ingredients/{id}` | `bearer` | omit | path `id` | `200 IngredientResponseDto {id, name, nameAr, createdAt, updatedAt}` | `400` · `401` · `404 INGREDIENT_NOT_FOUND` | `#getIngredient` → `/admin/ingredients/[id]/edit` | IMPLEMENTED |
| INGREDIENTS | Create | POST | `/api/admin/ingredients` | `bearer` | omit | `CreateIngredientDto` — required `name` (≤150), `nameAr` (≤150) | `201 IngredientResponseDto` | `400 VALIDATION_FAILED` · `401` · `409 INGREDIENT_NAME_ALREADY_EXISTS` / `INGREDIENT_ARABIC_NAME_ALREADY_EXISTS` / `INGREDIENT_UNIQUE_CONFLICT` | `#createIngredient` → `/admin/ingredients/new` | IMPLEMENTED |
| INGREDIENTS | Update | PUT | `/api/admin/ingredients/{id}` | `bearer` | omit | `UpdateIngredientDto` — required `name`, `nameAr` | `200 IngredientResponseDto` | `400` · `401` · `404` · `409` conflicts as above | `#updateIngredient` → `/admin/ingredients/[id]/edit` | IMPLEMENTED |
| INGREDIENTS | Delete | DELETE | `/api/admin/ingredients/{id}` | `bearer` | omit | path `id` | `204` no body | `400` · `401` · `404` · `409 INGREDIENT_IN_USE` — "referenced by one or more Products" | `#deleteIngredient` → list row action | IMPLEMENTED |

There is **no Ingredient image** and **no Ingredient description** in the contract.
`IngredientResponseDto` has exactly `id`, `name`, `nameAr`, `createdAt`, `updatedAt`.

---

## 6. PRODUCTS

| Domain | Capability | Method | Endpoint | Auth | Credentials | Request | Response | Important Errors | Frontend Consumer | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| PRODUCTS | List / search (flat) | GET | `/api/admin/products` | `bearer` | omit | query `page`, `pageSize` (1..100), `search` (≤150 — matches `name` **or** `nameAr`) | `200 PaginatedProductsResponseDto` | `400` · `401` | `product-api.ts#listProducts` — available; the catalogue prefers `/details` | IMPLEMENTED |
| PRODUCTS | List / search **with ingredients** | GET | `/api/admin/products/details` | `bearer` | omit | query `page`, `pageSize`, `search` (Product `name`/`nameAr` only) | `200 PaginatedProductDetailsResponseDto` — each item carries `ingredients[]` | `400` · `401` | `#listProductDetails` → `/admin/products` (avoids N+1) | IMPLEMENTED |
| PRODUCTS | Advanced search | GET | `/api/admin/products/search/advanced` | `bearer` | omit | query `page`, `pageSize`, **`q` REQUIRED** (≤150) — matches Product `name`/`nameAr` **and** Ingredient `name`/`nameAr`; **not** Category names | `200 PaginatedProductsResponseDto`; ranking Product-name → Ingredient-only → `id` ASC | `400` · `401` | `#advancedSearchProducts` → `/admin/products` search-mode control | IMPLEMENTED |
| PRODUCTS | Read one | GET | `/api/admin/products/{id}` | `bearer` | omit | path `id` | `200 ProductResponseDto` | `400` · `401` · `404 PRODUCT_NOT_FOUND` | `#getProduct` → `/admin/products/[id]/edit` | IMPLEMENTED |
| PRODUCTS | Create (Product only) | POST | `/api/admin/products` | `bearer` | omit | `CreateProductDto` — required `name`, `nameAr`, `categoryId`, `price` (string), **`image` required**; optional `description`, `descriptionAr` | `201 ProductResponseDto` | `400` body / `PRODUCT_CATEGORY_NOT_FOUND` / image reference · `401` · `409 PRODUCT_NAME_ALREADY_EXISTS` / `PRODUCT_ARABIC_NAME_ALREADY_EXISTS` / `PRODUCT_UNIQUE_CONFLICT` | `#createProduct` → `/admin/products/new` when **zero** Ingredients selected | IMPLEMENTED |
| PRODUCTS | Create **atomic** with Ingredients | POST | `/api/admin/products/with-ingredients` | `bearer` | omit | `CreateProductWithIngredientsDto` — as above **plus required `ingredientIds: number[]`** (≥1 item, integers ≥1, **unique**) | `201 ProductDetailsResponseDto` | `400` body / duplicate ids `VALIDATION_FAILED` / `PRODUCT_CATEGORY_NOT_FOUND` · `401` · `404 INGREDIENT_NOT_FOUND` · `409` name conflicts | `#createProductWithIngredients` → `/admin/products/new` when ≥1 Ingredient selected | IMPLEMENTED |
| PRODUCTS | Update | PUT | `/api/admin/products/{id}` | `bearer` | omit | `UpdateProductDto` — required `name`, `nameAr`, `categoryId`, `price`; optional `description`, `descriptionAr`, `image` (**"Omit to preserve the current image"**, NOT nullable) | `200 ProductResponseDto` | `400` · `401` · `404` · `409` name conflicts | `#updateProduct` → `/admin/products/[id]/edit` | IMPLEMENTED |
| PRODUCTS | Change availability | PATCH | `/api/admin/products/{id}/availability` | `bearer` | omit | `UpdateProductAvailabilityDto {isAvailable: boolean}` | `200 ProductResponseDto` — authoritative reconciliation | `400` · `401` · `404` | `#setProductAvailability` → catalogue toggle + edit screen | IMPLEMENTED |
| PRODUCTS | Delete (**restrictive**) | DELETE | `/api/admin/products/{id}` | `bearer` | omit | path `id`, no body | `204` no body | `400` · `401` · `404 PRODUCT_NOT_FOUND` · **`409 PRODUCT_HAS_ASSIGNED_INGREDIENTS`** | `#deleteProduct` → first-stage delete | IMPLEMENTED |
| PRODUCTS | Delete **aggregate** | DELETE | `/api/admin/products/{id}/with-ingredients` | `bearer` | omit | path `id`, **no request body** | `204` no body — assignments + Product deleted atomically; Ingredient master records untouched | `400` · `401` · `404` · `409` concurrent change | `#deleteProductWithIngredients` → second, explicit confirmation only | IMPLEMENTED |
| PRODUCT-INGREDIENTS | List assignments | GET | `/api/admin/products/{productId}/ingredients` | `bearer` | omit | path `productId` | `200` **bare array** of `IngredientResponseDto` — not paginated, no envelope | `400` · `401` · `404 PRODUCT_NOT_FOUND` | `#listProductIngredients` → `/admin/products/[id]/edit` load | IMPLEMENTED |
| PRODUCT-INGREDIENTS | Assign one | POST | `/api/admin/products/{productId}/ingredients/{ingredientId}` | `bearer` | omit | paths only, no body | `201 ProductIngredientResponseDto {id, productId, ingredientId}` | `400` · `401` · `404` Product or Ingredient · `409 PRODUCT_INGREDIENT_ALREADY_ASSIGNED` | `#assignProductIngredient` → edit-screen diff | IMPLEMENTED |
| PRODUCT-INGREDIENTS | Remove one | DELETE | `/api/admin/products/{productId}/ingredients/{ingredientId}` | `bearer` | omit | paths only, no body | `204` no body | `400` · `401` · `404 PRODUCT_INGREDIENT_NOT_FOUND` / `PRODUCT_INGREDIENT_PARENT_NOT_FOUND` | `#unassignProductIngredient` → edit-screen diff | IMPLEMENTED |
| MEDIA | Upload Product image | POST | `/api/admin/products/images` | `bearer` | omit | `multipart/form-data`, field `image`, JPEG/PNG/WEBP, **< 15 MB** | `201 ImageUploadResponseDto {path, url}` | `400 IMAGE_FILE_*` · `401` · `413 IMAGE_FILE_TOO_LARGE` | `#uploadProductImage` → Product create/edit | IMPLEMENTED |

### Product contract points that shape the UI

1. **`image` is required on create** — `CreateProductDto.required` includes `image`. A
   Product cannot be created without an uploaded image.
2. **Product image removal is NOT SUPPORTED.** `UpdateProductDto.image` is a plain
   `string`; it is *not* `nullable`, and its description is only "Omit to preserve the
   current image." Contrast `UpdateCategoryDto.image`, which *is* `nullable` and
   documents `null` as removal. Product image therefore supports **replace** only.
3. **`price` is a string** on the wire, everywhere. Never parse it to a number and
   send a number back.
4. **Send the absolute `url`** from the upload response — never the relative `path`,
   never a hand-assembled URL. `IMAGE_URL_NOT_MANAGED`, `IMAGE_URL_ORIGIN_MISMATCH`
   and `IMAGE_URL_COMPONENTS_NOT_ALLOWED` exist to reject anything else.
5. **There is no atomic Product *edit* with Ingredients.** Atomicity exists only for
   `POST /with-ingredients` and `DELETE /{id}/with-ingredients`. Editing a Product's
   Ingredients requires the per-assignment endpoints, so the edit screen must report
   partial success honestly.
6. **Restrictive and aggregate delete are separate operations.** No `cascade` flag
   exists, and §13 of the 2026-08-20 note explicitly forbids hiding the distinction
   behind one method.
7. **`ingredientIds` must be non-empty** for `POST /with-ingredients`. Creating a
   Product with no Ingredients must use `POST /admin/products`.

### Search scope matrix (§12 of the 2026-08-20 note)

| Endpoint | Product EN | Product AR | Ingredient EN | Ingredient AR | Category | `Accept-Language` for search |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `GET /admin/products?search=` | Yes | Yes | No | No | No | Not required |
| `GET /admin/products/details?search=` | Yes | Yes | No | No | No | Not required |
| `GET /admin/products/search/advanced?q=` | Yes | Yes | Yes | Yes | **No** | Not required |
| `GET /menu/products?search=` | Yes | Yes | No | No | No | Matching no; response localization **yes** |

---

## 7. PUBLIC MENU — read for model understanding only

| Domain | Capability | Method | Endpoint | Auth | Notes | Frontend Consumer | Status |
|---|---|---|---|---|---|---|---|
| MENU | Categories | GET | `/api/menu/categories` | none | `MenuCategoryResponseDto`, single-language projection | — | NOT REQUIRED |
| MENU | Products of a Category | GET | `/api/menu/categories/{categoryId}/products` | none | available Products only | — | NOT REQUIRED |
| MENU | Products list / search | GET | `/api/menu/products` | none | requires exact `Accept-Language: en\|ar` for response language | — | NOT REQUIRED |
| MENU | Product by id | GET | `/api/menu/products/{productId}` | none | available Products only | — | NOT REQUIRED |

The public menu confirms `isAvailable` gates public visibility, which is why Admin
availability is an operational control rather than cosmetic metadata. NASH Admin
itself never calls `/api/menu/*`.

---

## 8. Capabilities the backend does NOT expose

Each is absent from the OpenAPI document. Listed because a plausible admin UI might
assume them.

| Assumed capability | Reality | Consequence |
|---|---|---|
| Filter Products by Category | No `categoryId` query parameter on any Product list endpoint | No Category filter control |
| Sort by column | No `sort` / `order` query parameter anywhere | No sortable column headers |
| Filter by availability | No `isAvailable` query parameter | No availability filter |
| Category → Product count | Not a field on `CategoryResponseDto` | Never rendered |
| Atomic Category reorder | No reorder or batch endpoint. Drag-to-reorder **is** implemented, but as N sequential `PUT`s with a park step (see §4.1) | Reorder is offered and works; it is reported as non-atomic, and partial failure names the rows left on a temporary value |
| Remove a Product image | `UpdateProductDto.image` is non-nullable | Replace only |
| Bulk delete / bulk availability | No bulk endpoints | Row-level actions only |
| Current admin identity (`/me`) | No such endpoint; `AuthTokenResponseDto` carries no user fields | The shell never displays an admin name or email |
| Counts / aggregates endpoint | None | Dashboard totals come from `meta.totalItems` of `pageSize=1` list calls |
| Revenue / orders / customers / traffic | No such domain exists in the API at all | No such metric is ever displayed |

---

## 9. Runtime evidence — refresh cookie in the browser topology

Captured live against `<configured backend origin>` from this workstation on
2026-08-25. Values redacted.

`POST /api/admin/auth/login` → `200`, with:

```text
Set-Cookie: e_menu_refresh_token=<redacted>; Path=/api/admin/auth;
            Expires=<+30d>; HttpOnly; Secure; SameSite=Lax
Access-Control-Allow-Origin: http://localhost:4300
Access-Control-Allow-Credentials: true
X-RateLimit-Limit: 5   (login is rate limited to 5 per 60s)
```

Server-to-server, replaying that cookie to `POST /api/admin/auth/refresh` returns
`200` with a rotated `Set-Cookie`, and the rotated access token authenticates
`GET /admin/categories`, `/admin/ingredients`, `/admin/products`,
`/admin/products/details` — all `200`. **The backend contract works exactly as
documented.**

The browser, however, cannot participate in that cookie from
`http://localhost:4300`:

| Diagnostic (§16 checklist) | Result |
|---|---|
| `Set-Cookie` present on login? | **Yes** |
| `HttpOnly`? | **Yes** |
| `Secure`? | **Yes** — and the connection is plain `http://` to a bare IP, so browsers reject the cookie. Only `localhost` origins are exempt from the Secure/secure-context rule |
| `SameSite`? | **Lax** — `localhost:4300` → `<configured backend host>` is cross-site, and Lax cookies are not sent on cross-site `fetch()` |
| `Domain`? | not set — host-only for `<configured backend host>` |
| `Path`? | `/api/admin/auth` |
| Cookie stored by the browser? | **No** (Secure over an insecure origin) |
| Cookie sent with refresh? | **No** (would also be blocked by SameSite=Lax) |
| Refresh status when the cookie *is* sent? | **200**, rotated |

Two independent, browser-enforced blockers. Neither can be fixed from the frontend
without weakening security — stripping `Secure` or setting `SameSite=None` are
backend response decisions, and §16 forbids weakening security to make a test pass.

Per §17 of the implementation directive, this evidence authorises an **auth-only
same-origin relay**. See `AUTH_SESSION_ARCHITECTURE.md`.
