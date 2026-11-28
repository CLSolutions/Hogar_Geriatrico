import { z } from 'zod';

/**
 * Cuerpo de POST /api/auth/login.
 * No se exigen reglas de "fortaleza" a la contraseña al iniciar sesión, solo que exista;
 * el máximo evita que se envíen cadenas enormes para castigar el hashing.
 */
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Correo electrónico inválido').max(120),
  password: z.string().min(1, 'La contraseña es obligatoria').max(128),
});

export type LoginInput = z.infer<typeof loginSchema>;
