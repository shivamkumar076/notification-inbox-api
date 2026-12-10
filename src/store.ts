import { Notification } from './types';

/** Insertion-ordered in-memory store. `seq` breaks createdAt ties deterministically. */
export interface StoredNotification extends Notification { seq: number }

export class InMemoryNotificationStore {
  private rows: StoredNotification[] = [];
  private seq = 0;

  insert(n: Notification): StoredNotification {
    const row = { ...n, seq: ++this.seq };
    this.rows.push(row);
    return row;
  }
  /** Always scoped by userId: there is deliberately no unscoped read. */
  findByUser(userId: string): StoredNotification[] {
    return this.rows.filter(r => r.userId === userId);
  }
  findByIdForUser(id: string, userId: string): StoredNotification | undefined {
    return this.rows.find(r => r.id === id && r.userId === userId);
  }
  clear(): void { this.rows = []; this.seq = 0; }
}
