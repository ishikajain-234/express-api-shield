// Export core middlewares
export { requestId } from './middleware/requestId.js';
export { validate } from './middleware/validate.js';
export { errorHandler } from './middleware/errorHandler.js';
export { notFoundHandler } from './middleware/notFound.js';
export { requireRole } from './middleware/requireRole.js';
export { asyncHandler } from './middleware/asyncHandler.js';
export { rateLimit } from './middleware/rateLimit.js';

// Export structured API error class
export { ApiError } from './errors/ApiError.js';

// Export public TypeScript interfaces and types
export type { AsyncRouteHandler } from './middleware/asyncHandler.js';
export type {
  ShieldUser,
  RequestIdOptions,
  ValidationSource,
  ValidationIssue,
  SafeParseResult,
  ValidationSchema,
  ValidationSchemas,
  ValidationErrorItem,
  ApiErrorResponse,
  ErrorHandlerOptions,
  RateLimitOptions,
} from './types/index.js';
