# Website Update Aggregator: Architecture Guide

This document is a handoff guide for developers and AI coding agents. It describes the repository as implemented and points to the files that own each behavior. Read this before making broad changes; keep API contracts, public/admin data boundaries, collection safety checks, and MongoDB indexes in mind.

## 1. What the application does

The project has two applications:

- A React single-page application for a public feed and an administrator dashboard.
- An Express API backed by MongoDB. It manages monitored websites, collects their updates on a schedule, and serves public and administrator endpoints.

Website collection prefers a configured or discovered RSS/Atom feed, then a configured JSON API, then a constrained same-host HTML link fallback. The collector stores normalized article URLs to prevent duplicate updates.

## 2. Runtime architecture

```text
Browser
  └─ React + React Router (frontend/src)
       └─ Axios client ── HTTP /api ──> Express (backend/src/server.js)
                                           ├─ auth, validation, rate limits
                                           ├─ Mongoose ──> MongoDB
                                           └─ minute scheduler ──> fetchWebsite
                                                                      ├─ robots.txt policy
                                                                      ├─ safeFetch (DNS/IP, redirects, limits)
                                                                      ├─ RSS/Atom, JSON API, or HTML parser
                                                                      └─ Website and Update documents
```

The backend listens on port `5000` by default. The Vite frontend uses port `5173` in development. The frontend API base URL is `VITE_API_URL`, defaulting to `http://localhost:5000/api`.

## 3. Main request and collection flows

### Public page load

1. `frontend/src/App.jsx` selects the public page route.
2. A page calls the shared Axios client in `frontend/src/services/api.js`.
3. Express routes the request through `/api` middleware to `backend/src/routes/api.js`.
4. Mongoose reads `Website`, `Update`, or `Settings` documents.
5. Public serializers return only public website fields. Public queries filter out inactive websites and their updates.

### Administrator login and requests

1. The login page calls `POST /api/auth/login`.
2. The API compares the password with the bcrypt hash in `Admin` and returns a JWT.
3. `AuthContext` stores the JWT in browser `localStorage`; the Axios request interceptor sends it as a Bearer token.
4. `requireAuth` verifies the token and places its subject in `req.adminId`.
5. `ProtectedAdmin` gates the admin routes; API handlers independently enforce auth for protected operations.

### Website collection

1. A newly added active website is fetched immediately; otherwise the minute-based scheduler selects active, due websites (up to 10 per cycle).
2. `fetchWebsite` obtains a database-backed lock so concurrent API instances do not fetch the same website at once.
3. The collector checks `robots.txt` and applies matching allow/disallow rules and crawl delay.
4. It uses the configured RSS URL, discovers an alternate feed from the homepage, uses a configured JSON API, or parses same-host links within article/main regions.
5. Parsed items are normalized and inserted as `Update` documents. A unique compound index on website and normalized URL makes duplicate inserts harmless.
6. Success updates status and next-fetch time. Failures record an error and schedule bounded exponential retry delays from 15 minutes up to 6 hours.

## 4. Repository map and file responsibilities

### Root

| File | Responsibility |
| --- | --- |
| `.gitignore` | Excludes environment files, `node_modules`, generated frontend `dist`, upload contents, and package-manager logs. `.env.example` files remain trackable. |
| `README.md` | Product summary, prerequisites, local setup, data import, deployment notes, collection safety, and API overview. |
| `ARCHITECTURE.md` | This architecture and file-level handoff guide. |

### Backend

