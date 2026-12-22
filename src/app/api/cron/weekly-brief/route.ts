import { NextResponse } from 'next/server';
import { sendWeeklyBrief } from '@/lib/notifications/briefs';
import { isAuthorizedCronRequest, unauthorizedResponse } from '@/lib/notifications/auth';
import { runSync } from '@/lib/data/sync';

async function handler(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return unauthorizedResponse();
  }

  // Refresh live macro data before composing the brief.
  await runSync();
  const result = await sendWeeklyBrief();
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 502 });
  }
  return NextResponse.json({ ok: true, status: result.status });
}

export const GET = handler;
export const POST = handler;
