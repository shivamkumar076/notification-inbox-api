import { randomUUID } from 'crypto';
import { InMemoryNotificationStore, StoredNotification } from './store';
import { CreateNotificationInput, ListOptions, Notification, Page } from './types';
import { NotFoundError } from './errors';
import { parseListOptions, validateCreateInput } from './validation';

const toPublic = ({ seq, ...n }: StoredNotification): Notification => n;

export class NotificationService {
  constructor(private readonly store: InMemoryNotificationStore) {}

  /** Internal function for background jobs. NOT exposed over HTTP. Validates before saving. */
  createNotification(input: CreateNotificationInput): Notification {
    const valid = validateCreateInput(input);
    const row = this.store.insert({
      id: randomUUID(),
      ...valid,
      readAt: null,
      createdAt: new Date().toISOString(),
    });
    return toPublic(row);
  }

  list(userId: string, opts: ListOptions): Page<Notification> {
    const { page, limit, unreadOnly } = parseListOptions(opts);
    const rows = this.store
      .findByUser(userId)
      .filter(r => !unreadOnly || r.readAt === null)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.seq - a.seq));
    const total = rows.length;
    const start = (page - 1) * limit;
    return {
      data: rows.slice(start, start + limit).map(toPublic),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /** Same 404 whether the id is missing or owned by someone else. */
  getById(userId: string, id: string): Notification {
    const row = this.store.findByIdForUser(id, userId);
    if (!row) throw new NotFoundError();
    return toPublic(row);
  }

  markRead(userId: string, id: string): Notification {
    const row = this.store.findByIdForUser(id, userId);
    if (!row) throw new NotFoundError();
    if (row.readAt === null) row.readAt = new Date().toISOString(); // idempotent
    return toPublic(row);
  }

  markAllRead(userId: string): { updated: number } {
    const now = new Date().toISOString();
    let updated = 0;
    for (const row of this.store.findByUser(userId)) {
      if (row.readAt === null) { row.readAt = now; updated++; }
    }
    return { updated };
  }
}
