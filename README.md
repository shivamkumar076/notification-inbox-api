# Notification Inbox API

A small standalone REST service (Node.js + TypeScript + Express) that manages an in-app notification inbox. Users can list their notifications (paginated, filterable by unread), mark one as read, and mark all as read. **A user can never see or modify another user's notifications.**

## Objectives
- Clean REST API with thin controllers and logic in a service layer
- Strict user-scoped data access (404 that does not leak existence)
- Input validation on both HTTP query params and the internal `createNotification` function
- Mandatory, capped pagination
- Meaningful automated tests

## Architecture
```
Request (x-user-id) -> requireUser middleware -> Routes (thin) -> NotificationService -> InMemoryNotificationStore -> Response
                                                                   (validation + access control)
```
| File | Responsibility |
|---|---|
| `src/middleware.ts` | Reads `x-user-id` into `req.userId` (401 if missing); central error handler |
| `src/notification.routes.ts` | HTTP only: parse request, call service, send JSON |
| `src/notification.service.ts` | Business logic: create, list, get, mark read, mark all read |
| `src/validation.ts` | Payload and query validation |
| `src/store.ts` | In-memory storage; every read method is user-scoped |
| `src/errors.ts` | `ValidationError` (400), `NotFoundError` (404), `UnauthorizedError` (401) |

`createNotification` is a service method only. There is **no HTTP route for creation** (verified by a test).

## Setup & run
```bash
npm install
npm run dev          # ts-node, http://localhost:3000 (seeds 25 notifications each for "alice" and "bob")
# or
npm run build && npm start
SEED=false npm run dev   # start empty
```
Try it: `./demo.sh` (with the server running) or
```bash
curl -H 'x-user-id: alice' 'localhost:3000/notifications?page=1&limit=5&unread=true'
```

## Run tests
```bash
npm test
```

## API
All `/notifications` routes require header `x-user-id: <id>`.

| Method & path | Description |
|---|---|
| `GET /notifications?page=&limit=&unread=true` | Paginated list, newest first. Response: `{ data: [...], pagination: { page, limit, total, totalPages } }` |
| `GET /notifications/:id` (bonus) | One notification; 404 if missing or not yours |
| `POST /notifications/:id/read` | Mark read; 404 if missing or not yours |
| `POST /notifications/read-all` | Marks caller's notifications read; returns `{ updated: n }` |

Errors are JSON: `{ "error": "...", "details": [...] }` with 400 / 401 / 404 / 500.

## How user-scoping is implemented
- The `x-user-id` header is turned into `req.userId` by middleware; routes always pass it to the service.
- The store exposes **only user-scoped queries** (`findByUser`, `findByIdForUser(id, userId)`); there is no way to fetch a row by id alone. Lookup by `(id AND userId)` means a foreign id and a nonexistent id take the exact same code path and return an identical 404 body, so existence is never leaked.
- `read-all` iterates only `findByUser(userId)`, so it cannot touch other users' rows.
- `userId` always comes from the header, never from a request body or query.

## How input validation is implemented
- `createNotification`: `userId`, `kind`, `title`, `body` must be non-empty (trimmed) strings with max lengths (kind 100, title 200, body 2000); `resourceType`/`resourceId` are optional but must be non-empty strings if present. Invalid payloads throw `ValidationError` **before** anything is stored. Only whitelisted fields are saved.
- Query params: `page`/`limit` must be positive integers (else 400); `limit` above 50 is **capped** to 50; `unread` must be `true` or `false`.

## Assumptions
1. `x-user-id` is trusted as-is; any non-empty value is a valid user. Missing header -> 401.
2. Default `page=1`, `limit=20`; `limit>50` is silently capped (not rejected), while malformed values return 400.
3. `unread=false` is accepted and behaves like no filter.
4. Marking an already-read notification is idempotent: returns 200 and keeps the original `readAt`.
5. Timestamps are ISO-8601 UTC strings. Ties in `createdAt` (same millisecond) are broken by insertion order so "newest first" is deterministic.
6. `read-all` on an empty/fully-read inbox returns 200 with `updated: 0`.
7. IDs are UUIDv4.
8. `resourceType`/`resourceId` are validated independently (not required together).

## Known limitations
- Data lives in memory and is lost on restart; not safe across multiple instances.
- `list` filters and sorts the user's rows on every call (O(n log n)); fine for a demo only.
- Header-based identity can be spoofed by anyone; no real auth.
- No rate limiting, structured logging, or API docs (bonus items not done), no Docker.
- Single-process, so concurrent-write races are not a concern here but would be with a real DB.

## If this were going to production
1. Replace the header with real authentication (JWT/OIDC session); derive `userId` from the verified token only.
2. Use a real database (e.g. Postgres) with an index on `(user_id, created_at DESC)` and a partial index on unread rows; enforce scoping in every query (`WHERE id=$1 AND user_id=$2`), optionally with row-level security.
3. Switch to cursor (keyset) pagination for stable results while new notifications arrive.
4. Make `createNotification` consume from a queue/outbox with idempotency keys so job retries don't create duplicates.
5. Make read-all a single `UPDATE ... WHERE user_id=$1 AND read_at IS NULL`, possibly batched for huge inboxes.
6. Add rate limiting, request-size limits, and security headers (helmet).
7. Add structured logging with request IDs, metrics, and health/readiness probes.
8. Add OpenAPI docs, a Dockerfile, and CI (a starter GitHub Actions workflow is included).
9. Add retention/archival of old notifications and an unread-count endpoint for badges.
10. Add integration tests against the real DB and load tests on the list endpoint.
