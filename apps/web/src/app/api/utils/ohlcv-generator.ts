// ─── Realistic Mock OHLCV Generator for Indian Stocks ───────────────────────
// Generates 252 days of realistic daily OHLCV data per stock.

import type { OHLCV } from './indicators';

// Seed-based PRNG so same symbol always gives same data
function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0x100000000;
  };
}

function symbolSeed(symbol: string): number {
  return symbol.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
}

// Base price ranges for known NSE stocks (from realistic levels)
const BASE_PRICES: Record<string, number> = {
  RELIANCE: 2987,
  HDFCBANK: 1892,
  ICICIBANK: 1245,
  TCS: 3876,
  INFY: 1567,
  HINDUNILVR: 2345,
  BHARTIARTL: 1678,
  KOTAKBANK: 1867,
  SBIN: 789,
  BAJFINANCE: 7234,
  ASIANPAINT: 2890,
  HCLTECH: 1456,
  AXISBANK: 1123,
  MARUTI: 12890,
  TITAN: 3678,
  SUNPHARMA: 1678,
  LT: 3456,
  ULTRACEMCO: 10234,
  WIPRO: 567,
  NTPC: 378,
  TATAMOTORS: 945,
  BAJAJFINSV: 1890,
  TATASTEEL: 167,
  ONGC: 234,
  COALINDIA: 456,
  ITC: 456,
  POWERGRID: 334,
  DRREDDY: 5678,
  CIPLA: 1345,
  EICHERMOT: 4567,
  PIDILITIND: 2987,
  HAVELLS: 1789,
  DMART: 3789,
  TATAPOWER: 456,
  MUTHOOTFIN: 2134,
  IRCTC: 789,
  ZOMATO: 234,
  BPCL: 312,
  ADANIPORTS: 1234,
  GRASIM: 2678,
  HINDALCO: 678,
  APOLLOHOSP: 6789,
  DIVISLAB: 4567,
  HEROMOTOCO: 4321,
  ADANIENT: 3234,
};

export function generateOHLCV(symbol: string, days = 252): OHLCV[] {
  const rand = seededRandom(symbolSeed(symbol));
  const basePrice = BASE_PRICES[symbol] || 200 + rand() * 2000;
  const volatility = 0.015 + rand() * 0.015; // 1.5%–3% daily vol
  const trend = (rand() - 0.45) * 0.001; // slight random drift

  // Generate dates (trading days going back from today)
  const dates: string[] = [];
  const today = new Date();
  let cursor = new Date(today);
  while (dates.length < days) {
    cursor.setDate(cursor.getDate() - 1);
    const d = cursor.getDay();
    if (d !== 0 && d !== 6) {
      dates.unshift(cursor.toISOString().split('T')[0]);
    }
  }

  const bars: OHLCV[] = [];
  let price = basePrice * (0.75 + rand() * 0.5); // start from 75%–125% of base

  for (let i = 0; i < dates.length; i++) {
    // Daily return with mean-reversion
    const meanRev = ((basePrice - price) / basePrice) * 0.02;
    const ret = trend + meanRev + (rand() - 0.5) * 2 * volatility;
    price = Math.max(price * (1 + ret), 1);

    const gap = 0.005 + rand() * 0.005; // open gap
    const open = price * (1 + (rand() - 0.5) * gap);
    const high = Math.max(open, price) * (1 + rand() * 0.01 + 0.002);
    const low = Math.min(open, price) * (1 - rand() * 0.01 - 0.002);
    const close = price;

    // Volume: base + some spikes
    const avgVol = 1000000 + rand() * 9000000;
    const volMult = rand() < 0.05 ? 2 + rand() * 3 : 0.5 + rand() * 1.5;
    const volume = Math.round(avgVol * volMult);

    bars.push({
      date: dates[i],
      open: Math.round(open * 100) / 100,
      high: Math.round(high * 100) / 100,
      low: Math.round(low * 100) / 100,
      close: Math.round(close * 100) / 100,
      volume,
    });
  }

  return bars;
}

// Returns OHLCV for a given symbol + timeframe
export function getHistoricalData(
  symbol: string,
  timeframe: string = 'daily',
  limit = 252
): OHLCV[] {
  const days = timeframe === 'weekly' ? limit * 5 : timeframe === 'daily' ? limit : limit;
  const daily = generateOHLCV(symbol, days);

  if (timeframe === 'weekly') {
    // Aggregate daily bars into weekly
    const weekly: OHLCV[] = [];
    let i = 0;
    while (i < daily.length) {
      const weekBars = daily.slice(i, i + 5);
      if (weekBars.length === 0) break;
      weekly.push({
        date: weekBars[0].date,
        open: weekBars[0].open,
        high: Math.max(...weekBars.map((b) => b.high)),
        low: Math.min(...weekBars.map((b) => b.low)),
        close: weekBars[weekBars.length - 1].close,
        volume: weekBars.reduce((s, b) => s + b.volume, 0),
      });
      i += 5;
    }
    return weekly;
  }

  return daily;
}
