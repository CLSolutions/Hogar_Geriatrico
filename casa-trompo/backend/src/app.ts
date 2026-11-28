import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { csrfGuard } from './middlewares/csrfGuard';
import { errorHandler, notFound } from './middlewares/errorHandler';
import { globalLimiter } from './middlewares/rateLimiters';
import { apiRouter } from './routes';

export const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(globalLimiter);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(csrfGuard);

app.use('/api', apiRouter);

// Siempre al final: rutas inexistentes y manejo centralizado de errores
app.use(notFound);
app.use(errorHandler);
