# NASH Admin — Screen-to-API Contract Map

Maps every function the design family calls for onto what `docs/e-menu-openapi.json`
and `docs/E-MENU_FRONTEND_PRODUCT_CHANGES_2026-08-20.md` actually support.

Categories used:

- **SUPPORTED** — a documented endpoint provides it directly.
- **SUPPORTED WITH ADAPTATION** — the capability exists but the contract shape forces
  a different interaction than a naive reading of the design implies.
- **NOT BACKEND-SUPPORTED** — no endpoint, parameter or DTO field provides it. The
  control is removed and the layout rebalanced.
- **PRESENTATION ONLY** — purely visual; no server capability involved.

> ## Source note — where the design intent comes from
>
> `docs/design-references/` does not exist on disk; the only raster asset in the
> tree is `public/brand/nash-logo.png`. The reference images were instead supplied
> **inline in the remediation directive**, and were reviewed directly:
>
> | Ref | Subject | Role in this build |
> |---|---|---|
> | 1 | Category ordering table — drag handle, visible positions 1…6 | Defines the reorder interaction |
> | 2 | Current dashboard with `System Status / Backend API / Connected` circled | Marks the developer card to remove |
> | 3 | Current Products list | Current-state evidence |
> | 4 | **Premium Product form** — two-column, image panel, chips, sticky bar | The visual quality target |
> | 5 | Current Add New Product | The screen to elevate |
> | 6 | Current Add New Category | Consistency target |
> | 7 | Current Ingredients list | Consistency target |
>
> Two things the references show are **deliberately not reproduced**, because the
> contract does not support them, per the directive's own instruction not to
> fabricate server behaviour or design data:
>
> - Ref 1's **`18 products` / `9 products` column** — `CategoryResponseDto` has no
>   product count, and no endpoint returns one.
> - Ref 4's **`96/300 chars` counter**, **image `Remove` button**, **`SYP` currency
>   suffix**, and **`Last saved today at 2:41 PM`** — no `maxLength` on
>   `description`, `UpdateProductDto.image` is non-nullable, no currency appears
>   anywhere in the contract, and the frontend has no save timestamp to report.
>
> Every row's classification below is driven by backend evidence, independent of
> the images.

---

## 1. `categories.png` — Categories list

| Screen function | Classification | Backend evidence | Implementation |
|---|---|---|---|
| Category list with paging | **SUPPORTED** | `GET /admin/categories` → `PaginatedCategoriesResponseDto` | Server pagination; `page`/`pageSize`/`search` owned by the URL |
| Server search by name | **SUPPORTED** | `search` query parameter, `maxLength: 150` | Debounced (325 ms), superseded requests aborted |
| Rows per page selector | **SUPPORTED** | `pageSize` 1..100 | Offered as 10 / 20 / 50 |
| Category thumbnail | **SUPPORTED** | `CategoryResponseDto.image` — nullable absolute URL | Rendered with a lettermark fallback when null or the URL fails |
| Order column with visible positions | **SUPPORTED** | `CategoryResponseDto.sortAt` | Rendered as the row's display position (1…N), matching Ref 1 |
| Last-updated column | **SUPPORTED** | `updatedAt` (date-time) | `Intl.DateTimeFormat("en")` |
| Create Category | **SUPPORTED** | `POST /admin/categories` | `/admin/categories/new` |
| Edit Category | **SUPPORTED** | `PUT /admin/categories/{id}` | `/admin/categories/[id]/edit` |
| Delete Category | **SUPPORTED** | `DELETE /admin/categories/{id}` | Confirmation dialog; `409 CATEGORY_HAS_PRODUCTS` surfaced as "in use" |
| Replace Category image | **SUPPORTED** | `UpdateCategoryDto.image` accepts a URL | Upload → send returned absolute `url` |
| **Remove** Category image | **SUPPORTED** | `UpdateCategoryDto.image` is `nullable: true`, documented as "send null to remove it" | Explicit Remove action sends `image: null` |
| **Product count per Category** | **NOT BACKEND-SUPPORTED** | `CategoryResponseDto` has no count field, and there is no aggregate endpoint | Column omitted. Deriving it would need one Product request per row (N+1) and still could not be filtered by Category — see below |
| **Drag-to-reorder rows** (Ref 1) | **SUPPORTED WITH ADAPTATION** | No reorder, batch or move endpoint exists. The only mechanism is `PUT /admin/categories/{id}` with `sortAt`, and `sortAt` is unique — `CATEGORY_SORT_ALREADY_EXISTS` is in the documented `ApiErrorCode` enum | Drag handle, Arrow-key reorder, and Move up/down buttons all edit a **local draft**. Save Order persists it as N sequential `PUT`s using the park-then-place plan in `BACKEND_CONTRACT_MATRIX.md` §4.1. It is **not atomic** and never claims to be: partial failure re-reads the server and names any row left on a temporary value. Offered only when the view holds every row (no search, one page) |
| Save / Reset order, dirty state | **PRESENTATION ONLY** | — | Draft state is client-side; Save Order is the only thing that writes |
| **Sortable column headers** | **NOT BACKEND-SUPPORTED** | No `sort` / `order` query parameter | Headers are static labels; list order is the backend's |
| **Bulk select / bulk delete** | **NOT BACKEND-SUPPORTED** | No bulk endpoint | Row-level actions only |
| Table density, hairlines, ivory canvas | **PRESENTATION ONLY** | — | Design tokens |

