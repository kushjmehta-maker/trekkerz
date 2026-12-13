import { connection } from 'next/server';
import { createPublicClient } from '@/lib/supabase/public';

const HEADERS = { 'Cache-Control': 'no-store' };

/** For uptime monitors: 200 when the app can read from the database, 503 when it cannot. */
export async function GET() {
  await connection();
  const started = performance.now();
  let databaseOk = false;
  try {
    const { error } = await createPublicClient().from('treks').select('id').limit(1).abortSignal(AbortSignal.timeout(5000));
    databaseOk = !error;
    if (error) console.error('health check: database query failed', { code: error.code });
  } catch (error) {
    console.error('health check: database unreachable', { message: error instanceof Error ? error.message : String(error) });
  }
  const body = {
    status: databaseOk ? 'ok' : 'degraded',
    database: databaseOk ? 'ok' : 'unreachable',
    latencyMs: Math.round(performance.now() - started),
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local',
  };
  return Response.json(body, { status: databaseOk ? 200 : 503, headers: HEADERS });
}
