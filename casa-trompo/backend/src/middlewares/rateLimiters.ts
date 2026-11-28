import rateLimit from 'express-rate-limit';

const tooMany = (message: string) => ({ error: message, code: 'RATE_LIMITED' });

/** Límite general para toda la API. */
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany('Demasiadas solicitudes. Intenta de nuevo en unos minutos.'),
});

/** Límite estricto contra fuerza bruta en el login (solo cuenta los intentos fallidos). */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany('Demasiados intentos de inicio de sesión. Intenta de nuevo en 15 minutos.'),
});