---

## 2. `products-list.png` — Products catalogue

| Screen function | Classification | Backend evidence | Implementation |
|---|---|---|---|
| Product list with paging | **SUPPORTED** | `GET /admin/products/details` → `PaginatedProductDetailsResponseDto` | `/details` is used so each row's `ingredients[]` arrives in the same request |
| Product name + thumbnail | **SUPPORTED** | `ProductDetailsResponseDto.name`, `.image` (absolute URL) | Image is required by the create contract, so it is always present |
| **Category column** | **SUPPORTED WITH ADAPTATION** | `ProductDetailsResponseDto` exposes `categoryId` only — **no category name** | One bounded `GET /admin/categories` page fetch builds an id→name lookup for the rows on screen. Not one request per row |
| Price column | **SUPPORTED** | `price` (decimal string) | Formatted for display; the original string is what is sent back |
| Availability column | **SUPPORTED** | `isAvailable` boolean | Text status **plus** colour, never colour alone |
| Availability toggle in the row | **SUPPORTED** | `PATCH /admin/products/{id}/availability` | Reconciled from the `200 ProductResponseDto`; duplicate mutation blocked while pending |
| Last-updated column | **SUPPORTED** | `updatedAt` | Formatted date |
| Search Products | **SUPPORTED** | `search` on `/details` — matches `name` **or** `nameAr` | Debounced, URL-owned, superseded responses discarded |
| Ingredient-aware search | **SUPPORTED WITH ADAPTATION** | `GET /admin/products/search/advanced` with **required `q`** matches Product *and* Ingredient names — but returns `PaginatedProductsResponseDto`, i.e. **without** `ingredients[]` | Explicit two-mode search control ("Products" / "Products + ingredients"). Advanced-mode rows omit the ingredient chips rather than fabricate them |
| Edit / Delete row actions | **SUPPORTED** | `PUT`, `DELETE /admin/products/{id}` | See §5 for the two-stage delete |
| **Filter by Category** | **NOT BACKEND-SUPPORTED** | No `categoryId` parameter on `/admin/products`, `/details`, or `/search/advanced`. §5 of the 2026-08-20 note states advanced search deliberately **stopped** matching Category names | Control omitted. Client-filtering one page would misrepresent the whole catalogue, which §22 forbids |
| **Filter by availability** | **NOT BACKEND-SUPPORTED** | No `isAvailable` query parameter | Control omitted |
| **Sortable column headers** | **NOT BACKEND-SUPPORTED** | No `sort` / `order` parameter | Static headers |
| **Bulk actions** | **NOT BACKEND-SUPPORTED** | No bulk endpoint | Row-level only |

---

## 3. `product-edit.png` — Edit Product

