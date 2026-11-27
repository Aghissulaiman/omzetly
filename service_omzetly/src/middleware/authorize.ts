import type { RequestHandler } from 'express';
import { hasPermission, type Action, type Resource, type Role } from '../config/constants';
import { ForbiddenError, UnauthorizedError } from '../common/errors';

export function requirePermission(resource: Resource, action: Action): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }
    if (!hasPermission(req.user.role, resource, action)) {
      next(new ForbiddenError(`Missing permission: ${resource}:${action}`));
      return;
    }
    next();
  };
}

export function requireRoles(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError('Your role cannot perform this action'));
      return;
    }
    next();
  };
}
