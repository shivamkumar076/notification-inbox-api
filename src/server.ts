import { buildApp } from './app';

const { app, service } = buildApp();

// Demo seed data so the API can be explored immediately (background-job stand-in).
if (process.env.SEED !== 'false') {
  for (const userId of ['alice', 'bob']) {
    for (let i = 1; i <= 25; i++) {
      service.createNotification({
        userId, kind: i % 2 ? 'job_succeeded' : 'file_uploaded',
        title: `Notification ${i} for ${userId}`, body: `Body ${i}`,
        resourceType: 'job', resourceId: `job-${i}`,
      });
    }
  }
}

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Notification API listening on http://localhost:${port}`));
