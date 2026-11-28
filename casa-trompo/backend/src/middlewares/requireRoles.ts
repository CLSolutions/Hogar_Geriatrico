import type { RequestHandler } from 'express';
import type { Role } from '../types/roles';
import { AppError } from '../utils/AppError';

/**
 * Autoriza por rol. Debe usarse DESPUÉS de `authenticate`.
 * Ejemplo: router.get('/usuarios', authenticate, requireRoles('ADMIN'), handler)
 */
export function requireRoles(...allowed: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Debes iniciar sesión', 'UNAUTHENTICATED'));
    }
    if (!allowed.includes(req.user.role)) {
      return next(new AppError(403, 'No tienes permisos para esta acción', 'FORBIDDEN'));
    }
    next();
  };
}
