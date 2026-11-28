import { randomUUID } from 'node:crypto';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool, toMysqlUtc, withTransaction } from '../config/db';
import { isRole, type Role } from '../types/roles';
import { AppError } from '../utils/AppError';
import { getDummyHash, verifyPassword } from '../utils/password';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens';

/* --------------------------------- Tipos ---------------------------------- */

interface UsuarioRow extends RowDataPacket {
  id_usuario: number;
  nombre: string;
  apellido: string;
  correo: string;
  contrasena_hash: string;
  estado: 'ACTIVO' | 'INACTIVO';
  nombre_rol: string | null;
}

interface RefreshRow extends RowDataPacket {
  id_refresh: number;
  id_usuario: number;
  familia: string;
  revocado: number; // 1 si ya fue revocado/rotado
  vencido: number; // 1 si ya expiró
}

interface FamiliaRow extends RowDataPacket {
  familia: string;
}

export interface ClientMeta {
  userAgent: string | undefined;
  ip: string | undefined;
}

export interface PublicUser {
  id: number;
  nombre: string;
  apellido: string;
  email: string;
  role: Role;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: PublicUser;
}

type RefreshOutcome = { ok: true; session: Session } | { ok: false };

/* ------------------------------- Utilidades ------------------------------- */

const USER_SELECT = `
  SELECT u.id_usuario, u.nombre, u.apellido, u.correo, u.contrasena_hash, u.estado, r.nombre_rol
    FROM usuario u
    LEFT JOIN rol r ON r.id_rol = u.id_rol AND r.estado = 'ACTIVO'
`;

function toPublicUser(row: UsuarioRow): PublicUser {
  if (!isRole(row.nombre_rol)) {
    throw new AppError(403, 'Tu cuenta no tiene un rol asignado. Contacta a Dirección.', 'NO_ROLE');
  }
  return {
    id: row.id_usuario,
    nombre: row.nombre,
    apellido: row.apellido,
    email: row.correo,
    role: row.nombre_rol,
  };
}

