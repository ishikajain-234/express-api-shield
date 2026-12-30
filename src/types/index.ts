export interface ShieldUser {
  id?: string;
  role?: string;
  roles?: string[];
  [key: string]: unknown;
}

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      user?: ShieldUser;
    }
  }
}

export interface RequestIdOptions {
  /**
   * The header name to inspect for an incoming request ID and to set on the outgoing response.
   * Incoming header lookups are case-insensitive.
   * @default 'x-request-id'
   */
  headerName?: string;

  /**
   * Optional custom generator function returning a non-empty string.
   * Defaults to Node.js `crypto.randomUUID()`.
   */
  generator?: () => string;
}

export type ValidationSource = 'body' | 'query' | 'params';

/**
 * Compatible with both Zod v3 (`PropertyKey[]`) and Zod v4 (`(PropertyKey | { key: PropertyKey })[]`)
 * issue path representations.
 */
export interface ValidationIssue {
  path: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }>;
  message: string;
}

export type SafeParseResult<T = unknown> =
  | { success: true; data: T }
  | { success: false; error: { issues: ReadonlyArray<ValidationIssue> } };

/**
 * Structural schema interface compatible with Zod v3, Zod v4, and custom async validators.
 */
export interface ValidationSchema<T = unknown> {
  safeParseAsync(data: unknown): Promise<SafeParseResult<T>>;
}

/**
 * Multi-source schema map for validating `body`, `query`, and/or `params` in one middleware call.
 */
export interface ValidationSchemas {
  body?: ValidationSchema;
  query?: ValidationSchema;
  params?: ValidationSchema;
}

export interface ValidationErrorItem {
  path: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  code: string;
  message: string;
  requestId?: string;
  errors?: ValidationErrorItem[];
  details?: unknown;
  stack?: string;
}

export interface ErrorHandlerOptions {
  /**
   * Whether to include error stack trace in the response payload.
   * Defaults to false.
   * @default false
   */
  includeStack?: boolean;

  /**
   * Optional custom logger callback invoked for every handled error.
   */
  logger?: (err: unknown) => void;
}

export interface RateLimitOptions {
  /**
   * Length of the fixed rate-limiting window in milliseconds.
   * @default 60000 (1 minute)
   */
  windowMs?: number;

  /**
   * Maximum number of requests allowed per client key within `windowMs`.
   * @default 100
   */
  max?: number;

  /**
   * Custom error message returned in the 429 `ApiError` when the limit is exceeded.
   * @default 'Too many requests, please try again later.'
   */
  message?: string;

  /**
   * Whether to set standard `RateLimit-Limit`, `RateLimit-Remaining`, and `RateLimit-Reset` headers.
   * @default true
   */
  standardHeaders?: boolean;

  /**
   * Custom client identifier extractor. Defaults to `req.ip` (or socket remoteAddress).
   */
  keyGenerator?: (req: import('express').Request) => string;

  /**
   * Optional predicate to bypass rate limiting for specific requests (e.g., health checks).
   */
  skip?: (req: import('express').Request) => boolean;
}
