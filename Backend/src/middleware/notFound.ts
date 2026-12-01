import type { NextFunction, Request, Response } from 'express';

import { AppError } from '../shared/errors/AppError.js';

/** Runs after all routes: any request that reached here matched no endpoint. */
export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError('ROUTE_NOT_FOUND', `No route for ${req.method} ${req.path}`));
}
