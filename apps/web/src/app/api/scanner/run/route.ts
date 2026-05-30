// ─── Scanner Engine — Run Scan API ───────────────────────────────────────────
import { MOCK_UNIVERSE } from '@/app/api/utils/mock-data';
import { generateOHLCV } from '@/app/api/utils/ohlcv-generator';
import { computeAllIndicators } from '@/app/api/utils/indicators';

export interface ScanResult {
  symbol: string;
  name: string;
  sector: string;
  exchange: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  rsi14: number | null;
  macdHistogram: number | null;
  ema50: number | null;
  ema200: number | null;
  ema20: number | null;
  bbUpper: number | null;
  bbLower: number | null;
  supertrend: number | null;
  supertrendDir: number | null;
  atr14: number | null;
  volumeMA20: number | null;
  high52w: number;
  low52w: number;
  vwap: number | null;
  matchedConditions: string[];
  signalStrength: number; // 0-100
}

function last<T>(arr: (T | null)[]): T | null {
  for (let i = arr.length - 1; i >= 0; i--) {
    if (arr[i] !== null) return arr[i];
  }
  return null;
}

function prev<T>(arr: (T | null)[]): T | null {
  for (let i = arr.length - 2; i >= 0; i--) {
    if (arr[i] !== null) return arr[i];
  }
  return null;
}

function runCondition(
  condition: string,
  indicators: ReturnType<typeof computeAllIndicators>,
  bars: ReturnType<typeof generateOHLCV>
): boolean {
  const n = bars.length - 1;
  const close = bars[n].close;
  const volume = bars[n].volume;
  const prevClose = bars[n - 1]?.close ?? close;

  const rsi14 = last(indicators.rsi14) ?? 50;
  const prevRsi = prev(indicators.rsi14) ?? 50;
  const macdLine = last(indicators.macd.macd) ?? 0;
  const signalLine = last(indicators.macd.signal) ?? 0;
  const prevMacd = prev(indicators.macd.macd) ?? 0;
  const prevSignal = prev(indicators.macd.signal) ?? 0;
  const ema9v = last(indicators.ema9) ?? close;
  const ema20v = last(indicators.ema20) ?? close;
  const ema50v = last(indicators.ema50) ?? close;
  const ema200v = last(indicators.ema200) ?? close;
  const prevEma9 = prev(indicators.ema9) ?? ema9v;
  const prevEma20 = prev(indicators.ema20) ?? ema20v;
  const prevEma50 = prev(indicators.ema50) ?? ema50v;
  const prevEma200 = prev(indicators.ema200) ?? ema200v;
  const bbUpper = last(indicators.bollingerBands.upper) ?? Infinity;
  const bbLower = last(indicators.bollingerBands.lower) ?? 0;
  const bbBW = last(indicators.bollingerBands.bandwidth) ?? 10;
  const bbBWArr = indicators.bollingerBands.bandwidth.filter((v) => v !== null) as number[];
  const bbBWMin = Math.min(...bbBWArr.slice(-20));
  const stDir = last(indicators.supertrend.direction) ?? 0;
  const prevStDir = prev(indicators.supertrend.direction) ?? 0;
  const volMA20 = last(indicators.volumeMA20) ?? volume;
  const obvArr = indicators.obv;
  const obvRising = obvArr.length >= 5 && obvArr[obvArr.length - 1] > obvArr[obvArr.length - 5];
  const vwapVal = indicators.vwap[n] ?? close;
  const stochK = last(indicators.stochastic.k) ?? 50;
  const stochD = last(indicators.stochastic.d) ?? 50;
  const pattern = indicators.patterns[n];

  // 52W metrics
  const closes = bars.map((b) => b.close);
  const high52w = Math.max(...closes);
  const low52w = Math.min(...closes);

  switch (condition) {
    case 'rsi_oversold':
      return rsi14 < 30;
    case 'rsi_overbought':
      return rsi14 > 70;
    case 'rsi_midcross_bull':
      return rsi14 > 50 && prevRsi < 50;
    case 'macd_bullish_cross':
      return macdLine > signalLine && prevMacd < prevSignal;
    case 'macd_bearish_cross':
      return macdLine < signalLine && prevMacd > prevSignal;
    case 'stoch_oversold_cross':
      return stochK > stochD && stochK < 20;
    case 'golden_cross':
      return ema50v > ema200v && prevEma50 < prevEma200;
    case 'death_cross':
      return ema50v < ema200v && prevEma50 > prevEma200;
    case 'ema9_21_cross_bull':
      return ema9v > ema20v && prevEma9 < prevEma20;
    case 'supertrend_buy':
      return stDir === 1 && prevStDir === -1;
    case 'supertrend_sell':
      return stDir === -1 && prevStDir === 1;
    case 'above_all_emas':
      return close > ema9v && close > ema20v && close > ema50v && close > ema200v;
    case 'near_200ema':
      return Math.abs(close - ema200v) / ema200v < 0.02;
    case 'price_above_vwap':
      return close > vwapVal;
    case 'bb_squeeze':
      return bbBW < bbBWMin * 1.1;
    case 'bb_upper_breakout':
      return close > bbUpper;
    case 'bb_lower_touch':
      return close < bbLower;
    case 'volume_surge_2x':
      return volume > volMA20 * 2;
    case 'volume_surge_3x':
      return volume > volMA20 * 3;
    case 'high_obv':
      return obvRising;
    case 'bullish_engulfing':
      return pattern?.bullishEngulfing === true;
    case 'bearish_engulfing':
      return pattern?.bearishEngulfing === true;
    case 'hammer':
      return pattern?.hammer === true;
    case 'morning_star':
      return pattern?.morningStarLike === true;
    case 'three_white_soldiers':
      return pattern?.threeWhiteSoldiers === true;
    case '52w_high_breakout':
      return close >= high52w * 0.99;
    case '52w_low':
      return close <= low52w * 1.03;
    default:
      return false;
  }
}

