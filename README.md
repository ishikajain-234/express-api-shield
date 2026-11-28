@api-guardians/express-api-shield

> Lightweight Express middleware toolkit for request ID propagation, Zod validation, structured errors, and role-based authorization.
**Team:** API Guardians  
**Repository:** https://github.com/ishikajain-234/express-api-shield

[![CI](https://github.com/ishikajain-234/express-api-shield/actions/workflows/ci.yml/badge.svg)](https://github.com/ishikajain-234/express-api-shield/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-blue.svg)](https://www.typescriptlang.org/)

---

## 1. Project Title and Description

**`@api-guardians/express-api-shield`** is a production-grade, zero-bloat middleware suite designed for modern Express.js APIs built with TypeScript. It provides the essential perimeter defenses and operational observability tools every API needs: unique correlation IDs, declarative runtime schema validation, structured error hierarchies, unified error handling, 404 route capture, and role-based access control.
![npm downloads](https://img.shields.io/npm/dm/@api-guardians/express-api-shield)
![npm version](https://img.shields.io/npm/v/@api-guardians/express-api-shield)
![License](https://img.shields.io/npm/l/@api-guardians/express-api-shield)
---

## 2. Why This Package Exists / Problem Solved

When building production APIs with Express, engineering teams repeatedly face boilerplate and architectural pitfalls:

1. **Request Tracking Blindspots**: Without correlation IDs passed across services and logged with every error, tracking down distributed failures across microservices or serverless functions is notoriously difficult.
2. **Scattered and Inconsistent Validation**: Ad-hoc validation checks lead to messy controllers, duplicated logic, and inconsistent error messages delivered to API consumers.
3. **Information Disclosure in Production**: Raw runtime exceptions often leak stack traces, database schema details, or environment secrets to clients when unexpected 500 errors occur.
4. **Disjointed Error Responses**: Different endpoints format validation failures and internal errors differently, complicating frontend and mobile client integration.
5. **Boilerplate RBAC**: Writing custom role checking logic in every route handler causes bugs and authentication loopholes.

`express-api-shield` solves these problems with a unified, lightweight, and type-safe toolset designed to be dropped into any Express codebase in minutes.

---

## 3. Features

- **🆔 Request ID Generation & Propagation**: Automatically assigns a UUID to incoming requests, respects incoming client correlation IDs, attaches `req.requestId`, and sets the outgoing `x-request-id` header.
- **🛡️ Schema-Driven Validation**: Seamless integration with [Zod](https://zod.dev). Validates `body`, `query`, or `params`, injects sanitized data, and converts validation issues into clean, structured HTTP 400 responses.
- **🧱 Structured `ApiError` Class**: An operational error class extending native `Error` with HTTP status codes, machine-readable error codes, metadata details, and convenient static factories.
- **🚨 Centralized Global Error Handler**: Catch-all 4-argument Express error middleware providing unified JSON responses, hiding internal details in production while supporting stack traces during local development.
- **🔍 404 Route Catcher**: Gracefully intercepts unmatched routes and turns them into a standardized `ROUTE_NOT_FOUND` error.
- **🔐 Role-Based Access Control (RBAC)**: Flexible `requireRole()` middleware supporting single-role and multi-role array checks on `req.user`.
- **📦 Dual ESM & CJS Build**: Bundled with `tsup` supporting ECMAScript Modules (`.js`), CommonJS (`.cjs`), and complete TypeScript declaration maps (`.d.ts`, `.d.cts`).
- **🔒 TypeScript First**: Fully typed with strict mode enabled and global Express Request augmentation for `req.requestId` and `req.user`.

---

## 4. Installation

Install Express, Zod, and Express API Shield:

```bash
npm install express zod @api-guardians/express-api-shield
```

`express` and `zod` are peer dependencies and must be installed in the consuming application.

---

## 5. Quick Start with a Complete Express Example

```typescript
import express from 'express';
import { z } from 'zod';
import {
  requestId,
  validate,
  requireRole,
  notFoundHandler,
  errorHandler,
  ApiError,
} from '@api-guardians/express-api-shield';

const app = express();

// 1. Essential Body Parsing
app.use(express.json());

// 2. Correlation ID Middleware
app.use(requestId());

// 3. Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', requestId: req.requestId });
});

// 4. Request Validation with Zod
const createUserSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Valid email address required'),
  age: z.number().int().positive().optional(),
});

app.post('/users', validate(createUserSchema, 'body'), (req, res) => {
  // req.body is fully validated and sanitized
  res.status(201).json({
    message: 'User registered',
    requestId: req.requestId,
    user: req.body,
  });
});

// 5. Protected Route with Role Authorization
app.get('/admin/metrics', requireRole('admin'), (req, res) => {
  res.json({
    metrics: { activeUsers: 42 },
    requestId: req.requestId,
  });
});

// 6. Manual Operational Error Example
app.get('/orders/:id', (req, _res) => {
  throw ApiError.notFound(`Order with ID ${req.params.id} does not exist`);
});

// 7. Catch-all for Undefined Routes (404)
app.use(notFoundHandler);

// 8. Global Error Handler
app.use(
  errorHandler({
    includeStack: process.env.NODE_ENV !== 'production',
  })
);

app.listen(3000, () => {
  console.log('Server listening on http://localhost:3000');
});
```

---

## 6. API Reference

### `requestId(options?)`

Creates middleware that assigns a unique identifier to every incoming request.

- **Options**:
  - `headerName?: string` (default: `'x-request-id'`): Header name to inspect and set. Incoming header inspection is case-insensitive.
  - `generator?: () => string`: Custom ID generator function. Defaults to Node.js `crypto.randomUUID()`.
- **Behavior**:
  - If a valid non-empty string header is provided by the client, it is reused.
  - Otherwise, a new UUID v4 is generated.
  - Attaches the ID to `req.requestId`.
  - Sets the response header (`res.setHeader(headerName, id)`).

### `validate(schema, source?)`

Creates request validation middleware using a Zod schema.

- **Parameters**:
  - `schema: ZodTypeAny`: Any Zod schema (`z.object(...)`, `z.string(...)`, etc.).
  - `source: 'body' | 'query' | 'params'` (default: `'body'`): The request attribute to parse and sanitize.
- **Behavior**:
  - Executes `schema.safeParseAsync(req[source])`.
  - On success: Replaces `req[source]` with parsed/sanitized Zod output (including transforms, coercions, and defaults).
  - On failure: Emits a structured `ApiError` with HTTP status `400`, code `'VALIDATION_ERROR'`, and an array of readable `{ path, message }` items.

### `errorHandler(options?)`

Standard 4-argument Express error-handling middleware (`(err, req, res, next)`).

- **Options**:
  - `includeStack?: boolean` (default: `false`): Include stack trace in JSON response. Always set to `false` in production.
  - `logger?: (err: unknown) => void`: Optional callback to stream errors to your logging pipeline (e.g., Winston, Pino, Datadog).
- **Behavior**:
  - Formats errors into a predictable JSON structure.
  - Injects `requestId` if request ID middleware was executed.
  - Sanitizes non-operational 500 errors in production to `"Internal server error"` to prevent information leakage.
  - Delegates to `next(err)` if HTTP headers were already sent to client.

### `notFoundHandler`

Catches all requests that reach the end of the middleware chain without a matching route handler.

- **Usage**: `app.use(notFoundHandler)` or `app.use(notFoundHandler())`.
- **Behavior**:
  - Passes an `ApiError` with HTTP `404`, code `'ROUTE_NOT_FOUND'`, and message `"Route {METHOD} {PATH} was not found"` to `next()`.

### `requireRole(...allowedRoles)`

Guards routes with role-based authorization.

- **Parameters**:
  - `...allowedRoles: string[]`: One or more required roles (e.g. `'admin'`, `'editor'`).
- **Behavior**:
  - Expects user details to be attached to `req.user` by preceding authentication middleware.
  - Checks `req.user.role` (string) or `req.user.roles` (string array).
  - If `req.user` is missing: returns HTTP 401 with code `'UNAUTHENTICATED'`.
  - If the user lacks all specified roles: returns HTTP 403 with code `'FORBIDDEN'`.
  - If `allowedRoles` is empty at setup: throws an immediate configuration error.

### `ApiError`

Standard structured error class extending native `Error`.

- **Properties**:
  - `statusCode: number` (default: `500`)
  - `code: string` (default: `'INTERNAL_SERVER_ERROR'`)
  - `details?: unknown`
  - `isOperational: boolean` (default: `true`)
- **Static Factory Methods**:
  - `ApiError.badRequest(message?, details?, code?)`: 400 Bad Request
  - `ApiError.unauthorized(message?, details?, code?)`: 401 Unauthorized
  - `ApiError.forbidden(message?, details?, code?)`: 403 Forbidden
  - `ApiError.notFound(message?, details?, code?)`: 404 Not Found
  - `ApiError.internal(message?, details?, code?)`: 500 Internal Server Error (`isOperational: false`)

---

## 7. Example JSON Error Responses

### Validation Error (HTTP 400)
```json
{
  "success": false,
  "statusCode": 400,
  "code": "VALIDATION_ERROR",
  "message": "Validation failed",
  "requestId": "6ec9412e-1317-48f1-9452-f6734190c1f5",
  "errors": [
    {
      "path": "name",
      "message": "Name must be at least 2 characters"
    },
    {
      "path": "email",
      "message": "Invalid email address"
    }
  ]
}
```

### Route Not Found (HTTP 404)
```json
{
  "success": false,
  "statusCode": 404,
  "code": "ROUTE_NOT_FOUND",
  "message": "Route GET /api/v1/missing was not found",
  "requestId": "d2f44053-5d51-4099-923f-e87f2e1a3b98"
}
```

### Unauthorized / Unauthenticated (HTTP 401)
```json
{
  "success": false,
  "statusCode": 401,
  "code": "UNAUTHENTICATED",
  "message": "Authentication is required",
  "requestId": "9c1186e8-23ae-43ec-828d-1aa59e078f14"
}
```

### Forbidden (HTTP 403)
```json
{
  "success": false,
  "statusCode": 403,
  "code": "FORBIDDEN",
  "message": "You do not have permission to access this resource",
  "requestId": "4fa8cbb4-7db3-43ef-b31c-37e1b9b18342"
}
```

### Production Unhandled Internal Error (HTTP 500)
```json
{
  "success": false,
  "statusCode": 500,
  "code": "INTERNAL_SERVER_ERROR",
  "message": "Internal server error",
  "requestId": "57cb484c-396a-4933-bf9c-29381ea5a73e"
}
```

---

## 8. TypeScript Support

The package provides first-class TypeScript support. Express's `Request` interface is automatically augmented when importing from this library:

```typescript
// Safe Express Request Augmentation included:
declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      user?: {
        id?: string;
        role?: string;
        roles?: string[];
        [key: string]: unknown;
      };
    }
  }
}
```

Exported types available for consumer imports:
- `RequestIdOptions`
- `ValidationSource`
- `ValidationErrorItem`
- `ApiErrorResponse`
- `ErrorHandlerOptions`
- `ShieldUser`

---

## 9. Development Setup

To develop or contribute to `@api-guardians/express-api-shield`:

1. Clone repository:
   ```bash
   git clone  https://github.com/ishikajain-234/express-api-shield
   cd express-api-shield
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the interactive demo:
   ```bash
   npm run example
   ```

---

## 10. Commands

| Command | Description |
| :--- | :--- |
| `npm install` | Install all runtime and development dependencies |
| `npm run build` | Clean and build ESM (`dist/index.js`), CJS (`dist/index.cjs`), and type definitions (`dist/index.d.ts`) using `tsup` |
| `npm test` | Run test suite once with `vitest run` |
| `npm run test:watch` | Run tests in interactive watch mode |
| `npm run lint` | Analyze codebase with ESLint and TypeScript-ESLint |
| `npm run pack:check` | Dry-run package archive to inspect files included before publishing |
| `npm run example` | Launch the executable reference Express app using `tsx` |

---

## 11. Package Publishing Instructions

Follow these steps when publishing to the npm registry:

### A. Pre-Publishing Checklist

Before publishing, confirm all of the following:

- The NPM organization `api-guardians` exists and the publishing account has permission to publish packages under this scope.
- The final package name is `@api-guardians/express-api-shield`.
- `author` identifies Team API Guardians.
- `repository`, `bugs`, and `homepage` contain the real GitHub repository URLs.
- The MIT `LICENSE` contains the correct year and team name.
- Linting, tests, build, and package-content checks all pass.

### B. Authenticate with NPM
```bash
npm login
npm whoami
```

### C. Verify Package Contents
```bash
npm run pack:check
```

### D. Publish to NPM
For scoped packages (e.g., `@team/pkg`):
```bash
npm publish --access public
```
For unscoped packages:
```bash
npm publish
```

### E. Publishing Subsequent Releases
```bash
# Bump version according to SemVer (patch, minor, or major)
npm version patch

# Publish update
npm publish
```

---

## 12. Semantic Versioning Policy

This package strictly follows [Semantic Versioning (SemVer 2.0.0)](https://semver.org/):

- **Patch (`1.0.x`)**: Backward-compatible internal bug fixes, performance improvements, and documentation updates.
- **Minor (`1.x.0`)**: Backward-compatible new features (e.g., adding a new middleware option or convenience method).
- **Major (`x.0.0`)**: Breaking API changes, dropping supported Node.js versions, or altering error response schemas.

---

## 13. Security Notes

1. **Information Leakage Prevention**: Never enable `includeStack: true` in production environments. Stack traces expose directory structures, library versions, and internal call paths that aid attackers.
2. **Authentication Precedence**: `requireRole` verifies authorization permissions; it does **not** verify identity. Always place a verified server-side authentication middleware (e.g., verifying JWTs or cryptographic session cookies) before `requireRole`.
3. **Payload Sanitization**: Zod validation parses incoming data. Always use the returned sanitized `req.body`, `req.query`, and `req.params` in your database queries and business logic rather than unvalidated raw input.
4. **Secrets Management**: Never commit `.env` files, credentials, or private npm auth tokens to version control.

---

## 14. Contribution Guidelines

Contributions are welcome! Please follow these steps:

1. Fork the repository and create a feature branch (`git checkout -b feat/my-feature`).
2. Implement your changes adhering to existing TypeScript strict guidelines.
3. Add unit and integration tests in `tests/` covering new functionality or edge cases.
4. Verify tests and linting pass:
   ```bash
   npm run lint
   npm test
   npm run build
   ```
5. Commit your changes using conventional commit messages (`feat: ...`, `fix: ...`).
6. Push to your fork and submit a Pull Request.

---

## 15. License

This project is licensed under the [MIT License](./LICENSE).

---

## 16. Acknowledgments and Attribution

- **Built with**:
  - [Express](https://expressjs.com/) - Fast, unopinionated, minimalist web framework for Node.js.
  - [Zod](https://zod.dev/) - TypeScript-first schema declaration and validation library.
  - [tsup](https://tsup.egoist.dev/) - Bundle your TypeScript library with no config, powered by esbuild.
  - [Vitest](https://vitest.dev/) - Next-generation testing framework powered by Vite.
  - [Supertest](https://github.com/ladjs/supertest) - HTTP assertions made easy via Superagent.
  - [TypeScript](https://www.typescriptlang.org/) - Typed JavaScript at Any Scale.
- **Development Assistance**:
  - Antigravity was used for project scaffolding, code-generation assistance, test design support, and documentation drafting.
  - Perplexity AI was used for planning, NPM publishing guidance, project review, and documentation guidance.
  - All AI-assisted output was reviewed, understood, tested, refined, and verified by Team API Guardians before inclusion in this project.
