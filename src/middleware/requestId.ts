import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import type { RequestIdOptions } from '../types/index.js';

/**
 * Middleware that assigns or propagates a unique Request ID for incoming HTTP requests.
 *
 * It attaches the ID to `req.requestId` and sets the corresponding outgoing response header.
 *
 * @param options - Configuration options for request ID handling.
 * @returns An Express RequestHandler.
 */
export function requestId(options: RequestIdOptions = {}): RequestHandler {
  const headerName = options.headerName ?? 'x-request-id';
  const generator = options.generator ?? randomUUID;

  return (req: Request, res: Response, next: NextFunction): void => {
    const rawHeader = req.header(headerName);
    let resolvedId: string | undefined;

    if (typeof rawHeader === 'string') {
      const trimmed = rawHeader.trim();
      if (trimmed.length > 0) {
        resolvedId = trimmed;
      }
    }

    if (!resolvedId) {
      resolvedId = generator();
    }

    req.requestId = resolvedId;
    res.setHeader(headerName, resolvedId);

    next();
  };
}