function computeSignalStrength(
  indicators: ReturnType<typeof computeAllIndicators>,
  bars: ReturnType<typeof generateOHLCV>
): number {
  let score = 50;
  const rsi14 = last(indicators.rsi14) ?? 50;
  const macdLine = last(indicators.macd.macd) ?? 0;
  const signalLine = last(indicators.macd.signal) ?? 0;
  const stDir = last(indicators.supertrend.direction) ?? 0;
  const close = bars[bars.length - 1].close;
  const ema50v = last(indicators.ema50) ?? close;
  const ema200v = last(indicators.ema200) ?? close;

  if (rsi14 > 50) score += 10;
  else score -= 10;
  if (rsi14 > 60) score += 5;
  else if (rsi14 < 40) score -= 5;
  if (macdLine > signalLine) score += 10;
  else score -= 10;
  if (stDir === 1) score += 15;
  else if (stDir === -1) score -= 15;
  if (close > ema50v) score += 8;
  if (close > ema200v) score += 7;

  return Math.max(0, Math.min(100, score));
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { templateId, exchange, sector, indexFilter, limit = 50 } = body;

    // Filter universe
    let universe = MOCK_UNIVERSE.filter((s) => s.is_active !== false);
    if (exchange && exchange !== 'ALL') universe = universe.filter((s) => s.exchange === exchange);
    if (sector && sector !== 'ALL') universe = universe.filter((s) => s.sector === sector);
    if (indexFilter === 'nifty50') universe = universe.filter((s) => s.is_nifty50);
    else if (indexFilter === 'nifty100') universe = universe.filter((s) => s.is_nifty100);
    else if (indexFilter === 'nifty200') universe = universe.filter((s) => s.is_nifty200);
    else if (indexFilter === 'nifty500') universe = universe.filter((s) => s.is_nifty500);
    else if (indexFilter === 'midcap') universe = universe.filter((s) => s.is_midcap);
    else if (indexFilter === 'smallcap') universe = universe.filter((s) => s.is_smallcap);

    const results: ScanResult[] = [];

    for (const stock of universe) {
      try {
        const bars = generateOHLCV(stock.symbol);
        const indicators = computeAllIndicators(bars);
        const n = bars.length - 1;
        const close = bars[n].close;
        const prevClose = bars[n - 1]?.close ?? close;
        const change = close - prevClose;
        const changePercent = (change / prevClose) * 100;

        let matched = false;
        const matchedConditions: string[] = [];

        if (templateId) {
          const conditionMet = runCondition(templateId, indicators, bars);
          if (conditionMet) {
            matched = true;
            matchedConditions.push(templateId);
          }
        } else {
          matched = true;
        }

        if (matched) {
          const closes = bars.map((b) => b.close);
          results.push({
            symbol: stock.symbol,
            name: stock.name,
            sector: stock.sector || 'Unknown',
            exchange: stock.exchange,
            price: close,
            change,
            changePercent,
            volume: bars[n].volume,
            rsi14: last(indicators.rsi14),
            macdHistogram: last(indicators.macd.histogram),
            ema20: last(indicators.ema20),
            ema50: last(indicators.ema50),
            ema200: last(indicators.ema200),
            bbUpper: last(indicators.bollingerBands.upper),
            bbLower: last(indicators.bollingerBands.lower),
            supertrend: last(indicators.supertrend.supertrend),
            supertrendDir: last(indicators.supertrend.direction),
            atr14: last(indicators.atr14),
            volumeMA20: last(indicators.volumeMA20),
            high52w: Math.max(...closes),
            low52w: Math.min(...closes),
            vwap: indicators.vwap[n] ?? null,
            matchedConditions,
            signalStrength: computeSignalStrength(indicators, bars),
          });
        }
      } catch {
        // Skip failed stocks silently
      }
    }

    // Sort by signal strength
    results.sort((a, b) => b.signalStrength - a.signalStrength);

    return Response.json({
      results: results.slice(0, limit),
      total: results.length,
      scannedCount: universe.length,
      templateId,
      executionTimeMs: 0,
    });
  } catch (err) {
    console.error('[scanner/run]', err);
    return Response.json({ error: 'Scanner failed' }, { status: 500 });
  }
}
