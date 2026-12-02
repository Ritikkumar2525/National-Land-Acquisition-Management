import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/server/auth';
import { handleApiError } from '@/lib/server/http';

export async function GET() {
  try {
    const auth = await getCurrentAuth();
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ user: auth.user });
  } catch (err) {
    return handleApiError(err);
  }
}
