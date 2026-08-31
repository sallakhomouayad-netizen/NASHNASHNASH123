# E-Menu Frontend Integration — Product API Changes

**Date:** 2026-08-20  
**Backend:** NestJS E-Menu API  
**Base API:** `/api`  
**Local development example:** `http://localhost:3500/api`

This document summarizes the Product-related backend changes that frontend clients must consume after the latest update.

---

# 1. Summary of Changes

The backend now includes the following Product API improvements:

1. Normal Product search is bilingual and no longer depends on `Accept-Language` for matching.
2. Advanced Product search is bilingual across Product and Ingredient names.
3. Advanced Product search no longer searches Category names.
4. A new API creates a Product and attaches Ingredients atomically in one request.
5. A new API deletes a Product and all ProductIngredient assignments atomically.
6. A new paginated Product-details API returns Products with `ingredients[]`.
7. Existing Product create/delete APIs remain available and preserve their original behavior.

No frontend auth, refresh-token, media-upload, Product-price input, database uniqueness, or deployment contracts were intentionally changed by this feature set.

---

# 2. Authentication

All Admin Product endpoints remain protected.

Send the access token using:

```http
Authorization: Bearer <access-token>
```

The refresh-token contract is unchanged:

- refresh token remains an HttpOnly cookie;
- frontend JavaScript must not read/store it;
- browser requests that participate in refresh/logout must continue using credentials;
- existing single-flight refresh behavior remains required.

---

# 3. Normal Admin Product Search

## Endpoint

```http
GET /api/admin/products
```

## Query parameters

```text
page
pageSize
search
```

Example:

```http
GET /api/admin/products?page=1&pageSize=20&search=Chocolate
```

## New search behavior

`search` now matches both:

```text
Product.name
Product.nameAr
```

regardless of UI language.

Examples:

```text
search=Chocolate
```

can find:

```text
Chocolate Cake
```

and:

```text
search=الشوكولاتة
```

can find:

```text
كيك الشوكولاتة
```

## Accept-Language

`Accept-Language` is no longer required for this Admin endpoint.

Do not add the header just to control Product search.

## Important

This remains a **normal Product-name search**.

It does **not** search:

```text
Ingredient names
Category names
```

For Ingredient-aware search, use the advanced-search endpoint.

---

# 4. Public Menu Product Search

## Endpoint

```http
GET /api/menu/products?search=...
```

Public Product search now also matches both:

```text
Product.name
Product.nameAr
```

regardless of the selected response language.

However, Public Menu localization behavior has **not** changed.

The frontend must still send exactly:

```http
Accept-Language: en
```

or:

```http
Accept-Language: ar
```

The header controls the language of the returned public DTO.

Example:

```http
GET /api/menu/products?search=Chocolate
Accept-Language: ar
```

The Product may match its English database name, while the returned public `name` and `description` are Arabic.

Likewise:

```http
GET /api/menu/products?search=الشوكولاتة
Accept-Language: en
```

can match the Arabic database name and return the English public representation.

Public Menu still exposes only available Products.

---

# 5. Advanced Admin Product Search

## Endpoint

```http
GET /api/admin/products/search/advanced
```

Example:

```http
GET /api/admin/products/search/advanced?page=1&pageSize=20&q=Pistachio
```

## New matching scope

Advanced search now checks:

```text
Product.name
Product.nameAr
Ingredient.name
Ingredient.nameAr
```

It no longer checks:

```text
Category.name
Category.nameAr
```

## Accept-Language

`Accept-Language` is no longer required for this Admin endpoint.

The search is language-independent.

## Ranking

Results remain deterministic:

```text
1. Product-name match
2. Ingredient-name-only match
3. Product ID ascending as tie-breaker
```

English and Arabic Product-name matches have the same Product-level priority.

## Examples

These can match:

```text
q=Chocolate
q=الشوكولاتة
q=Pistachio
q=فستق
```

A Category-only value such as:

```text
q=Desserts
```

must not match a Product solely because its Category is named `Desserts`.

---

# 6. New Paginated Product Details API

## Endpoint

```http
GET /api/admin/products/details
```

Example:

