# Product Catalogue

## Run locally

Prerequisites: Node.js 20 or newer, npm, and Docker Compose.

From the repository root, install both apps' dependencies and start Mailpit:

```bash
npm ci --prefix server && npm ci --prefix client && docker compose up -d
```

Then start the API and frontend in two terminals, both from the repository root:

```bash
npm --prefix server run dev
```

```bash
npm --prefix client run dev
```

Open:

- Frontend: http://localhost:5173
- Backend health check: http://localhost:3001/api/health
- Mailpit inbox: http://localhost:8025

The backend creates `server/.env` from `server/.env.example` on its first
development start. The example config points SMTP at local Mailpit
(`localhost:1025`) with no authentication. Enquiry emails are captured in
Mailpit and are not sent to a real inbox. The Fake Store API requires internet
access. The frontend uses `/api`; Vite proxies it to the backend on port 3001.

To stop Mailpit, run `docker compose down` from the repository root.

## Vercel deployment

Vercel should deploy only the React frontend. Set the build command to
`npm run build`, the output directory to `client/dist`, and configure
`VITE_API_BASE_URL` with the deployed backend URL including `/api`, for
example `https://backend.example.com/api`.

Configure `FRONTEND_ORIGIN` on the separate backend deployment with the exact
Vercel frontend origin.

## Checks

```bash
npm --prefix server test
npm --prefix server run typecheck
npm --prefix server run build
npm --prefix client test
npm --prefix client run lint
npm --prefix client run build
```

## Enquiry rate limit

`POST /api/enquiries` is limited to five requests per client IP in a fixed
15-minute window. Its in-memory counters are process-local: they reset when the
backend restarts and are not shared across instances. This is a local MVP
backstop, not a distributed production rate limit.
