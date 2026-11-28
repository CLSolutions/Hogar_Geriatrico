import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate';
import { requireRoles } from '../middlewares/requireRoles';

/**
 * RUTAS TEMPORALES SOLO PARA DEMOSTRAR 401/403 (criterio de aceptación del issue #5).
 * Solo se montan si NODE_ENV !== 'production'. Se pueden borrar cuando existan rutas reales protegidas.
 */
export const testRouter = Router();

testRouter.use(authenticate);

// Solo ADMIN: un ADMIN recibe 200, cualquier otro rol recibe 403.
testRouter.get('/solo-admin', requireRoles('ADMIN'), (req, res) => {
  res.json({ message: 'Acceso concedido: ADMIN', user: req.user });
});

// Solo ENFERMERIA/INVENTARIO: un ADMIN recibe 403 (prueba de rol no autorizado).
testRouter.get('/solo-enfermeria', requireRoles('ENFERMERIA', 'INVENTARIO'), (req, res) => {
  res.json({ message: 'Acceso concedido: ENFERMERIA/INVENTARIO', user: req.user });
});
