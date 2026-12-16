# E2E_AUTH_TEST_FLOW

Scope: `cashier_omzetly`, `fe_omzetly` (UI + Next API routes) with backend verification points in `service_omzetly`.  
Method: targeted `glob`/`grep` + small route/handler checks (no full-file reads; generated/build/test/asset dirs ignored).

## 1. Auth & Session Map

| App / Module | Auth Routes & UI Steps | Backend Endpoints | Session / Token Storage |
|---|---|---|---|
| `cashier_omzetly` (tenant app) | UI: `/login`, `/register`, `/register/onboarding`, `/register/subscription`, `/register/subscription/finish`, `/auth/verify-otp`, `/forgot-password`, `/auth/callback`. API routes: `/api/auth/session`, `/api/auth/oauth/complete`, `/api/auth/register/finalize`, `/api/auth/verify-otp`, `/api/auth/forgot-password`, `/api/auth/reset-password`, `/api/auth/logout`. | Tenant/onboarding: `POST /onboarding/register*` (`/register`, `/register/verify`, `/register/resend`, `/register/cancel`, `/register/finalize`), `POST /onboarding/oauth/complete`, `POST /onboarding/complete|cancel`. Tenant auth: `GET /auth/me`, `POST /auth/refresh`, `POST /auth/reset-password`, `POST /auth/logout` (also legacy disabled: `POST /auth/login`, `POST /auth/register` = 410). | App session cookie via `saveSession/clearSession/readSession` (server-side). Login uses Supabase Auth (password/OTP/Google) then exchanges Supabase token to app session (`/api/auth/oauth/complete` -> backend `/onboarding/oauth/complete`). Local OTP store used by `/api/auth/verify-otp` and `/api/auth/forgot-password` (mock/in-memory). |
| `fe_omzetly` (admin/platform app) | UI: `/login`, `/forgot-password`, `/auth/callback`; `/register` redirects to `/login` (no self-serve admin signup). API routes: `/api/auth/check`, `/api/auth/check-email`, `/api/auth/oauth/complete`, `/api/auth/session`, `/api/auth/reset-password`, `/api/auth/logout`. | Platform auth: `POST /platform/auth/check`, `POST /platform/auth/check-email`, `POST /platform/auth/supabase`, `POST /platform/auth/refresh`, `GET /platform/auth/me`. Tenant auth endpoint also called by FE logout/reset: `POST /auth/logout`, `POST /auth/reset-password`. | Platform session cookie (`SESSION_COOKIE`) via `saveSession/clearSession/readPlatformSession`. `/api/auth/session` verifies with `/platform/auth/me`, refreshes on expired token when refresh token usable, clears cookie on invalid session. |
| `service_omzetly` (backend) | N/A (API only) | Auth/onboarding routes under `/api/v1` (`/auth/*`, `/platform/auth/*`, `/onboarding/*`). | Backend issues/validates tokens; FE/cashier store session tokens in app cookies (not browser localStorage by inspected flow). |

**Key differences / edge cases**
- **Tenant vs platform split:** cashier uses tenant/onboarding auth; FE uses platform auth (`/platform/auth/*`) + platform session checks.
- **Registration:** cashier has self-serve registration/onboarding flow; FE register is disabled (redirect to login).
- **OTP implementation differs:** cashier verify-otp/forgot-password API routes use local in-memory OTP store (`lib/auth/otp-store.ts`, mock). FE forgot-password uses Supabase OTP/recovery flow.
- **Logout endpoint mismatch (FE):** FE `/api/auth/logout` calls backend `POST /auth/logout` (tenant auth route) while FE session is platform-based; local cookie is still cleared regardless.
- **Password reset backend path:** both apps call backend `POST /auth/reset-password` (tenant auth route). FE obtains Supabase recovery session first.

## 2. Step-by-Step E2E Test Flow (Sign-Up to Logout)

