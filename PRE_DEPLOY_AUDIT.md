# PRE_DEPLOY_AUDIT

Scope: `fe_omzetly` (Admin), `cashier_omzetly` (Cashier/Customer), `service_omzetly` (Backend API).  
Method: targeted `glob`/`grep` audit of routes, nav, API calls, and handlers (no full-file reads except small config/route checks; `node_modules`, builds, assets, migrations, tests, lockfiles ignored).

## 1. Missing Pages & Dead UI Triggers (`fe_omzetly` & `cashier_omzetly`)

| Module | File:Line | Element/Button | Target Route / Action | Issue (Missing Page / Empty Handler / TODO) |
|---|---|---|---|---|
| fe_omzetly | `components/layout/nav-config.ts` | Sidebar nav items | `/home`, `/tickets`, `/accounts`, `/accounts/tenants`, `/roles`, `/billing`, `/announcements`, `/audit`, `/settings` | No missing page detected (all mapped to `app/**/page.tsx`). |
| cashier_omzetly | `components/layout/nav-config.ts` | Sidebar nav items | `/dashboard`, `/home`, `/orders`, `/reservations`, `/sales`, `/stock`, `/modules/*`, `/reports`, `/cash-flow`, `/forecast`, `/calculator`, `/store`, `/printer`, `/chat`, `/settings`, `/roles` | No missing nav target page detected; module routes resolve via `app/(app)/modules/[key]/page.tsx`. |
| cashier_omzetly | `components/settings/settings-view.tsx:272` | "Produk" link/button | `/products` | Orphan/duplicate route: nav uses `/modules/products`; standalone `/products` + `/products/[id]` also exist (UX/flow drift risk). |
| cashier_omzetly | `app/(app)/ingredients/page.tsx`, `app/(app)/products/page.tsx`, `app/(app)/sales/new/page.tsx` | Direct pages (no nav match) | `/ingredients`, `/products`, `/sales/new` | Potential legacy/orphan pages (not linked from nav; verify intended use or remove/redirect). |
| fe_omzetly | `app/(app)/modules/[key]/page.tsx` + `lib/modules/generated.ts` | Dynamic module page | Tenant/business module keys (`/sales`, `/products`, `/inventory/*`, etc.) | Exposed by route pattern but not in admin nav; direct access can hit tenant endpoints with platform session (auth/context mismatch risk). |
| fe_omzetly | `components/settings/settings-view.tsx:109-113` | Settings load/save flow | `/api/backend/platform/settings*` | Not a dead button, but hard-fails UI when backend returns `platform: null` ("Konfigurasi platform belum tersedia di backend"). |
| fe_omzetly/cashier_omzetly | (grep scan) | `href="#"` / empty `onClick={() => {}}` / `TODO` handlers | - | No obvious empty handlers or `href="#"` placeholders found in scanned app/components code. |

## 2. Frontend ↔ Backend Endpoint & Payload Gaps

| Caller (FE/Cashier) | Endpoint & Method | Backend Status (`service_omzetly`) | Risk/Mismatch |
|---|---|---|---|
| fe_omzetly `lib/api/dashboard.ts:51-62` | `GET /auth/me`, `GET /reports/daily`, `GET /reports/top-products`, `GET /sales`, `GET /reports/low-stock`, `GET /products` | Routes exist under tenant API (`/auth/me`, `/reports/*`, `/sales`, `/products`) | **Mismatch/context risk:** admin FE uses platform session (`/platform/auth/me` elsewhere) but this module calls tenant endpoints; file appears unused by current admin home page (dead/legacy code). |
| fe_omzetly `app/api/auth/*`, `lib/api/dashboard` usage in layout | `POST /platform/auth/check`, `POST /platform/auth/check-email`, `GET /platform/auth/me`, `POST /auth/logout`, `POST /auth/reset-password` | Present (`platform-auth.routes.ts`, `auth.routes.ts`) | OK (path exists). Verify token type expectations per endpoint (`platform` vs tenant). |
| fe_omzetly `components/settings/settings-view.tsx:106-154` | `GET /platform/settings`, `PUT /platform/settings/platform`, `GET/PATCH /platform/billing/plans` | Present (`settings.routes.ts`, `billing.routes.ts`) | Path match OK; payload contract not fully validated. UI assumes `settings.platform` non-null. |
| cashier_omzetly `lib/api/dashboard*.ts`, `features/*`, `components/*` | `GET /auth/me`, `GET /reports/*`, `GET /sales`, `POST /sales`, `POST /sales/:id/complete`, `POST /sales/:id/cancel`, `GET /branches`, `GET /products` | Present (`auth.routes.ts`, `reports.routes.ts`, `sales.routes.ts`, `branches/products routes`) | Path match OK. Sales list uses query `status=draft` (confirm backend supports status filter semantics). |
| cashier_omzetly `components/auth/subscription-form.tsx`, `subscription-finish.tsx` | `GET /subscriptions/plans`, `GET /subscriptions/current`, `POST /subscriptions/checkout`, `POST/GET /subscriptions/checkout/status` (via `/api/backend`) | Present (`subscriptions.routes.ts`: `/plans`, `/current`, `/checkout`, `/checkout/status`) | Path match OK. Checkout flow depends on Midtrans config and callback/status sync. |
| cashier_omzetly `components/modules/resource-form.tsx`, `resource-manager.tsx` | `POST /products/upload-image`, `POST /products/import` | Present (`products.routes.ts`) | Path match OK. Validate multipart/form-data and CSV schema/size limits before deploy. |
| cashier_omzetly `components/settings/roles-section.tsx` | `GET/POST/PATCH/DELETE /roles`, `GET /roles/permissions/options` | Present (`roles.routes.ts`) | Path match OK. Confirm role/permission payload shape matches UI. |
| cashier_omzetly `app/api/onboarding/*`, `register flows` | `POST /onboarding/complete`, `POST /onboarding/cancel` | Present (`onboarding.routes.ts`) | Path match OK. Note backend also exposes disabled legacy `/onboarding/register/complete` (410) and disabled `/auth/register`,`/auth/login` (410) — no current FE call found. |
| Both FEs `app/api/backend/[...path]/route.ts` | Proxy to `${BACKEND_API_URL}/api/v1/*` (env-driven) | Backend mounts API at `env.API_PREFIX` (`app.ts`) | Deploy risk if `BACKEND_API_URL`/`API_PREFIX`/CORS envs diverge across environments. |

