# AI Usage and Engineering Workflow

## 1. AI Tools Used

The following AI tools were used during development:

- **ChatGPT:** Used for architecture discussions, technical decision reviews, implementation planning, prompt refinement, code review guidance, and identifying potential edge cases.
- **Cursor:** Used during initial project planning and architecture exploration. Development was subsequently continued using GitHub Copilot due to usage limits.
- **GitHub Copilot Chat (Agent Mode):** Used in VS Code for implementing features, generating tests, reviewing code, and making targeted improvements.

Specific model names and versions are not listed because they were not consistently recorded during development.

## 2. AI-Assisted Development Workflow

Development was performed incrementally instead of asking an AI agent to generate the entire application in one step.

The workflow followed these stages:

1. Analyze assignment requirements and identify the MVP scope.
2. Explore and define the application architecture.
3. Establish repository-level coding instructions in `AGENTS.md`.
4. Implement backend product catalogue APIs and external API integration.
5. Review backend implementation and improve validation, error handling, and test coverage.
6. Implement the enquiry API and email notification abstraction.
7. Build the React frontend and integrate it with backend APIs.
8. Implement the enquiry form and Thank You workflow.
9. Run automated tests, TypeScript checks, linting, and production builds.
10. Review the implementation and document architecture decisions, assumptions, and limitations.

AI assistance was used throughout these stages, with developer review and verification guiding acceptance of generated changes.

## 3. Agent Instructions and Project Context

An `AGENTS.md` file was maintained to provide coding agents with project context and engineering guidelines.

The instructions helped maintain consistency in:

- Existing project architecture and folder structure.
- TypeScript conventions and type safety.
- Separation of business logic, API routes, and infrastructure.
- Reusable components and service abstractions.
- Input validation and centralized error handling.
- Automated testing expectations.
- Avoiding unnecessary dependencies and infrastructure.

The architecture and implementation details were also documented in `docs/ARCHITECTURE.md`.

## 4. Representative AI Prompts and Usage

The following are representative summaries of prompts used during development. They illustrate the instructions given to AI tools and are not necessarily verbatim historical transcripts.

### 4.1 Architecture Planning

**Prompt summary:**

"Analyze the assignment requirements and propose a practical full-stack architecture using React, TypeScript, Node.js, and Express. Consider maintainability, testability, separation of responsibilities, local development, and the assignment timebox."

The discussion focused on:

- Backend-only integration with Fake Store API.
- Separation of product business logic from external API access.
- Repository and service abstractions.
- Email provider abstraction.
- Local development and testing strategy.
- Scope appropriate for the assignment.

The proposed architecture was reviewed and refined before implementation.

### 4.2 Backend Product Catalogue

**Prompt summary:**

"Implement the product catalogue APIs using the established architecture. Keep external Fake Store API integration inside the backend and separate repository and service responsibilities. Include input validation, error handling, and automated tests."

The implementation included:

- Featured products.
- Category listing and category product ranking.
- Product search.
- Product details.
- External API integration through the backend.
- Product mapping and error handling.

Additional tests were introduced for malformed upstream responses, timeout handling, and edge cases.

### 4.3 Backend Review and Hardening

**Prompt summary:**

"Review the backend implementation for security issues, edge cases, validation gaps, missing test coverage, and production risks. Recommend targeted improvements without modifying unrelated functionality."

The review and subsequent hardening included:

- Restricting product image URLs to HTTP and HTTPS.
- Testing invalid URL schemes.
- Covering empty catalogue and featured-product configuration.
- Testing malformed upstream responses and timeout failures.

### 4.4 Enquiry Workflow and Email Integration

**Prompt summary:**

"Implement an enquiry submission workflow with request validation, product existence verification, an email provider abstraction, and appropriate error handling. Return success only after the email provider accepts the message."

The implementation used:

- Zod for request validation.
- Product existence verification.
- An `EmailSender` abstraction.
- Nodemailer SMTP integration.
- Mailpit for local SMTP development.
- Rate limiting.
- Success responses only after email provider acceptance.

Service and route behavior were tested using mocked email dependencies.