```http
GET /api/admin/products/details?page=1&pageSize=20&search=Chocolate
```

## Purpose

Use this endpoint for Admin Product-management screens that need Product data and assigned Ingredients in one request.

It avoids frontend request patterns such as:

```text
GET products
GET product/1/ingredients
GET product/2/ingredients
GET product/3/ingredients
...
```

## Search behavior

The `search` parameter follows the normal Product search contract:

```text
Product.name OR Product.nameAr
```

It does **not** search Ingredient or Category names.

Use advanced search if Ingredient matching is required.

## Response shape

Example:

```json
{
  "items": [
    {
      "id": 1,
      "name": "Chocolate Cake",
      "nameAr": "كيك الشوكولاتة",
      "categoryId": 1,
      "description": "Rich chocolate cake",
      "descriptionAr": "كيك شوكولاتة غني",
      "price": "12.5",
      "isAvailable": true,
      "image": "http://localhost:3500/uploads/<managed-file>.jpg",
      "createdAt": "2026-08-20T13:09:30.883Z",
      "updatedAt": "2026-08-20T13:09:30.883Z",
      "ingredients": [
        {
          "id": 1,
          "name": "Cocoa",
          "nameAr": "كاكاو",
          "createdAt": "2026-08-20T13:07:23.485Z",
          "updatedAt": "2026-08-20T13:07:23.485Z"
        }
      ]
    }
  ],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "totalItems": 1,
    "totalPages": 1
  }
}
```

## Ingredients

The API exposes:

```json
"ingredients": []
```

or:

```json
"ingredients": [
  {
    "id": 1,
    "name": "Cocoa",
    "nameAr": "كاكاو"
  }
]
```

The frontend must use `ingredients`.

Do not expect the persistence/junction shape:

```text
productIngredients
```

to be exposed.

## Pagination

Existing pagination rules remain:

```text
page     >= 1
pageSize 1..100
```

---

# 7. New Aggregate Product Create API

## Endpoint

```http
POST /api/admin/products/with-ingredients
```

## Purpose

Creates the Product and all requested ProductIngredient assignments in one atomic backend operation.

The frontend should prefer this endpoint when the Product form creates a Product and selects Ingredients at the same time.

Do not orchestrate multiple frontend requests such as:

```text
POST product
POST product/1/ingredients/1
POST product/1/ingredients/2
```

for the same create workflow.

## Request body

```json
{
  "name": "Hazelnut Brownie",
  "nameAr": "براوني بالبندق",
  "categoryId": 1,
  "description": "Chocolate brownie with hazelnut",
  "descriptionAr": "براوني بالشوكولاتة والبندق",
  "price": "11.50",
  "image": "http://localhost:3500/uploads/<managed-file>.jpg",
  "ingredientIds": [1, 2]
}
```

## `ingredientIds`

Rules:

```text
required
array
must contain at least one Ingredient ID
each ID must be an integer
each ID must be >= 1
IDs must be unique
```

Example valid value:

```json
"ingredientIds": [1, 2, 5]
```

Example invalid value:

```json
"ingredientIds": [1, 1]
```

Duplicate IDs produce structured validation failure.

## Price

Price remains a **JSON string**.

Correct:

```json
"price": "11.50"
```

Incorrect:

```json
"price": 11.50
```

The existing decimal-string validation remains unchanged.

## Product image

The image contract is unchanged.

Frontend flow:

```text
1. Upload image
2. Receive { path, url }
3. Send the returned absolute `url` in Product create
```

Example:

```json
"image": "http://localhost:3500/uploads/<uuid>.jpg"
```

Do not send the relative `path` to Product create.

Do not manually construct or modify the returned upload URL.

## Atomicity

The operation is transactional.

Conceptually:

```text
Product created
+
all Ingredient assignments created
=
COMMIT
```

If Ingredient validation/assignment fails, the Product is not left partially created.

The frontend therefore does not need compensation/rollback requests.

## Success

```http
201 Created
```

Example response:

