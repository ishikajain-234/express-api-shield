import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { ApiError } from '../errors/ApiError.js';
import type {
  ValidationSource,
  ValidationErrorItem,
  ValidationIssue,
  ValidationSchema,
  ValidationSchemas,
} from '../types/index.js';

const ORDERED_SOURCES: readonly ValidationSource[] = ['params', 'query', 'body'];

function isValidationSchema(value: unknown): value is ValidationSchema {
  return (
    typeof value === 'object' &&
    value !== null &&
    'safeParseAsync' in value &&
    typeof (value as ValidationSchema).safeParseAsync === 'function'
  );
}

function formatIssuePath(
  path: ValidationIssue['path'],
  source: ValidationSource,
  prefixSource: boolean
): string {
  const segments = path.map((segment) =>
    typeof segment === 'object' && segment !== null && 'key' in segment
      ? String(segment.key)
      : String(segment)
  );

  if (segments.length === 0) {
    return source;
  }

  const joined = segments.join('.');
  return prefixSource ? `${source}.${joined}` : joined;
}

function assignValidatedData(req: Request, source: ValidationSource, data: unknown): void {
  try {
    // Express 5 defines `req.query` as a getter-only property; fallback to Object.defineProperty
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (req as any)[source] = data;
  } catch {
    Object.defineProperty(req, source, {
      value: data,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  }
}

/**
 * Validate a single request source (`body`, `query`, or `params`) using a Zod v3/v4 schema.
 */
export function validate(
  schema: ValidationSchema,
  source?: ValidationSource
): RequestHandler;

/**
 * Validate multiple request sources (`body`, `query`, and/or `params`) in a single middleware pass.
 */
export function validate(schemas: ValidationSchemas): RequestHandler;

/**
 * Middleware to validate incoming request data (`body`, `query`, and/or `params`) using Zod v3 or v4 schemas.
 *
 * - Single-source mode: `validate(schema, 'body' | 'query' | 'params')`
 * - Multi-source mode: `validate({ params, query, body })`
 *
 * If validation succeeds, each validated `req[source]` is replaced with the sanitized, parsed data.
 * If validation fails, an `ApiError` (HTTP 400, code `'VALIDATION_ERROR'`) is passed to `next()`.
 */
export function validate(
  schemaOrMap: ValidationSchema | ValidationSchemas,
  source: ValidationSource = 'body'
): RequestHandler {
  const entries: Array<[ValidationSource, ValidationSchema]> = isValidationSchema(schemaOrMap)
    ? [[source, schemaOrMap]]
    : ORDERED_SOURCES.flatMap((src) => {
        const schema = schemaOrMap[src];
        return schema ? ([[src, schema]] as Array<[ValidationSource, ValidationSchema]>) : [];
      });

  const prefixSource = !isValidationSchema(schemaOrMap) && entries.length > 1;

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const formattedErrors: ValidationErrorItem[] = [];
      const parsedValues: Array<[ValidationSource, unknown]> = [];

      for (const [src, schema] of entries) {
        const result = await schema.safeParseAsync(req[src]);

        if (!result.success) {
          for (const issue of result.error.issues) {
            formattedErrors.push({
              path: formatIssuePath(issue.path, src, prefixSource),
              message: issue.message,
            });
          }
        } else {
          parsedValues.push([src, result.data]);
        }
      }

      if (formattedErrors.length > 0) {
        return next(
          new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', formattedErrors)
        );
      }

      for (const [src, data] of parsedValues) {
        assignValidatedData(req, src, data);
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
