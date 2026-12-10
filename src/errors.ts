export class AppError extends Error {
  constructor(public readonly status: number, message: string, public readonly details?: string[]) {
    super(message);
  }
}
export class ValidationError extends AppError {
  constructor(details: string[]) { super(400, 'Validation failed', details); }
}
export class NotFoundError extends AppError {
  constructor() { super(404, 'Notification not found'); }
}
export class UnauthorizedError extends AppError {
  constructor() { super(401, 'Missing or invalid x-user-id header'); }
}
