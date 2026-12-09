# Strikebull MMA Club — Backend

REST API for the Strikebull MMA Club website in Chur, Switzerland. The service processes general enquiries, trial training requests and membership applications, stores them in MongoDB, and sends transactional emails to visitors and club staff.

- Website: [strikebull.ch](https://strikebull.ch)
- Production API: [api.strikebull.ch](https://api.strikebull.ch)
- Frontend: [strikebull-frontend](https://github.com/Narenzy/strikebull-frontend)

## Features

- Public contact, trial and membership request submission.
- Administrative contact retrieval, modification and deletion using an API key.
- MongoDB persistence with Mongoose timestamps.
- German-language confirmation and staff notification emails using HTML and plain-text templates.
- Input validation, request rate limiting, security response headers and structured HTTP logging.
- Public health endpoint and automated tests.

## Technology stack

| Area | Technology |
| --- | --- |
| Runtime | Node.js, ECMAScript modules |
| HTTP API | Express 5 |
| Database | MongoDB, Mongoose 9 |
| Validation | Celebrate / Joi |
| Email | Nodemailer, Handlebars, Brevo SMTP |
| Middleware | Helmet, CORS, express-rate-limit |
| Logging | Pino HTTP, pino-pretty |
| Testing | Vitest, Supertest, mongodb-memory-server |
| Code quality | ESLint, Prettier configuration |
| Hosting | Render Web Service |

## Architecture

```mermaid
flowchart TD
    A[Website] -->|HTTPS JSON| B[Express API]
    B --> C[Middleware and validation]
    C --> D[Contact controller]
    D --> E[(MongoDB)]
    D --> F[Email service]
    F --> G[Brevo SMTP]
    G --> H[Visitor and club inbox]
```

A valid submission is saved before email delivery is attempted. The API awaits the email operation, but an SMTP failure is logged without rolling back the stored contact. A successful HTTP response therefore confirms persistence, not guaranteed email delivery. There is no background email queue or automatic retry implemented.

## Project structure

```text
src/
  app.js                    Express application and middleware
  server.js                 Database connection and HTTP startup
  controllers/              Request handlers
  db/                       MongoDB connection
  middleware/               Authorization, logging, rate limiting, errors
  models/                   Mongoose contact schema
  routes/                   Health and contact routes
  services/                 Transactional email logic
  templates/                Handlebars HTML email templates
  validations/              Celebrate / Joi request schemas
  tests/                    API, authorization, injection and email tests
.env.example                Environment variable template
package.json                Dependencies and npm scripts
```

The application entry point is `src/server.js`, not the root `index.js`.

## Getting started

Use a recent Node.js 24 LTS release and npm. A MongoDB instance and SMTP credentials are needed for fully functional local operation.

```bash
git clone https://github.com/Narenzy/strikebull-backend.git
cd strikebull-backend
npm ci
cp .env.example .env
```

Configure the environment variables below, then start the development server:

```bash
npm run dev
```

Default local address: `http://localhost:5003`.

```bash
curl http://localhost:5003/health
```

Expected response:

```json
{"status":"ok"}
```

## Environment variables

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port; defaults to 5003 |
| `NODE_ENV` | Set to `production` in deployed environments |
| `FRONTEND_URL` | Comma-separated list of allowed browser origins |
| `MONGO_URL` | MongoDB connection URI |
| `ADMIN_API_KEY` | Secret for administrative endpoints |
| `ADMIN_EMAIL` | Club notification recipient and reply address for confirmations |
| `SMTP_FROM` | Verified sender email address |
| `SMTP_HOST` | SMTP relay hostname |
| `SMTP_PORT` | SMTP port (e.g. 587 or 465) |
| `SMTP_USER` | SMTP account username |
| `SMTP_PASSWORD` | SMTP credential |

Example local configuration (placeholders only):

```dotenv
PORT=5003
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
MONGO_URL=mongodb://127.0.0.1:27017/strikebull
ADMIN_API_KEY=replace-with-a-long-random-secret
ADMIN_EMAIL=info@strikebull.ch
SMTP_FROM=info@strikebull.ch
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=replace-with-smtp-user
SMTP_PASSWORD=replace-with-smtp-credential
```

The existing environment template also lists `JWT_SECRET` and `VITE_API_URL`; neither is consumed by the current backend implementation. Never commit real credentials or expose the administrative key in frontend code.

## API reference

All request bodies are JSON. Administrative calls must include the header `x-admin-api-key`.

| Method | Path | Access | Success |
| --- | --- | --- | --- |
| GET | `/health` | Public | 200 |
| POST | `/contacts` | Public | 201 |
| GET | `/contacts` | Admin | 200 |
| GET | `/contacts/:contactId` | Admin | 200 |
| PATCH | `/contacts/:contactId` | Admin | 200 |
| DELETE | `/contacts/:contactId` | Admin | 201 |

### Create a request

```bash
curl -X POST http://localhost:5003/contacts \
  -H 'Content-Type: application/json' \
  -d '{
    "firstName": "Max",
    "lastName": "Example",
    "email": "max@example.com",
    "message": "I would like to book a trial session.",
    "requestType": "trial",
    "planId": null
  }'
```

Use a controlled test SMTP environment for this example because valid submissions trigger email attempts.

```json
{"success":true}
```

| Field | Validation on creation |
| --- | --- |
| `firstName` | Required, trimmed, 2–50 characters |
| `lastName` | Required, trimmed, 2–50 characters |
| `email` | Required, valid email, up to 254 characters |
| `message` | Optional, empty or 10–1000 characters after trimming |
| `requestType` | Required: `contact`, `trial`, `membership` |
| `planId` | Required for membership; null or omitted otherwise |

Membership plan identifiers:

| Identifier | Plan |
| --- | --- |
| `students_half_year` | Students, 6 months |
| `students` | Students, 12 months |
| `adults_half_year` | Adults, 6 months |
| `adults` | Adults, 12 months |

Unknown body fields are rejected. The model normalizes email addresses to lowercase and stores `createdAt` and `updatedAt`.

### Administrative operations

```bash
curl http://localhost:5003/contacts \
  -H "x-admin-api-key: ${ADMIN_API_KEY}"
```

Set the shell variable locally before running this example. GET operations return contact documents (an array for the collection); PATCH accepts at least one supported field and DELETE removes the specified contact. Both mutation operations return `{"success":true}`. Contact IDs must be valid MongoDB ObjectIds. PATCH validates supplied fields individually; it does not enforce the complete creation-time relationship between request type and plan across the stored document.

### Error responses

| Status | Meaning |
| --- | --- |
| 400 | Invalid input or unsafe payload |
| 401 | Missing or invalid administrative API key |
| 404 | Contact or route not found |
| 429 | Submission rate limit reached |
| 500 | Unexpected server error |
| 503 | Administrative key is not configured |

Celebrate validation failures include validation details; other error responses generally contain a `message` field. Production server errors hide internal messages.

## Security and email delivery

- Helmet supplies security headers.
- CORS uses an explicit origin allowlist; it is not API authentication.
- Public contact submissions are limited to 10 requests per 15-minute window by the rate limiter.
- JSON payloads are limited to 100 KB.
- Recursive rejection of prototype-related keys and strict Joi schemas reduce injection and mass-assignment risks.
- Administrative routes compare API keys using a timing-safe comparison after checking lengths and fail closed when the server key is missing.
- HTTP logging redacts authorization, API key and cookie headers. Contact email addresses may still be included in email-failure logs; restrict access to logs.
- SMTP uses implicit TLS on port 465 and requires TLS on other ports. Configure a verified sender in Brevo.
- Confirmation replies go to the club; staff notifications use the visitor's email as Reply-To.

## Testing and development

```bash
npm run lint
npm run test
npm run test:run
```

| Suite | Coverage |
| --- | --- |
| `contacts.test.js` | Submission and database persistence, membership and email validation |
| `authorization.test.js` | Missing/invalid keys, fail-closed behavior and public health |
| `injection.test.js` | Invalid types, unexpected fields, MongoDB operators, prototype keys, ObjectIds and business rules |
| `emailService.test.js` | Mock SMTP, recipients, subjects, templates and failure propagation |

The integration suite uses mongodb-memory-server, which may download a MongoDB binary on first run. Run tests without production SMTP credentials: the contact integration suite does not mock the email service, although the dedicated email and injection suites do. The tests do not require a production database.

## Deployment on Render

Create or configure a Node.js Web Service connected to the `main` branch.

| Setting | Value |
| --- | --- |
| Build command | `npm ci` |
| Start command | `npm start` |
| Health check path | `/health` |
| Custom domain | `api.strikebull.ch` |
| Production frontend origin | `https://strikebull.ch` |

Supply real environment variables in Render's Environment settings. The server binds to `0.0.0.0` and uses the platform-provided port. MongoDB must be reachable before startup succeeds. Ensure the SMTP relay is reachable from the hosting environment and verify delivery using a controlled test submission after deployment.

For production, verify that the rate limiter identifies clients correctly behind the hosting proxy; the current app does not explicitly configure Express trust proxy.

## Maintainer

[Narenzy](https://github.com/Narenzy)

Package metadata declares ISC; no standalone license file is currently included.
