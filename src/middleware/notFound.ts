import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { ApiError } from '../errors/ApiError.js';

/**
 * Core handler that generates a 404 ROUTE_NOT_FOUND ApiError.
 */
function handleNotFound(req: Request, _res: Response, next: NextFunction): void {
  const method = req.method;
  const route = req.originalUrl || req.url || 'unknown';
  next(new ApiError(404, 'ROUTE_NOT_FOUND', `Route ${method} ${route} was not found`));
}

/**
 * Express middleware for capturing requests to undefined routes.
 *
 * Emits a structured 404 ApiError with code `ROUTE_NOT_FOUND` to `next()`,
 * allowing `errorHandler` to format the final JSON error response.
 *
 * Can be mounted directly:
 * @example
 * ```ts
 * app.use(notFoundHandler);
 * // or
 * app.use(notFoundHandler());
 * ```
 */
export function notFoundHandler(req: Request, res: Response, next: NextFunction): void;
export function notFoundHandler(): RequestHandler;
export function notFoundHandler(
  reqOrNothing?: Request | unknown,
  res?: Response,
  next?: NextFunction
): RequestHandler | void {
  if (reqOrNothing && res && typeof next === 'function') {
    return handleNotFound(reqOrNothing as Request, res, next);
  }
  return handleNotFound;
}
