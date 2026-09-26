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
