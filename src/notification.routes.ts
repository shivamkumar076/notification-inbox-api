import { Router } from 'express';
import { NotificationService } from './notification.service';

/** Thin HTTP layer: read request -> call service -> send response. */
export function notificationRoutes(service: NotificationService): Router {
  const r = Router();

  r.get('/', (req, res) => {
    res.json(service.list(req.userId, req.query));
  });

  // Declared before '/:id' routes so "read-all" is never treated as an id.
  r.post('/read-all', (req, res) => {
    res.json(service.markAllRead(req.userId));
  });

  r.get('/:id', (req, res) => {
    res.json(service.getById(req.userId, req.params.id));
  });

  r.post('/:id/read', (req, res) => {
    res.json(service.markRead(req.userId, req.params.id));
  });

  return r;
}
