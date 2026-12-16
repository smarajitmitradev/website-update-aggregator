# Hostinger VPS Deployment Brief for Claude

Use this document as the project-specific deployment brief for Claude Code or another coding agent. The goal is to deploy this repository to a Hostinger VPS and configure GitHub Actions to deploy changes pushed to `main`.

> Do not put Hostinger passwords, SSH private keys, MongoDB credentials, JWT secrets, administrator passwords, or production `.env` contents in this document, Git, or an AI chat. The owner enters secrets directly in the server or GitHub Actions settings.

## 1. Project and deployment goal

Repository: `https://github.com/smarajitmitradev/website-update-aggregator`

Branch: `main`

This is a monorepo:

- `backend/`: Express API, Mongoose models, MongoDB connection, administrator login, and the scheduled website collector.
- `frontend/`: React/Vite public feed and admin application.

Deploy to a Hostinger VPS, preferably Ubuntu 24.04 LTS, with Node.js 22, Nginx, PM2 or systemd, and MongoDB. The API must remain a single running process because it starts the scheduled collector. MongoDB should listen only on localhost if installed on the same VPS. Do not expose MongoDB or the API port publicly.

Serve the frontend and API on one domain to avoid unnecessary cross-origin configuration:

- `https://<DOMAIN>/` serves `frontend/dist`.
- `https://<DOMAIN>/api/...` is reverse-proxied to Express on `127.0.0.1:5000`.
- `https://<DOMAIN>/health` is reverse-proxied to the backend health endpoint.

The frontend must be built with `VITE_API_URL=/api`. The current frontend fallback is `http://localhost:5000/api`, which is only suitable for local development; in production it would direct each visitor's browser to that visitor's own computer.

## 2. Information to request from the owner

Ask only for non-secret deployment choices that are not already known:

1. Is the Hostinger product a VPS? If yes, which Linux image/version is installed?
2. What domain or subdomain should serve the app?
3. Is the domain's DNS managed in Hostinger, and is it ready to point to the VPS?
4. Should MongoDB run on this VPS or on a separate MongoDB service?

Never ask the owner to paste a Hostinger password, SSH private key, MongoDB password/URI, JWT secret, or administrator password into chat. Explain where the owner should enter each secret directly.

If they have only a Hostinger Web/Cloud plan, explain that this application expects MongoDB and a continuously running scheduler. Recommend a VPS, or design a separate database and scheduler service only if the owner specifically wants that alternative.

## 3. Required implementation and deployment plan

First inspect the repository and preserve its current behavior. Implement deployment support only after confirming the target OS, domain, and database choice.

### A. CI checks

Add a GitHub Actions workflow under `.github/workflows/` that runs on pushes to `main` and supports a manual run if practical. It should:

1. Check out the repository with read-only repository permissions.
2. Set up Node.js 22.
3. Run `npm ci` and `npm test` in `backend/`.
4. Run `npm ci` and `npm run build` in `frontend/`, setting `VITE_API_URL=/api` at build time.
5. Stop before deployment if any required install, test, or build step fails.

### B. SSH deployment

Use GitHub Actions with SSH to deploy to the VPS. Prefer building the frontend in CI, then transferring a release bundle to the VPS. Do not require the VPS to hold a GitHub personal access token. If implementation constraints require the VPS to clone the repository instead, use a read-only deploy key and document that choice.

Use a dedicated non-root deployment user and a dedicated SSH key. Verify the VPS SSH host key and configure it as a GitHub Actions secret/known-hosts entry; do not trust an unchecked `ssh-keyscan` result at every deploy. Store the private deployment key only in GitHub Actions secrets.

Use an atomic or recoverable release procedure where practical (versioned release directory plus a `current` symlink, or a documented rollback step). Do not run a destructive sync that can remove the production environment file or persistent data. Keep uploads and MongoDB data outside any directory the workflow replaces.

The deploy should:

1. Transfer only required runtime files and the built frontend. Exclude `.git`, all `node_modules`, all `.env` files, and temporary files.
2. Install backend production dependencies (`npm ci --omit=dev` in `backend/`).
3. Use a server-owned environment file outside the transferred artifact, e.g. `/etc/website-update-aggregator/backend.env`, with restrictive permissions. Arrange for the Node process to load it without committing it.
4. Restart the backend as exactly one process. If PM2 is used, use fork mode (not cluster mode), persist its startup configuration, and check that the process becomes healthy.
5. Publish the new frontend build and run a post-deploy health check against `/health` and a public API route.
6. Preserve a rollback path if the deploy or health check fails.

### C. Server setup documentation

Add or update deployment instructions for the human owner. Include:

