import { NextResponse } from 'next/server';
import { getPool } from '@/db';
import { ensureBucketExists, getStorageDriver } from '@/lib/server/storage';
import { getAiServiceUrl } from '@/lib/server/ai-client';

export async function GET() {
  try {
    const pool = getPool();
    await pool.query('SELECT 1');
    await ensureBucketExists();

    let aiServiceStatus: 'up' | 'down' = 'down';
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 1200);
      const aiRes = await fetch(`${getAiServiceUrl()}/health`, { signal: controller.signal });
      clearTimeout(t);
      if (aiRes.ok) aiServiceStatus = 'up';
    } catch {
      aiServiceStatus = 'down';
    }

    return NextResponse.json({
      ok: true,
      database: 'up',
      storage: getStorageDriver(),
      aiService: aiServiceStatus,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[Health Check Failed]', err);
    return NextResponse.json(
      { ok: false, error: 'Service dependency unavailable' },
      { status: 503 }
    );
  }
}
