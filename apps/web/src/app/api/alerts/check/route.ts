import sql from '@/app/api/utils/sql';
import { generateOHLCV } from '@/app/api/utils/ohlcv-generator';
import { computeAllIndicators } from '@/app/api/utils/indicators';

const GUEST_USER_ID = 'guest';

// ─── Rich Telegram message builder ──────────────────────────────────────────
function buildTelegramMessage(opts: {
  symbol: string;
  stockName: string;
  alertType: string;
  threshold: number;
  currentPrice: number;
  prevClose: number;
  currentRSI: number;
  volRatio: number;
}): string {
  const { symbol, stockName, alertType, threshold, currentPrice, prevClose, currentRSI, volRatio } =
    opts;

  const priceChange = currentPrice - prevClose;
  const pricePct = prevClose > 0 ? (priceChange / prevClose) * 100 : 0;
  const pctSign = pricePct >= 0 ? '+' : '';
  const priceEmoji = pricePct >= 0 ? '🟢' : '🔴';

  const typeEmoji: Record<string, string> = {
    price_above: '📈',
    price_below: '📉',
    rsi_above: '🔥',
    rsi_below: '❄️',
    volume_surge: '⚡',
  };
  const typeLabel: Record<string, string> = {
    price_above: 'Price crossed ABOVE',
    price_below: 'Price fell BELOW',
    rsi_above: 'RSI(14) rose ABOVE',
    rsi_below: 'RSI(14) fell BELOW',
    volume_surge: 'Volume SURGE',
  };

  const emoji = typeEmoji[alertType] ?? '🔔';
  const label = typeLabel[alertType] ?? alertType;

  const now = new Date();
  const istTime = now.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const isPrice = alertType === 'price_above' || alertType === 'price_below';
  const isRSI = alertType === 'rsi_above' || alertType === 'rsi_below';

  const conditionLine = isPrice
    ? `Threshold: ₹${threshold.toFixed(2)}`
    : isRSI
      ? `Threshold: RSI ${threshold}`
      : `Threshold: ${threshold}x avg volume`;

  const currentLine = isPrice
    ? `Current Price: ₹${currentPrice.toFixed(2)}`
    : isRSI
      ? `Current RSI(14): ${currentRSI.toFixed(1)}`
      : `Volume Ratio: ${volRatio.toFixed(2)}x avg`;

  return [
    `${emoji} *TradeScan Alert Triggered*`,
    ``,
    `*${symbol}* — ${stockName}`,
    `${priceEmoji} ₹${currentPrice.toFixed(2)}  (${pctSign}${pricePct.toFixed(2)}%)`,
    ``,
    `🎯 *${label}*`,
    `${conditionLine}`,
    `${currentLine}`,
    ``,
    `📊 RSI(14): ${currentRSI.toFixed(1)}   Vol: ${volRatio.toFixed(1)}x avg`,
    ``,
    `🕐 ${istTime} IST`,
    `━━━━━━━━━━━━━━━━━━`,
    `_TradeScan India · NSE/BSE_`,
  ].join('\n');
}

// ─── Core check logic (reusable by cron route) ───────────────────────────────
export async function runAlertCheck(userId?: string) {
  // Two distinct queries to avoid nesting sql template tags
  const activeAlerts = userId
    ? await sql`SELECT * FROM alerts WHERE user_id = ${userId} AND is_active = true AND triggered_at IS NULL`
    : await sql`SELECT * FROM alerts WHERE is_active = true AND triggered_at IS NULL`;

  const triggered: {
    alert_id: number;
    symbol: string;
    message: string;
    stockName: string;
    currentPrice: number;
    pricePct: number;
  }[] = [];

  for (const alert of activeAlerts) {
    const bars = generateOHLCV(alert.symbol as string, 35);
    const lastBar = bars[bars.length - 1];
    const prevBar = bars[bars.length - 2];
    const indicators = computeAllIndicators(bars);
    const lastIdx = bars.length - 1;

    const condition =
      typeof alert.condition === 'string'
        ? (JSON.parse(alert.condition) as { type: string; threshold: number })
        : (alert.condition as { type: string; threshold: number });

    const { type, threshold } = condition;
    const currentPrice = lastBar.close;
    const prevClose = prevBar?.close ?? currentPrice;
    const pricePct = prevClose > 0 ? ((currentPrice - prevClose) / prevClose) * 100 : 0;
    const currentRSI = (indicators.rsi14[lastIdx] as number | null) ?? 50;
    const avgVol20 = bars.slice(-20).reduce((s, b) => s + (b.volume ?? 0), 0) / 20;
    const volRatio = (lastBar.volume ?? 0) / (avgVol20 || 1);

    let shouldTrigger = false;
    let message = '';

    if (type === 'price_above' && currentPrice > threshold) {
      shouldTrigger = true;
      message = `${alert.symbol} ₹${currentPrice.toFixed(2)} crossed above ₹${threshold} (+${pricePct.toFixed(2)}%)`;
    } else if (type === 'price_below' && currentPrice < threshold) {
      shouldTrigger = true;
      message = `${alert.symbol} ₹${currentPrice.toFixed(2)} fell below ₹${threshold} (${pricePct.toFixed(2)}%)`;
    } else if (type === 'rsi_above' && currentRSI > threshold) {
      shouldTrigger = true;
      message = `${alert.symbol} RSI(14) ${currentRSI.toFixed(1)} — overbought above ${threshold}`;
    } else if (type === 'rsi_below' && currentRSI < threshold) {
      shouldTrigger = true;
      message = `${alert.symbol} RSI(14) ${currentRSI.toFixed(1)} — oversold below ${threshold}`;
    } else if (type === 'volume_surge' && volRatio >= threshold) {
      shouldTrigger = true;
      message = `${alert.symbol} volume surge ${volRatio.toFixed(1)}x avg (threshold ${threshold}x)`;
    }

    if (shouldTrigger) {
      await sql`UPDATE alerts SET triggered_at = NOW(), is_active = false WHERE id = ${alert.id}`;
      await sql`
        INSERT INTO alert_history (alert_id, symbol, message, price_at_trigger)
        VALUES (${alert.id}, ${alert.symbol}, ${message}, ${currentPrice})
      `;

      triggered.push({
        alert_id: alert.id as number,
        symbol: alert.symbol as string,
        message,
        stockName: alert.symbol as string,
        currentPrice,
        pricePct,
      });

      // Telegram notification
      const botToken = process.env.TELEGRAM_BOT_TOKEN;
      const chatId = process.env.TELEGRAM_CHAT_ID;
      if (botToken && chatId) {
        try {
          const telegramText = buildTelegramMessage({
            symbol: alert.symbol as string,
            stockName: alert.symbol as string,
            alertType: type,
            threshold,
            currentPrice,
            prevClose,
            currentRSI,
            volRatio,
          });
          await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: chatId,
              text: telegramText,
              parse_mode: 'Markdown',
            }),
          });
        } catch (telegramErr) {
          console.error('[alerts/check] Telegram error:', telegramErr);
        }
      }
    }
  }

  return { checked: activeAlerts.length, triggered: triggered.length, triggeredAlerts: triggered };
}

// ─── POST /api/alerts/check ──────────────────────────────────────────────────
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const userId = (body as Record<string, string>).user_id || GUEST_USER_ID;
    const result = await runAlertCheck(userId);
    return Response.json(result);
  } catch (error) {
    console.error('[POST /api/alerts/check]', error);
    return Response.json({ error: 'Failed to check alerts' }, { status: 500 });
  }
}