/** Crea un refresh token nuevo y guarda su hash en la base de datos. */
async function issueRefreshToken(
  conn: PoolConnection,
  userId: number,
  familyId: string,
  meta: ClientMeta,
): Promise<{ id: number; token: string; expiresAt: Date }> {
  const { token, expiresAt } = signRefreshToken(userId, familyId);
  const [result] = await conn.execute<ResultSetHeader>(
    `INSERT INTO refresh_token (id_usuario, familia, token_hash, expira_en, user_agent, ip)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      userId,
      familyId,
      hashToken(token),
      toMysqlUtc(expiresAt),
      meta.userAgent?.slice(0, 255) ?? null,
      meta.ip?.slice(0, 45) ?? null,
    ],
  );
  return { id: result.insertId, token, expiresAt };
}

function buildSession(user: PublicUser, refresh: { token: string; expiresAt: Date }): Session {
  return {
    accessToken: signAccessToken(user.id, user.role),
    refreshToken: refresh.token,
    refreshExpiresAt: refresh.expiresAt,
    user,
  };
}

const INVALID_CREDENTIALS = () =>
  new AppError(401, 'Correo o contraseña incorrectos', 'INVALID_CREDENTIALS');

const INVALID_REFRESH = () =>
  new AppError(401, 'Tu sesión expiró. Inicia sesión nuevamente.', 'INVALID_REFRESH');

/* --------------------------------- Login ---------------------------------- */

export async function login(email: string, password: string, meta: ClientMeta): Promise<Session> {
  const [rows] = await pool.execute<UsuarioRow[]>(`${USER_SELECT} WHERE u.correo = ? LIMIT 1`, [email]);
  const row = rows[0];

  // Siempre se verifica un hash (real o falso) para que el tiempo de respuesta no delate si el correo existe.
  const passwordOk = await verifyPassword(row?.contrasena_hash ?? (await getDummyHash()), password);

  if (!row || !passwordOk || row.estado !== 'ACTIVO') {
    throw INVALID_CREDENTIALS();
  }

  const user = toPublicUser(row); // lanza 403 si no tiene rol

  return withTransaction(async (conn) => {
    // Cada login inicia una "familia" nueva de refresh tokens (una por dispositivo/sesión).
    const refresh = await issueRefreshToken(conn, user.id, randomUUID(), meta);
    return buildSession(user, refresh);
  });
}

/* --------------------------------- Refresh -------------------------------- */

/**
 * Rotación de refresh token:
 *  - el token usado queda revocado y se emite uno nuevo en la misma familia;
 *  - si llega un token YA revocado (posible robo) se revoca toda la familia.
 */
export async function refresh(rawToken: string, meta: ClientMeta): Promise<Session> {
  const claims = (() => {
    try {
      return verifyRefreshToken(rawToken);
    } catch {
      throw INVALID_REFRESH();
    }
  })();

  const outcome = await withTransaction<RefreshOutcome>(async (conn) => {
    const [rows] = await conn.execute<RefreshRow[]>(
      `SELECT id_refresh, id_usuario, familia,
              (revocado_en IS NOT NULL) AS revocado,
              (expira_en <= UTC_TIMESTAMP()) AS vencido
         FROM refresh_token
        WHERE token_hash = ?
        FOR UPDATE`,
      [hashToken(rawToken)],
    );
    const current = rows[0];
    if (!current || current.id_usuario !== claims.userId || current.familia !== claims.familyId) {
      return { ok: false };
    }

    const revokeFamily = () =>
      conn.execute(
        'UPDATE refresh_token SET revocado_en = UTC_TIMESTAMP() WHERE familia = ? AND revocado_en IS NULL',
        [current.familia],
      );

    // Reutilización de un token ya rotado, o token vencido: se cierra toda la familia.
    if (Number(current.revocado) === 1 || Number(current.vencido) === 1) {
      await revokeFamily();
      return { ok: false };
    }

    const [userRows] = await conn.execute<UsuarioRow[]>(`${USER_SELECT} WHERE u.id_usuario = ? LIMIT 1`, [
      current.id_usuario,
    ]);
    const userRow = userRows[0];
    if (!userRow || userRow.estado !== 'ACTIVO' || !isRole(userRow.nombre_rol)) {
      await revokeFamily();
      return { ok: false };
    }

    const user = toPublicUser(userRow);
    const next = await issueRefreshToken(conn, user.id, current.familia, meta);
    await conn.execute(
      'UPDATE refresh_token SET revocado_en = UTC_TIMESTAMP(), reemplazado_por = ? WHERE id_refresh = ?',
      [next.id, current.id_refresh],
    );
    return { ok: true, session: buildSession(user, next) };
  });

  // El error se lanza FUERA de la transacción: así la revocación de la familia sí se confirma (COMMIT).
  if (!outcome.ok) throw INVALID_REFRESH();
  return outcome.session;
}

/* --------------------------------- Logout --------------------------------- */

/** Revoca toda la familia del refresh token recibido. Si el token no existe, no hace nada. */
export async function logout(rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  const [rows] = await pool.execute<FamiliaRow[]>(
    'SELECT familia FROM refresh_token WHERE token_hash = ? LIMIT 1',
    [hashToken(rawToken)],
  );
  const familia = rows[0]?.familia;
  if (!familia) return;
  await pool.execute(
    'UPDATE refresh_token SET revocado_en = UTC_TIMESTAMP() WHERE familia = ? AND revocado_en IS NULL',
    [familia],
  );
}

/* ----------------------------------- Me ----------------------------------- */

/** Datos actuales del usuario autenticado (leídos de la BD, no del token). */
export async function getProfile(userId: number): Promise<PublicUser> {
  const [rows] = await pool.execute<UsuarioRow[]>(`${USER_SELECT} WHERE u.id_usuario = ? LIMIT 1`, [userId]);
  const row = rows[0];
  if (!row || row.estado !== 'ACTIVO') {
    throw new AppError(401, 'Sesión inválida o expirada', 'INVALID_TOKEN');
  }
  return toPublicUser(row);
}
