import type { ResultSetHeader } from 'mysql2/promise';
import { pool } from '../config/db';
import { ROLES, ROLE_DESCRIPTIONS } from '../types/roles';

/**
 * Tabla que guarda los refresh tokens (solo su hash) para poder rotarlos y revocarlos.
 * No existe en database/init.sql, por eso se crea aquí de forma idempotente.
 * Referencia para el responsable de la BD: database/refresh_token.sql
 */
const REFRESH_TOKEN_DDL = `
CREATE TABLE IF NOT EXISTS refresh_token (
    id_refresh      BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_usuario      INT NOT NULL,
    familia         CHAR(36) NOT NULL,
    token_hash      CHAR(64) NOT NULL UNIQUE,
    expira_en       DATETIME NOT NULL,
    revocado_en     DATETIME NULL,
    reemplazado_por BIGINT NULL,
    user_agent      VARCHAR(255) NULL,
    ip              VARCHAR(45) NULL,
    creado_en       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_refresh_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario (id_usuario) ON DELETE CASCADE,
    INDEX idx_refresh_usuario (id_usuario),
    INDEX idx_refresh_familia (familia)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

export async function ensureRefreshTokenTable(): Promise<void> {
  await pool.query(REFRESH_TOKEN_DDL);
}

/** Siembra los 5 roles de la matriz RBAC en la tabla `rol` si todavía no existen. */
export async function seedRoles(): Promise<void> {
  for (const role of ROLES) {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO rol (nombre_rol, descripcion_rol)
       SELECT ?, ? FROM DUAL
       WHERE NOT EXISTS (SELECT 1 FROM rol WHERE nombre_rol = ?)`,
      [role, ROLE_DESCRIPTIONS[role], role],
    );
    if (result.affectedRows > 0) console.log(`✔ Rol sembrado: ${role}`);
  }
}
