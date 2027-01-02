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

The repository deploys the React build from `client/dist` and the Express app
through `api/index.ts`. Configure these environment variables in Vercel:

- `FRONTEND_ORIGIN` - the deployed frontend origin, for example
  `https://product-catalogue.vercel.app`
- `FAKE_STORE_API_URL=https://fakestoreapi.com`
- `FEATURED_PRODUCT_IDS`
- `SALES_INBOX`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, and optional `SMTP_USER` /
  `SMTP_PASSWORD`

Vercel must use this repository root as the project root. The `/api/*`
rewrites send API requests to the Express serverless handler.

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
