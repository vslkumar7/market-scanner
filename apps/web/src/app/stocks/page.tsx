'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Navigation from '@/components/navigation';
import { useRouter } from 'next/navigation';
import {
  Search,
  Filter,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  TrendingDown,
  BarChart2,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import { MOCK_UNIVERSE } from '@/app/api/utils/mock-data';
import { generateOHLCV } from '@/app/api/utils/ohlcv-generator';
import { rsi as calcRSI, ema as calcEMA } from '@/app/api/utils/indicators';

// ─── Types ────────────────────────────────────────────────────────────────────
interface StockRow {
  symbol: string;
  name: string;
  exchange: string;
  sector: string;
  industry: string;
  market_cap_category: string;
  is_nifty50: boolean;
  is_nifty100: boolean;
  is_nifty500: boolean;
  is_midcap: boolean;
  is_smallcap: boolean;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  high52w: number;
  low52w: number;
  rsi14: number | null;
  ema200: number | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmtPrice(v: number) {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v);
}
function fmtVol(v: number) {
  if (v >= 10000000) return `${(v / 10000000).toFixed(1)}Cr`;
  if (v >= 100000) return `${(v / 100000).toFixed(1)}L`;
  return `${(v / 1000).toFixed(0)}K`;
}
function pctColor(v: number) {
  return v > 0 ? 'text-green-600' : v < 0 ? 'text-red-600' : 'text-gray-500';
}
function fmtPct(v: number) {
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
}

// Pre-compute stock rows from mock data + OHLCV
function buildStockRows(): StockRow[] {
  return MOCK_UNIVERSE.map((s) => {
    const bars = generateOHLCV(s.symbol, 252);
    const closes = bars.map((b) => b.close);
    const n = bars.length - 1;
    const close = bars[n].close;
    const prevClose = bars[n - 1]?.close ?? close;
    const rsiArr = calcRSI(closes, 14);
    const ema200Arr = calcEMA(closes, 200);
    const lastRSI = [...rsiArr].reverse().find((v) => v !== null) ?? null;
    const lastEMA200 = [...ema200Arr].reverse().find((v) => v !== null) ?? null;
    return {
      symbol: s.symbol,
      name: s.name,
      exchange: s.exchange,
      sector: s.sector || 'Unknown',
      industry: s.industry || 'Unknown',
      market_cap_category: s.market_cap_category || 'Unknown',
      is_nifty50: s.is_nifty50,
      is_nifty100: s.is_nifty100,
      is_nifty500: s.is_nifty500,
      is_midcap: s.is_midcap,
      is_smallcap: s.is_smallcap,
      price: close,
      change: close - prevClose,
      changePercent: ((close - prevClose) / prevClose) * 100,
      volume: bars[n].volume,
      high52w: Math.max(...closes),
      low52w: Math.min(...closes),
      rsi14: lastRSI !== undefined ? lastRSI : null,
      ema200: lastEMA200 !== undefined ? lastEMA200 : null,
    };
  });
}

const ALL_SECTORS = Array.from(new Set(MOCK_UNIVERSE.map((s) => s.sector).filter(Boolean)));
const ALL_MKTCAP = ['Large Cap', 'Mid Cap', 'Small Cap'];

type SortKey = 'symbol' | 'price' | 'changePercent' | 'volume' | 'rsi14' | 'high52w';

export default function StocksPage() {
  const [search, setSearch] = useState('');
  const [sector, setSector] = useState('ALL');
  const [mktCap, setMktCap] = useState('ALL');
  const [index, setIndex] = useState('ALL');
  const [exchange, setExchange] = useState('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('symbol');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [showFilters, setShowFilters] = useState(false);
  const router = useRouter();

  // Build rows (client-side so it doesn't block SSR)
  const { data: rows = [], isLoading } = useQuery<StockRow[]>({
    queryKey: ['stock-rows'],
    queryFn: () => buildStockRows(),
    staleTime: 300000,
  });

  // Apply filters
  let filtered = rows.filter((r) => {
    if (
      search &&
      !r.symbol.toLowerCase().includes(search.toLowerCase()) &&
      !r.name.toLowerCase().includes(search.toLowerCase())
    )
      return false;
    if (sector !== 'ALL' && r.sector !== sector) return false;
    if (exchange !== 'ALL' && r.exchange !== exchange) return false;
    if (mktCap !== 'ALL' && r.market_cap_category !== mktCap) return false;
    if (index === 'nifty50' && !r.is_nifty50) return false;
    if (index === 'nifty100' && !r.is_nifty100) return false;
    if (index === 'nifty500' && !r.is_nifty500) return false;
    if (index === 'midcap' && !r.is_midcap) return false;
    if (index === 'smallcap' && !r.is_smallcap) return false;
    return true;
  });

  // Sort
  filtered = [...filtered].sort((a, b) => {
    const av = a[sortBy] ?? 0;
    const bv = b[sortBy] ?? 0;
    if (typeof av === 'string' && typeof bv === 'string') {
      return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
    }
    return sortDir === 'asc' ? Number(av) - Number(bv) : Number(bv) - Number(av);
  });

  function toggleSort(col: SortKey) {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
  }

  function SortIcon({ col }: { col: SortKey }) {
    if (sortBy !== col) return <ChevronDown size={10} className="text-gray-300" />;
    return sortDir === 'asc' ? (
      <ChevronUp size={10} className="text-blue-600" />
    ) : (
      <ChevronDown size={10} className="text-blue-600" />
    );
  }

  const gainers = filtered.filter((r) => r.changePercent > 0).length;
  const losers = filtered.filter((r) => r.changePercent < 0).length;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      <main className="max-w-[1600px] mx-auto px-4 md:px-6 py-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-xl font-semibold text-gray-900 tracking-tight flex items-center gap-2">
              <BarChart2 size={18} className="text-blue-600" /> Stock Universe
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              NSE &amp; BSE listed stocks with live technical indicators
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span>
              Showing <strong className="text-gray-900">{filtered.length}</strong> stocks
            </span>
            <span className="text-green-600 flex items-center gap-0.5">
              <TrendingUp size={11} /> {gainers} up
            </span>
            <span className="text-red-600 flex items-center gap-0.5">
              <TrendingDown size={11} /> {losers} down
            </span>
          </div>
        </div>

        {/* Search + Filters bar */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4 flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search symbol or name…"
              className="w-full pl-8 pr-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm border rounded-lg transition-colors ${showFilters ? 'bg-blue-50 border-blue-300 text-blue-700' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}
          >
            <Filter size={13} /> Filters
            <ChevronDown
              size={12}
              className={`transition-transform ${showFilters ? 'rotate-180' : ''}`}
            />
          </button>
          {showFilters && (
            <>
              {[
                {
                  label: 'Exchange',
                  value: exchange,
                  set: setExchange,
                  opts: ['ALL', 'NSE', 'BSE'],
                },
                {
                  label: 'Index',
                  value: index,
                  set: setIndex,
                  opts: ['ALL', 'nifty50', 'nifty100', 'nifty500', 'midcap', 'smallcap'],
                },
                { label: 'Mkt Cap', value: mktCap, set: setMktCap, opts: ['ALL', ...ALL_MKTCAP] },
              ].map(({ label, value, set, opts }) => (
                <div key={label} className="flex items-center gap-1.5">
                  <span className="text-xs text-gray-500">{label}:</span>
                  <select
                    value={value}
                    onChange={(e) => set(e.target.value)}
                    className="text-sm bg-gray-50 border border-gray-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    {opts.map((o) => (
                      <option key={o} value={o}>
                        {o === 'ALL' ? 'All' : o}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500">Sector:</span>
                <select
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  className="text-sm bg-gray-50 border border-gray-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[160px]"
                >
                  <option value="ALL">All Sectors</option>
                  {ALL_SECTORS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {/* Table header */}
          <div className="grid grid-cols-12 px-5 py-3 bg-gray-50 border-b border-gray-200">
            {[
              { label: 'Symbol', key: 'symbol' as SortKey, span: 3 },
              { label: 'Price (₹)', key: 'price' as SortKey, span: 2 },
              { label: 'Change%', key: 'changePercent' as SortKey, span: 2 },
              { label: 'Volume', key: 'volume' as SortKey, span: 2 },
              { label: 'RSI(14)', key: 'rsi14' as SortKey, span: 1 },
              { label: '52W Range', key: 'high52w' as SortKey, span: 2 },
            ].map(({ label, key, span }) => (
              <button
                key={label}
                onClick={() => toggleSort(key)}
                className={`col-span-${span} flex items-center gap-0.5 text-[11px] font-medium text-gray-500 uppercase tracking-wide hover:text-gray-700 ${key !== 'symbol' ? 'justify-end' : ''}`}
              >
                {label}
                <SortIcon col={key} />
              </button>
            ))}
          </div>

          {/* Loading */}
          {isLoading && (
            <div className="py-20 flex flex-col items-center gap-3">
              <RefreshCw
                size={20}
                className="text-blue-500"
                style={{ animation: 'spin 1s linear infinite' }}
              />
              <p className="text-sm text-gray-500">Computing indicators for all stocks…</p>
            </div>
          )}

          {/* Rows */}
          {!isLoading &&
            filtered.map((r, i) => {
              const pctOfRange =
                r.high52w !== r.low52w ? ((r.price - r.low52w) / (r.high52w - r.low52w)) * 100 : 50;
              return (
                <div
                  key={r.symbol}
                  className={`grid grid-cols-12 px-5 py-3 hover:bg-gray-50 transition-colors duration-100 cursor-pointer ${i < filtered.length - 1 ? 'border-b border-gray-50' : ''}`}
                  onClick={() => router.push(`/charts?symbol=${r.symbol}`)}
                >
                  <div className="col-span-3">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-6 h-6 rounded-md flex items-center justify-center text-[9px] font-bold ${r.changePercent >= 0 ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}
                      >
                        {r.symbol.slice(0, 2)}
                      </div>
                      <div>
                        <div className="flex items-center gap-1">
                          <span className="text-sm font-semibold text-gray-900">{r.symbol}</span>
                          {r.is_nifty50 && (
                            <span className="text-[8px] font-medium bg-blue-50 text-blue-600 rounded px-1">
                              N50
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-gray-400 truncate max-w-[180px]">
                          {r.name}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-1 mt-1">
                      <span className="text-[9px] text-gray-400 bg-gray-100 rounded px-1.5 py-0.5">
                        {r.sector}
                      </span>
                      <span className="text-[9px] text-gray-400 bg-gray-100 rounded px-1.5 py-0.5">
                        {r.market_cap_category}
                      </span>
                    </div>
                  </div>
                  <div className="col-span-2 text-right self-center">
                    <div className="text-sm font-semibold text-gray-900">₹{fmtPrice(r.price)}</div>
                    <div className={`text-[10px] ${pctColor(r.change)}`}>
                      {r.change >= 0 ? '+' : ''}
                      {fmtPrice(Math.abs(r.change))}
                    </div>
                  </div>
                  <div className="col-span-2 text-right self-center">
                    <span className={`text-sm font-semibold ${pctColor(r.changePercent)}`}>
                      {fmtPct(r.changePercent)}
                    </span>
                  </div>
                  <div className="col-span-2 text-right self-center">
                    <div className="text-xs font-medium text-gray-700">{fmtVol(r.volume)}</div>
                  </div>
                  <div className="col-span-1 text-right self-center">
                    {r.rsi14 !== null ? (
                      <span
                        className={`text-xs font-semibold ${r.rsi14 < 30 ? 'text-green-600' : r.rsi14 > 70 ? 'text-red-600' : 'text-gray-600'}`}
                      >
                        {r.rsi14.toFixed(1)}
                      </span>
                    ) : (
                      <span className="text-gray-300 text-xs">—</span>
                    )}
                  </div>
                  <div className="col-span-2 self-center px-2">
                    <div className="flex items-center justify-between text-[9px] text-gray-400 mb-1">
                      <span>{fmtPrice(r.low52w)}</span>
                      <span>{fmtPrice(r.high52w)}</span>
                    </div>
                    <div className="h-1 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${r.changePercent >= 0 ? 'bg-green-400' : 'bg-red-400'}`}
                        style={{ width: `${Math.max(2, Math.min(100, pctOfRange))}%` }}
                      />
                    </div>
                    <div className="text-[9px] text-gray-400 mt-0.5 text-center">
                      {pctOfRange.toFixed(0)}% of range
                    </div>
                  </div>
                </div>
              );
            })}

          {!isLoading && filtered.length === 0 && (
            <div className="py-16 flex flex-col items-center gap-3">
              <Search size={20} className="text-gray-300" />
              <p className="text-sm text-gray-500">No stocks match your filters.</p>
            </div>
          )}
        </div>

        {/* Click hint */}
        <p className="text-xs text-gray-400 mt-3 flex items-center gap-1">
          <ExternalLink size={10} /> Click any row to open the interactive chart for that stock.
        </p>
      </main>
      <style jsx global>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}