### 1) Registration / Sign-Up (Cashier self-serve; FE admin sign-up N/A)
| Preconditions | Action Steps | Expected UI Result | Expected Backend/State Result |
|---|---|---|---|
| Cashier app running; backend reachable; test email unused. | Open `/register`, fill valid name/email/phone/password/confirm, submit. | Form validates; proceeds to onboarding (`/register/onboarding`) (pending profile stored in sessionStorage per flow). | No Supabase sign-up at step 1; pending registration data saved client-side only. |
| Same as above. | Enter invalid email/weak password/mismatched confirm. | Inline validation errors; cannot continue. | No API call / no account created. |
| Email already registered (Supabase/backend). | Attempt Google register or complete flow that triggers Supabase/backend registration. | User-friendly "email already registered" / conflict error shown. | Backend/Supabase returns conflict; no duplicate active account created. |
| FE admin app. | Open `/register`. | Immediate redirect to `/login`. | No registration endpoint called; admin provisioning remains internal. |

### 2) OTP / Email Verification
| Preconditions | Action Steps | Expected UI Result | Expected Backend/State Result |
|---|---|---|---|
| Cashier registration reached OTP step (`/auth/verify-otp`) or login OTP flow. | Enter valid 6-digit OTP and submit. | OTP accepted; user advances to next step (onboarding/session creation depending on flow). | Cashier `/api/auth/verify-otp` validates via local OTP store; success response returned. |
| OTP issued. | Enter wrong OTP, malformed code, or expired OTP. | Error message shown; remain on OTP step. | OTP store rejects (`invalid/expired`); no session created. |
| OTP recently requested. | Trigger resend (register resend / login resend / forgot-password resend). | Cooldown/resend feedback shown; new code can be requested after cooldown. | Backend onboarding resend endpoint applies cooldown (`/onboarding/register/resend`) or local OTP store reissues code (forgot-password flow); rate/cooldown enforced. |
| FE forgot-password flow. | Request reset code and submit valid/invalid Supabase OTP. | Valid code moves to new-password step; invalid shows error. | Supabase `verifyOtp` succeeds/fails; no backend session cookie created yet. |

### 3) Onboarding / Initial Setup (Cashier)
| Preconditions | Action Steps | Expected UI Result | Expected Backend/State Result |
|---|---|---|---|
| OTP verified / pending register profile exists. | Complete onboarding form and continue to subscription (`/register/subscription`). | Onboarding data accepted; navigates to subscription selection. | Onboarding state persisted (client/backend per step); no premature session activation. |
| Onboarding completed; plan selected. | Complete subscription checkout/finish flow; finalize registration. | Success/finish screen then redirect to login/dashboard as designed. | `/api/auth/register/finalize` -> backend `POST /onboarding/register/finalize`; onboarding marked complete; account/tenant ready. |
| OAuth (Google) new user. | Sign in with Google, return via `/auth/callback`, complete app exchange. | Callback completes and routes to app (or onboarding continuation if required). | `/api/auth/oauth/complete` -> backend `/onboarding/oauth/complete`; app session cookie saved. |
| User cancels onboarding. | Use cancel action/endpoint path. | User returned to safe public/login state. | `POST /onboarding/cancel` (or register cancel) clears pending onboarding state; no active session leaked. |

### 4) Login & Session Creation
| Preconditions | Action Steps | Expected UI Result | Expected Backend/State Result |
|---|---|---|---|
| Cashier existing verified account. | Login with valid password (or OTP/Google flow) on `/login`. | Redirect to dashboard/home after session check. | Supabase auth succeeds; `/api/auth/oauth/complete` stores app session cookie (tenant context). |
| Cashier invalid credentials/unverified user. | Wrong password / unverified account login attempt. | Friendly error; stays on login. | Supabase/backend rejects auth; no session cookie set. |
| FE platform admin account. | Login with valid admin credentials/OTP/Google on `/login`. | Redirect to admin `/home` (or next). | `/api/auth/check` (password precheck) + Supabase auth + `/api/auth/oauth/complete` -> backend `/platform/auth/supabase`; platform session cookie saved. |
| FE non-admin account. | Attempt login. | "Not platform admin" style error; no admin access. | `/api/auth/check` or exchange rejects; no valid platform session stored. |

