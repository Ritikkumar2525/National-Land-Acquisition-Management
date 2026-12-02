import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { ApiError } from './auth';

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.status }
    );
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: 'Validation failed.',
        code: 'VALIDATION_ERROR',
        details: err.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  console.error('[API Error]', err);
  return NextResponse.json(
    { error: 'Internal server error.', code: 'INTERNAL_ERROR' },
    { status: 500 }
  );
}
