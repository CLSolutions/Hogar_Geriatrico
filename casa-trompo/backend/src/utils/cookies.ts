import type { CookieOptions, Response } from 'express';
import { env } from '../config/env';
import { ACCESS_TTL_SECONDS } from './tokens';

export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';

/** HttpOnly: JavaScript no puede leerlas (mitiga XSS). SameSite=Strict: mitiga CSRF. */
const base: CookieOptions = {
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: 'strict',
};

const ACCESS_PATH = '/';
// El refresh token solo viaja hacia /api/auth/*, nunca hacia el resto de la API.
const REFRESH_PATH = '/api/auth';

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  refreshExpiresAt: Date,
): void {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...base,
    path: ACCESS_PATH,
    maxAge: ACCESS_TTL_SECONDS * 1000,
  });
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...base,
    path: REFRESH_PATH,
    expires: refreshExpiresAt,
  });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, { ...base, path: ACCESS_PATH });
  res.clearCookie(REFRESH_COOKIE, { ...base, path: REFRESH_PATH });
}
