import type { Request, Response, NextFunction, RequestHandler } from 'express';

export type AsyncRouteHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<unknown> | unknown;

/**
 * Wraps an async Express route handler so rejected promises are automatically
 * forwarded to `next(err)` (essential for Express 4 and safe on Express 5).
 */
export function asyncHandler(fn: AsyncRouteHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