### 4.5 Frontend Implementation and Validation

**Prompt summary:**

"Implement the React application with product browsing, category pages, search, product details, and enquiry submission. Use reusable components, typed API integration, loading and error states, and automated tests."

During review, additional improvements included:

- Runtime validation of API responses instead of relying only on TypeScript type assertions.
- Handling malformed product and category responses.
- Passing cancellation signals to search requests.
- Handling enquiry validation errors.
- Preventing duplicate submissions.
- Navigating to the Thank You page only after a successful enquiry response.

## 5. AI-Generated Risks and Issues Identified

AI-generated code and suggestions were treated as proposals and reviewed before acceptance.

Some important issues identified during implementation and review included:

| Area | Risk identified | Improvement |
|---|---|---|
| Image URL validation | Generic URL validation could accept unsupported schemes such as `javascript:` or `data:` | Restricted accepted URLs to HTTP and HTTPS |
| Backend testing | Upstream failure and empty-catalogue scenarios were initially under-covered | Added targeted automated tests |
| Frontend API client | TypeScript response types alone do not validate actual runtime API data | Added runtime response validation |
| Search behavior | Previous search requests could remain active when a newer query was submitted | Added request cancellation using `AbortSignal` |
| Enquiry submission | Failed email delivery must not be treated as a successful enquiry | Ensured success is returned only after email provider acceptance |
| Rate limiting | In-memory rate limiting is not shared across multiple server instances | Documented it as an MVP limitation |

These improvements were made through code review, targeted implementation changes, and automated testing.

## 6. Verification and Testing Strategy

AI-generated implementation was not accepted solely based on agent completion reports.

Verification included:

- Backend automated tests.
- Frontend automated tests.
- TypeScript type checking.
- ESLint checks.
- Production builds.
- API validation and error-handling tests.
- Frontend rendering and interaction tests.
- Enquiry submission and failure-path tests.
- Manual review of configuration, environment examples, and repository structure.

The recorded test results during development were:

| Area | Recorded result |
|---|---:|
| Backend automated tests | 42 passed |
| Frontend automated tests | 28 passed |
| TypeScript checks | Passed |
| Production builds | Passed |
| Lint checks | Passed |

The backend and frontend test suites were run independently. External API and email dependencies were mocked in automated tests where appropriate.

Mailpit was configured as the local SMTP service. Its container health and web interface were checked during development; this should not be interpreted as proof of a complete live email delivery test.

## 7. Human Engineering Decisions and Ownership

The following engineering decisions were reviewed and finalized during development:

- Chose a modular monolith instead of introducing microservices.
- Kept Fake Store API integration exclusively in the backend.
- Used separate backend and frontend DTOs.
- Kept product ranking and business logic in the product service.
- Used an email provider abstraction to allow future replacement of SMTP with AWS SES.
- Used Mailpit to avoid requiring a paid email service for local development.
- Avoided adding a database, Redis, Kafka, authentication, payments, and other features outside the MVP scope.
- Documented implementation limitations and future improvements instead of overengineering the initial solution.

AI tools assisted with implementation, test generation, and review. Requirements analysis, scope selection, architectural decisions, review of generated changes, and final acceptance remained under developer responsibility.

## 8. Actual Time Spent

The total development time for the assignment was approximately 3.5 hours.

| Activity | Time spent |
|---|---:|
| Planning and architecture | 0.5 hours |
| Implementation | 1.5 hours |
| Testing and debugging | 1 hour |
| Code review and documentation | 0.5 hours |
| **Total** | **3.5 hours** |

## 9. Reflection and Future Improvements

AI tools helped accelerate implementation, explore architectural alternatives, generate test cases, and identify potential edge cases.

The most important part of the workflow was validating generated code against actual requirements and reviewing behavior through tests rather than assuming generated code was correct.

With additional development time, the following improvements would be prioritized:

- Persistent enquiry storage.
- Durable email delivery with retry handling.
- Distributed rate limiting.
- AWS SES integration for production email delivery.
- Monitoring, logging, and observability improvements.
- Pagination and more advanced search capabilities.
- More comprehensive end-to-end testing.