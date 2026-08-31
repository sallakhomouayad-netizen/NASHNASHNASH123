# NASH Unified

NASH Public Menu and NASH Admin Portal in one Next.js application with two independent App Router root documents.

## Route ownership

- `/` — server-rendered Public NASH Menu under the `(site)` root document.
- `/login` — Admin login under the `(portal)` root document.
- `/admin/**` — protected Admin routes under `(portal)/(admin)`.
- `/api/auth/*` — the five existing fixed auth-only relay handlers.

The application intentionally has no shared `src/app/layout.tsx`. Site and Portal own independent root documents, global stylesheets, fonts, metadata, body policies, and providers. Navigation between the roots may perform a full document load.

## Public catalogue authority

The Backend Public Menu API is the sole production catalogue authority for `/`.
The server route loads Categories and all available Products in parallel through the validated Public contract boundary, using `Accept-Language: en`, `credentials: "omit"`, and `cache: "no-store"`.

The Public browser does not mount Admin authentication, call `/api/auth/refresh`, or use a frontend `/api/menu/*` proxy. Search and Product Details remain client-side over the validated server snapshot.

The legacy `src/lib/menu-data.ts` catalogue and Product placeholder assets remain packaged only as rollback/reference material; production Public code does not import or render them.

## Commands

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

## Environment

Copy `.env.example` to `.env.local` and provide local values. Public server reads resolve `API_BASE_URL` first and then `NEXT_PUBLIC_API_BASE_URL`. Never commit `.env.local` or environment-specific values.
