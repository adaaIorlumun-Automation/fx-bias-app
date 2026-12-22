export interface TelegramResult {
  ok: boolean;
  status?: number;
  error?: string;
}

export async function sendTelegramMessage(text: string): Promise<TelegramResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    return {
      ok: false,
      error:
        'Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID environment variables.',
    };
  }

  const url = `https://api.telegram.org/bot${token}/sendMessage`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      return {
        ok: false,
        status: res.status,
        error: `Telegram API returned ${res.status}: ${body.slice(0, 500)}`,
      };
    }

    return { ok: true, status: res.status };
  } catch (err) {
    return {
      ok: false,
      error: `Telegram request failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
