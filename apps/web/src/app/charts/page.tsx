'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import Navigation from '@/components/navigation';
import {
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import {
  Search,
  TrendingUp,
  TrendingDown,
  Activity,
  BarChart2,
  Settings,
  RefreshCw,
} from 'lucide-react';
import { MOCK_UNIVERSE } from '@/app/api/utils/mock-data';

// ─── Types ────────────────────────────────────────────────────────────────────
interface OHLCV {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
interface HistoricalResponse {
  symbol: string;
  timeframe: string;
  bars: OHLCV[];
  indicators: {
    ema9: (number | null)[];
    ema20: (number | null)[];
    ema50: (number | null)[];
    ema200: (number | null)[];
    rsi14: (number | null)[];
    macd: { macd: (number | null)[]; signal: (number | null)[]; histogram: (number | null)[] };
    bollingerBands: {
      upper: (number | null)[];
      middle: (number | null)[];
      lower: (number | null)[];
    };
    supertrend: { supertrend: (number | null)[]; direction: (number | null)[] };
    vwap: number[];
  };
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

const TIMEFRAMES = ['daily', 'weekly'] as const;
type TF = (typeof TIMEFRAMES)[number];

const INDICATOR_OPTIONS = [
  { key: 'ema9', label: 'EMA 9', color: '#F59E0B' },
  { key: 'ema20', label: 'EMA 20', color: '#8B5CF6' },
  { key: 'ema50', label: 'EMA 50', color: '#3B82F6' },
  { key: 'ema200', label: 'EMA 200', color: '#EF4444' },
  { key: 'bb', label: 'Bollinger Bands', color: '#10B981' },
  { key: 'vwap', label: 'VWAP', color: '#F97316' },
  { key: 'supertrend', label: 'Supertrend', color: '#EC4899' },
];

// ─── Custom Candlestick Bar ───────────────────────────────────────────────────
function CandlestickBar(props: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: OHLCV & {
    open_scaled: number;
    close_scaled: number;
    high_scaled: number;
    low_scaled: number;
  };
}) {
  const { x = 0, y = 0, width = 0, payload } = props;
  if (!payload) return null;
  const { open, high, low, close } = payload;
  const isBull = close >= open;
  const color = isBull ? '#22C55E' : '#EF4444';
  // We'll use a simpler rendering approach with the raw values
  return (
    <g>
      <rect
        x={x + width * 0.1}
        y={y}
        width={width * 0.8}
        height={Math.max(props.height ?? 1, 1)}
        fill={color}
        stroke={color}
        strokeWidth={0.5}
        opacity={0.9}
      />
    </g>
  );
}

// ─── OHLCV Tooltip ────────────────────────────────────────────────────────────
function OHLCVTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { payload: OHLCV & Record<string, number | null> }[];
  label?: string;
}) {
  if (!active || !payload || !payload[0]) return null;
  const d = payload[0].payload;
  const isBull = d.close >= d.open;
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-sm text-xs min-w-[160px]">
      <div className="font-semibold text-gray-900 mb-2">{label}</div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1">
        {[
          ['O', d.open],
          ['H', d.high],
          ['L', d.low],
          ['C', d.close],
        ].map(([lbl, val]) => (
          <div key={String(lbl)} className="flex items-center justify-between gap-2">
            <span className="text-gray-400">{lbl}</span>
            <span
              className={`font-medium ${lbl === 'C' ? (isBull ? 'text-green-600' : 'text-red-600') : 'text-gray-700'}`}
            >
              {fmtPrice(Number(val))}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between">
        <span className="text-gray-400">Vol</span>
        <span className="font-medium text-gray-700">{fmtVol(d.volume)}</span>
      </div>
    </div>
  );
}

// ─── RSI sub-chart tooltip ────────────────────────────────────────────────────
function RSITooltip({ active, payload }: { active?: boolean; payload?: { value: number }[] }) {
  if (!active || !payload || !payload[0]) return null;
  const v = payload[0].value;
  return (
    <div className="bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs shadow-sm">
      <span
        className={`font-semibold ${v < 30 ? 'text-green-600' : v > 70 ? 'text-red-600' : 'text-gray-700'}`}
      >
        RSI: {v?.toFixed(1)}
      </span>
    </div>
  );
}

// ─── MACD tooltip ─────────────────────────────────────────────────────────────
function MACDTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
}) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs shadow-sm">
      {payload.map((p) => (
        <div key={p.name} style={{ color: p.color }}>
          {p.name}: {p.value?.toFixed(3)}
        </div>
      ))}
    </div>
  );
}

