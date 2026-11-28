import mysql from 'mysql2/promise';
import type { PoolConnection } from 'mysql2/promise';
import { env } from './env';

/**
 * Pool de conexiones MySQL 8 (InnoDB, utf8mb4).
 * timezone 'Z': todas las fechas que maneja la API se tratan en UTC.
 */
export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  connectionLimit: env.DB_CONNECTION_LIMIT,
  waitForConnections: true,
  charset: 'utf8mb4',
  timezone: 'Z',
});

/** Ejecuta `fn` dentro de una transacción: COMMIT si termina bien, ROLLBACK si lanza error. */
export async function withTransaction<T>(
  fn: (conn: PoolConnection) => Promise<T>,
): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/** Convierte una fecha JS al formato DATETIME de MySQL, en UTC. */
export function toMysqlUtc(date: Date): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}
