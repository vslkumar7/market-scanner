import {
  MOCK_GAINERS,
  MOCK_LOSERS,
  MOCK_MOST_ACTIVE,
  MOCK_UNIVERSE,
} from '@/app/api/utils/mock-data';

// Build a unified quote lookup table from mock data
const ALL_MOCK_STOCKS = [
  ...MOCK_GAINERS.map((s) => ({ ...s, type: 'gainer' })),
  ...MOCK_LOSERS.map((s) => ({ ...s, type: 'loser' })),
  ...MOCK_MOST_ACTIVE.map((s) => ({ ...s, type: 'active' })),
];

function getMockQuote(symbol: string) {
  const upper = symbol.toUpperCase();
  const found = ALL_MOCK_STOCKS.find((s) => s.symbol === upper);
  const meta = MOCK_UNIVERSE.find((s) => s.symbol === upper);

  if (found) {
    const price = 'price' in found ? found.price : 1000;
    const change = 'change' in found ? found.change : 0;
    const changePercent = 'changePercent' in found ? found.changePercent : 0;
    return {
      symbol: upper,
      name: found.name,
      price,
      change,
      changePercent,
      open: price * (1 - Math.random() * 0.02),
      high: price * (1 + Math.random() * 0.03),
      low: price * (1 - Math.random() * 0.03),
      prevClose: price - change,
      volume: 'volume' in found ? found.volume : 1000000,
      high52w: price * 1.35,
      low52w: price * 0.72,
      sector: 'sector' in found ? found.sector : (meta?.sector ?? 'Unknown'),
      exchange: meta?.exchange ?? 'NSE',
      marketCap: price * 1000000000,
      pe: 18 + Math.random() * 30,
      pb: 2 + Math.random() * 8,
      dividendYield: Math.random() * 3,
    };
  }

  // Return a generic placeholder if symbol not in mock
  const basePrice = 500 + Math.random() * 2000;
  const pctChange = (Math.random() - 0.5) * 6;
  const change = basePrice * (pctChange / 100);
  return {
    symbol: upper,
    name: upper,
    price: parseFloat(basePrice.toFixed(2)),
    change: parseFloat(change.toFixed(2)),
    changePercent: parseFloat(pctChange.toFixed(2)),
    open: parseFloat((basePrice * 0.99).toFixed(2)),
    high: parseFloat((basePrice * 1.02).toFixed(2)),
    low: parseFloat((basePrice * 0.98).toFixed(2)),
    prevClose: parseFloat((basePrice - change).toFixed(2)),
    volume: Math.floor(Math.random() * 5000000),
    high52w: parseFloat((basePrice * 1.4).toFixed(2)),
    low52w: parseFloat((basePrice * 0.68).toFixed(2)),
    sector: 'Unknown',
    exchange: 'NSE',
    marketCap: null,
    pe: null,
    pb: null,
    dividendYield: null,
  };
}

export async function GET(_request: Request, { params }: { params: Promise<{ symbol: string }> }) {
  try {
    const { symbol } = await params;
    if (!symbol) {
      return Response.json({ error: 'Symbol is required' }, { status: 400 });
    }
    const quote = getMockQuote(symbol);
    return Response.json({
      quote,
      lastUpdated: new Date().toISOString(),
      source: 'mock',
    });
  } catch (error) {
    console.error('[stocks/quote] Error:', error);
    return Response.json({ error: 'Failed to fetch quote' }, { status: 500 });
  }
}