| Screen function | Classification | Backend evidence | Implementation |
|---|---|---|---|
| Back to Products | **PRESENTATION ONLY** | — | Guarded by the unsaved-changes dialog |
| Name | **SUPPORTED** | `UpdateProductDto.name` required, ≤150 | |
| Description | **SUPPORTED** | `UpdateProductDto.description` optional | `ProductResponseDto.description` is nullable |
| **Description character counter** (Ref 4 shows `96/300 chars`) | **NOT BACKEND-SUPPORTED** | Neither `CreateProductDto.description` nor `UpdateProductDto.description` declares a `maxLength` | No counter. Displaying `/300` would invent a limit the server does not enforce |
| **`SYP` currency suffix** (Ref 4) | **NOT BACKEND-SUPPORTED** | No currency field, unit or locale appears anywhere in the contract | Price is shown unqualified |
| **`Last saved today at 2:41 PM`** (Ref 4) | **NOT BACKEND-SUPPORTED** | Nothing reports a last-save time, and the client has not observed one on first load | The status line reports only what is known: `No changes` / `Unsaved changes` / `Saving…` / `Saved with exceptions` |
| Two-column workspace, chips, premium image panel (Ref 4) | **PRESENTATION ONLY** | — | Implemented: main 2fr / support 0.92fr, sticky support cards, chips with per-chip remove, sticky status bar |
| Category select | **SUPPORTED** | `UpdateProductDto.categoryId` required | Options from `GET /admin/categories` (bounded page size) |
| Price | **SUPPORTED WITH ADAPTATION** | `price` is a **decimal string**, ≤2 decimals | Text input with a decimal pattern, validated client-side, transmitted verbatim as a string. Never converted to a JSON number |
| Product image — replace | **SUPPORTED** | `POST /admin/products/images` → `{path, url}`; `UpdateProductDto.image` accepts the absolute `url` | The returned `url` is sent unmodified |
| **Product image — remove** | **NOT BACKEND-SUPPORTED** | `UpdateProductDto.image` is a non-nullable `string`, documented only as "Omit to preserve the current image". `CreateProductDto` **requires** `image`. Compare `UpdateCategoryDto.image`, which *is* `nullable` | No Remove control on Product images. The panel presents Replace only, and states that every Product must keep an image. Sending `null` purely because the mockup shows a Remove button would be fabricating server behaviour |
| Ingredients selector | **SUPPORTED WITH ADAPTATION** | Current set from `GET /admin/products/{id}/ingredients` (bare array). Changes via `POST` / `DELETE /admin/products/{productId}/ingredients/{ingredientId}` — **there is no atomic edit-with-ingredients endpoint** | A diff is computed and applied as individual assign/unassign calls after the Product `PUT`. Partial failure is reported truthfully and authoritative state is re-fetched — never "Everything saved" |
| Availability control | **SUPPORTED** | `PATCH /admin/products/{id}/availability` | Separate from the Product `PUT`, because the contract keeps them separate |
| Sticky bottom save bar, dirty / saved / pending states | **PRESENTATION ONLY** | — | Live-region status text |
| Save Changes | **SUPPORTED** | `PUT /admin/products/{id}` | `409` name conflicts mapped to the Name field |
| **Atomic "save everything at once"** | **NOT BACKEND-SUPPORTED** | Atomicity exists only for `POST /with-ingredients` and `DELETE /{id}/with-ingredients` | The edit screen coordinates and reports honestly instead of claiming a transaction |

### Product **create** (`/admin/products/new`, same design family)

| Screen function | Classification | Backend evidence | Implementation |
|---|---|---|---|
| Create with Ingredients selected | **SUPPORTED** | `POST /admin/products/with-ingredients` is atomic; `ingredientIds` required, ≥1, unique | Used whenever ≥1 Ingredient is selected — no assign loop |
| Create with no Ingredients | **SUPPORTED** | `POST /admin/products`; `ingredientIds` must be non-empty on the aggregate endpoint, so it cannot be used here | Endpoint chosen from the selection count |
| Image required at create | **SUPPORTED WITH ADAPTATION** | `CreateProductDto.required` includes `image` | The form blocks submission until an upload has succeeded, and says so |

---

## 4. `unsaved-changes.png` — Discard-changes dialog

| Screen function | Classification | Notes |
|---|---|---|
| "Discard unsaved changes?" dialog | **PRESENTATION ONLY** | Native `<dialog>` + `showModal()`: real dialog semantics, focus trap, focus restoration, Escape, inert background |
| "Stay on page" / "Discard changes" | **PRESENTATION ONLY** | Destructive styling on discard only |
| Browser close / reload protection | **PRESENTATION ONLY** | `beforeunload`, registered only while genuinely dirty |
| In-app navigation interception | **PRESENTATION ONLY** | Every in-app exit routes through explicit guarded handlers. Next.js router internals are **not** monkey-patched (§30) |
| Reduced motion | **PRESENTATION ONLY** | `prefers-reduced-motion` respected |

---

## 5. Destructive Product delete flow