| File | Responsibility |
| --- | --- |
| `backend/package.json` | CommonJS backend scripts and dependencies. `npm run dev` uses Node watch mode; `npm test` uses Node's test runner. |
| `backend/package-lock.json` | Locked backend dependency tree; use with `npm ci` for reproducible installs. |
| `backend/.env.example` | Template for MongoDB, JWT, CORS, collection defaults, and other backend configuration. Copy to ignored `backend/.env` for local use. |
| `backend/src/server.js` | Express construction and middleware order, CORS and security headers, rate limits, health route, API mounting, required JWT secret check, startup, scheduler launch, and graceful shutdown. |
| `backend/src/config/db.js` | Requires `MONGODB_URI`, connects Mongoose, and creates model indexes at startup. |
| `backend/src/routes/api.js` | API contract and business handlers: login/profile/password, websites, updates, dashboard, settings, and metadata. Applies request validation and public/admin response shaping. |
| `backend/src/middleware/auth.js` | Verifies Bearer JWT and sets `req.adminId`; rejects missing, invalid, and expired sessions. |
| `backend/src/middleware/errorHandler.js` | Central not-found and error responses for Express. |
| `backend/src/middleware/asyncHandler.js` | Wraps async route handlers so rejected promises reach error middleware. |
| `backend/src/jobs/scheduler.js` | Minute cron job. Prevents overlapping cycles within one process, selects due active websites, and invokes the collection service. |
| `backend/src/models/Admin.js` | Administrator name, unique email, and hidden password hash schema. |
| `backend/src/models/Website.js` | Website identity/configuration, encrypted API token, active flag, fetch state/timestamps, retry count, and database fetch lock. |
| `backend/src/models/Update.js` | Collected article fields, website reference, publication/collection times, category, featured flag, and deduplication/search indexes. |
| `backend/src/models/Settings.js` | Global fetch interval and per-website article limit with schema bounds. |
| `backend/src/utils/fetchWebsite.js` | Collection orchestration: robots rules, feed discovery, RSS/Atom and JSON parsing, HTML fallback, text/URL normalization, insert/deduplication, lock release, success state, and retry scheduling. |
| `backend/src/utils/safeFetch.js` | Outbound HTTP(S) guard: validates destinations against private/reserved addresses, pins DNS resolution, limits response size/time/redirects, and strips sensitive headers on cross-origin redirects. |
| `backend/src/utils/secrets.js` | AES-256-GCM encryption/decryption for configured API bearer tokens, deriving the key from `JWT_SECRET`. |
| `backend/src/seeds/createAdmin.js` | Creates or updates the configured administrator from environment variables; run with `npm run seed:admin`. |
| `backend/src/seeds/sampleData.js` | Development seed entry point. It intentionally does not create placeholder production/source data. |
| `backend/seeds/live-websites.json` | Curated live website records for optional `mongoimport`; these records include public feed metadata. |
| `backend/tests/dataSafety.test.js` | Tests data exposure and safety-related behavior. |
| `backend/tests/robots.test.js` | Tests robots policy parsing and matching. |
| `backend/tests/safeFetch.test.js` | Tests public-address validation and outbound request protections. |

### Frontend

| File | Responsibility |
| --- | --- |
| `frontend/package.json` | Vite/React scripts and frontend dependencies. |
| `frontend/package-lock.json` | Locked frontend dependency tree; use with `npm ci`. |
| `frontend/.env.example` | Optional `VITE_API_URL` template. Copy to ignored `frontend/.env` when the API is not at the local default. |
| `frontend/index.html` | Browser document shell and React mount element. |
| `frontend/vite.config.js` | Vite configuration and React plugin. |
| `frontend/tailwind.config.js` | Tailwind content scanning and theme configuration. |
| `frontend/postcss.config.js` | PostCSS plugin setup for Tailwind and Autoprefixer. |
| `frontend/src/main.jsx` | React entry point; mounts the app with router and authentication provider and imports global styles. |
| `frontend/src/App.jsx` | Route table for public pages, login, protected admin layout, and admin child pages. |
| `frontend/src/styles.css` | Global CSS, Tailwind layers, and application visual styles. |
| `frontend/src/services/api.js` | Axios instance, API base URL, timeout, JWT request header, and common error-message helper. |
| `frontend/src/context/AuthContext.jsx` | Admin session state, initial `/auth/me` check, login, profile update, and logout. |
| `frontend/src/components/Header.jsx` | Shared site header/navigation. |
| `frontend/src/components/Loading.jsx` | Shared loading state UI. |
| `frontend/src/components/UpdateCard.jsx` | Reusable presentation for a collected update. |
| `frontend/src/components/AdminLayout.jsx` | Shared admin shell/navigation and nested route outlet. |
| `frontend/src/pages/Home.jsx` | Public feed landing page and feed browsing controls. |
| `frontend/src/pages/WebsitePage.jsx` | Public page for one website and its updates, addressed by slug. |
| `frontend/src/pages/Login.jsx` | Administrator login form. |
| `frontend/src/pages/AdminOverview.jsx` | Admin dashboard metrics and recent updates. |
| `frontend/src/pages/AdminWebsites.jsx` | Website source management, status controls, and manual fetch actions. |
| `frontend/src/pages/AdminUpdates.jsx` | Admin update list and update management actions. |
| `frontend/src/pages/AdminSettings.jsx` | Admin profile/password and collection settings interface. |

## 5. Data model relationships

