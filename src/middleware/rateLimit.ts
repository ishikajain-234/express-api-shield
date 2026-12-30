import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { ApiError } from '../errors/ApiError.js';
import type { RateLimitOptions } from '../types/index.js';

interface WindowEntry {
  count: number;
  resetAt: number;
}

const MAX_STORE_ENTRIES = 10_000;

/**
 * Lightweight, zero-dependency in-memory fixed-window rate limiter middleware.
 *
 * Emits standard `RateLimit-Limit`, `RateLimit-Remaining`, and `RateLimit-Reset`
 * headers, sets `Retry-After` on throttling, and forwards an `ApiError.tooManyRequests`
 * (HTTP 429) to `errorHandler` when the limit is exceeded.
 */
export function rateLimit(options: RateLimitOptions = {}): RequestHandler {
  const windowMs = Math.max(1, options.windowMs ?? 60_000);
  const max = Math.max(1, options.max ?? 100);
  const message = options.message ?? 'Too many requests, please try again later.';
  const standardHeaders = options.standardHeaders ?? true;
  const keyGenerator =
    options.keyGenerator ??
    ((req: Request): string => req.ip || req.socket?.remoteAddress || 'unknown');
  const skip = options.skip;

  const store = new Map<string, WindowEntry>();

  function pruneExpired(now: number): void {
    for (const [key, entry] of store) {
      if (now >= entry.resetAt) {
        store.delete(key);
      }
    }
  }

  return (req: Request, res: Response, next: NextFunction): void => {
    if (skip?.(req)) {
      return next();
    }

    const now = Date.now();
    if (store.size >= MAX_STORE_ENTRIES) {
      pruneExpired(now);
    }

    const key = keyGenerator(req);
    const existing = store.get(key);

    let entry: WindowEntry;
    if (!existing || now >= existing.resetAt) {
      entry = { count: 1, resetAt: now + windowMs };
      store.set(key, entry);
    } else {
      entry = existing;
      entry.count += 1;
    }

    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    if (standardHeaders) {
      res.setHeader('RateLimit-Limit', String(max));
      res.setHeader('RateLimit-Remaining', String(remaining));
      res.setHeader('RateLimit-Reset', String(resetSeconds));
    }

    if (entry.count > max) {
      res.setHeader('Retry-After', String(resetSeconds));
      return next(
        ApiError.tooManyRequests(message, {
          retryAfterSeconds: resetSeconds,
          limit: max,
          windowMs,
        })
      );
    }

    next();
  };
}
