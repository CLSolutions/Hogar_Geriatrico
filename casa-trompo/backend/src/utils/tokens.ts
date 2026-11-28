import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { isRole, type Role } from '../types/roles';
import { durationToSeconds } from './duration';

const ISSUER = 'casa-trompo-api';
const ACCESS_AUDIENCE = 'casa-trompo-access';
const REFRESH_AUDIENCE = 'casa-trompo-refresh';

export const ACCESS_TTL_SECONDS = durationToSeconds(env.JWT_ACCESS_EXPIRES_IN);
export const REFRESH_TTL_SECONDS = durationToSeconds(env.JWT_REFRESH_EXPIRES_IN);

/* ------------------------------ Access token ------------------------------ */

export function signAccessToken(userId: number, role: Role): string {
  return jwt.sign({ role }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    subject: String(userId),
    issuer: ISSUER,
    audience: ACCESS_AUDIENCE,
    expiresIn: ACCESS_TTL_SECONDS,
  });
}

export function verifyAccessToken(token: string): { userId: number; role: Role } {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ['HS256'],
    issuer: ISSUER,
    audience: ACCESS_AUDIENCE,
  });
  if (typeof decoded === 'string') throw new Error('Payload inválido');

  const userId = Number(decoded.sub);
  const role: unknown = decoded['role'];
  if (!Number.isInteger(userId) || userId <= 0 || !isRole(role)) {
    throw new Error('Payload inválido');
  }
  return { userId, role };
}

/* ------------------------------ Refresh token ----------------------------- */

export function signRefreshToken(userId: number, familyId: string): { token: string; expiresAt: Date } {
  const token = jwt.sign({ fam: familyId }, env.JWT_REFRESH_SECRET, {
    algorithm: 'HS256',
    subject: String(userId),
    issuer: ISSUER,
    audience: REFRESH_AUDIENCE,
    expiresIn: REFRESH_TTL_SECONDS,
    jwtid: crypto.randomUUID(), // hace único cada refresh token aunque se emitan en el mismo segundo
  });
  return { token, expiresAt: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000) };
}

export function verifyRefreshToken(token: string): { userId: number; familyId: string } {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, {
    algorithms: ['HS256'],
    issuer: ISSUER,
    audience: REFRESH_AUDIENCE,
  });
  if (typeof decoded === 'string') throw new Error('Payload inválido');

  const userId = Number(decoded.sub);
  const familyId: unknown = decoded['fam'];
  if (!Number.isInteger(userId) || userId <= 0 || typeof familyId !== 'string') {
    throw new Error('Payload inválido');
  }
  return { userId, familyId };
}

/** En la base de datos solo se guarda el hash SHA-256 del refresh token, nunca el token. */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
