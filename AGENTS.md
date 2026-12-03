# Agent instructions — Product Catalogue

These rules apply to every change in this repository. Read them before editing code, and read the existing files in the area you are about to change.

Architecture detail lives in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). This file is the working contract: stack, boundaries, and conventions.

## Project technology stack

Frontend (`client/`):

- React, TypeScript, Vite
- React Router
- TanStack Query
- CSS Modules
- Vitest and React Testing Library

Backend (`server/`):

- Node.js (20 LTS), TypeScript, Express
- Zod for environment and request validation
- Nodemailer behind an email-sender interface
- Vitest and Supertest

External systems:

- Product data comes only from Fake Store API, and only from the backend.
- Local email is Mailpit via Docker Compose. No paid services are required to run the app.

The frontend calls only this backend. The browser must not call Fake Store API.

## Folder and module boundaries

```
client/                 React SPA
server/                 Express API
docs/                   Architecture and decisions
docker-compose.yml      Mailpit (and any other local-only services)
```

Backend modules:

- `server/src/modules/products/` — product types, repository interface, Fake Store adapter, ranking and search, HTTP routes.
- `server/src/modules/enquiries/` — enquiry schema, enquiry service, HTTP route.
- `server/src/modules/email/` — `EmailSender` interface and SMTP implementation.
- `server/src/http/` — validation helper, 404 handler, error middleware.
- `server/src/config.ts` — environment parsing.
- `server/src/app.ts` — composition root. Construct repositories, services, and routers here. Do not use a DI framework.

Frontend:

- `client/src/api/` — fetch wrappers. Components do not call `fetch` directly.
- `client/src/pages/` and `client/src/components/` — UI. Pages own route-level data; shared presentation lives in components.
- `client/src/types/` — frontend DTOs. These are not imported from the server.

Rules:

- Product business logic does not import Fake Store response types. Mapping stays inside the Fake Store repository module.
- Enquiry sending does not import Nodemailer. Only the SMTP adapter does.
- Do not add a shared workspace package, a `packages/` DTO library, or a generated API client for this MVP. Duplicate the small product and enquiry DTOs in `client/` and `server/` and keep field names identical.
- Do not add a database, queue, cache server, or extra deployable service.

## Coding conventions

- Match the style of the file you are editing. Do not reformat unrelated code.
- Prefer small modules with one reason to change. Controllers and route handlers stay thin: validate, call a service, map the result to HTTP.
- Compose dependencies in `app.ts`. Pass them as function arguments. That is the dependency injection for this codebase.
- Configuration comes from environment variables, parsed once at startup with Zod. Do not read `process.env` ad hoc inside request handlers.
- `FEATURED_PRODUCT_IDS` is a comma-separated list of product ids. Featured products are those ids, in that order, skipping ids that do not exist. Fill any remaining slots up to five with the highest-rated products not already selected. Sort by rating average descending, then rating count descending, then id ascending. The same ordering is used for category top-rated sections.
- Enquiry HTTP success is returned only after `EmailSender.send` resolves. If send throws, the handler returns an error and the UI must not navigate to Thank You.
- The enquiry form disables submit while the mutation is pending so a double click cannot send two requests.
- Register static product routes before the id route: `/api/products/featured` and `/api/products/search` before `/api/products/:id`.
- The in-memory enquiry rate limiter is process-local. It does not coordinate across instances. Say that in the README and in the limiter module comment. Do not treat it as a production multi-instance control.
- Comments explain a non-obvious constraint. Do not narrate what the code already says.

## TypeScript rules

- `strict` is on. Do not weaken it to get a file compiling.
- No `any`. Use `unknown` at boundaries and narrow it.
- Do not use TypeScript enums. Use string-literal unions or `as const` objects.
- Domain `Product` on the server is the type the rest of the backend sees. Fake Store JSON is a separate type that exists only in the mapper.
- Frontend product types are defined in `client/src/types/` even when they mirror the API. Do not import from `server/`.
- Exported functions used across modules have explicit return types. Local inference is fine inside a function body.
- Validate external input (HTTP bodies, query strings, env, Fake Store payloads used for mapping) at the boundary. Do not trust unchecked casts.

## API response conventions

Success bodies are JSON. There is no response envelope for successful reads.

