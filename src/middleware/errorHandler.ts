import type { Request, Response, NextFunction, ErrorRequestHandler } from 'express';
import { ApiError } from '../errors/ApiError.js';
import type { ApiErrorResponse, ErrorHandlerOptions, ValidationErrorItem } from '../types/index.js';

/**
 * Global Express error handling middleware.
 *
 * Catches all errors passed to `next(err)` or thrown in request handlers,
 * formats them into a standardized JSON response, attaches `requestId` if present,
 * and prevents leaking internal server error details in production environments.
 *
 * @param options - Configuration options for the error handler.
 * @returns An Express ErrorRequestHandler with 4 arguments.
 */
export function errorHandler(options: ErrorHandlerOptions = {}): ErrorRequestHandler {
  const includeStack = options.includeStack ?? false;

  // Express requires exactly 4 arguments to recognize an error-handling middleware
  return (err: unknown, req: Request, res: Response, next: NextFunction): void => {
    // If headers were already sent, delegate to default Express error handler
    if (res.headersSent) {
      return next(err);
    }

    if (typeof options.logger === 'function') {
      try {
        options.logger(err);
      } catch {
        // Prevent logger failure from disrupting error handling
      }
    }

    const isProduction = process.env['NODE_ENV'] === 'production';

    let statusCode = 500;
    let code = 'INTERNAL_SERVER_ERROR';
    let message = 'Internal server error';
    let errors: ValidationErrorItem[] | undefined;
    let details: unknown | undefined;

    if (err instanceof ApiError) {
      statusCode = err.statusCode;
      code = err.code;
      message = err.message;

      // In production, sanitize unexpected non-operational 500 errors
      if (statusCode >= 500 && !err.isOperational && isProduction) {
        message = 'Internal server error';
      }

      if (Array.isArray(err.details)) {
        errors = err.details as ValidationErrorItem[];
      } else if (err.details !== undefined) {
        details = err.details;
      }
    } else if (err instanceof Error) {
      // Check for generic Express/body-parser status codes
      const potentialStatus = (err as unknown as { statusCode?: number; status?: number }).statusCode ??
                             (err as unknown as { statusCode?: number; status?: number }).status;

      if (typeof potentialStatus === 'number' && potentialStatus >= 400 && potentialStatus < 600) {
        statusCode = potentialStatus;
        code = statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'BAD_REQUEST';
        message = isProduction && statusCode >= 500 ? 'Internal server error' : err.message;
      } else {
        statusCode = 500;
        code = 'INTERNAL_SERVER_ERROR';
        message = isProduction ? 'Internal server error' : (err.message || 'Internal server error');
      }
    } else if (typeof err === 'string') {
      message = isProduction ? 'Internal server error' : err;
    }

    const responsePayload: ApiErrorResponse = {
      success: false,
      statusCode,
      code,
      message,
    };

    if (req.requestId) {
      responsePayload.requestId = req.requestId;
    }

    if (errors !== undefined) {
      responsePayload.errors = errors;
    }

    if (details !== undefined) {
      responsePayload.details = details;
    }

    if (includeStack && err instanceof Error && err.stack) {
      responsePayload.stack = err.stack;
    }

    res.status(statusCode).json(responsePayload);
  };
}
