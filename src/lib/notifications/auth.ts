import { NextResponse } from 'next/server';

export function isAuthorizedCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get('authorization') === `Bearer ${secret}`;
}

export function unauthorizedResponse() {
  return NextResponse.json(
    { ok: false, error: 'Unauthorized: missing or invalid CRON_SECRET bearer token.' },
    { status: 401 },
  );
}
