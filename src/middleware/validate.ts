import type { Request, Response, NextFunction, RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';
import { ApiError } from '../errors/ApiError.js';
import type { ValidationSource, ValidationErrorItem } from '../types/index.js';

/**
 * Middleware to validate incoming request data (body, query, or params) using a Zod schema.
 *
 * If validation succeeds, `req[source]` is replaced with the sanitized, parsed data.
 * If validation fails, an ApiError (HTTP 400) is passed to `next()` with structured validation errors.
 *
 * @param schema - The Zod schema to validate against.
 * @param source - The request property to validate: 'body', 'query', or 'params' (default: 'body').
 * @returns An Express RequestHandler.
 */
export function validate(
  schema: ZodTypeAny,
  source: ValidationSource = 'body'
): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const dataToValidate = req[source];
      const result = await schema.safeParseAsync(dataToValidate);

      if (!result.success) {
        const formattedErrors: ValidationErrorItem[] = result.error.issues.map((issue) => ({
          path: issue.path.length > 0 ? issue.path.map(String).join('.') : source,
          message: issue.message,
        }));

        const validationError = new ApiError(
          400,
          'VALIDATION_ERROR',
          'Validation failed',
          formattedErrors
        );

        return next(validationError);
      }

      // Overwrite req[source] with parsed/sanitized Zod data
      try {
        // Express properties might have getters/setters; direct assignment is standard
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (req as any)[source] = result.data;
      } catch {
        Object.defineProperty(req, source, {
          value: result.data,
          writable: true,
          enumerable: true,
          configurable: true,
        });
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
