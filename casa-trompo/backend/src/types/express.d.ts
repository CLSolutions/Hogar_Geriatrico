import type { Role } from './roles';

declare global {
  namespace Express {
    interface Request {
      /** Lo rellena el middleware `authenticate` cuando el access token es válido. */
      user?: { id: number; role: Role };
    }
  }
}

export {};
