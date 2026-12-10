import { CreateNotificationInput } from './types';
import { ValidationError } from './errors';

const MAX = { kind: 100, title: 200, body: 2000, id: 200 };
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 50;

const isNonEmpty = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

export function validateCreateInput(input: unknown): CreateNotificationInput {
  const errors: string[] = [];
  if (typeof input !== 'object' || input === null) throw new ValidationError(['payload must be an object']);
  const i = input as Record<string, unknown>;

  for (const f of ['userId', 'kind', 'title', 'body'] as const) {
    if (!isNonEmpty(i[f])) errors.push(`${f} is required and must be a non-empty string`);
    else if (f !== 'userId' && i[f]!.toString().length > MAX[f as 'kind' | 'title' | 'body'])
      errors.push(`${f} must be at most ${MAX[f as 'kind' | 'title' | 'body']} characters`);
  }
  for (const f of ['resourceType', 'resourceId'] as const) {
    if (i[f] !== undefined && i[f] !== null && !isNonEmpty(i[f]))
      errors.push(`${f} must be a non-empty string when provided`);
  }
  if (errors.length) throw new ValidationError(errors);

  return {
    userId: (i.userId as string).trim(),
    kind: (i.kind as string).trim(),
    title: (i.title as string).trim(),
    body: (i.body as string).trim(),
    ...(i.resourceType ? { resourceType: (i.resourceType as string).trim() } : {}),
    ...(i.resourceId ? { resourceId: (i.resourceId as string).trim() } : {}),
  };
}

function parsePositiveInt(raw: unknown, name: string): number {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw) || Number(raw) < 1)
    throw new ValidationError([`${name} must be a positive integer`]);
  return Number(raw);
}

export function parseListOptions(q: { page?: unknown; limit?: unknown; unread?: unknown }) {
  const page = q.page === undefined ? 1 : parsePositiveInt(q.page, 'page');
  const requested = q.limit === undefined ? DEFAULT_LIMIT : parsePositiveInt(q.limit, 'limit');
  const limit = Math.min(requested, MAX_LIMIT); // cap, don't reject
  let unreadOnly = false;
  if (q.unread !== undefined) {
    if (q.unread === 'true') unreadOnly = true;
    else if (q.unread !== 'false') throw new ValidationError(['unread must be "true" or "false"']);
  }
  return { page, limit, unreadOnly };
}
