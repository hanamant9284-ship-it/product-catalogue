# Architecture

Product Catalogue is a modular monolith: a React SPA and one Express process. Product data is read from Fake Store API through a repository. Customer enquiries are validated and handed to an email sender. There is no database.

The browser talks only to this API. This API is the only component that talks to Fake Store or SMTP.

Local email uses Mailpit (SMTP `1025`, UI `http://localhost:8025`). The process is stateless aside from a short in-memory product cache and a process-local enquiry rate limiter, so it can later sit behind an AWS load balancer. Replacing SMTP with SES is a new `EmailSender` implementation, not a redesign. Do not add AWS resources for the MVP.

## Component responsibilities

| Piece | Responsibility |
|---|---|
| `client/` | Routes, rendering, TanStack Query calls, enquiry form UX |
| `server` HTTP layer | Routing, Zod validation, status codes, error JSON |
| Product service | Featured selection, category split, search, sort order |
| `ProductRepository` | Load domain products. No ranking, no HTTP status codes |
| Fake Store repository | HTTP to Fake Store, map JSON to domain `Product`, short TTL cache of the full list |
| Enquiry service | Confirm the product exists, build a plain-text message, call `EmailSender` |
| `EmailSender` | Deliver one message. Nodemailer exists only in the SMTP adapter |
| `app.ts` | Construct adapters and services and pass them into routers |
| Mailpit | Local SMTP catcher. Not used in tests |

Frontend and backend each own their TypeScript DTOs. Field names match. There is no shared package.

### Frontend pages

| Route | Data |
|---|---|
| `/` | `GET /api/products/featured` — five products |
| `/category/:category` | `GET /api/categories/:category/products` — top-rated section and the rest |
| `/search` | `GET /api/products/search?q=` — title or description |
| `/products/:id` | `GET /api/products/:id` and the enquiry form |
| `/enquiry/thank-you` | Static confirmation. Reached only after enquiry `201` |

The enquiry submit control is disabled while the mutation `isPending` is true. A failed response leaves the user on the product page with the error visible.

## Backend request flow

```
Request
  → route (static paths registered before /products/:id)
  → Zod parse (body or query)
  → service
       → repository or email sender
  → JSON response
  → on throw: error middleware → { error: { code, message } }
```

Product reads:

1. Service calls the repository.
2. Repository returns domain `Product` values or loads them through the Fake Store mapper.
3. Service applies featured rules, category split, or search.
4. Route returns the DTO. The domain type and the JSON shape are the same for products, so there is no second mapper.

Enquiry write:

1. Zod validates the body.
2. Process-local rate limiter runs. If it trips, respond `429` and do not send.
3. Service loads the product. Missing product → `404` and do not send.
4. Service calls `EmailSender.send`.
5. The route returns `201 { "message": "Your enquiry has been submitted successfully." }` only after `send` resolves.
6. If `send` rejects, the middleware returns `502`. The client must not show Thank You.

Startup fails fast if required environment variables are missing or malformed.

## Product repository abstraction

Domain type (server). The client defines the same fields in its own file.

```ts
type Product = {
  id: number;
  title: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  rating: { average: number; count: number };
};

interface ProductRepository {
  findAll(): Promise<Product[]>;
  findById(id: number): Promise<Product | null>;
  findByCategory(category: string): Promise<Product[]>;
}
```

The Fake Store adapter is the only code that knows `image`, `rating.rate`, and `rating.count` from upstream. It requests the configured base URL with a timeout. A failed or timed-out upstream call surfaces as a bad-gateway error.

`findAll` is cached in memory for about 60 seconds. `findById` and `findByCategory` may use that list. The cache is an optimization inside the adapter, not a service other modules call.

Ranking does not live in the repository.

Featured products (`FEATURED_PRODUCT_IDS`, default empty):

1. Take configured ids in listed order. Skip ids the repository does not return.
2. While fewer than five products are selected, append the next product from the rating sort that is not already selected.
3. Return at most five.

Rating sort: `rating.average` descending, then `rating.count` descending, then `id` ascending.

Category response: the first four products in that sort are `topRated`; the remainder, in the same order, are `others`. An unknown category returns empty arrays and `200`.

Search: trim `q`, reject empty with `400`, case-insensitive substring on `title` or `description`.

## Email provider abstraction

```ts
type EmailMessage = {
  to: string;
  subject: string;
  text: string;
};

interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}
```

`SmtpEmailSender` uses Nodemailer with `SMTP_HOST`, `SMTP_PORT`, and `SMTP_SECURE`; `SMTP_USER` / `SMTP_PASSWORD` provide optional authentication. Locally these point at Mailpit without authentication. `send` resolves only when the SMTP server accepts the message. A rejected recipient, a connection error, or a timeout rejects, and the enquiry route turns that into `502`.

The enquiry service builds a plain-text body containing the product id and title plus the customer name, email, phone (if present), and message. Recipient is `SALES_INBOX`.

