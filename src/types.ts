export interface Notification {
  id: string;
  userId: string;
  kind: string;
  title: string;
  body: string;
  resourceType?: string;
  resourceId?: string;
  readAt: string | null; // null => unread
  createdAt: string;     
}

export interface CreateNotificationInput {
  userId: string;
  kind: string;
  title: string;
  body: string;
  resourceType?: string;
  resourceId?: string;
}

export interface ListOptions {
  page?: unknown;
  limit?: unknown;
  unread?: unknown;
}

export interface Page<T> {
  data: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}
