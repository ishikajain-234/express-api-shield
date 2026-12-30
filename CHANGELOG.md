# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0/).

## [1.1.0] - 2026-12-30

### Added
- **Zod v4 compatibility:** Structural `ValidationSchema` typing works seamlessly with both Zod v3 (`^3.20.0`) and Zod v4 (`^4.0.0`), and marks `zod` as an optional peer dependency when only using non-validation middlewares.
- **Multi-source `validate({ params, query, body })`:** Validate multiple request sources in a single middleware call with aggregated, source-prefixed error paths.
- **`rateLimit(options?)` middleware:** Zero-dependency fixed-window rate limiter with standard `RateLimit-*` and `Retry-After` headers and structured HTTP `429` responses.
- **`asyncHandler(fn)` utility:** Automatically forwards rejected async route promises to `errorHandler` (ideal for Express 4 and compatible with Express 5).
- **`ApiError.conflict()` (409)** and **`ApiError.tooManyRequests()` (429)** static factories.

## [1.0.0] - 2026-09-26

### Added
- Request ID middleware.
- Zod validation middleware.
- Structured ApiError support.
- Global error handler.
- Not-found handler.
- Role-based authorization middleware.
- TypeScript declarations.
- Unit and integration tests.
- Example Express app.
