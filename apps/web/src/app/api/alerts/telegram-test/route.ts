/**
 * POST /api/alerts/telegram-test
 * Sends a test Telegram message to verify bot + chat ID are configured correctly.
 */
export async function POST() {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) {
    return Response.json(
      {
        ok: false,
        error: 'TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not configured',
        hint: 'Add both environment variables in your project settings',
      },
      { status: 400 }
    );
  }

  const now = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const text = [
    `✅ *TradeScan India — Test Message*`,
    ``,
    `Your Telegram bot is correctly configured\\!`,
    ``,
    `You will receive real\\-time alerts here whenever a price, RSI, or volume condition is triggered\\.`,
    ``,
    `🕐 Sent at: ${now} IST`,
    `━━━━━━━━━━━━━━━━━━`,
    `_TradeScan India · NSE/BSE_`,
  ].join('\n');

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'MarkdownV2',
      }),
    });

    const data = (await res.json()) as { ok: boolean; description?: string };

    if (!data.ok) {
      return Response.json(
        {
          ok: false,
          error: `Telegram API error: ${data.description ?? 'Unknown error'}`,
          hint: 'Double-check your TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID values',
        },
        { status: 400 }
      );
    }

    return Response.json({ ok: true, message: 'Test message sent successfully' });
  } catch (err) {
    console.error('[telegram-test]', err);
    return Response.json(
      { ok: false, error: 'Network error reaching Telegram API' },
      { status: 500 }
    );
  }
}
