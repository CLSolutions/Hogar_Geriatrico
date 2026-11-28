import type { RequestHandler } from 'express';
import type { z } from 'zod';

/** Valida (y limpia) req.body con un esquema Zod. Si falla, el error llega al manejador central (400). */
export function validateBody(schema: z.ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) return next(result.error);
    req.body = result.data;
    next();
  };
}
