# Current — Website Update Aggregator

A React/Vite public reading feed and Express/MongoDB service for collecting updates from websites you manage. Collection uses RSS/Atom where available and a conservative same-site HTML link fallback otherwise.

## Requirements

- Node.js 20.19+ (Node 22 LTS recommended)
- MongoDB 6+
- npm

## Project layout

- `frontend/` — React, Vite, Tailwind CSS, public feed, and admin dashboard
- `backend/` — Express API, Mongoose models, authentication, scheduled collection, and tests

## Local setup

1. Start MongoDB locally or create a database in your hosted MongoDB deployment.
2. In `backend/`, copy `.env.example` to `.env`. Set `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, and the desired `CORS_ORIGIN`.
3. Install and start the backend:

   ```sh
   cd backend
   npm install
   npm run seed:admin
   npm run dev
   ```

   Before running the seed command, set `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` (at least 12 characters) in `backend/.env`. The seed command creates or updates only the administrator account.

4. In a separate terminal, install and start the frontend:

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

5. Open `http://localhost:5173`, then sign in at `/admin/login`.

The frontend reads `VITE_API_URL` from `frontend/.env` (defaults to `http://localhost:5000/api`). You can copy `frontend/.env.example` to `frontend/.env` to set it explicitly. Do not commit `.env` files.

## Import live example sources

`backend/seeds/live-websites.json` contains active sources with public RSS feeds. With MongoDB Database Tools installed, run this from `backend/` to import or update them by slug:

```sh
mongoimport --uri="mongodb://127.0.0.1:27017/website_update_aggregator" --collection=websites --file=seeds/live-websites.json --jsonArray --mode=upsert --upsertFields=slug
```

The project scheduler will discover these records on its next minute cycle. You can also use **Fetch now** in Admin → Websites. The feeds are external services and can change their availability or terms; check the displayed fetch status after importing.

## Tests and production build

```sh
cd backend
npm test
```

```sh
cd frontend
npm run build
npm run preview
```

Run the API with `NODE_ENV=production` behind HTTPS and a process manager/container. Set a production MongoDB URI, strong secret, exact comma-separated frontend origins in `CORS_ORIGIN`, and `TRUST_PROXY=1` only when deployed behind one trusted reverse proxy. Build the frontend and serve `frontend/dist` using a static host or web server. Configure the web server to route `/api` to the backend and to fall back to `index.html` for React Router paths. Persist MongoDB backups. The website-logo field accepts an image URL (file upload is not implemented).

## Collection behavior and safety

- Active websites are checked by a minute-based scheduler, honoring the configured per-source interval. Failed sources record an error and use bounded exponential retry delays (15 minutes up to 6 hours). A database-backed per-website lease prevents overlapping checks across API instances.
- RSS/Atom is preferred. The app attempts feed discovery from standard HTML alternate links, then supports a configured JSON API endpoint (with an optional encrypted-at-rest bearer token), and finally falls back to same-host links inside article/main elements.
- RSS item URLs are deduplicated by website and normalized URL; common tracking parameters and fragments are removed. Public feeds expose active sources only; fetch errors, schedule timestamps, and configured API endpoints are restricted to the admin API.
- Requests are bounded by timeout and response size, resolve and validate destination addresses, pin each connection to the validated address, and re-check every redirect. Private, loopback, link-local, reserved, and local-only host destinations are blocked.
- Any configured API bearer token is encrypted using a key derived from `JWT_SECRET`; rotating the secret requires re-entering those source tokens.
- The collector checks `robots.txt` before requesting a website or feed, honors matching disallow rules and crawl-delay where present, and does not attempt authentication or CAPTCHA bypass. Only add sources you are authorized to monitor and respect their terms and rate limits.
- No placeholder source data is inserted. `npm run seed:dev` intentionally does not populate sample/production records.

## API

The JSON API is mounted at `/api`. Public reads include `GET /websites`, `GET /updates`, `GET /updates/:id`, and `GET /meta`. Admin endpoints require `Authorization: Bearer <JWT>` and include website, update management, dashboard, settings, and password-change operations. `GET /health` is a basic process health check.