| Step | Classification | Backend evidence | Implementation |
|---|---|---|---|
| First confirmation → safe delete | **SUPPORTED** | `DELETE /admin/products/{id}` is restrictive | Always attempted first |
| Product has assigned Ingredients | **SUPPORTED** | `409 PRODUCT_HAS_ASSIGNED_INGREDIENTS` | Detected from the stable `code` |
| Second, explicit confirmation → aggregate delete | **SUPPORTED** | `DELETE /admin/products/{id}/with-ingredients`, no body, `204` | Only reached after the user confirms a second time. The dialog states: the Product is removed, its assignments are removed, and Ingredient library records are **not** deleted |
| **A single `cascade=true` delete** | **NOT BACKEND-SUPPORTED** | No such parameter; §13 of the note forbids hiding the distinction | Two named operations, never one overloaded call |
| **Frontend detach loop before delete** | **NOT BACKEND-SUPPORTED** | §10 of the note explicitly forbids it | Not implemented |

---

## 6. `dashboard.png` — Dashboard

| Screen function | Classification | Backend evidence | Implementation |
|---|---|---|---|
| Products total | **SUPPORTED** | `meta.totalItems` from `GET /admin/products?page=1&pageSize=1` | One tiny request, no dataset download |
| Categories total | **SUPPORTED** | `meta.totalItems` from `GET /admin/categories?page=1&pageSize=1` | Same |
| Ingredients total | **SUPPORTED** | `meta.totalItems` from `GET /admin/ingredients?page=1&pageSize=1` | Same |
| ~~API / backend status card~~ | **REMOVED — developer diagnostics** | `GET /api/health` exists and still backs `DashboardApi.checkHealth`, but backend connectivity is infrastructure information, not bakery-management information (Ref 2, circled) | **No status card is rendered and the dashboard does not call `/health`.** The capability remains on the API for internal use |
| Quick actions (Add Product / Category / Ingredient) | **PRESENTATION ONLY** | — | Three balanced cards across the full width; links to the create routes |
| Menu order preview | **SUPPORTED** | First page of `GET /admin/categories`, in stored `sortAt` order | Ordered chips showing the real menu sequence, with a link to the reorderable list. Nothing is ranked or computed |
| Contextual catalogue guidance | **SUPPORTED** | Derived from the three real totals only | e.g. "1 Product across 1 Category" — rendered only from fetched values, with a distinct empty-state message |
| **Revenue, orders, sales, customers** | **NOT BACKEND-SUPPORTED** | No orders, payments, customers or analytics domain exists anywhere in the API | Never displayed |
| **Conversion rate, profit, traffic** | **NOT BACKEND-SUPPORTED** | Same | Never displayed |
| **Time-series / trend charts** | **NOT BACKEND-SUPPORTED** | No historical or aggregate endpoint. `createdAt` / `updatedAt` exist per record but reconstructing a trend would require downloading the whole catalogue, which §32 forbids | No chart. §33: "Beautiful whitespace and useful actions are preferable to fake analytics" |
| **Recent activity feed** | **NOT BACKEND-SUPPORTED** | No audit or activity endpoint | Omitted |
| **Signed-in admin name / avatar** | **NOT BACKEND-SUPPORTED** | No `/me` endpoint; `AuthTokenResponseDto` carries no identity fields | The header reads "Overview" with a catalogue lede. No name, avatar or personalised greeting is invented |

---

## 7. Shell, Security and cross-cutting

| Function | Classification | Backend evidence | Implementation |
|---|---|---|---|
| Sidebar navigation, active states, mobile drawer | **PRESENTATION ONLY** | — | Focus trap, Escape, scroll lock, focus restoration |
| Real NASH logo | **PRESENTATION ONLY** | Asset is `public/brand/nash-logo.png` (670×315). The directive's `nash-logo.svg` **does not exist** | The real PNG is used at its true aspect ratio. No substitute logo was generated |
| Logout (current session) | **SUPPORTED** | `POST /admin/auth/logout` | Sidebar + Security page |
| Logout all devices | **SUPPORTED** | `POST /admin/auth/logout-all` | Separate, confirmed action — never the same button as Logout |
| Password change | **SUPPORTED** | `change-request` → `verify` → `change`, three documented steps | OTP and verification token are never displayed, logged or persisted |
| Session persistence across reload | **SUPPORTED WITH ADAPTATION** | `POST /admin/auth/refresh` works, but the browser cannot participate in the backend cookie from this dev topology | Auth-only same-origin relay. See `AUTH_SESSION_ARCHITECTURE.md` |
| **Arabic / RTL admin UI** | **PRESENTATION ONLY — deliberately excluded** | `nameAr` / `descriptionAr` are backend transport requirements | English-only Admin per §19. Bilingual fields stay inside the compatibility mapper and are never surfaced |
| **Role / permission management** | **NOT BACKEND-SUPPORTED** | No roles, users or permissions endpoints | No such UI |
