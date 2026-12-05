/**
 * Application error with an HTTP status code.
 * Throw from services/controllers; the error middleware renders it as a
 * consistent JSON response: { success: false, message, errors? }.
 */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly status: number = 500,
    public readonly errors?: Array<{ field?: string; message: string }>,
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace?.(this, AppError);
  }
}
