import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { ApiError } from '../errors/ApiError.js';

/**
 * Role-based access control (RBAC) middleware for Express.
 *
 * Inspects `req.user.role` or `req.user.roles` against the provided allowed roles.
 *
 * - Returns HTTP 401 UNAUTHENTICATED if `req.user` is not populated.
 * - Returns HTTP 403 FORBIDDEN if the user does not possess at least one allowed role.
 * - Throws an Error at configuration time if no roles are supplied.
 *
 * @param allowedRoles - One or more permitted role identifiers (e.g. 'admin', 'manager').
 * @returns An Express RequestHandler.
 * @throws Error if no allowed roles are provided.
 */
export function requireRole(...allowedRoles: string[]): RequestHandler {
  if (!allowedRoles || allowedRoles.length === 0) {
    throw new Error('requireRole requires at least one allowed role to be specified.');
  }

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(
        new ApiError(401, 'UNAUTHENTICATED', 'Authentication is required')
      );
    }

    const assignedRoles: string[] = [];

    if (typeof req.user.role === 'string' && req.user.role.trim().length > 0) {
      assignedRoles.push(req.user.role.trim());
    }

    if (Array.isArray(req.user.roles)) {
      for (const roleItem of req.user.roles) {
        if (typeof roleItem === 'string' && roleItem.trim().length > 0) {
          assignedRoles.push(roleItem.trim());
        }
      }
    }

    const hasPermission = allowedRoles.some((allowed) => assignedRoles.includes(allowed));

    if (!hasPermission) {
      return next(
        new ApiError(403, 'FORBIDDEN', 'You do not have permission to access this resource')
      );
    }

    next();
  };
}
