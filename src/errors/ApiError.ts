/**
 * Standard structured API error class extending the native Error.
 * Represents operational and controlled HTTP errors throughout the application.
 */
export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly isOperational: boolean;

  /**
   * Creates an instance of ApiError.
   *
   * @param statusCode - HTTP status code (default: 500)
   * @param code - Application-specific machine-readable error code (default: 'INTERNAL_SERVER_ERROR')
   * @param message - Human-readable error message (default: 'An unexpected error occurred')
   * @param details - Optional additional context, such as validation error items
   * @param isOperational - True if this error is an anticipated operational error (default: true)
   */
  constructor(
    statusCode: number = 500,
    code: string = 'INTERNAL_SERVER_ERROR',
    message: string = 'An unexpected error occurred',
    details?: unknown,
    isOperational: boolean = true
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;

    // Restore prototype chain for proper `instanceof ApiError` across compilation targets
    Object.setPrototypeOf(this, new.target.prototype);

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  /**
   * Convenience factory for 400 Bad Request errors.
   */
  static badRequest(
    message: string = 'Bad Request',
    details?: unknown,
    code: string = 'BAD_REQUEST'
  ): ApiError {
    return new ApiError(400, code, message, details, true);
  }

  /**
   * Convenience factory for 401 Unauthorized errors.
   */
  static unauthorized(
    message: string = 'Unauthorized',
    details?: unknown,
    code: string = 'UNAUTHORIZED'
  ): ApiError {
    return new ApiError(401, code, message, details, true);
  }

  /**
   * Convenience factory for 403 Forbidden errors.
   */
  static forbidden(
    message: string = 'Forbidden',
    details?: unknown,
    code: string = 'FORBIDDEN'
  ): ApiError {
    return new ApiError(403, code, message, details, true);
  }

  /**
   * Convenience factory for 404 Not Found errors.
   */
  static notFound(
    message: string = 'Not Found',
    details?: unknown,
    code: string = 'NOT_FOUND'
  ): ApiError {
    return new ApiError(404, code, message, details, true);
  }

  /**
   * Convenience factory for 409 Conflict errors.
   */
  static conflict(
    message: string = 'Conflict',
    details?: unknown,
    code: string = 'CONFLICT'
  ): ApiError {
    return new ApiError(409, code, message, details, true);
  }

  /**
   * Convenience factory for 429 Too Many Requests errors.
   */
  static tooManyRequests(
    message: string = 'Too Many Requests',
    details?: unknown,
    code: string = 'RATE_LIMIT_EXCEEDED'
  ): ApiError {
    return new ApiError(429, code, message, details, true);
  }

  /**
   * Convenience factory for 500 Internal Server Error errors.
   */
  static internal(
    message: string = 'Internal Server Error',
    details?: unknown,
    code: string = 'INTERNAL_SERVER_ERROR'
  ): ApiError {
    return new ApiError(500, code, message, details, false);
  }
}
