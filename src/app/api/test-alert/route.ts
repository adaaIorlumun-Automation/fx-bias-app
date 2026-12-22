import { NextResponse } from 'next/server';
import { sendDailyBrief, sendWeeklyBrief } from '@/lib/notifications/briefs';
import type { TelegramResult } from '@/lib/notifications/telegram';

export async function POST(request: Request) {
  let type: unknown;
  try {
    const body = await request.json();
    type = body?.type;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (type !== 'daily' && type !== 'weekly') {
    return NextResponse.json(
      { ok: false, error: "Body must include type: 'daily' | 'weekly'." },
      { status: 400 },
    );
  }

  const result: TelegramResult =
    type === 'daily' ? await sendDailyBrief() : await sendWeeklyBrief();

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error ?? 'Telegram send failed.' },
      { status: 502 },
    );
  }
  return NextResponse.json({ ok: true, status: result.status });
}
