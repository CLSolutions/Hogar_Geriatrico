import type { Request, Response } from 'express';
import { pool } from '../config/db';

/** GET /api/health — contrato definido en docs/ARQUITECTURA.md §5.2 */
export async function health(_req: Request, res: Response): Promise<void> {
  const timestamp = new Date().toISOString();
  try {
    await pool.query('SELECT 1');
    res.status(200).json({
      status: 'ok',
      service: 'casa-trompo-api',
      database: 'mysql-8.0-innodb',
      timestamp,
    });
  } catch {
    res.status(503).json({
      status: 'degraded',
      service: 'casa-trompo-api',
      database: 'unreachable',
      timestamp,
    });
  }
}
