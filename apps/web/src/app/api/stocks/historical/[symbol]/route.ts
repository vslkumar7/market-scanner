// ─── Historical OHLCV API ─────────────────────────────────────────────────────
import { getHistoricalData } from '@/app/api/utils/ohlcv-generator';
import { computeAllIndicators } from '@/app/api/utils/indicators';

export async function GET(_request: Request, { params }: { params: Promise<{ symbol: string }> }) {
  try {
    const { symbol } = await params;
    const url = new URL(_request.url);
    const timeframe = url.searchParams.get('timeframe') ?? 'daily';
    const withIndicators = url.searchParams.get('indicators') === 'true';
    const limitParam = url.searchParams.get('limit');
    const limit = limitParam ? parseInt(limitParam) : 252;

    const bars = getHistoricalData(symbol.toUpperCase(), timeframe, limit);

    if (withIndicators) {
      const indicators = computeAllIndicators(bars);
      return Response.json({
        symbol: symbol.toUpperCase(),
        timeframe,
        bars,
        indicators: {
          ema9: indicators.ema9,
          ema20: indicators.ema20,
          ema50: indicators.ema50,
          ema200: indicators.ema200,
          sma20: indicators.sma20,
          rsi14: indicators.rsi14,
          macd: indicators.macd,
          bollingerBands: indicators.bollingerBands,
          atr14: indicators.atr14,
          supertrend: indicators.supertrend,
          vwap: indicators.vwap,
          obv: indicators.obv,
          volumeMA20: indicators.volumeMA20,
        },
        dataSource: 'mock',
      });
    }

    return Response.json({ symbol: symbol.toUpperCase(), timeframe, bars, dataSource: 'mock' });
  } catch (err) {
    console.error('[historical]', err);
    return Response.json({ error: 'Failed to fetch historical data' }, { status: 500 });
  }
}