```json
{
  "id": 5,
  "name": "Hazelnut Brownie",
  "nameAr": "براوني بالبندق",
  "categoryId": 1,
  "description": "Chocolate brownie with hazelnut",
  "descriptionAr": "براوني بالشوكولاتة والبندق",
  "price": "11.5",
  "isAvailable": true,
  "image": "http://localhost:3500/uploads/<managed-file>.jpg",
  "createdAt": "2026-08-20T...",
  "updatedAt": "2026-08-20T...",
  "ingredients": [
    {
      "id": 1,
      "name": "Cocoa",
      "nameAr": "كاكاو",
      "createdAt": "...",
      "updatedAt": "..."
    }
  ]
}
```

## Important error examples

Invalid Ingredient:

```text
404
INGREDIENT_NOT_FOUND
```

Invalid Category:

```text
400
PRODUCT_CATEGORY_NOT_FOUND
```

Duplicate `ingredientIds`:

```text
400
VALIDATION_FAILED
```

Product uniqueness violation:

```text
409
```

Use the stable `code` field for application behavior rather than localized `message` text.

---

# 8. Existing Product Create API Is Preserved

The original endpoint remains:

```http
POST /api/admin/products
```

Its existing Product-only request contract is unchanged.

It does not require:

```text
ingredientIds
```

Use it when Product creation and Ingredient assignment are intentionally separate, or when creating a Product with no initial Ingredient assignments.

---

# 9. New Aggregate Product Delete API

## Endpoint

```http
DELETE /api/admin/products/{id}/with-ingredients
```

Example:

```http
DELETE /api/admin/products/5/with-ingredients
```

## Request body

There is no request body.

Do not send:

```json
{
  "ingredientIds": [1, 2]
}
```

The backend is authoritative for the Product's current Ingredient assignments.

## Behavior

The operation atomically:

```text
deletes ProductIngredient assignments
deletes Product
```

It does **not** delete the Ingredient master records themselves.

Success:

```http
204 No Content
```

The response has no body.

## Missing Product

Expected:

```text
404
PRODUCT_NOT_FOUND
```

## Invalid Product ID

Example:

```http
DELETE /api/admin/products/abc/with-ingredients
```

Expected structured validation response similar to:

```json
{
  "statusCode": 400,
  "code": "VALIDATION_FAILED",
  "errors": [
    {
      "field": "id",
      "code": "INVALID_INTEGER",
      "message": "..."
    }
  ],
  "error": "Bad Request"
}
```

Messages are localized display text; frontend behavior should use stable codes.

---

# 10. Existing Restrictive Product Delete Is Preserved

The original endpoint remains:

```http
DELETE /api/admin/products/{id}
```

Its behavior is intentionally different.

If the Product still has assigned Ingredients:

```text
409
PRODUCT_HAS_ASSIGNED_INGREDIENTS
```

Use this endpoint when the UI wants a safe/restrictive delete operation.

Use:

```http
DELETE /api/admin/products/{id}/with-ingredients
```

only when the user explicitly confirms deletion of the Product together with its Ingredient assignments.

Recommended frontend UX:

```text
safe delete
    -> DELETE /products/{id}

explicit "delete with ingredient assignments"
    -> DELETE /products/{id}/with-ingredients
```

Do not implement frontend-side detach loops before the aggregate delete.

---

# 11. Error Handling

The existing centralized coded error contract remains in effect.

Normal coded response:

```json
{
  "statusCode": 404,
  "code": "PRODUCT_NOT_FOUND",
  "message": "...localized text...",
  "error": "Not Found"
}
```

Validation response:

```json
{
  "statusCode": 400,
  "code": "VALIDATION_FAILED",
  "message": "...localized text...",
  "errors": [
    {
      "field": "ingredientIds",
      "code": "INVALID_VALUE",
      "message": "...localized text..."
    }
  ],
  "error": "Bad Request"
}
```

Frontend guidance:

```text
use `code` for program behavior
use `errors[]` for field-level validation
use `message` for display
retain HTTP status fallback where appropriate
```

Do not branch business behavior on English/Arabic message strings.

---

# 12. Search Behavior Matrix

