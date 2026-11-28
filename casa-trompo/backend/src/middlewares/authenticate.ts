import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';
import { ACCESS_COOKIE } from '../utils/cookies';
import { verifyAccessToken } from '../utils/tokens';

/**
 * Exige un access token JWT válido.
 * Lo busca primero en la cookie HttpOnly `access_token` (frontend MPA) y, si no está,
 * en la cabecera `Authorization: Bearer <token>` (útil para pruebas con curl/Postman).
 */
export const authenticate: RequestHandler = (req, _res, next) => {
  const cookieToken = (req.cookies as Record<string, string | undefined> | undefined)?.[ACCESS_COOKIE];
  const header = req.headers.authorization;
  const bearerToken = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
  const token = cookieToken ?? bearerToken;

  if (!token) {
    return next(new AppError(401, 'Debes iniciar sesión', 'UNAUTHENTICATED'));
  }

  try {
    const { userId, role } = verifyAccessToken(token);
    req.user = { id: userId, role };
    next();
  } catch {
    next(new AppError(401, 'Sesión inválida o expirada', 'INVALID_TOKEN'));
  }
};
