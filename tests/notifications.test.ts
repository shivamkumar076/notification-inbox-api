import request from 'supertest';
import { buildApp } from '../src/app';
import { ValidationError } from '../src/errors';

const mk = (service: any, userId: string, title: string, extra = {}) =>
  service.createNotification({
     userId,
     kind: 'job_succeeded',
      title,
       body: 'b', ...extra 
      });

describe('Notification Inbox API', () => {
  let app: any, service: any;
  beforeEach(() => ({ app, service } = buildApp()));

  describe('GET /notifications', () => {
    it('returns only the current user\'s notifications, paginated, newest first', async () => {
      for (let i = 1; i <= 5; i++) mk(service, 'alice', `A${i}`);
      for (let i = 1; i <= 3; i++) mk(service, 'bob', `B${i}`);

      const p1 = await request(app).get('/notifications?page=1&limit=2').set('x-user-id', 'alice');
      expect(p1.status).toBe(200);
      expect(p1.body.data.map((n: any) => n.title)).toEqual(['A5', 'A4']);
      expect(p1.body.pagination).toEqual({ page: 1, limit: 2, total: 5, totalPages: 3 });

      const p3 = await request(app).get('/notifications?page=3&limit=2').set('x-user-id', 'alice');
      expect(p3.body.data.map((n: any) => n.title)).toEqual(['A1']);

      const all = await request(app).get('/notifications?limit=50').set('x-user-id', 'alice');
      expect(all.body.data.every((n: any) => n.userId === 'alice')).toBe(true);
      expect(all.body.data).toHaveLength(5);
    });

    it('caps limit at 50 and defaults to a bounded page size', async () => {
      for (let i = 0; i < 60; i++) mk(service, 'alice', `N${i}`);
      const big = await request(app).get('/notifications?limit=1000').set('x-user-id', 'alice');
      expect(big.body.pagination.limit).toBe(50);
      expect(big.body.data).toHaveLength(50);
      const def = await request(app).get('/notifications').set('x-user-id', 'alice');
      expect(def.body.data.length).toBeLessThanOrEqual(50);
    });

    it('rejects invalid pagination params with 400', async () => {
      for (const q of ['page=0', 'limit=abc', 'limit=-1', 'unread=maybe']) {
        const res = await request(app).get(`/notifications?${q}`).set('x-user-id', 'alice');
        expect(res.status).toBe(400);
      }
    });

    it('unread=true hides already-read rows', async () => {
      const n1 = mk(service, 'alice', 'one');
      mk(service, 'alice', 'two');
      await request(app).post(`/notifications/${n1.id}/read`).set('x-user-id', 'alice').expect(200);

      const res = await request(app).get('/notifications?unread=true').set('x-user-id', 'alice');
      expect(res.body.data.map((n: any) => n.title)).toEqual(['two']);
      expect(res.body.data.every((n: any) => n.readAt === null)).toBe(true);
    });

    it('returns 401 without x-user-id', async () => {
      await request(app).get('/notifications').expect(401);
    });
  });

  describe('POST /notifications/:id/read', () => {
    it('marks own notification as read', async () => {
      const n = mk(service, 'alice', 'x');
      const res = await request(app).post(`/notifications/${n.id}/read`).set('x-user-id', 'alice');
      expect(res.status).toBe(200);
      expect(res.body.readAt).not.toBeNull();
    });

    it('returns 404 when marking another user\'s notification, identical to a nonexistent id', async () => {
      const bobs = mk(service, 'bob', 'secret');
      const other = await request(app).post(`/notifications/${bobs.id}/read`).set('x-user-id', 'alice');
      const missing = await request(app).post('/notifications/does-not-exist/read').set('x-user-id', 'alice');
      expect(other.status).toBe(404);
      expect(missing.status).toBe(404);
      expect(other.body).toEqual(missing.body); // no information leak

      // Bob's notification is untouched
      expect(service.getById('bob', bobs.id).readAt).toBeNull();
    });
  });

  describe('POST /notifications/read-all', () => {
    it('does not change another user\'s unread count', async () => {
      for (let i = 0; i < 3; i++) mk(service, 'alice', `A${i}`);
      for (let i = 0; i < 4; i++) mk(service, 'bob', `B${i}`);

      const res = await request(app).post('/notifications/read-all').set('x-user-id', 'alice');
      expect(res.status).toBe(200);
      expect(res.body.updated).toBe(3);

      const a = await request(app).get('/notifications?unread=true').set('x-user-id', 'alice');
      const b = await request(app).get('/notifications?unread=true').set('x-user-id', 'bob');
      expect(a.body.pagination.total).toBe(0);
      expect(b.body.pagination.total).toBe(4);
    });
  });

  describe('GET /notifications/:id (bonus)', () => {
    it('returns own notification, 404 for another user\'s', async () => {
      const n = mk(service, 'bob', 'x');
      await request(app).get(`/notifications/${n.id}`).set('x-user-id', 'bob').expect(200);
      await request(app).get(`/notifications/${n.id}`).set('x-user-id', 'alice').expect(404);
    });
  });

  describe('createNotification (internal)', () => {
    it('creates a valid notification with readAt null', () => {
      const n = mk(service, 'alice', 'ok', { resourceType: 'job', resourceId: '1' });
      expect(n).toMatchObject({ userId: 'alice', readAt: null, resourceType: 'job', resourceId: '1' });
      expect(n.id).toBeDefined();
      expect(n.createdAt).toBeDefined();
    });

    it.each([
      ['null payload', null],
      ['missing userId', { kind: 'k', title: 't', body: 'b' }],
      ['missing kind', { userId: 'u', title: 't', body: 'b' }],
      ['empty title', { userId: 'u', kind: 'k', title: '', body: 'b' }],
      ['whitespace title', { userId: 'u', kind: 'k', title: '   ', body: 'b' }],
      ['missing body', { userId: 'u', kind: 'k', title: 't' }],
      ['non-string title', { userId: 'u', kind: 'k', title: 42, body: 'b' }],
      ['empty resourceId', { userId: 'u', kind: 'k', title: 't', body: 'b', resourceId: '' }],
    ])('rejects invalid payload: %s', (_name, payload) => {
      expect(() => service.createNotification(payload as any)).toThrow(ValidationError);
      expect(service.list('u', {}).pagination.total).toBe(0); // nothing saved
    });
  });

  it('exposes no public create endpoint', async () => {
    const res = await request(app).post('/notifications').set('x-user-id', 'alice')
      .send({ userId: 'bob', kind: 'k', title: 't', body: 'b' });
    expect(res.status).toBe(404);
    expect(service.list('bob', {}).pagination.total).toBe(0);
  });
});