- A single product is the product object.
- A list endpoint returns `{ "items": Product[] }` unless the endpoint is defined to return a split, as category does: `{ "topRated": Product[], "others": Product[] }`.
- Categories return `{ "items": string[] }`.
- A successful enquiry returns `201` and `{ "message": "Your enquiry has been submitted successfully." }` only after the SMTP server accepts the message. We do not queue enquiries.

Errors always use:

```json
{ "error": { "code": "NOT_FOUND", "message": "Product not found" } }
```

`code` is a stable string. `message` is safe to show in the UI. Do not put stack traces, SMTP credentials, or upstream response bodies in `message`.

Status codes:

| Status | When |
|---|---|
| 400 | Zod validation failed, including an empty search query |
| 404 | Product id does not exist; unknown route |
| 429 | Enquiry rate limit exceeded |
| 502 | Fake Store failed or timed out; email provider rejected or was unreachable |
| 500 | Unexpected exception |

Product JSON fields: `id`, `title`, `description`, `price`, `category`, `imageUrl`, `rating.average`, `rating.count`. Do not leak Fake Store names such as `image` or `rating.rate`.

## Error handling conventions

- One Express error middleware is the last handler. Route code does not send ad hoc 500 bodies.
- Throw typed errors (status + code + message) from services. The middleware serializes them.
- Unexpected errors log the stack on the server and respond with a generic 500 message.
- Fake Store and SMTP failures become 502. They are not 500s.
- Validation failures become 400 with `VALIDATION_ERROR`. Include field issues in `error.details` when Zod provides them. Do not include the raw request body.
- The frontend treats any non-2xx enquiry response as failure: show the error, stay on the product page, and re-enable the form.

## Testing expectations

Test behaviour that would be expensive to get wrong.

Backend, with Vitest:

- Fake Store mapper: `image` → `imageUrl`, `rating.rate` → `rating.average`.
- Featured selection: configured order, missing ids skipped, remainder filled by the rating sort, length at most five.
- Category split and search matching (title, description, case-insensitive).
- Supertest: product 200/404, search and featured not captured by `:id`, enquiry 201 only when the fake sender resolves, 400 and 404 send nothing, sender failure returns 502 and not success.

Frontend, with React Testing Library:

- Home renders the featured products from a mocked API.
- Enquiry submit is disabled while the request is in flight, and Thank You is reached only after a successful response.

Use in-memory fakes for `ProductRepository` and `EmailSender`. Do not call Fake Store or a real SMTP server in unit tests.

Do not add snapshot tests, coverage thresholds, or end-to-end browser suites in the MVP unless a bug cannot be caught otherwise.

## Security rules

- Escape product and enquiry text by rendering it as React text. Do not use `dangerouslySetInnerHTML`.
- Email bodies are plain text.
- The Fake Store base URL comes from configuration. Never build it from request input.
- CORS allows the configured frontend origin only.
- Limit enquiry body size with Zod (name, email, optional phone, message, product id).
- Rate-limit `POST /api/enquiries` in process memory and document that limit as single-process only.
- Do not log secrets. `.env` stays untracked; `.env.example` has placeholders only.
- Do not add authentication, cookies, or session storage for this MVP.

## Rules against unnecessary abstractions

Add an interface only where a test double or a later replacement is real: product repository and email sender.

Do not add:

- A DI container, repository base class, or generic CRUD layer
- Domain/application/infrastructure folder trees
- A shared types package
- A database, Redis, or message queue
- API gateway, BFF, or microservices
- OpenAPI codegen, GraphQL, or a second HTTP client framework
- Retry or circuit-breaker libraries (use a request timeout and 502)
- AWS SDKs or infrastructure-as-code

If a change needs one of these, stop and record why the current boundary is insufficient. Default is to keep the modular monolith.

## Review existing code before modifying it

Before writing or changing code:

1. Read the module you will touch, plus its callers and tests.
2. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) if the change affects HTTP, product ranking, email, or configuration.
3. Reuse the existing composition style in `app.ts`. Do not introduce a parallel pattern.
4. If a type, route, or env var already exists, extend it instead of adding a near-duplicate.
5. After the change, run the tests that cover that module. For UI changes, exercise the affected flow in the browser.

Do not restructure folders or rename public API fields as a drive-by.
