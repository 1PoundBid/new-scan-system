export class AppError extends Error {
  constructor(
    message: string,
    public code?: string,
    public statusCode?: number,
    public isOperational = true
  ) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 'VALIDATION_ERROR', 400);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 'NOT_FOUND', 404);
  }
}

export class DatabaseError extends AppError {
  constructor(message: string, originalError?: unknown) {
    super(message, 'DATABASE_ERROR', 500);
    if (originalError) {
      console.error('Database error details:', originalError);
    }
  }
}

export class NetworkError extends AppError {
  constructor(message: string) {
    super(message, 'NETWORK_ERROR', 503);
  }
}

export function handleError(error: unknown): string {
  if (error instanceof AppError) {
    return error.message;
  }

  if (error instanceof Error) {
    console.error('Unexpected error:', error);
    return error.message || 'An unexpected error occurred';
  }

  console.error('Unknown error:', error);
  return 'An unexpected error occurred. Please try again.';
}

export function isNetworkError(error: unknown): boolean {
  if (error instanceof NetworkError) return true;

  if (error instanceof Error) {
    return (
      error.message.includes('network') ||
      error.message.includes('fetch') ||
      error.message.includes('timeout') ||
      error.message.includes('connection')
    );
  }

  return false;
}

export async function withErrorHandling<T>(
  fn: () => Promise<T>,
  errorMessage = 'Operation failed'
): Promise<{ data: T | null; error: string | null }> {
  try {
    const data = await fn();
    return { data, error: null };
  } catch (err) {
    const message = handleError(err);
    console.error(errorMessage, err);
    return { data: null, error: message };
  }
}

export function logError(error: unknown, context?: string) {
  const timestamp = new Date().toISOString();
  const contextInfo = context ? `[${context}]` : '';

  console.error(`${timestamp} ${contextInfo}`, error);

  if (error instanceof Error) {
    console.error('Stack trace:', error.stack);
  }
}
