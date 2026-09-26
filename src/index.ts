// Export core middlewares
export { requestId } from './middleware/requestId.js';
export { validate } from './middleware/validate.js';
export { errorHandler } from './middleware/errorHandler.js';
export { notFoundHandler } from './middleware/notFound.js';
export { requireRole } from './middleware/requireRole.js';

// Export structured API error class
export { ApiError } from './errors/ApiError.js';

// Export public TypeScript interfaces and types
export type {
  ShieldUser,
  RequestIdOptions,
  ValidationSource,
  ValidationErrorItem,
  ApiErrorResponse,
  ErrorHandlerOptions,
} from './types/index.js';
