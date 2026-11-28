import { app } from './app';
import { pool } from './config/db';
import { env } from './config/env';
import { ensureInitialAdmin } from './services/bootstrap.service';
import { ensureRefreshTokenTable, seedRoles } from './services/schema.service';

async function main(): Promise<void> {
  // Fail-Fast: si no hay conexión a MySQL, el servidor no arranca.
  await pool.query('SELECT 1');
  console.log(`✔ Conectado a MySQL (${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME})`);

  await ensureRefreshTokenTable();
  await seedRoles();
  await ensureInitialAdmin();

  const server = app.listen(env.PORT, () => {
    console.log(`🚀 API Casa Trompo escuchando en http://localhost:${env.PORT}`);
  });

  const shutdown = (signal: string): void => {
    console.log(`\n${signal} recibido. Cerrando servidor...`);
    server.close(() => {
      pool
        .end()
        .catch((err: unknown) => console.error('Error al cerrar el pool:', err))
        .finally(() => process.exit(0));
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err: unknown) => {
  console.error('❌ No se pudo iniciar el servidor:', err);
  process.exit(1);
});
