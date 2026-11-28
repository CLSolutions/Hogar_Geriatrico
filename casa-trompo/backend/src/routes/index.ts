import { Router } from 'express';
import { env } from '../config/env';
import { authRouter } from './auth.routes';
import { healthRouter } from './health.routes';
import { testRouter } from './test.routes';

/** Todas las rutas de la API; se montan bajo /api en app.ts. */
export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);

if (env.NODE_ENV !== 'production') {
  apiRouter.use('/_test', testRouter);
}
