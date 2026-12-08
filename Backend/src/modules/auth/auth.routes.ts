import { Router, type RequestHandler } from 'express';

import type { AuthController } from './auth.controller.js';

/** /api/v1/auth — contracts in Backend/AI/Features/auth.md. */
export function createAuthRouter(controller: AuthController, requireAuth: RequestHandler): Router {
  const router = Router();
  router.post('/register', controller.register);
  router.post('/login', controller.login);
  router.post('/google', controller.google);
  router.post('/logout', controller.logout);
  router.get('/me', requireAuth, controller.me);
  return router;
}
