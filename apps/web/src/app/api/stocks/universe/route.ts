import { MOCK_UNIVERSE } from '@/app/api/utils/mock-data';
import sql from '@/app/api/utils/sql';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const exchange = searchParams.get('exchange');
    const sector = searchParams.get('sector');
    const index = searchParams.get('index'); // nifty50 | nifty100 | nifty200 | nifty500 | midcap | smallcap
    const search = searchParams.get('search');
    const page = parseInt(searchParams.get('page') ?? '1');
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '100'), 500);

    // Try to get from DB first, fall back to mock
    let stocks;
    try {
      const rows = await sql`SELECT * FROM stocks_universe WHERE is_active = true LIMIT 10`;
      if (rows.length > 0) {
        // DB has data — apply filters
        stocks = rows;
      } else {
        stocks = MOCK_UNIVERSE;
      }
    } catch {
      stocks = MOCK_UNIVERSE;
    }

    // Apply filters
    let filtered = stocks as typeof MOCK_UNIVERSE;

    if (exchange) {
      filtered = filtered.filter((s) => s.exchange.toUpperCase() === exchange.toUpperCase());
    }
    if (sector) {
      filtered = filtered.filter((s) => s.sector?.toLowerCase().includes(sector.toLowerCase()));
    }
    if (index === 'nifty50') filtered = filtered.filter((s) => s.is_nifty50);
    if (index === 'nifty100') filtered = filtered.filter((s) => s.is_nifty100);
    if (index === 'nifty200') filtered = filtered.filter((s) => s.is_nifty200);
    if (index === 'nifty500') filtered = filtered.filter((s) => s.is_nifty500);
    if (index === 'midcap') filtered = filtered.filter((s) => s.is_midcap);
    if (index === 'smallcap') filtered = filtered.filter((s) => s.is_smallcap);
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
      );
    }

    const total = filtered.length;
    const offset = (page - 1) * limit;
    const paginated = filtered.slice(offset, offset + limit);

    return Response.json({
      stocks: paginated,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('[stocks/universe] Error:', error);
    return Response.json({ error: 'Failed to fetch stock universe' }, { status: 500 });
  }
}
