import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db';
import { env } from '../config/env';
import { hashPassword } from '../utils/password';

interface CountRow extends RowDataPacket {
  total: number;
}
interface RoleRow extends RowDataPacket {
  id_rol: number;
}

/** Separa "Dirección General Casa Trompo" en nombre ("Dirección") y apellido ("General Casa Trompo"). */
function splitName(fullName: string): { nombre: string; apellido: string } {
  const parts = fullName.trim().split(/\s+/);
  const nombre = (parts.shift() ?? 'Administrador').slice(0, 30);
  const apellido = (parts.join(' ') || 'Administrador').slice(0, 30);
  return { nombre, apellido };
}

/**
 * Aprovisionamiento automático: si la tabla `usuario` está vacía, crea el ADMIN inicial
 * con los datos de ADMIN_* del .env. Los campos obligatorios de `usuario` que el .env no
 * cubre (documento, teléfono, departamento) quedan como valores provisionales que Dirección
 * debe corregir desde el módulo de usuarios.
 */
export async function ensureInitialAdmin(): Promise<void> {
  const [countRows] = await pool.execute<CountRow[]>('SELECT COUNT(*) AS total FROM usuario');
  if (Number(countRows[0]?.total ?? 0) > 0) return;

  const [roleRows] = await pool.execute<RoleRow[]>(
    "SELECT id_rol FROM rol WHERE nombre_rol = 'ADMIN' LIMIT 1",
  );
  const idRol = roleRows[0]?.id_rol;
  if (idRol === undefined) {
    throw new Error('No existe el rol ADMIN; no se puede crear el usuario inicial');
  }

  const { nombre, apellido } = splitName(env.ADMIN_FULL_NAME);
  const hash = await hashPassword(env.ADMIN_PASSWORD);

  await pool.execute<ResultSetHeader>(
    `INSERT INTO usuario
       (id_rol, nombre, apellido, tipo_doc, num_doc, telefono, departamento, ciudad, correo, contrasena_hash)
     VALUES (?, ?, ?, 'NIT', 'ADMIN-INICIAL', '0000000000', 'Boyacá', 'Sogamoso', ?, ?)`,
    [idRol, nombre, apellido, env.ADMIN_EMAIL, hash],
  );

  console.log(`✔ Usuario ADMIN inicial creado: ${env.ADMIN_EMAIL}`);
  console.log('  ⚠ Documento y teléfono son provisionales: actualízalos desde la gestión de usuarios.');
}
