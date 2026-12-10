import { NextFunction, Request, Response } from 'express';
import { AppError, UnauthorizedError } from './errors';

declare module 'express-serve-static-core' {
  interface Request { userId: string }
}

/** Simplified auth: trust the x-user-id header  */
export function requireUser(req: Request, _res: Response, next: NextFunction) {
  const raw = req.header('x-user-id');
  if (!raw || !raw.trim()) return next(new UnauthorizedError());
  req.userId = raw.trim();
  next();
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message, ...(err.details ? { details: err.details } : {}) });
  }
  if ((err as any)?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}
