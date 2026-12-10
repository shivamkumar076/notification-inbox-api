import express from 'express';
import { InMemoryNotificationStore } from './store';
import { NotificationService } from './notification.service';
import { notificationRoutes } from './notification.routes';
import { errorHandler, requireUser } from './middleware';

export function buildApp(service = new NotificationService(new InMemoryNotificationStore())) {
  const app = express();
  app.use(express.json());
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/notifications', requireUser, notificationRoutes(service));
  app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));
  app.use(errorHandler);
  return { app, service };
}
