// ─── Technical Indicators Engine (Pure TypeScript) ─────────────────────────
// All calculations are performed on OHLCV arrays.
// No external libraries — fully self-contained.

export interface OHLCV {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

// ── Helpers ────────────────────────────────────────────────────────────────
function nullArr(n: number): (number | null)[] {
  return Array.from({ length: n }, () => null);
}

// ── SMA ────────────────────────────────────────────────────────────────────
export function sma(data: number[], period: number): (number | null)[] {
  const result: (number | null)[] = nullArr(data.length);
  for (let i = period - 1; i < data.length; i++) {
    const slice = data.slice(i - period + 1, i + 1);
    result[i] = slice.reduce((a, b) => a + b, 0) / period;
  }
  return result;
}

// ── EMA ────────────────────────────────────────────────────────────────────
export function ema(data: number[], period: number): (number | null)[] {
  const result: (number | null)[] = nullArr(data.length);
  const k = 2 / (period + 1);
  let first = true;
  let prev = 0;
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) continue;
    if (first) {
      const init = data.slice(0, period).reduce((a, b) => a + b, 0) / period;
      result[i] = init;
      prev = init;
      first = false;
    } else {
      const val = data[i] * k + prev * (1 - k);
      result[i] = val;
      prev = val;
    }
  }
  return result;
}

// ── DEMA ───────────────────────────────────────────────────────────────────
export function dema(data: number[], period: number): (number | null)[] {
  const e1 = ema(data, period);
  const e1Clean = e1.map((v, i) => v ?? data[i]);
  const e2 = ema(e1Clean, period);
  return e1.map((v, i) => (v !== null && e2[i] !== null ? 2 * v! - e2[i]! : null));
}

// ── WMA ────────────────────────────────────────────────────────────────────
export function wma(data: number[], period: number): (number | null)[] {
  const result: (number | null)[] = nullArr(data.length);
  const denom = (period * (period + 1)) / 2;
  for (let i = period - 1; i < data.length; i++) {
    let sum = 0;
    for (let j = 0; j < period; j++) sum += data[i - j] * (period - j);
    result[i] = sum / denom;
  }
  return result;
}

// ── RSI ────────────────────────────────────────────────────────────────────
export function rsi(data: number[], period = 14): (number | null)[] {
  const result: (number | null)[] = nullArr(data.length);
  if (data.length < period + 1) return result;
  let avgGain = 0,
    avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = data[i] - data[i - 1];
    if (diff >= 0) avgGain += diff;
    else avgLoss += Math.abs(diff);
  }
  avgGain /= period;
  avgLoss /= period;
  result[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < data.length; i++) {
    const diff = data[i] - data[i - 1];
    const gain = diff >= 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    result[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return result;
}

// ── ATR ────────────────────────────────────────────────────────────────────
export function atr(bars: OHLCV[], period = 14): (number | null)[] {
  const tr: number[] = [];
  for (let i = 0; i < bars.length; i++) {
    const { high, low, close } = bars[i];
    const prevClose = i > 0 ? bars[i - 1].close : close;
    tr.push(Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose)));
  }
  const result: (number | null)[] = nullArr(bars.length);
  let prev = tr.slice(0, period).reduce((a, b) => a + b, 0) / period;
  result[period - 1] = prev;
  for (let i = period; i < bars.length; i++) {
    prev = (prev * (period - 1) + tr[i]) / period;
    result[i] = prev;
  }
  return result;
}