| Endpoint | Product EN | Product AR | Ingredient EN | Ingredient AR | Category EN/AR | Accept-Language required for search? |
|---|---:|---:|---:|---:|---:|---:|
| `GET /admin/products?search=` | Yes | Yes | No | No | No | No |
| `GET /admin/products/details?search=` | Yes | Yes | No | No | No | No |
| `GET /admin/products/search/advanced?q=` | Yes | Yes | Yes | Yes | No | No |
| `GET /menu/products?search=` | Yes | Yes | No | No | No | Matching: No; response localization: **Yes** |

---

# 13. Recommended Frontend Service Mapping

Suggested logical methods:

```ts
getProducts(query)
getProductDetails(query)
advancedSearchProducts(query)
createProduct(dto)
createProductWithIngredients(dto)
deleteProduct(id)
deleteProductWithIngredients(id)
```

Keep the restrictive and aggregate operations separate in the frontend API service.

Do not overload one frontend method with hidden behavior such as:

```text
deleteProduct(id, cascade = true)
```

Explicit methods make destructive intent easier to reason about, audit, and confirm in the UI.

---

# 14. TypeScript Model Guidance

Example frontend request model:

```ts
export interface CreateProductWithIngredientsRequest {
  name: string;
  nameAr: string;
  categoryId: number;
  description?: string;
  descriptionAr?: string;
  price: string;
  image: string;
  ingredientIds: number[];
}
```

Example Ingredient model:

```ts
export interface Ingredient {
  id: number;
  name: string;
  nameAr: string;
  createdAt: string;
  updatedAt: string;
}
```

Example detailed Product model:

```ts
export interface ProductDetails {
  id: number;
  name: string;
  nameAr: string;
  categoryId: number;
  description: string | null;
  descriptionAr: string | null;
  price: string;
  isAvailable: boolean;
  image: string;
  createdAt: string;
  updatedAt: string;
  ingredients: Ingredient[];
}
```

Example paginated response:

```ts
export interface PaginatedProductDetailsResponse {
  items: ProductDetails[];
  meta: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}
```

Generated OpenAPI types should be preferred when the frontend already uses an OpenAPI code-generation workflow.

---

# 15. Frontend Migration Checklist

- [ ] Remove `Accept-Language` dependency from Admin normal Product search.
- [ ] Remove `Accept-Language` dependency from Admin advanced Product search.
- [ ] Keep exact `Accept-Language: en|ar` for Public Menu responses.
- [ ] Treat normal Product search as Product EN/AR only.
- [ ] Treat advanced search as Product EN/AR + Ingredient EN/AR.
- [ ] Do not expect Category matching from advanced Product search.
- [ ] Add integration for `GET /admin/products/details`.
- [ ] Use `ingredients[]` from the detailed Product response.
- [ ] Add integration for `POST /admin/products/with-ingredients`.
- [ ] Send `price` as a string.
- [ ] Send uploaded absolute image `url`, not relative `path`.
- [ ] Require/select unique Ingredient IDs for aggregate create.
- [ ] Add integration for `DELETE /admin/products/{id}/with-ingredients`.
- [ ] Send no request body for aggregate delete.
- [ ] Keep existing restrictive Product delete available.
- [ ] Keep existing Product-only create available.
- [ ] Continue using stable backend error `code` values.
- [ ] Continue using `errors[]` for field-level validation.
- [ ] Regenerate/update frontend API types from the latest OpenAPI document if applicable.

---

# 16. OpenAPI

Frontend should consume the newly generated:

```text
docs/e-menu-openapi.json
```

Generate it from the backend with:

```bash
npm run api-docs:export
```

The backend must be running in development mode so `/api-docs-json` is available.

Use the OpenAPI file together with this integration note and the existing full E-Menu frontend integration guide.

---

# 17. Final Endpoint Summary

```text
UNCHANGED
POST   /api/admin/products
DELETE /api/admin/products/{id}

UPDATED
GET    /api/admin/products
GET    /api/menu/products
GET    /api/admin/products/search/advanced

NEW
GET    /api/admin/products/details
POST   /api/admin/products/with-ingredients
DELETE /api/admin/products/{id}/with-ingredients
```

These changes are intended to simplify frontend Product management, eliminate request orchestration for aggregate operations, and make bilingual search behavior consistent and predictable.