- How to provision/connect to the VPS, create a non-root deployment user, install Node 22, Nginx, Git, PM2 (if selected), and MongoDB (if local).
- Firewall guidance: allow SSH, HTTP, and HTTPS; keep ports `5000` and `27017` private.
- MongoDB bind/authentication guidance and a backup plan. Never put database backups in the public web root.
- Nginx configuration for the frontend, SPA fallback, `/api/` reverse proxy, and `/health` route.
- Domain DNS and TLS steps.
- GitHub Actions secrets and variables needed by the workflow, with no secret values in the document.
- How to create the initial administrator once, then remove `ADMIN_PASSWORD` from the server environment.
- How to inspect deployment, PM2/systemd, Nginx, and application logs and how to roll back.

Use the repository's existing variable names from `backend/.env.example`:

```env
NODE_ENV=production
PORT=5000
MONGODB_URI=<set privately on the server>
JWT_SECRET=<set privately on the server; random and at least 32 characters>
JWT_EXPIRES_IN=7d
CORS_ORIGIN=https://<DOMAIN>
TRUST_PROXY=1
DEFAULT_FETCH_INTERVAL_MINUTES=15
DEFAULT_ARTICLES_PER_WEBSITE=20
FETCH_TIMEOUT_MS=12000
BOT_USER_AGENT=<a truthful application identifier and contact URL>
```

For local MongoDB, use a loopback URI such as `mongodb://127.0.0.1:27017/website_update_aggregator`; enable MongoDB authentication for production and use a least-privilege database user. Never open MongoDB to all IPs. `TRUST_PROXY=1` is appropriate when the API is behind the single Nginx reverse proxy configured here.

`JWT_SECRET` is also used by `backend/src/utils/secrets.js` to derive the encryption key for configured website API tokens. Document that rotating it requires re-entering those source tokens.

The administrator seed variables are only needed for the one-time initial seed:

```env
ADMIN_NAME=<administrator display name>
ADMIN_EMAIL=<administrator email>
ADMIN_PASSWORD=<unique password of at least 12 characters>
```

After `npm run seed:admin` succeeds, remove `ADMIN_PASSWORD` from the persistent server environment. Do not seed sample/placeholder sources in production.

## 4. GitHub Actions settings

The workflow should document the exact secret names it expects. A reasonable SSH deployment set is:

- `VPS_HOST`: VPS IP address or hostname.
- `VPS_USER`: dedicated non-root deployment user.
- `VPS_SSH_PRIVATE_KEY`: private half of the dedicated deploy key.
- `VPS_KNOWN_HOSTS`: verified host key entry for the VPS.
- `VPS_PORT`: only if SSH does not use port 22.

Non-sensitive values such as deployment path or domain can be workflow variables. Keep `MONGODB_URI`, `JWT_SECRET`, and administrator credentials on the VPS; they should not be sent through the deployment workflow unless there is a clear design need.

Tell the owner to add secrets at the repository's **Settings → Secrets and variables → Actions** page. Do not add actual credential values to workflow YAML.

## 5. Operational requirements and safety checks

- Preserve `backend/src/utils/safeFetch.js` protections and `robots.txt` checks in `backend/src/utils/fetchWebsite.js`.
- Keep `backend/.env`, `frontend/.env`, real credentials, MongoDB data, and backups out of Git and the public web root.
- Keep MongoDB bound to localhost when it is on the VPS; block inbound ports `27017` and `5000` at both the server and provider firewall.
- Keep only one scheduler-owning backend process. The database-backed per-website lock helps coordinate fetch work, but does not replace deliberate scheduler topology.
- Do not change public/admin API field filtering as part of deployment work.
- Do not claim success until the workflow completes, the backend health check returns HTTP 200, the frontend loads over HTTPS, login works, and a manual collection can complete.
- Do not execute destructive server operations, reset persistent data, or change DNS without telling the owner what action is needed and getting their approval.
- Do not commit or push deployment files unless the owner authorizes repository changes. Secrets must never be included in the commit.

## 6. Acceptance checklist

- [ ] VPS serves the public frontend over HTTPS.
- [ ] React Router paths reload correctly through the Nginx SPA fallback.
- [ ] Frontend API requests use the same-origin `/api` URL.
- [ ] `/health` returns HTTP 200 when MongoDB is available.
- [ ] Administrator login and protected dashboard routes work.
- [ ] Scheduler is running as one process and website fetches work.
- [ ] MongoDB is not publicly reachable; application and admin secrets are private.
- [ ] GitHub Actions checks and deployment run on `main` pushes.
- [ ] Failed deployments do not lose the previous working release or persistent data.
- [ ] Deployment logs and rollback steps are documented.

## 7. Official references

- [Hostinger: deploy a Node.js application, including VPS guidance](https://www.hostinger.com/tutorials/deploy-node-js-application/)
- [Hostinger: Node.js plan limits](https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/)
- [Hostinger: supported databases and MongoDB availability](https://www.hostinger.com/support/which-databases-and-data-tools-are-supported-at-hostinger/)
- [MongoDB: install Community Edition on Ubuntu](https://www.mongodb.com/docs/v8.0/tutorial/install-mongodb-on-ubuntu/)
- [GitHub: use secrets in Actions workflows](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets)