Tests pass a fake sender that records messages or rejects. They do not open sockets.

## API endpoint definitions

Base path `/api`. JSON only.

| Method | Path | Success |
|---|---|---|
| `GET` | `/api/health` | `200` `{ "ok": true }` — does not call Fake Store |
| `GET` | `/api/products/featured` | `200` `{ "items": Product[] }` length ≤ 5 |
| `GET` | `/api/products/search?q=` | `200` `{ "items": Product[] }` |
| `GET` | `/api/products/:id` | `200` `Product` or `404` |
| `GET` | `/api/categories` | `200` `{ "items": string[] }` |
| `GET` | `/api/categories/:category/products` | `200` `{ "topRated": Product[], "others": Product[] }` |
| `POST` | `/api/enquiries` | `201` `{ "message": "Your enquiry has been submitted successfully." }` |

`/api/products/featured` and `/api/products/search` are registered before `/api/products/:id`. Otherwise `featured` and `search` are captured as ids.

Enquiry body:

| Field | Rule |
|---|---|
| `productId` | positive integer |
| `name` | 1–100 characters |
| `email` | email, max 254 |
| `phone` | optional, max 30 |
| `message` | 10–2000 characters |

Error body:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Invalid request", "details": [] } }
```

`details` is present for validation failures only.

| Code | HTTP |
|---|---|
| `VALIDATION_ERROR` | 400 |
| `NOT_FOUND` | 404 |
| `RATE_LIMITED` | 429 |
| `UPSTREAM_UNAVAILABLE` | 502 |
| `EMAIL_FAILED` | 502 |
| `INTERNAL_ERROR` | 500 |

## Important architectural decisions

**Modular monolith, two processes in development.** One API process owns product policy and email. The SPA is static files. Splitting search or email into another service adds operations and does not simplify the take-home.

**Separate DTO definitions.** `client/src/types` and server module types duplicate the product and enquiry shapes. A shared package costs workspace tooling for a handful of fields and couples deployables that we want to keep independently readable.

**Repository and email port, nothing else.** Those two interfaces are the test seams and the replacement points (another catalogue source, SES instead of SMTP). Services are concrete classes or functions. Wiring is manual in `app.ts`.

**Configured featured ids with a deterministic fallback.** `FEATURED_PRODUCT_IDS` expresses “configured” without a CMS. The rating sort fills gaps so the home page still shows five products when the list is short or stale. The sort keys are total so the result does not depend on Fake Store’s array order.

**Thank You means the provider accepted the mail.** The API does not return success before `send` resolves, and the form does not navigate on failure. Mailpit’s UI is the local proof. We do not persist enquiries; the sales inbox is the record. If SMTP is down, the user can retry. Duplicate clicks are blocked only in the form while the request is in flight; the rate limiter is a coarse backstop, not idempotency.

**Process-local rate limit and cache.** Both live in the Node process. They reset on restart and are not shared across instances. That is acceptable for a single local or single-task deployment. It is not an adequate control for horizontal scale. A later multi-instance deployment needs a shared limiter (and should not assume this cache is coherent). Do not add Redis in the MVP to solve that.

**Route order.** Express matches in registration order. Static product paths are registered first so they stay reachable.

**No persistence and no auth.** The catalogue is public. Enquiry delivery is synchronous SMTP. Adding a database would imply a history UI, migrations, and failure modes the brief does not ask for.

**AWS-compatible without AWS lock-in.** Twelve-factor config, HTTP in front, no local disk as source of truth, SMTP as a port. A future deploy can be a container behind a load balancer and SES behind `EmailSender`. The MVP does not include CDK, IAM, or the AWS SDK.

### Environment

| Variable | Purpose |
|---|---|
| `PORT` | API listen port |
| `FRONTEND_ORIGIN` | CORS allowlist |
| `FAKE_STORE_API_URL` | Fixed upstream origin |
| `FEATURED_PRODUCT_IDS` | Comma-separated ids, may be empty |
| `SALES_INBOX` | Enquiry recipient |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | Nodemailer target (Mailpit locally) |
| `SMTP_USER`, `SMTP_PASSWORD` | Optional SMTP authentication |
| `VITE_API_BASE_URL` | Frontend API origin; dev may use a Vite proxy instead |

### Deliberately excluded

Database, auth, cart, pagination, SSR, shared package, OpenAPI codegen, Redis, queues, retry libraries, AWS infrastructure, HTML email, and production-grade distributed rate limiting.

### Time-box

Implement in this order, and stop inside 2–3 hours:

1. API skeleton, config, error middleware, health.
2. Mapper, repository, product service, product routes (static paths first).
3. SPA pages for home, category, search, and product detail.
4. Enquiry route, SMTP sender, form disable-while-pending, Thank You only on `201`.
5. Unit and Supertest coverage listed in `AGENTS.md`, plus a short README (run steps, Mailpit URL, featured-id rule, process-local limiter).

If time is short, keep the enquiry success rule, route order, and featured fallback. Drop polish before dropping those.
