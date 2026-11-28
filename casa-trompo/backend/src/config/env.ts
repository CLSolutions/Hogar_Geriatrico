import 'dotenv/config';
import { z } from 'zod';

/**
 * Validación Fail-Fast de variables de entorno.
 * Si falta o es inválida alguna variable, el proceso termina ANTES de abrir el puerto.
 */
const duracion = z
  .string()
  .regex(/^\d+[smhd]$/, 'Formato inválido. Ejemplos válidos: 15m, 1h, 7d');

const rawSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().url('Debe ser una URL, por ejemplo http://localhost:5500'),

  DB_HOST: z.string().min(1, 'DB_HOST es obligatoria'),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_USER: z.string().min(1, 'DB_USER es obligatoria'),
  DB_PASSWORD: z.string(),
  DB_NAME: z.string().min(1, 'DB_NAME es obligatoria'),
  DB_CONNECTION_LIMIT: z.coerce.number().int().min(1).max(100).default(10),

  JWT_ACCESS_SECRET: z.string().min(64, 'Debe tener al menos 64 caracteres'),
  JWT_REFRESH_SECRET: z.string().min(64, 'Debe tener al menos 64 caracteres'),
  JWT_ACCESS_EXPIRES_IN: duracion.default('15m'),
  JWT_REFRESH_EXPIRES_IN: duracion.default('7d'),
  COOKIE_SECURE: z.enum(['true', 'false']).default('false'),

  ADMIN_FULL_NAME: z.string().trim().min(1, 'ADMIN_FULL_NAME es obligatoria'),
  ADMIN_EMAIL: z.string().trim().toLowerCase().email('ADMIN_EMAIL debe ser un correo válido'),
  ADMIN_PASSWORD: z.string().min(12, 'Debe tener al menos 12 caracteres'),
});

const schema = rawSchema.superRefine((e, ctx) => {
  if (e.JWT_ACCESS_SECRET === e.JWT_REFRESH_SECRET) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['JWT_REFRESH_SECRET'],
      message: 'Debe ser distinto de JWT_ACCESS_SECRET',
    });
  }
  for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const) {
    if (e[key].startsWith('reemplazar_por')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [key],
        message: 'Todavía tiene el valor de la plantilla. Genera un secreto real.',
      });
    }
  }
  if (e.NODE_ENV === 'production' && e.COOKIE_SECURE !== 'true') {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['COOKIE_SECURE'],
      message: 'En producción debe ser "true"',
    });
  }
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('\n❌ Variables de entorno inválidas. El servidor no arrancará:\n');
  for (const issue of parsed.error.issues) {
    console.error(`   - ${issue.path.join('.') || '(general)'}: ${issue.message}`);
  }
  console.error('\nRevisa tu archivo backend/.env (usa .env.example como plantilla).\n');
  process.exit(1);
}

const data = parsed.data;

export const env = {
  ...data,
  // Se normaliza para que coincida con la cabecera Origin del navegador (sin "/" final)
  CORS_ORIGIN: new URL(data.CORS_ORIGIN).origin,
  COOKIE_SECURE: data.COOKIE_SECURE === 'true',
};
