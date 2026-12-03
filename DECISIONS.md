# Product Catalogue — Decisions

## Project Overview

This MVP presents a product catalogue and lets customers email an enquiry about
a product. It does not include checkout, product administration, or enquiry
history.

- **Frontend:** React, TypeScript, Vite, React Router, TanStack Query, CSS
  Modules, Vitest, and React Testing Library.
- **Backend:** Node.js 20+, TypeScript, Express, Zod, Vitest, and Supertest.
- **Email:** Nodemailer over SMTP; Mailpit captures local messages through
  Docker Compose.
- **Product data:** Fake Store API, accessed only by the backend.

## Architecture Decisions

- **React SPA and Express modular monolith:** The browser and API are separate
  development processes, but product policy and enquiry handling live in one
  backend. Splitting this small MVP into microservices would add deployment and
  operational work without a current need.
- **`ProductRepository` and Fake Store adapter:** The interface keeps product
  policy independent of its upstream source and permits in-memory test doubles.
  The adapter owns HTTP, response mapping, timeout handling, and its short-lived
  product cache.
- **`ProductService`:** Owns featured selection, rating order, category
  partitioning, search matching, and product-not-found behavior. Routes validate
  and translate HTTP requests and responses.
- **`EmailSender` and SMTP adapter:** The service depends on a small email
  contract rather than Nodemailer. `SmtpEmailSender` implements that contract;
  another provider can be substituted without changing enquiry policy.
- **Manual dependency composition:** `app.ts` constructs repositories,
  services, and routers. This keeps wiring explicit without a DI framework.
- **Separate frontend and backend DTOs:** Each side owns its TypeScript types;
  the small product and enquiry shapes are duplicated rather than adding a
  shared package or generated client.

## Data and API Decisions

- The backend `Product` shape is `id`, `title`, `description`, `price`,
  `category`, `imageUrl`, and `rating.average` / `rating.count`. The Fake Store
  mapper translates upstream `image` and `rating.rate`; upstream response
  fields do not become the client contract.
- Featured products use configured IDs in order, skipping missing products.
  Remaining places, up to five total, are filled using rating average
  descending, rating count descending, then ID ascending. If the catalogue has
  fewer than five products, fewer are returned.
- Categories are unique. Category products use the same deterministic rating
  order: the first four form `topRated`; the rest form `others`.
- Search trims the query and performs a case-insensitive substring match in
  title or description. An empty query is rejected with HTTP 400.
- No database is used: product data is read from the upstream catalogue, and
  the MVP does not provide an enquiry history or other persisted user data.

## Email and Enquiry Workflow

- Zod validates enquiry input: positive integer product ID, trimmed name
  (1–100 characters), valid email (maximum 254), optional trimmed phone
  (maximum 30), and trimmed message (10–2000 characters).
- The service verifies the product exists before building a plain-text email.
  Missing products return 404 and do not send mail.
- Delivery is synchronous. The API returns HTTP 201 only after the email sender
  resolves; a provider failure returns a safe 502 error. The frontend navigates
  to Thank You only after that successful response and does not retry the POST.
- Local development uses Mailpit on SMTP port 1025 and UI port 8025, without
  SMTP authentication. Messages are captured locally, not sent to a real
  sales inbox.
- Enquiries are not persisted. Email delivery is the MVP's handoff to sales;
  adding a history or audit requirement would require an explicit retention
  and storage decision.

## Reliability and Security

- Fake Store requests have a five-second timeout. Upstream failures, timeouts,
  and malformed payloads become a safe HTTP 502 response.
- The backend caches the complete product list for 60 seconds in process
  memory. The adapter validates upstream fields and accepts image URLs only
  with HTTP or HTTPS schemes.
- Frontend API wrappers validate product and category response shapes at
  runtime while retaining compile-time TypeScript types.
- Search is debounced by 300 milliseconds. TanStack Query's `AbortSignal` is
  passed through to `fetch`, allowing obsolete or abandoned requests to be
  cancelled.
- Enquiries are limited to five per client IP in a fixed 15-minute window.
  Counters and cache are process-local.
- Environment variables are parsed with Zod at startup. CORS uses the
  configured frontend origin; Helmet supplies standard HTTP security headers.
  Email bodies are plain text, and provider failures are returned without
  exposing SMTP details.

## Trade-offs and Limitations

- Product cache and enquiry rate limiter are in-memory and process-local; they
  reset on restart and do not coordinate across instances.
- Enquiries are not persisted, and SMTP delivery is synchronous. An unavailable
  mail server means the request fails and the customer must retry.
- The public catalogue has no authentication. The MVP has no payment, cart, or
  product-management functionality.
- Fake Store API is the only product source. Its availability, content, and
  schema are outside this application's control; invalid upstream data is
  rejected rather than exposed to clients.

## Future Improvements

1. Add persistent enquiry storage if sales history, audit, or retention becomes
   a requirement.
2. Add a durable email queue and retry policy if transient SMTP failures must
   be recovered without asking the customer to resubmit.
3. Replace the process-local limiter with a distributed control before running
   multiple API instances.
4. Implement an AWS SES-backed `EmailSender` if deployment requires SES.
5. Add structured logs, metrics, tracing, and alerting appropriate to the
   deployment.
6. Add pagination and more advanced search only if catalogue size or product
   discovery needs justify them.

## What Could Be Improved With One More Day

1. Add browser-level regression coverage for the mobile product-card image
   layout and the full enquiry success/failure flow; current automated UI tests
   mock the API.
2. Exercise cancellation and rapid successive search terms in focused tests,
   including ensuring obsolete results never become visible.
3. Define enquiry retention and failure-recovery requirements with the sales
   workflow before selecting persistence or queue infrastructure.
4. Add deployment-oriented health and observability checks once a target
   runtime and its operational requirements are known.