// ── MACD ───────────────────────────────────────────────────────────────────
export function macd(
  data: number[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): {
  macd: (number | null)[];
  signal: (number | null)[];
  histogram: (number | null)[];
} {
  const fast = ema(data, fastPeriod);
  const slow = ema(data, slowPeriod);
  const macdLine: (number | null)[] = data.map((_, i) =>
    fast[i] !== null && slow[i] !== null ? fast[i]! - slow[i]! : null
  );
  const macdClean = macdLine.map((v, i) => v ?? (i > 0 ? 0 : 0));
  const signalLine = ema(macdClean, signalPeriod);
  const histogram: (number | null)[] = macdLine.map((v, i) =>
    v !== null && signalLine[i] !== null ? v - signalLine[i]! : null
  );
  return { macd: macdLine, signal: signalLine, histogram };
}

// ── Bollinger Bands ─────────────────────────────────────────────────────────
export function bollingerBands(
  data: number[],
  period = 20,
  mult = 2
): {
  upper: (number | null)[];
  middle: (number | null)[];
  lower: (number | null)[];
  bandwidth: (number | null)[];
} {
  const mid = sma(data, period);
  const upper: (number | null)[] = nullArr(data.length);
  const lower: (number | null)[] = nullArr(data.length);
  const bandwidth: (number | null)[] = nullArr(data.length);
  for (let i = period - 1; i < data.length; i++) {
    const slice = data.slice(i - period + 1, i + 1);
    const mean = mid[i]!;
    const stdDev = Math.sqrt(slice.reduce((s, v) => s + (v - mean) ** 2, 0) / period);
    upper[i] = mean + mult * stdDev;
    lower[i] = mean - mult * stdDev;
    bandwidth[i] = mean !== 0 ? ((upper[i]! - lower[i]!) / mean) * 100 : 0;
  }
  return { upper, middle: mid, lower, bandwidth };
}

// ── Stochastic Oscillator ──────────────────────────────────────────────────
export function stochastic(
  bars: OHLCV[],
  kPeriod = 14,
  dPeriod = 3
): {
  k: (number | null)[];
  d: (number | null)[];
} {
  const kArr: (number | null)[] = nullArr(bars.length);
  for (let i = kPeriod - 1; i < bars.length; i++) {
    const slice = bars.slice(i - kPeriod + 1, i + 1);
    const highHigh = Math.max(...slice.map((b) => b.high));
    const lowLow = Math.min(...slice.map((b) => b.low));
    kArr[i] = highHigh !== lowLow ? ((bars[i].close - lowLow) / (highHigh - lowLow)) * 100 : 50;
  }
  const kClean = kArr.map((v) => v ?? 50);
  const d = sma(kClean, dPeriod);
  return { k: kArr, d };
}

// ── Stochastic RSI ─────────────────────────────────────────────────────────
export function stochRSI(data: number[], rsiPeriod = 14, stochPeriod = 14): (number | null)[] {
  const rsiArr = rsi(data, rsiPeriod);
  const result: (number | null)[] = nullArr(data.length);
  for (let i = stochPeriod - 1; i < rsiArr.length; i++) {
    const slice = rsiArr.slice(i - stochPeriod + 1, i + 1).filter((v) => v !== null) as number[];
    if (slice.length < stochPeriod) continue;
    const maxRSI = Math.max(...slice);
    const minRSI = Math.min(...slice);
    result[i] = maxRSI !== minRSI ? ((rsiArr[i]! - minRSI) / (maxRSI - minRSI)) * 100 : 50;
  }
  return result;
}

// ── Williams %R ────────────────────────────────────────────────────────────
export function williamsR(bars: OHLCV[], period = 14): (number | null)[] {
  const result: (number | null)[] = nullArr(bars.length);
  for (let i = period - 1; i < bars.length; i++) {
    const slice = bars.slice(i - period + 1, i + 1);
    const hh = Math.max(...slice.map((b) => b.high));
    const ll = Math.min(...slice.map((b) => b.low));
    result[i] = hh !== ll ? ((hh - bars[i].close) / (hh - ll)) * -100 : -50;
  }
  return result;
}

// ── CCI ────────────────────────────────────────────────────────────────────
export function cci(bars: OHLCV[], period = 20): (number | null)[] {
  const tp = bars.map((b) => (b.high + b.low + b.close) / 3);
  const result: (number | null)[] = nullArr(bars.length);
  for (let i = period - 1; i < bars.length; i++) {
    const slice = tp.slice(i - period + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const md = slice.reduce((a, b) => a + Math.abs(b - mean), 0) / period;
    result[i] = md !== 0 ? (tp[i] - mean) / (0.015 * md) : 0;
  }
  return result;
}

// ── ROC ────────────────────────────────────────────────────────────────────
export function roc(data: number[], period = 12): (number | null)[] {
  const result: (number | null)[] = nullArr(data.length);
  for (let i = period; i < data.length; i++) {
    result[i] =
      data[i - period] !== 0 ? ((data[i] - data[i - period]) / data[i - period]) * 100 : 0;
  }
  return result;
}

// ── OBV ────────────────────────────────────────────────────────────────────
export function obv(bars: OHLCV[]): number[] {
  const result: number[] = [0];
  for (let i = 1; i < bars.length; i++) {
    const prev = result[i - 1];
    if (bars[i].close > bars[i - 1].close) result.push(prev + bars[i].volume);
    else if (bars[i].close < bars[i - 1].close) result.push(prev - bars[i].volume);
    else result.push(prev);
  }
  return result;
}

// ── VWAP ───────────────────────────────────────────────────────────────────
export function vwap(bars: OHLCV[]): number[] {
  let cumTPV = 0,
    cumVol = 0;
  return bars.map((b) => {
    const tp = (b.high + b.low + b.close) / 3;
    cumTPV += tp * b.volume;
    cumVol += b.volume;
    return cumVol !== 0 ? cumTPV / cumVol : tp;
  });
}

// ── MFI ────────────────────────────────────────────────────────────────────
export function mfi(bars: OHLCV[], period = 14): (number | null)[] {
  const tp = bars.map((b) => (b.high + b.low + b.close) / 3);
  const mfArr = bars.map((b, i) => ({
    pos: tp[i] > (i > 0 ? tp[i - 1] : tp[i]),
    val: tp[i] * b.volume,
  }));
  const result: (number | null)[] = nullArr(bars.length);
  for (let i = period; i < bars.length; i++) {
    const slice = mfArr.slice(i - period + 1, i + 1);
    const posFlow = slice.filter((m) => m.pos).reduce((a, m) => a + m.val, 0);
    const negFlow = slice.filter((m) => !m.pos).reduce((a, m) => a + m.val, 0);
    result[i] = negFlow === 0 ? 100 : 100 - 100 / (1 + posFlow / negFlow);
  }
  return result;
}

// ── Supertrend ─────────────────────────────────────────────────────────────
export function supertrend(
  bars: OHLCV[],
  period = 10,
  multiplier = 3
): {
  supertrend: (number | null)[];
  direction: (number | null)[];
} {
  const atrArr = atr(bars, period);
  const st: (number | null)[] = nullArr(bars.length);
  const dir: (number | null)[] = nullArr(bars.length);
  let prevST = 0,
    prevDir = 1;

  for (let i = period; i < bars.length; i++) {
    const { high, low, close } = bars[i];
    const hl2 = (high + low) / 2;
    const atrVal = atrArr[i]!;
    const upperBasic = hl2 + multiplier * atrVal;
    const lowerBasic = hl2 - multiplier * atrVal;

    const prevClose = bars[i - 1].close;
    const prevUpper = st[i - 1] !== null && prevDir === -1 ? st[i - 1]! : upperBasic;
    const prevLower = st[i - 1] !== null && prevDir === 1 ? st[i - 1]! : lowerBasic;

    const finalUpper = upperBasic < prevUpper || prevClose > prevUpper ? upperBasic : prevUpper;
    const finalLower = lowerBasic > prevLower || prevClose < prevLower ? lowerBasic : prevLower;

    let newDir = prevDir;
    if (prevDir === -1 && close > finalUpper) newDir = 1;
    else if (prevDir === 1 && close < finalLower) newDir = -1;

    st[i] = newDir === 1 ? finalLower : finalUpper;
    dir[i] = newDir;
    prevST = st[i]!;
    prevDir = newDir;
  }
  return { supertrend: st, direction: dir };
}

// ── Parabolic SAR ─────────────────────────────────────────────────────────
export function parabolicSAR(
  bars: OHLCV[],
  initAF = 0.02,
  maxAF = 0.2
): {
  sar: (number | null)[];
  bull: boolean[];
} {
  const sar: (number | null)[] = nullArr(bars.length);
  const bull: boolean[] = Array.from({ length: bars.length }, () => true);
  if (bars.length < 2) return { sar, bull };

  let isBull = true;
  let af = initAF;
  let ep = bars[0].high;
  let sarVal = bars[0].low;

  for (let i = 1; i < bars.length; i++) {
    sarVal = sarVal + af * (ep - sarVal);
    if (isBull) {
      if (bars[i].low < sarVal) {
        isBull = false;
        sarVal = ep;
        ep = bars[i].low;
        af = initAF;
      } else {
        if (bars[i].high > ep) {
          ep = bars[i].high;
          af = Math.min(af + initAF, maxAF);
        }
        sarVal = Math.min(sarVal, bars[i - 1].low, i >= 2 ? bars[i - 2].low : bars[i - 1].low);
      }
    } else {
      if (bars[i].high > sarVal) {
        isBull = true;
        sarVal = ep;
        ep = bars[i].high;
        af = initAF;
      } else {
        if (bars[i].low < ep) {
          ep = bars[i].low;
          af = Math.min(af + initAF, maxAF);
        }
        sarVal = Math.max(sarVal, bars[i - 1].high, i >= 2 ? bars[i - 2].high : bars[i - 1].high);
      }
    }
    sar[i] = sarVal;
    bull[i] = isBull;
  }
  return { sar, bull };
}

// ── ADX ────────────────────────────────────────────────────────────────────
export function adx(
  bars: OHLCV[],
  period = 14
): {
  adx: (number | null)[];
  diPlus: (number | null)[];
  diMinus: (number | null)[];
} {
  const adxArr: (number | null)[] = nullArr(bars.length);
  const diPlusArr: (number | null)[] = nullArr(bars.length);
  const diMinusArr: (number | null)[] = nullArr(bars.length);

  if (bars.length < period * 2) return { adx: adxArr, diPlus: diPlusArr, diMinus: diMinusArr };

  const trArr: number[] = [],
    dmPlus: number[] = [],
    dmMinus: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const { high, low } = bars[i];
    const prevH = bars[i - 1].high,
      prevL = bars[i - 1].low,
      prevC = bars[i - 1].close;
    trArr.push(Math.max(high - low, Math.abs(high - prevC), Math.abs(low - prevC)));
    const upMove = high - prevH,
      downMove = prevL - low;
    dmPlus.push(upMove > downMove && upMove > 0 ? upMove : 0);
    dmMinus.push(downMove > upMove && downMove > 0 ? downMove : 0);
  }

  let smoothTR = trArr.slice(0, period).reduce((a, b) => a + b, 0);
  let smoothDMP = dmPlus.slice(0, period).reduce((a, b) => a + b, 0);
  let smoothDMM = dmMinus.slice(0, period).reduce((a, b) => a + b, 0);
  const dxArr: number[] = [];

  for (let i = period; i < trArr.length; i++) {
    smoothTR = smoothTR - smoothTR / period + trArr[i];
    smoothDMP = smoothDMP - smoothDMP / period + dmPlus[i];
    smoothDMM = smoothDMM - smoothDMM / period + dmMinus[i];
    const diP = smoothTR !== 0 ? (smoothDMP / smoothTR) * 100 : 0;
    const diM = smoothTR !== 0 ? (smoothDMM / smoothTR) * 100 : 0;
    diPlusArr[i + 1] = diP;
    diMinusArr[i + 1] = diM;
    const dx = diP + diM !== 0 ? (Math.abs(diP - diM) / (diP + diM)) * 100 : 0;
    dxArr.push(dx);
    if (dxArr.length >= period) {
      adxArr[i + 1] = dxArr.slice(-period).reduce((a, b) => a + b, 0) / period;
    }
  }
  return { adx: adxArr, diPlus: diPlusArr, diMinus: diMinusArr };
}

// ── Ichimoku Cloud ─────────────────────────────────────────────────────────
export function ichimoku(
  bars: OHLCV[],
  tenkanPeriod = 9,
  kijunPeriod = 26,
  senkouBPeriod = 52
): {
  tenkan: (number | null)[];
  kijun: (number | null)[];
  senkouA: (number | null)[];
  senkouB: (number | null)[];
  chikou: (number | null)[];
} {
  const mid = (period: number, i: number): number | null => {
    if (i < period - 1) return null;
    const sl = bars.slice(i - period + 1, i + 1);
    return (Math.max(...sl.map((b) => b.high)) + Math.min(...sl.map((b) => b.low))) / 2;
  };
  const tenkan = bars.map((_, i) => mid(tenkanPeriod, i));
  const kijun = bars.map((_, i) => mid(kijunPeriod, i));
  const senkouA: (number | null)[] = tenkan.map((t, i) =>
    t !== null && kijun[i] !== null ? (t + kijun[i]!) / 2 : null
  );
  const senkouB = bars.map((_, i) => mid(senkouBPeriod, i));
  const chikou: (number | null)[] = nullArr(bars.length);
  for (let i = 0; i < bars.length - kijunPeriod; i++) {
    chikou[i + kijunPeriod] = bars[i].close;
  }
  return { tenkan, kijun, senkouA, senkouB, chikou };
}

// ── Donchian Channels ──────────────────────────────────────────────────────
export function donchian(
  bars: OHLCV[],
  period = 20
): {
  upper: (number | null)[];
  lower: (number | null)[];
  middle: (number | null)[];
} {
  const upper: (number | null)[] = nullArr(bars.length);
  const lower: (number | null)[] = nullArr(bars.length);
  const middle: (number | null)[] = nullArr(bars.length);
  for (let i = period - 1; i < bars.length; i++) {
    const sl = bars.slice(i - period + 1, i + 1);
    const h = Math.max(...sl.map((b) => b.high));
    const l = Math.min(...sl.map((b) => b.low));
    upper[i] = h;
    lower[i] = l;
    middle[i] = (h + l) / 2;
  }
  return { upper, lower, middle };
}

// ── Pivot Points (Classic) ─────────────────────────────────────────────────
export function pivotPoints(
  high: number,
  low: number,
  close: number
): {
  pp: number;
  r1: number;
  r2: number;
  r3: number;
  s1: number;
  s2: number;
  s3: number;
} {
  const pp = (high + low + close) / 3;
  return {
    pp,
    r1: 2 * pp - low,
    r2: pp + (high - low),
    r3: high + 2 * (pp - low),
    s1: 2 * pp - high,
    s2: pp - (high - low),
    s3: low - 2 * (high - pp),
  };
}

// ── Volume moving average ──────────────────────────────────────────────────
export function volumeMA(bars: OHLCV[], period = 20): (number | null)[] {
  return sma(
    bars.map((b) => b.volume),
    period
  );
}

// ── Historical Volatility ──────────────────────────────────────────────────
export function historicalVolatility(data: number[], period = 20): (number | null)[] {
  const logReturns = data.map((v, i) => (i === 0 ? 0 : Math.log(v / data[i - 1])));
  const result: (number | null)[] = nullArr(data.length);
  for (let i = period; i < data.length; i++) {
    const slice = logReturns.slice(i - period + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / (period - 1);
    result[i] = Math.sqrt(variance * 252) * 100;
  }
  return result;
}

// ── Candlestick Pattern Detection ─────────────────────────────────────────
export interface PatternResult {
  bullishEngulfing: boolean;
  bearishEngulfing: boolean;
  doji: boolean;
  hammer: boolean;
  shootingStar: boolean;
  morningStarLike: boolean;
  eveningStarLike: boolean;
  threeWhiteSoldiers: boolean;
  threeBlackCrows: boolean;
}

export function detectPatterns(bars: OHLCV[]): PatternResult[] {
  return bars.map((b, i) => {
    const body = Math.abs(b.close - b.open);
    const range = b.high - b.low;
    const isBull = b.close > b.open;

    // Doji: body is < 10% of range
    const doji = range > 0 && body / range < 0.1;

    // Hammer: lower shadow > 2x body, small upper shadow, bullish bias
    const lowerShadow = (isBull ? b.open : b.close) - b.low;
    const upperShadow = b.high - (isBull ? b.close : b.open);
    const hammer = range > 0 && lowerShadow > 2 * body && upperShadow < body * 0.5;

    // Shooting Star: upper shadow > 2x body, small lower shadow, bearish bias
    const shootingStar = range > 0 && upperShadow > 2 * body && lowerShadow < body * 0.5;

    // Engulfing (requires previous candle)
    let bullishEngulfing = false,
      bearishEngulfing = false;
    if (i > 0) {
      const prev = bars[i - 1];
      const prevBull = prev.close > prev.open;
      bullishEngulfing = !prevBull && isBull && b.open < prev.close && b.close > prev.open;
      bearishEngulfing = prevBull && !isBull && b.open > prev.close && b.close < prev.open;
    }

    // Three candle patterns
    let morningStarLike = false,
      eveningStarLike = false;
    let threeWhiteSoldiers = false,
      threeBlackCrows = false;
    if (i >= 2) {
      const c1 = bars[i - 2],
        c2 = bars[i - 1];
      const b1Body = Math.abs(c1.close - c1.open);
      const b2Body = Math.abs(c2.close - c2.open);
      const b3Body = body;

      // Morning Star: big bear, small doji/star, big bull
      morningStarLike =
        c1.close < c1.open &&
        b1Body > 0.01 * c1.close &&
        b2Body < b1Body * 0.5 &&
        b.close > b.open &&
        b3Body > 0.01 * b.close &&
        b.close > (c1.open + c1.close) / 2;

      // Evening Star: big bull, small doji/star, big bear
      eveningStarLike =
        c1.close > c1.open &&
        b1Body > 0.01 * c1.close &&
        b2Body < b1Body * 0.5 &&
        b.close < b.open &&
        b3Body > 0.01 * b.close &&
        b.close < (c1.open + c1.close) / 2;

      // Three White Soldiers
      threeWhiteSoldiers =
        c1.close > c1.open &&
        c2.close > c2.open &&
        b.close > b.open &&
        c2.open > c1.open &&
        c2.open < c1.close &&
        b.open > c2.open &&
        b.open < c2.close &&
        c2.close > c1.close &&
        b.close > c2.close;

      // Three Black Crows
      threeBlackCrows =
        c1.close < c1.open &&
        c2.close < c2.open &&
        b.close < b.open &&
        c2.open < c1.open &&
        c2.open > c1.close &&
        b.open < c2.open &&
        b.open > c2.close &&
        c2.close < c1.close &&
        b.close < c2.close;
    }

    return {
      bullishEngulfing,
      bearishEngulfing,
      doji,
      hammer,
      shootingStar,
      morningStarLike,
      eveningStarLike,
      threeWhiteSoldiers,
      threeBlackCrows,
    };
  });
}

// ── Compute All Indicators at Once ─────────────────────────────────────────
export function computeAllIndicators(bars: OHLCV[]) {
  const closes = bars.map((b) => b.close);
  const volumes = bars.map((b) => b.volume);

  return {
    // Trend
    ema9: ema(closes, 9),
    ema20: ema(closes, 20),
    ema50: ema(closes, 50),
    ema100: ema(closes, 100),
    ema200: ema(closes, 200),
    sma20: sma(closes, 20),
    sma50: sma(closes, 50),
    sma200: sma(closes, 200),
    wma14: wma(closes, 14),
    dema20: dema(closes, 20),
    supertrend: supertrend(bars),
    parabolicSAR: parabolicSAR(bars),
    adx: adx(bars),
    ichimoku: ichimoku(bars),
    // Momentum
    rsi14: rsi(closes, 14),
    rsi9: rsi(closes, 9),
    macd: macd(closes),
    stochastic: stochastic(bars),
    stochRSI: stochRSI(closes),
    williamsR: williamsR(bars),
    cci: cci(bars),
    roc: roc(closes),
    // Volatility
    bollingerBands: bollingerBands(closes),
    atr14: atr(bars, 14),
    donchian: donchian(bars),
    historicalVolatility: historicalVolatility(closes),
    // Volume
    obv: obv(bars),
    vwap: vwap(bars),
    mfi: mfi(bars),
    volumeMA20: volumeMA(bars, 20),
    // Patterns
    patterns: detectPatterns(bars),
  };
}