## 3. Data Flow & State Integrity Issues

- **Admin (`fe_omzetly`)**
  - Dashboard home uses platform endpoints (`/platform/overview`, billing/tickets/accounts) and renders partial-failure state ("Sebagian ringkasan belum tersedia") — good fallback, but indicates fragile multi-endpoint composition.
  - `lib/api/dashboard.ts` contains tenant-business dashboard loader (sales/products/reports/auth/me) that does not match admin app context; keep/remove to avoid future wrong wiring.
  - Dynamic `/modules/[key]` can expose tenant module configs from generated registry; without strict platform-side guard this can produce unauthorized/empty/broken screens.

- **Cashier (`cashier_omzetly`)**
  - POS/checkout flow is wired (`/sales` create, `/sales/:id/complete`, draft orders list/cancel) but relies on consistent sale status transitions (`draft` -> `completed/cancelled`) across orders, checkout, and sales history.
  - Subscription checkout flow depends on backend+Midtrans state sync (`checkout`, `checkout/status`, webhook). UI polling exists; callback/idempotency failures can leave stale "pending" state.
  - `lib/auth/otp-store.ts` is explicitly a local mock (in-memory OTP) and register UI references `fakeinbox.com`; not production-safe for distributed deploys.
  - Duplicate/orphan pages (`/products`, `/ingredients`, `/sales/new`) vs module-based pages may cause inconsistent CRUD paths and data expectations.

- **Backend (`service_omzetly`)**
  - Route surface is broad and mostly present for observed FE calls; main risk is contract drift (query/response shape) rather than missing paths.
  - Legacy endpoints intentionally disabled (`/auth/register`, `/auth/login`, `/onboarding/register/complete` return 410) — safe only if no external clients still depend on them.
  - Public/webhook/payment-related endpoints (`/public/*`, subscriptions midtrans webhook) require strict env/config validation (secrets, CORS, idempotency/rate limits).

## 4. Pre-Deploy Testing Checklist

### Admin (`fe_omzetly`)
- [ ] Auth/RBAC: platform login, refresh, logout, `/platform/auth/me` session restore, expired/invalid token redirect.
- [ ] RBAC route guard: verify sidebar + direct URL access for `superadmin/admin/support/finance/viewer` on `/accounts`, `/roles`, `/billing`, `/audit`, `/settings`, `/announcements`.
- [ ] CRUD smoke: tickets status/notes, announcements CRUD, roles CRUD, accounts/tenants status updates, billing plan/promo/subscription/invoice edits.
- [ ] Dashboard resilience: simulate failure of each platform endpoint (`overview`, `billing/summary`, `accounts/tenants`, `tickets`, `tickets/stats`) and confirm partial UI + error state.
- [ ] Settings flow: confirm `/platform/settings` returns valid `platform` config in target env; test save failure/rollback message.
- [ ] Module route safety: confirm `/modules/[key]` is intended for admin; if not, block/redirect or restrict keys.

### Customer/Cashier (`cashier_omzetly`)
- [ ] Auth/onboarding: register -> verify OTP -> onboarding -> session creation; logout/reset-password; invalid/expired OTP handling.
- [ ] POS order flow: add items, hold draft, resume draft, cancel draft, complete payment; verify stock/sale status sync in `/orders`, `/sales`, `/dashboard`.
- [ ] Checkout edge cases: empty cart, insufficient stock, double-submit, network timeout/retry, complete-draft vs new-sale path.
- [ ] Subscription/payment: plan load, checkout create, status polling, finish redirect, pending/failed/expired payment states; verify current plan updates.
- [ ] Module CRUD smoke (role/plan-gated): products/categories/ingredients/units/recipes/suppliers/locations/expenses and inventory movements/balances.
- [ ] File flows: product image upload and product import (invalid file type/size/CSV schema).
- [ ] Navigation consistency: verify `/products` vs `/modules/products` and `/ingredients` vs `/modules/ingredients` (pick canonical route).

### Backend (`service_omzetly`)
- [ ] Env/config: `API_PREFIX`, DB, JWT/auth secrets, CORS origins, Midtrans keys/webhook secret, mail/Supabase/storage settings.
- [ ] DB/migrations: apply migrations on clean DB + upgrade DB; verify constraints/indexes for sales, subscriptions, onboarding, roles/memberships.
- [ ] Auth middleware: tenant auth vs platform auth separation (`/auth/*` vs `/platform/auth/*`), permission guards on protected routes.
- [ ] Payments/webhooks: Midtrans webhook signature/secret validation, idempotency on repeated callbacks/status checks, status transition correctness.
- [ ] API contract smoke (used by FEs): `/auth/me`, `/reports/*`, `/sales*`, `/products*`, `/roles*`, `/subscriptions*`, `/onboarding*`, `/platform/*`.
- [ ] Rate limits/CORS: verify FE/cashier origins, preflight, 429 behavior, and proxy timeout/error mapping.
- [ ] Observability: request IDs/logging for checkout, webhook, auth failures; alert on 4xx/5xx spikes for critical endpoints.