### 5) Active Session & Refresh / Protected Route Guard
| Preconditions | Action Steps | Expected UI Result | Expected Backend/State Result |
|---|---|---|---|
| Logged-in cashier user. | Reload protected page (e.g., `/dashboard`, `/orders`). | Page stays authenticated if session valid. | `/api/auth/session` returns session; protected pages load data via backend proxy with cookie/session. |
| Logged-in FE admin. | Reload protected app route. | App shell loads; no login loop when token valid. | `/api/auth/session` verifies token with `GET /platform/auth/me`; refreshes via `POST /platform/auth/refresh` when expired and refresh token usable. |
| Expired/invalid session cookie. | Open protected route or call `/api/auth/session`. | Redirect/blocked to login with session-invalid behavior. | FE: invalid session cleared (except transient unavailable case handled fail-closed). Cashier: session read fails/empty -> unauthenticated. |
| Unauthorized role/plan (cashier). | Access restricted nav/module URL directly. | Blocked/hidden by nav guard or feature gate. | UI guard uses plan/role/features (`/tenants/me/features`); backend permission checks should still enforce. |

### 6) Forgot / Reset Password
| Preconditions | Action Steps | Expected UI Result | Expected Backend/State Result |
|---|---|---|---|
| Cashier forgot-password implemented. | Submit email on `/forgot-password`, verify OTP, set new password. | Success message then return to login. | `/api/auth/forgot-password` issues local OTP; `/api/auth/reset-password` calls backend `POST /auth/reset-password`. Verify reset-token/session coupling in env. |
| FE forgot-password implemented. | Request reset, verify OTP, set new password. | Success toast/message then redirect to `/login?reset=success`. | Supabase recovery (`resetPasswordForEmail`, `verifyOtp`, `updateUser`) then backend `POST /auth/reset-password`; Supabase recovery session signed out locally. |
| Invalid/expired reset code. | Submit wrong/expired OTP or stale recovery link. | Error shown; password not changed. | Supabase/backend rejects; no password update committed. |

### 7) Logout
| Preconditions | Action Steps | Expected UI Result | Expected Backend/State Result |
|---|---|---|---|
| Logged-in cashier user. | Click logout (POST `/api/auth/logout` or GET with next). | Redirect to login/public page; protected pages no longer accessible. | Backend `POST /auth/logout` attempted; local session cookie cleared even if backend call fails. |
| Logged-in FE admin. | Click logout. | Redirect to `/login`; admin pages blocked after logout. | Backend `POST /auth/logout` attempted (tenant endpoint mismatch risk) but local platform cookie is cleared; verify backend-side platform token invalidation. |
| After logout. | Press browser back / open protected URL directly. | Redirect to login / no protected data shown. | `/api/auth/session` returns unauthenticated; no reused cookie session. |

## 3. Edge Cases & Security / Production Checks

- [ ] **Token expiry/refresh:** verify FE access-token expiry triggers refresh (`/platform/auth/refresh`) and fallback to login when refresh fails; verify cashier expired-token behavior.
- [ ] **Invalid cookie handling:** corrupted/malformed session cookie is cleared and does not cause login redirect loop (FE has explicit guard).
- [ ] **Multi-tab/reload:** login/logout in one tab propagates to others after reload/session poll; no stale protected UI after logout.
- [ ] **Double-submit protection:** disable submit/spinner on login/register/OTP/reset/logout actions; backend idempotency/rate-limit covers retries.
- [ ] **OTP security:** replace cashier local in-memory OTP store with production-safe shared store/delivery; enforce expiry, attempt limits, resend cooldown, and audit logging.
- [ ] **Rate limits/lockout:** verify backend/frontend throttling for login, OTP verify/resend, forgot/reset password, and OAuth callback abuse.
- [ ] **Cookie/security headers:** `HttpOnly`, `Secure`, `SameSite` appropriate; HTTPS-only in prod; no tokens in URL/query/localStorage.
- [ ] **CORS/env readiness:** `BACKEND_API_URL`, API prefix, Supabase keys/redirect URLs, Midtrans/mail secrets, and frontend origins aligned across envs.
- [ ] **Route contract checks:** confirm FE logout/reset use intended backend auth namespace (platform vs tenant) and document/align before release.
- [ ] **Auditability:** auth failures, password resets, OTP resend/verify failures, and logout events produce sufficient backend logs/audit records.
