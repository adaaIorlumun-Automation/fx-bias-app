import { NextResponse } from 'next/server';
import { runSync } from '@/lib/data/sync';

// Local-dev convenience endpoint: triggers a data sync without exposing
// CRON_SECRET to the browser. Server-side only usage.
export async function POST() {
  const result = await runSync();
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
