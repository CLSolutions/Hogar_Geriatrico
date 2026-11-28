-- ______________________________________________ SESIONES ______________________________________________
-- Refresh tokens de la API (solo se guarda el hash SHA-256, nunca el token).
-- El backend (backend/src/services/schema.service.ts) crea esta tabla automáticamente al arrancar
-- si no existe. Este archivo es la referencia para incorporarla a init.sql cuando el responsable
-- de la base de datos lo decida. Ejecutar DESPUÉS de crear la tabla `usuario`.

USE casa_trompo_db;

CREATE TABLE IF NOT EXISTS refresh_token (
    id_refresh      BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_usuario      INT NOT NULL,
    familia         CHAR(36) NOT NULL COMMENT 'Agrupa los tokens rotados de una misma sesión',
    token_hash      CHAR(64) NOT NULL UNIQUE,
    expira_en       DATETIME NOT NULL COMMENT 'UTC',
    revocado_en     DATETIME NULL COMMENT 'UTC. NULL = vigente',
    reemplazado_por BIGINT NULL COMMENT 'id_refresh del token que lo sustituyó al rotar',
    user_agent      VARCHAR(255) NULL,
    ip              VARCHAR(45) NULL,
    creado_en       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_refresh_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario (id_usuario) ON DELETE CASCADE,
    INDEX idx_refresh_usuario (id_usuario),
    INDEX idx_refresh_familia (familia)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
