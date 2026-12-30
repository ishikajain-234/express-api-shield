# @api-guardians/express-api-shield

**Zero-dependency Express 4 & 5 TypeScript middleware toolkit** for correlation request IDs, Zod v3 & v4 validation, fixed-window rate limiting, RBAC, async error forwarding, and standardized JSON error responses.

[![npm version](https://img.shields.io/npm/v/@api-guardians/express-api-shield.svg)](https://www.npmjs.com/package/@api-guardians/express-api-shield)
[![npm downloads](https://img.shields.io/npm/dm/@api-guardians/express-api-shield.svg)](https://www.npmjs.com/package/@api-guardians/express-api-shield)
[![CI](https://github.com/ishikajain-234/express-api-shield/actions/workflows/ci.yml/badge.svg)](https://github.com/ishikajain-234/express-api-shield/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6.svg)](https://www.typescriptlang.org/)
[![Express 4 & 5](https://img.shields.io/badge/Express-4%20%26%205-000000.svg)](https://expressjs.com/)
[![Zod v3 & v4](https://img.shields.io/badge/Zod-v3%20%26%20v4-3e67b1.svg)](https://zod.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

---

## Why `express-api-shield`?

Every production Express API ends up re-implementing the same 6 pieces of perimeter boilerplate — request IDs, Zod validation, rate limiting, role checks, async try/catch, and safe error serialization. `express-api-shield` replaces 200+ lines of scattered glue code with one tiny, strictly typed, **zero-runtime-dependency** package (dual ESM + CJS):

| Middleware / Export | What it does |
|---|---|
| `requestId()` | Propagates incoming `x-request-id` or generates a UUID v4 on `req.requestId` & response header |
| `rateLimit()` | Zero-dependency fixed-window throttling with `RateLimit-*` + `Retry-After` headers & HTTP `429` |
| `validate()` | Validates `body`, `query`, and/or `params` in one call with **Zod v3 or v4** and sanitizes `req` |
| `requireRole()` | Role-based access control supporting single `req.user.role` or `req.user.roles[]` |
| `asyncHandler()` | Forwards rejected async route promises to `errorHandler` (Express 4 & 5 safe) |
| `ApiError` | Typed operational errors (`badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict`, `tooManyRequests`, `internal`) |
| `notFoundHandler` | Converts unmatched routes into consistent `404 ROUTE_NOT_FOUND` JSON |
| `errorHandler()` | Centralized JSON error serializer that hides internal 500 stack traces in production |

---

## Install

```bash
npm install @api-guardians/express-api-shield
```

> **Peer dependencies:** `express` (`^4.18.0 || ^5.0.0`), and optionally `zod` (`^3.20.0 || ^4.0.0`) when using `validate()`.

---

## Quick Start

```ts
import express from 'express';
import { z } from 'zod';
import {
  requestId,
  rateLimit,
  validate,
  requireRole,
  asyncHandler,
  notFoundHandler,
  errorHandler,
  ApiError,
} from '@api-guardians/express-api-shield';

const app = express();

app.use(express.json());
app.use(requestId());
app.use(rateLimit({ windowMs: 60_000, max: 100, skip: (req) => req.path === '/health' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', requestId: req.requestId });
});

// Validate params, query, and body in a single middleware call (Zod v3 or v4)
app.patch(
  '/orgs/:orgId/users',
  validate({
    params: z.object({ orgId: z.string().uuid() }),
    query: z.object({ notify: z.coerce.boolean().default(false) }),
    body: z.object({
      name: z.string().min(2),
      email: z.string().email(),
    }),
  }),
  asyncHandler(async (req, res) => {
    res.status(200).json({
      requestId: req.requestId,
      orgId: req.params.orgId,
      notify: req.query.notify,
      user: req.body,
    });
  })
);

// Role-based authorization (reads req.user.role or req.user.roles)
app.get('/admin/metrics', requireRole('admin', 'superadmin'), (req, res) => {
  res.json({ activeUsers: 42, requestId: req.requestId });
});

// Operational error factories
app.get('/orders/:id', (req) => {
  throw ApiError.notFound(`Order ${req.params.id} does not exist`);
});

// 404 & centralized error handler (always register last)
app.use(notFoundHandler);
app.use(errorHandler({ includeStack: process.env.NODE_ENV !== 'production' }));

app.listen(3000);
```

---

## Standardized Error Responses

Every validation failure, rate-limit hit, 404, or thrown `ApiError` returns the exact same predictable JSON contract:

**Validation Error (`400 Bad Request`):**
```json
{
  "success": false,
  "statusCode": 400,
  "code": "VALIDATION_ERROR",
  "message": "Validation failed",
  "requestId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "errors": [
    { "path": "params.orgId", "message": "Invalid uuid" },
    { "path": "body.email", "message": "Invalid email" }
  ]
}
```

**Rate Limit Exceeded (`429 Too Many Requests`):**
```json
{
  "success": false,
  "statusCode": 429,
  "code": "RATE_LIMIT_EXCEEDED",
  "message": "Too many requests, please try again later.",
  "requestId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "details": {
    "retryAfterSeconds": 42,
    "limit": 100,
    "windowMs": 60000
  }
}
```

---

## API Reference

### `requestId(options?)`
- `headerName?: string` — Header to read/write (default: `'x-request-id'`, case-insensitive).
- `generator?: () => string` — Custom ID generator (default: `crypto.randomUUID()`).

### `rateLimit(options?)`
- `windowMs?: number` — Window size in ms (default: `60_000`).
- `max?: number` — Max requests per key per window (default: `100`).
- `message?: string` — Custom error message on HTTP `429`.
- `standardHeaders?: boolean` — Emit `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` (default: `true`).
- `keyGenerator?: (req) => string` — Custom client key (default: `req.ip`).
- `skip?: (req) => boolean` — Bypass rate limiting for matched requests.

### `validate(schema, source?)` / `validate({ params?, query?, body? })`
- **Single-source:** `validate(userSchema, 'body')` (`'body' | 'query' | 'params'`, default `'body'`).
- **Multi-source:** `validate({ params, query, body })` aggregates all errors across sources in one pass.
- Replaces `req[source]` with parsed/transformed data (works on Express 5 getter-only `req.query`).

### `requireRole(...allowedRoles)`
- Checks `req.user.role` (string) and `req.user.roles` (string[]).
- Returns `401 UNAUTHORIZED` if `req.user` is missing, or `403 FORBIDDEN` if no allowed role matches.

### `asyncHandler(fn)`
- Wraps `async (req, res, next) => ...` so unhandled rejections pass cleanly to `errorHandler`.

### `ApiError`
- Factories: `ApiError.badRequest()`, `ApiError.unauthorized()`, `ApiError.forbidden()`, `ApiError.notFound()`, `ApiError.conflict()`, `ApiError.tooManyRequests()`, `ApiError.internal()`.

### `notFoundHandler` & `errorHandler(options?)`
- `includeStack?: boolean` — Include stack trace (default: `false`; keep `false` in production).
- `logger?: (err: unknown) => void` — Hook for Pino, Winston, Sentry, or Datadog.

---

## Development

```bash
npm install
npm run build       # Dual ESM/CJS + .d.ts via tsup
npm run lint        # ESLint + typescript-eslint
npm run test        # Vitest + Supertest suite
npm run pack:check  # Verify published tarball contents
```

## License

[MIT](./LICENSE) © API Guardians
