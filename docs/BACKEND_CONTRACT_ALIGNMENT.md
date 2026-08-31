# Backend Contract Alignment

This checkpoint was audited against the backend OpenAPI 3.0 document (`E-Menu Backend API`, version `2.0`) and the 2026-08-20 Product integration note supplied by the owner.

## API base

The backend contract prefix is exactly:

```text
/api
```

Feature clients therefore use paths relative to that base, for example `/admin/auth/login`, so the final request is `/api/admin/auth/login`.

`/apis` is not a backend contract path and must be rejected as configuration rather than sent to the server.

## Authentication

Exact backend endpoints:

```text
POST /api/admin/auth/login
POST /api/admin/auth/refresh
POST /api/admin/auth/logout
POST /api/admin/auth/logout-all
```

Security contract:

- Admin feature APIs use Bearer access tokens.
- The access token is kept in frontend memory only.
- The rotating refresh token is backend-owned and stored as an HttpOnly cookie.
- Frontend JavaScript never reads or stores the refresh token.
- Login, refresh, and current-session logout use credentialed cookie participation.
- Refresh is single-flight and is not routed through recursive authenticated replay.
- Logout-all remains a separate Bearer-protected operation.

## Categories — implemented

Current Category integration is aligned to:

```text
POST   /api/admin/categories
GET    /api/admin/categories
GET    /api/admin/categories/{id}
PUT    /api/admin/categories/{id}
DELETE /api/admin/categories/{id}
POST   /api/admin/categories/images
```

The Category list sends `Accept-Language: en`, uses server pagination, and keeps the backend-required bilingual fields internal to the compatibility/mapping layer.

## Ingredients — contract foundation only

The current repository contains request-mapping foundations but the Ingredient management UI/API feature remains deferred to its controlled phase.

Backend endpoints available for that phase:

```text
POST   /api/admin/ingredients
GET    /api/admin/ingredients
GET    /api/admin/ingredients/{id}
PUT    /api/admin/ingredients/{id}
DELETE /api/admin/ingredients/{id}
```

## Products — contract foundation only

The current repository contains Product request-mapping foundations but the Product management feature remains deferred to later controlled phases.

Important backend requirements for those phases include:

- normal Admin search uses Product English/Arabic names only;
- advanced search uses Product English/Arabic plus Ingredient English/Arabic, not Category names;
- `GET /api/admin/products/details` is the paginated Product + `ingredients[]` read model;
- `POST /api/admin/products/with-ingredients` is the atomic aggregate create operation;
- Product `price` remains a JSON string;
- upload responses provide `{ path, url }` and Product/Category DTOs use the absolute `url`;
- `DELETE /api/admin/products/{id}` is restrictive;
- `DELETE /api/admin/products/{id}/with-ingredients` is the explicit aggregate delete operation;
- backend stable `code` and `errors[]` fields drive frontend behavior; localized message text does not.

## Local owner integration topology

The currently verified owner environment uses:

```text
Frontend: <configured frontend origin>
Backend:  <configured backend origin>
API base: <configured API base URL>
```

The host is environment-specific; `/api` is the contract path.
