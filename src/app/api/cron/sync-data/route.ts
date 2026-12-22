import { NextResponse } from 'next/server';
import { isAuthorizedCronRequest, unauthorizedResponse } from '@/lib/notifications/auth';
import { runSync } from '@/lib/data/sync';

async function handler(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return unauthorizedResponse();
  }

  const result = await runSync();
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}

export const GET = handler;
export const POST = handler;
