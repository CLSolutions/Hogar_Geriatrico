import { Router } from 'express';
import * as controller from '../controllers/auth.controller';
import { authenticate } from '../middlewares/authenticate';
import { loginLimiter } from '../middlewares/rateLimiters';
import { validateBody } from '../middlewares/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { loginSchema } from '../validators/auth.validator';

export const authRouter = Router();

authRouter.post('/login', loginLimiter, validateBody(loginSchema), asyncHandler(controller.login));
authRouter.post('/refresh', asyncHandler(controller.refresh));
authRouter.post('/logout', asyncHandler(controller.logout));
authRouter.get('/me', authenticate, asyncHandler(controller.me));
