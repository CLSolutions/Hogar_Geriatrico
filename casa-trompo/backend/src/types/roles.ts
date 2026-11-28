/** Roles definidos en la matriz RBAC (docs/ARQUITECTURA.md). Se guardan en la tabla `rol`. */
export const ROLES = ['ADMIN', 'ENFERMERIA', 'INVENTARIO', 'FAMILIAR', 'RESIDENTE'] as const;

export type Role = (typeof ROLES)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** Descripciones que se siembran en la tabla `rol` (columna descripcion_rol, máx. 100). */
export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  ADMIN: 'Dirección: administración total del sistema',
  ENFERMERIA: 'Personal de enfermería: expedientes, bitácora clínica y admisiones',
  INVENTARIO: 'Responsable de inventario farmacéutico',
  FAMILIAR: 'Familiar con acceso a su residente vinculado',
  RESIDENTE: 'Residente con acceso a su propio registro',
};
