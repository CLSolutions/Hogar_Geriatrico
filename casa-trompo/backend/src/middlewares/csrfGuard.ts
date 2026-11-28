import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Defensa CSRF adicional a `SameSite=Strict`: en peticiones que modifican datos,
 * si el navegador declara un origen, debe ser exactamente el del frontend permitido.
 */
export const csrfGuard: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.headers.origin;
  if (origin !== undefined && origin !== env.CORS_ORIGIN) {
    return next(new AppError(403, 'Origen no permitido', 'BAD_ORIGIN'));
  }

  if (req.headers['sec-fetch-site'] === 'cross-site') {
    return next(new AppError(403, 'Origen no permitido', 'BAD_ORIGIN'));
  }

  next();
};