// ─── Stock Search ─────────────────────────────────────────────────────────────
function StockSearch({ selected, onSelect }: { selected: string; onSelect: (s: string) => void }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const filtered = MOCK_UNIVERSE.filter(
    (s) =>
      !query ||
      s.symbol.toLowerCase().includes(query.toLowerCase()) ||
      s.name.toLowerCase().includes(query.toLowerCase())
  ).slice(0, 8);

  return (
    <div className="relative">
      <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 focus-within:ring-1 focus-within:ring-blue-500 focus-within:border-blue-400">
        <Search size={13} className="text-gray-400 shrink-0" />
        <input
          value={open ? query : selected}
          onFocus={() => {
            setOpen(true);
            setQuery('');
          }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search stock…"
          className="w-full text-sm bg-transparent focus:outline-none text-gray-900 placeholder-gray-400"
        />
      </div>
      {open && (
        <div className="absolute z-30 top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-md overflow-hidden">
          {filtered.map((s) => (
            <button
              key={s.symbol}
              onMouseDown={() => {
                onSelect(s.symbol);
                setQuery('');
                setOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2 hover:bg-gray-50 text-left"
            >
              <div>
                <div className="text-sm font-semibold text-gray-900">{s.symbol}</div>
                <div className="text-xs text-gray-400">{s.name}</div>
              </div>
              <span className="text-[10px] text-gray-400 bg-gray-100 rounded px-1.5 py-0.5">
                {s.exchange}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ChartsPage() {
  const [symbol, setSymbol] = useState('RELIANCE');
  const [timeframe, setTimeframe] = useState<TF>('daily');
  const [showRSI, setShowRSI] = useState(true);
  const [showMACD, setShowMACD] = useState(false);
  const [activeIndicators, setActiveIndicators] = useState<Set<string>>(
    new Set(['ema20', 'ema50', 'bb'])
  );
  const [showIndicatorMenu, setShowIndicatorMenu] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery<HistoricalResponse>({
    queryKey: ['historical', symbol, timeframe],
    queryFn: async () => {
      const r = await fetch(
        `/api/stocks/historical/${symbol}?timeframe=${timeframe}&indicators=true&limit=120`
      );
      if (!r.ok) throw new Error('Failed');
      return r.json();
    },
    staleTime: 60000,
  });

  function toggleIndicator(key: string) {
    setActiveIndicators((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  // Build chart dataset
  const chartData = useMemo(() => {
    if (!data) return [];
    return data.bars.map((bar, i) => ({
      ...bar,
      date: bar.date.slice(5), // MM-DD
      ema9: data.indicators.ema9[i],
      ema20: data.indicators.ema20[i],
      ema50: data.indicators.ema50[i],
      ema200: data.indicators.ema200[i],
      bbUpper: data.indicators.bollingerBands.upper[i],
      bbMiddle: data.indicators.bollingerBands.middle[i],
      bbLower: data.indicators.bollingerBands.lower[i],
      rsi14: data.indicators.rsi14[i],
      macdLine: data.indicators.macd.macd[i],
      macdSignal: data.indicators.macd.signal[i],
      macdHist: data.indicators.macd.histogram[i],
      vwap: data.indicators.vwap[i],
      stLine: data.indicators.supertrend.supertrend[i],
      stDir: data.indicators.supertrend.direction[i],
      // For bar coloring
      isBull: bar.close >= bar.open ? 1 : 0,
      bodyHigh: Math.max(bar.open, bar.close),
      bodyLow: Math.min(bar.open, bar.close),
      priceRange: [bar.low, bar.high] as [number, number],
      volColor: bar.close >= bar.open ? '#22C55E' : '#EF4444',
    }));
  }, [data]);

  const last = data ? data.bars[data.bars.length - 1] : null;
  const prevClose =
    data && data.bars.length >= 2 ? data.bars[data.bars.length - 2].close : (last?.close ?? 0);
  const change = last ? last.close - prevClose : 0;
  const changePct = prevClose !== 0 ? (change / prevClose) * 100 : 0;
  const lastRSI = data ? [...data.indicators.rsi14].reverse().find((v) => v !== null) : null;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      <main className="max-w-[1600px] mx-auto px-4 md:px-6 py-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h1 className="text-xl font-semibold text-gray-900 tracking-tight flex items-center gap-2">
            <TrendingUp size={18} className="text-blue-600" /> Interactive Charts
          </h1>
          <button
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 border border-gray-200 rounded-md hover:bg-white transition-colors"
          >
            <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>

        {/* Controls row */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="w-64">
            <StockSearch selected={symbol} onSelect={setSymbol} />
          </div>
          {/* Timeframe */}
          <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg p-0.5">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors capitalize ${
                  timeframe === tf ? 'bg-blue-600 text-white' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
          {/* Indicator picker */}
          <div className="relative">
            <button
              onClick={() => setShowIndicatorMenu(!showIndicatorMenu)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-gray-600 hover:border-gray-300 transition-colors"
            >
              <Settings size={12} /> Indicators ({activeIndicators.size})
            </button>
            {showIndicatorMenu && (
              <div className="absolute top-full left-0 mt-1 z-20 bg-white border border-gray-200 rounded-lg shadow-md p-2 min-w-[180px]">
                {INDICATOR_OPTIONS.map((ind) => (
                  <button
                    key={ind.key}
                    onClick={() => toggleIndicator(ind.key)}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-gray-50 text-left"
                  >
                    <span
                      className={`w-3 h-3 rounded-sm border ${activeIndicators.has(ind.key) ? 'border-blue-600 bg-blue-600' : 'border-gray-300'} flex items-center justify-center`}
                    >
                      {activeIndicators.has(ind.key) && (
                        <span className="text-white text-[8px]">✓</span>
                      )}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs text-gray-700">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ background: ind.color }}
                      />
                      {ind.label}
                    </span>
                  </button>
                ))}
                <div className="border-t border-gray-100 mt-1 pt-1">
                  {[
                    { label: 'RSI Panel', val: showRSI, set: setShowRSI },
                    { label: 'MACD Panel', val: showMACD, set: setShowMACD },
                  ].map(({ label, val, set }) => (
                    <button
                      key={label}
                      onClick={() => set(!val)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-gray-50 text-left"
                    >
                      <span
                        className={`w-3 h-3 rounded-sm border ${val ? 'border-blue-600 bg-blue-600' : 'border-gray-300'} flex items-center justify-center`}
                      >
                        {val && <span className="text-white text-[8px]">✓</span>}
                      </span>
                      <span className="text-xs text-gray-700">{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Price info bar */}
        {last && (
          <div className="bg-white rounded-xl border border-gray-200 px-5 py-3 mb-4 flex flex-wrap items-center gap-4">
            <div>
              <span className="text-xl font-semibold text-gray-900">₹{fmtPrice(last.close)}</span>
              <span
                className={`ml-2 text-sm font-medium ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}
              >
                {change >= 0 ? '▲' : '▼'} {fmtPrice(Math.abs(change))} ({changePct >= 0 ? '+' : ''}
                {changePct.toFixed(2)}%)
              </span>
            </div>
            <div className="flex items-center gap-4 text-sm text-gray-600">
              {[
                ['O', last.open],
                ['H', last.high],
                ['L', last.low],
              ].map(([l, v]) => (
                <span key={String(l)}>
                  <span className="text-gray-400 text-xs">{l}</span> {fmtPrice(Number(v))}
                </span>
              ))}
              <span>
                <span className="text-gray-400 text-xs">Vol</span> {fmtVol(last.volume)}
              </span>
              {lastRSI !== null && lastRSI !== undefined && (
                <span>
                  <span className="text-gray-400 text-xs">RSI</span>{' '}
                  <span
                    className={`font-semibold ${lastRSI < 30 ? 'text-green-600' : lastRSI > 70 ? 'text-red-600' : 'text-gray-700'}`}
                  >
                    {lastRSI.toFixed(1)}
                  </span>
                </span>
              )}
            </div>
          </div>
        )}

        {isError && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700 mb-4">
            Failed to load chart data. Please try again.
          </div>
        )}

        {isLoading && (
          <div className="bg-white rounded-xl border border-gray-200 h-96 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <RefreshCw size={20} className="animate-spin text-blue-500" />
              <p className="text-sm text-gray-500">Loading {symbol} chart…</p>
            </div>
          </div>
        )}

        {!isLoading && chartData.length > 0 && (
          <div className="space-y-3">
            {/* ── Main price chart ── */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-gray-900">
                  {symbol} — Price Chart ({timeframe})
                </span>
                <div className="flex items-center gap-2">
                  {INDICATOR_OPTIONS.filter((o) => activeIndicators.has(o.key)).map((o) => (
                    <span key={o.key} className="flex items-center gap-1 text-[10px] text-gray-500">
                      <span className="w-3 h-0.5 rounded" style={{ background: o.color }} />
                      {o.label}
                    </span>
                  ))}
                </div>
              </div>
              <ResponsiveContainer width="100%" height={360}>
                <ComposedChart
                  data={chartData}
                  margin={{ top: 5, right: 10, left: -10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: '#9CA3AF' }}
                    tickLine={false}
                    axisLine={false}
                    interval={Math.floor(chartData.length / 8)}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 10, fill: '#9CA3AF' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `₹${v.toLocaleString('en-IN')}`}
                    width={70}
                  />
                  <Tooltip content={<OHLCVTooltip />} />

                  {/* Bollinger Bands */}
                  {activeIndicators.has('bb') && (
                    <>
                      <Line
                        dataKey="bbUpper"
                        stroke="#10B981"
                        strokeWidth={1}
                        dot={false}
                        strokeDasharray="3 3"
                        name="BB Upper"
                      />
                      <Line
                        dataKey="bbMiddle"
                        stroke="#10B981"
                        strokeWidth={0.5}
                        dot={false}
                        strokeDasharray="2 4"
                        name="BB Mid"
                      />
                      <Line
                        dataKey="bbLower"
                        stroke="#10B981"
                        strokeWidth={1}
                        dot={false}
                        strokeDasharray="3 3"
                        name="BB Lower"
                      />
                    </>
                  )}

                  {/* EMAs */}
                  {activeIndicators.has('ema9') && (
                    <Line
                      dataKey="ema9"
                      stroke="#F59E0B"
                      strokeWidth={1.5}
                      dot={false}
                      name="EMA 9"
                    />
                  )}
                  {activeIndicators.has('ema20') && (
                    <Line
                      dataKey="ema20"
                      stroke="#8B5CF6"
                      strokeWidth={1.5}
                      dot={false}
                      name="EMA 20"
                    />
                  )}
                  {activeIndicators.has('ema50') && (
                    <Line
                      dataKey="ema50"
                      stroke="#3B82F6"
                      strokeWidth={2}
                      dot={false}
                      name="EMA 50"
                    />
                  )}
                  {activeIndicators.has('ema200') && (
                    <Line
                      dataKey="ema200"
                      stroke="#EF4444"
                      strokeWidth={2}
                      dot={false}
                      name="EMA 200"
                    />
                  )}
                  {activeIndicators.has('vwap') && (
                    <Line
                      dataKey="vwap"
                      stroke="#F97316"
                      strokeWidth={1.5}
                      dot={false}
                      strokeDasharray="4 2"
                      name="VWAP"
                    />
                  )}
                  {activeIndicators.has('supertrend') && (
                    <Line
                      dataKey="stLine"
                      stroke="#EC4899"
                      strokeWidth={1.5}
                      dot={false}
                      name="Supertrend"
                    />
                  )}

                  {/* Close price as main line */}
                  <Line dataKey="close" stroke="#1D4ED8" strokeWidth={2} dot={false} name="Price" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* ── Volume bar chart ── */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="text-xs font-semibold text-gray-600 mb-2 flex items-center gap-1.5">
                <BarChart2 size={12} /> Volume
              </div>
              <ResponsiveContainer width="100%" height={80}>
                <ComposedChart
                  data={chartData}
                  margin={{ top: 0, right: 10, left: -10, bottom: 0 }}
                >
                  <XAxis dataKey="date" hide />
                  <YAxis
                    tick={{ fontSize: 9, fill: '#9CA3AF' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={fmtVol}
                    width={50}
                  />
                  <Tooltip formatter={(v: number) => fmtVol(v)} labelFormatter={() => ''} />
                  <Bar dataKey="volume" name="Volume" fill="#93C5FD" radius={[1, 1, 0, 0]}>
                    {chartData.map((entry, i) => (
                      <rect key={i} fill={entry.isBull ? '#86EFAC' : '#FCA5A5'} />
                    ))}
                  </Bar>
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* ── RSI panel ── */}
            {showRSI && (
              <div className="bg-white rounded-xl border border-gray-200 p-4">
                <div className="text-xs font-semibold text-gray-600 mb-2 flex items-center gap-1.5">
                  <Activity size={12} /> RSI (14)
                </div>
                <ResponsiveContainer width="100%" height={100}>
                  <ComposedChart
                    data={chartData}
                    margin={{ top: 5, right: 10, left: -10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                    <XAxis dataKey="date" hide />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 9, fill: '#9CA3AF' }}
                      tickLine={false}
                      axisLine={false}
                      ticks={[30, 50, 70]}
                      width={30}
                    />
                    <ReferenceLine y={70} stroke="#EF4444" strokeDasharray="3 3" strokeWidth={1} />
                    <ReferenceLine
                      y={50}
                      stroke="#9CA3AF"
                      strokeDasharray="2 4"
                      strokeWidth={0.5}
                    />
                    <ReferenceLine y={30} stroke="#22C55E" strokeDasharray="3 3" strokeWidth={1} />
                    <Tooltip content={<RSITooltip />} />
                    <Line
                      dataKey="rsi14"
                      stroke="#6366F1"
                      strokeWidth={1.5}
                      dot={false}
                      name="RSI 14"
                      connectNulls
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* ── MACD panel ── */}
            {showMACD && (
              <div className="bg-white rounded-xl border border-gray-200 p-4">
                <div className="text-xs font-semibold text-gray-600 mb-2 flex items-center gap-1.5">
                  <Activity size={12} /> MACD (12,26,9)
                </div>
                <ResponsiveContainer width="100%" height={100}>
                  <ComposedChart
                    data={chartData}
                    margin={{ top: 5, right: 10, left: -10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                    <XAxis dataKey="date" hide />
                    <YAxis
                      tick={{ fontSize: 9, fill: '#9CA3AF' }}
                      tickLine={false}
                      axisLine={false}
                      width={40}
                    />
                    <ReferenceLine y={0} stroke="#9CA3AF" strokeWidth={0.5} />
                    <Tooltip content={<MACDTooltip />} />
                    <Bar
                      dataKey="macdHist"
                      name="Histogram"
                      fill="#93C5FD"
                      radius={[1, 1, 0, 0]}
                      opacity={0.7}
                    />
                    <Line
                      dataKey="macdLine"
                      stroke="#3B82F6"
                      strokeWidth={1.5}
                      dot={false}
                      name="MACD"
                      connectNulls
                    />
                    <Line
                      dataKey="macdSignal"
                      stroke="#F59E0B"
                      strokeWidth={1.5}
                      dot={false}
                      name="Signal"
                      connectNulls
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
