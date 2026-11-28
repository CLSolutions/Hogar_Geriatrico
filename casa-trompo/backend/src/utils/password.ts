import argon2 from 'argon2';

/** Argon2id con los parámetros mínimos recomendados por OWASP (19 MiB, 2 iteraciones, 1 hilo). */
const ARGON_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, ARGON_OPTIONS);
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

/**
 * Hash falso, calculado una sola vez. Se verifica cuando el correo no existe para que
 * la respuesta tarde lo mismo y no se pueda descubrir qué correos están registrados.
 */
let dummyHash: Promise<string> | undefined;
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword('contrasena-falsa-para-igualar-tiempos');
  return dummyHash;
}