- `Admin`: administrator identity and bcrypt password hash. Password is excluded from normal Mongoose selections.
- `Website`: monitored source and fetch configuration/state. `apiTokenEncrypted` and `fetchLockUntil` are excluded from normal selections.
- `Update`: article discovered from one website. `websiteId` references `Website`; `(websiteId, normalizedUrl)` is unique.
- `Settings`: global collection cadence and maximum number of articles stored per website on a fetch.

Deleting a website through the API also deletes its associated updates. Website slugs are unique and are regenerated when an admin changes the website name.

## 6. API surface

All application API routes are mounted under `/api`; `/health` is outside that prefix.

| Area | Routes | Access |
| --- | --- | --- |
| Authentication | `POST /auth/login`, `GET /auth/me`, `POST /auth/change-password`, `PUT /auth/profile` | Login is public; remaining routes require JWT. |
| Websites | `GET /websites`, `GET /websites/slug/:slug`, `GET /websites/:id`, `POST /websites`, `PUT /websites/:id`, `DELETE /websites/:id`, `POST /websites/:id/fetch`, `PATCH /websites/:id/status` | Reads are public with reduced fields; mutations require JWT. Reads accept JWT for admin details. |
| Updates | `GET /updates`, `GET /updates/:id`, `DELETE /updates/:id`, `PATCH /updates/:id/featured` | Reads are public and active-source filtered; mutations require JWT. |
| Dashboard | `GET /dashboard/stats`, `GET /dashboard/recent-updates` | JWT required. |
| Settings | `GET /settings`, `PUT /settings` | JWT required. |
| Metadata | `GET /meta` | Public categories and active website list. |

`GET /updates` supports paging, source/category/featured filters, date range, ordering, and text search. Check `backend/src/routes/api.js` for exact validation, response shapes, and semantics before changing a client or endpoint.

## 7. Configuration and local development

Requirements: Node.js 20.19+ (Node 22 LTS recommended), npm, and MongoDB 6+.

1. Start MongoDB or provision a MongoDB deployment.
2. Copy `backend/.env.example` to `backend/.env`; configure `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, and `CORS_ORIGIN`.
3. From `backend/`, run `npm ci`, set `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` (at least 12 characters), then run `npm run seed:admin` and `npm run dev`.
4. From `frontend/`, run `npm ci` and `npm run dev`.
5. Browse to `http://localhost:5173`; administrator login is at `/admin/login`.

Other backend settings are documented in `backend/.env.example`. Frontend configuration is read at build time from `VITE_API_URL`. Never commit `.env` files. The global settings document takes precedence over environment defaults for fetch cadence and article count.

## 8. Security and operational boundaries

- Keep public DTOs separate from admin DTOs. Do not expose API endpoints, fetch errors, encrypted tokens, or scheduler internals through public responses.
- Preserve outbound destination validation in `safeFetch`; website URLs are untrusted input and can otherwise create server-side request forgery risks. Every redirect must continue to be checked.
- Preserve robots checks and crawl-delay behavior. Only monitor sources the operator is authorized to access; do not add authentication or CAPTCHA bypass.
- API bearer tokens are encrypted at rest using a key derived from `JWT_SECRET`. Changing that secret means existing encrypted source tokens must be re-entered.
- Configure a strong JWT secret, exact frontend origins, HTTPS, and a trusted proxy setting only when the deployment topology requires it.
- `backend/uploads` is served statically if present, but image upload functionality is not implemented. Website logos are URL fields.
- The process-local scheduler guard prevents overlapping cycles in one process; the per-website database lock coordinates fetches across API instances.

## 9. Change guide for future agents

- For a new UI route, update `frontend/src/App.jsx`; put page-specific behavior in `frontend/src/pages/` and shared UI in `frontend/src/components/`.
- For API calls, use `frontend/src/services/api.js`; do not create a second client that omits the shared base URL or auth header.
- For API behavior, add/update validation and handler logic in `backend/src/routes/api.js`, and preserve auth plus public/admin serialization boundaries.
- For persisted fields, update the appropriate Mongoose model and review indexes, validation, existing response shapes, seed data, and tests.
- For source collection behavior, start in `backend/src/utils/fetchWebsite.js`; keep network validation in `safeFetch.js` and robots policy enforcement in the collection path.
- For environment variables, update `.env.example` and this guide when behavior or setup changes. Never place real credentials in tracked files.
- Run the relevant backend tests with `cd backend && npm test`; build the frontend with `cd frontend && npm run build` when verifying code changes.
