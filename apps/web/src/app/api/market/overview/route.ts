import {
  MOCK_INDICES,
  MOCK_GAINERS,
  MOCK_LOSERS,
  MOCK_MOST_ACTIVE,
  MOCK_SECTORS,
  MOCK_BREADTH,
  MOCK_VIX,
  MOCK_FII_DII,
  MOCK_UNIVERSE,
  getMarketStatus,
} from '@/app/api/utils/mock-data';

// Deterministic daily % change per stock — consistent within a calendar day
function seededPct(symbol: string): number {
  const today = new Date().toISOString().slice(0, 10);
  const str = symbol + today;
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(h, 33) ^ str.charCodeAt(i)) >>> 0;
  }
  const norm = (h % 1000) / 1000; // 0–1
  return parseFloat((norm * 8 - 4).toFixed(2)); // -4% to +4%
}

function buildHeatmap() {
  const sectorMap: Record<
    string,
    { symbol: string; name: string; change: number; weight: number }[]
  > = {};

  for (const stock of MOCK_UNIVERSE) {
    if (!sectorMap[stock.sector]) sectorMap[stock.sector] = [];
    const weight =
      stock.market_cap_category === 'Large Cap'
        ? 3
        : stock.market_cap_category === 'Mid Cap'
          ? 2
          : 1;
    sectorMap[stock.sector].push({
      symbol: stock.symbol,
      name: stock.name,
      change: seededPct(stock.symbol),
      weight,
    });
  }

  return Object.entries(sectorMap).map(([sector, stocks]) => {
    const sectorInfo = MOCK_SECTORS.find((s) => s.name === sector);
    const sectorChange = sectorInfo?.todayChange ?? seededPct('SECTOR_' + sector);
    return { sector, sectorChange, stocks };
  });
}

export async function GET() {
  try {
    const marketStatus = getMarketStatus();

    const overview = {
      indices: MOCK_INDICES,
      gainers: MOCK_GAINERS,
      losers: MOCK_LOSERS,
      mostActive: MOCK_MOST_ACTIVE,
      sectors: MOCK_SECTORS,
      breadth: MOCK_BREADTH,
      vix: MOCK_VIX,
      fiiDii: MOCK_FII_DII,
      heatmap: buildHeatmap(),
      marketStatus,
      lastUpdated: new Date().toISOString(),
      dataSource: 'mock',
    };

    return Response.json(overview, {
      headers: {
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
      },
    });
  } catch (error) {
    console.error('[market/overview] Error:', error);
    return Response.json({ error: 'Failed to fetch market overview' }, { status: 500 });
  }
}
