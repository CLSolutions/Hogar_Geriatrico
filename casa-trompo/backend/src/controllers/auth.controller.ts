import type { Request, Response } from 'express';
import * as authService from '../services/auth.service';
import { AppError } from '../utils/AppError';
import { REFRESH_COOKIE, clearAuthCookies, setAuthCookies } from '../utils/cookies';
import type { LoginInput } from '../validators/auth.validator';

const clientMeta = (req: Request): authService.ClientMeta => ({
  userAgent: req.get('user-agent'),
  ip: req.ip,
});

const readRefreshCookie = (req: Request): string | undefined =>
  (req.cookies as Record<string, string | undefined> | undefined)?.[REFRESH_COOKIE];

/** POST /api/auth/login */
export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as LoginInput;
  const session = await authService.login(email, password, clientMeta(req));
  setAuthCookies(res, session.accessToken, session.refreshToken, session.refreshExpiresAt);
  res.status(200).json({ message: 'Inicio de sesión exitoso', user: session.user });
}

/** POST /api/auth/refresh */
export async function refresh(req: Request, res: Response): Promise<void> {
  const token = readRefreshCookie(req);
  if (!token) throw new AppError(401, 'No hay una sesión activa', 'NO_REFRESH_TOKEN');

  try {
    const session = await authService.refresh(token, clientMeta(req));
    setAuthCookies(res, session.accessToken, session.refreshToken, session.refreshExpiresAt);
    res.status(200).json({ message: 'Sesión renovada', user: session.user });
  } catch (err) {
    clearAuthCookies(res); // si el refresh falla, se limpian las cookies para forzar un nuevo login
    throw err;
  }
}

/** POST /api/auth/logout */
export async function logout(req: Request, res: Response): Promise<void> {
  await authService.logout(readRefreshCookie(req));
  clearAuthCookies(res);
  res.status(204).end();
}

/** GET /api/auth/me  (protegida con authenticate) */
export async function me(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'Debes iniciar sesión', 'UNAUTHENTICATED');
  const user = await authService.getProfile(req.user.id);
  res.status(200).json({ user });
}
