import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';

/**
 * Formato de error: { error: "mensaje legible", code: "CODIGO", details?: [...] }
 * `error` es un texto porque el frontend ya lo lee así (data.error en contacto.js).
 */
export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Recurso no encontrado', code: 'NOT_FOUND' });
};

export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Datos inválidos. Revisa los campos del formulario.',
      code: 'VALIDATION_ERROR',
      details: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message, code: err.code });
    return;
  }

  const e = err as { type?: string; code?: string } | null;

  // JSON mal formado en el cuerpo de la petición
  if (e?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido', code: 'BAD_JSON' });
    return;
  }
  if (e?.type === 'entity.too.large') {
    res.status(413).json({ error: 'La petición es demasiado grande', code: 'PAYLOAD_TOO_LARGE' });
    return;
  }

  // Violación de unicidad en MySQL (correo, documento, etc.)
  if (e?.code === 'ER_DUP_ENTRY') {
    res.status(409).json({ error: 'Ya existe un registro con esos datos', code: 'DUPLICATE' });
    return;
  }

  // Cualquier otro error: se registra en el servidor y NO se expone el detalle al cliente
  console.error('Error no controlado:', err);
  res.status(500).json({ error: 'Error interno del servidor', code: 'INTERNAL' });
};
