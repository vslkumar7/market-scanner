'use client';

import { useState, useMemo } from 'react';
import Navigation from '@/components/navigation';
import {
  Briefcase,
  Plus,
  Trash2,
  TrendingUp,
  TrendingDown,
  PieChart,
  BarChart2,
  RefreshCw,
  X,
  Edit3,
} from 'lucide-react';
import {
  PieChart as RechartsPie,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { MOCK_UNIVERSE } from '@/app/api/utils/mock-data';
import { generateOHLCV } from '@/app/api/utils/ohlcv-generator';

// ─── Types ────────────────────────────────────────────────────────────────────
interface Holding {
  id: string;
  symbol: string;
  name: string;
  sector: string;
  quantity: number;
  avgBuyPrice: number;
  exchange: string;
  currentPrice: number;
  dayChange: number;
  dayChangePct: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmtPrice(v: number) {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v);
}
function fmtCr(v: number) {
  if (Math.abs(v) >= 10000000) return `₹${(v / 10000000).toFixed(2)}Cr`;
  if (Math.abs(v) >= 100000) return `₹${(v / 100000).toFixed(2)}L`;
  return `₹${fmtPrice(v)}`;
}
function pctColor(v: number) {
  return v > 0 ? 'text-green-600' : v < 0 ? 'text-red-600' : 'text-gray-500';
}
function fmtPct(v: number) {
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
}

const SECTOR_COLORS = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#F97316',
  '#06B6D4',
  '#84CC16',
  '#EC4899',
  '#6366F1',
];

// Demo holdings
const DEMO_HOLDINGS: Omit<Holding, 'currentPrice' | 'dayChange' | 'dayChangePct'>[] = [
  {
    id: 'h1',
    symbol: 'RELIANCE',
    name: 'Reliance Industries',
    sector: 'Conglomerate',
    quantity: 10,
    avgBuyPrice: 2845.0,
    exchange: 'NSE',
  },
  {
    id: 'h2',
    symbol: 'HDFCBANK',
    name: 'HDFC Bank',
    sector: 'Banking & Finance',
    quantity: 25,
    avgBuyPrice: 1712.5,
    exchange: 'NSE',
  },
  {
    id: 'h3',
    symbol: 'TCS',
    name: 'Tata Consultancy Services',
    sector: 'Information Technology',
    quantity: 8,
    avgBuyPrice: 3456.0,
    exchange: 'NSE',
  },
  {
    id: 'h4',
    symbol: 'INFY',
    name: 'Infosys',
    sector: 'Information Technology',
    quantity: 30,
    avgBuyPrice: 1389.0,
    exchange: 'NSE',
  },
  {
    id: 'h5',
    symbol: 'ICICIBANK',
    name: 'ICICI Bank',
    sector: 'Banking & Finance',
    quantity: 40,
    avgBuyPrice: 1098.0,
    exchange: 'NSE',
  },
  {
    id: 'h6',
    symbol: 'TATAMOTORS',
    name: 'Tata Motors',
    sector: 'Automobile',
    quantity: 50,
    avgBuyPrice: 789.0,
    exchange: 'NSE',
  },
];

function buildHoldings(): Holding[] {
  return DEMO_HOLDINGS.map((h) => {
    const bars = generateOHLCV(h.symbol, 5);
    const last = bars[bars.length - 1];
    const prev = bars[bars.length - 2]?.close ?? last.close;
    return {
      ...h,
      currentPrice: last.close,
      dayChange: last.close - prev,
      dayChangePct: ((last.close - prev) / prev) * 100,
    };
  });
}

// ─── Add Holding Modal ────────────────────────────────────────────────────────
function AddHoldingModal({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (h: Omit<Holding, 'id' | 'dayChange' | 'dayChangePct'>) => void;
}) {
  const [symbol, setSymbol] = useState('SBIN');
  const [qty, setQty] = useState('');
  const [avgPrice, setAvgPrice] = useState('');
  const [search, setSearch] = useState('');

  const filtered = MOCK_UNIVERSE.filter(
    (s) =>
      !search ||
      s.symbol.toLowerCase().includes(search.toLowerCase()) ||
      s.name.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 6);

  const selectedStock = MOCK_UNIVERSE.find((s) => s.symbol === symbol);
  const bars = generateOHLCV(symbol, 5);
  const currentPrice = bars[bars.length - 1]?.close ?? 0;

  function handleAdd() {
    if (!qty || !avgPrice) return;
    onAdd({
      symbol,
      name: selectedStock?.name ?? symbol,
      sector: selectedStock?.sector ?? 'Unknown',
      quantity: parseFloat(qty),
      avgBuyPrice: parseFloat(avgPrice),
      exchange: selectedStock?.exchange ?? 'NSE',
      currentPrice,
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-sm shadow-lg">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <span className="text-sm font-semibold text-gray-900 flex items-center gap-2">
            <Plus size={14} className="text-blue-600" /> Add Holding
          </span>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100 text-gray-400">
            <X size={15} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="text-xs font-medium text-gray-500 uppercase tracking-wide block mb-1.5">
              Symbol
            </label>
            <div className="relative">
              <input
                value={search || symbol}
                onChange={(e) => setSearch(e.target.value)}
                onFocus={() => setSearch('')}
                placeholder="Search stock…"
                className="w-full px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              {search && (
                <div className="absolute z-10 top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-md overflow-hidden">
                  {filtered.map((s) => (
                    <button
                      key={s.symbol}
                      className="w-full flex items-center justify-between px-3 py-2 hover:bg-gray-50 text-left"
                      onClick={() => {
                        setSymbol(s.symbol);
                        setSearch('');
                      }}
                    >
                      <div>
                        <div className="text-sm font-semibold text-gray-900">{s.symbol}</div>
                        <div className="text-xs text-gray-400">{s.name}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {!search && (
              <p className="text-[10px] text-gray-400 mt-1">CMP: ₹{fmtPrice(currentPrice)}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-500 uppercase tracking-wide block mb-1.5">
                Quantity
              </label>
              <input
                type="number"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                placeholder="e.g. 10"
                className="w-full px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 uppercase tracking-wide block mb-1.5">
                Avg Buy (₹)
              </label>
              <input
                type="number"
                value={avgPrice}
                onChange={(e) => setAvgPrice(e.target.value)}
                placeholder={fmtPrice(currentPrice)}
                className="w-full px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        <div className="flex gap-2 px-5 pb-5">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={handleAdd}
            disabled={!qty || !avgPrice}
            className="flex-1 px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function PortfolioPage() {
  const [holdings, setHoldings] = useState<Holding[]>(() => buildHoldings());
  const [showAdd, setShowAdd] = useState(false);
  const [holdingCount, setHoldingCount] = useState(6);

  function handleAdd(h: Omit<Holding, 'id' | 'dayChange' | 'dayChangePct'>) {
    const newCount = holdingCount + 1;
    setHoldingCount(newCount);
    const bars = generateOHLCV(h.symbol, 5);
    const last = bars[bars.length - 1];
    const prev = bars[bars.length - 2]?.close ?? last.close;
    setHoldings((prev2) => [
      ...prev2,
      {
        ...h,
        id: `h${newCount}`,
        dayChange: last.close - prev,
        dayChangePct: ((last.close - prev) / prev) * 100,
      },
    ]);
  }

  function handleDelete(id: string) {
    setHoldings((prev) => prev.filter((h) => h.id !== id));
  }

  // Compute portfolio metrics
  const metrics = useMemo(() => {
    const invested = holdings.reduce((s, h) => s + h.quantity * h.avgBuyPrice, 0);
    const current = holdings.reduce((s, h) => s + h.quantity * h.currentPrice, 0);
    const pnl = current - invested;
    const pnlPct = invested !== 0 ? (pnl / invested) * 100 : 0;
    const dayPnl = holdings.reduce((s, h) => s + h.quantity * h.dayChange, 0);

    // Sector allocation
    const sectorMap: Record<string, number> = {};
    holdings.forEach((h) => {
      const val = h.quantity * h.currentPrice;
      sectorMap[h.sector] = (sectorMap[h.sector] ?? 0) + val;
    });
    const sectors = Object.entries(sectorMap)
      .map(([name, value]) => ({ name, value, pct: (value / current) * 100 }))
      .sort((a, b) => b.value - a.value);

    return { invested, current, pnl, pnlPct, dayPnl, sectors };
  }, [holdings]);

  const gainers = holdings.filter((h) => h.currentPrice > h.avgBuyPrice).length;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      {showAdd && <AddHoldingModal onClose={() => setShowAdd(false)} onAdd={handleAdd} />}

      <main className="max-w-[1600px] mx-auto px-4 md:px-6 py-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-xl font-semibold text-gray-900 tracking-tight flex items-center gap-2">
              <Briefcase size={18} className="text-blue-600" /> Portfolio Tracker
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {holdings.length} holdings · Real-time P&amp;L
            </p>
          </div>
          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus size={14} /> Add Holding
          </button>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          {[
            {
              label: 'Invested',
              value: fmtCr(metrics.invested),
              sub: 'Cost basis',
              icon: Briefcase,
              iconCls: 'text-gray-600 bg-gray-50',
            },
            {
              label: 'Current Value',
              value: fmtCr(metrics.current),
              sub: `${holdings.length} stocks`,
              icon: BarChart2,
              iconCls: 'text-blue-600 bg-blue-50',
            },
            {
              label: 'Total P&L',
              value: `${metrics.pnl >= 0 ? '+' : ''}${fmtCr(metrics.pnl)}`,
              sub: fmtPct(metrics.pnlPct),
              icon: metrics.pnl >= 0 ? TrendingUp : TrendingDown,
              iconCls: metrics.pnl >= 0 ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50',
            },
            {
              label: "Today's P&L",
              value: `${metrics.dayPnl >= 0 ? '+' : ''}${fmtCr(metrics.dayPnl)}`,
              sub: `${gainers}/${holdings.length} in profit`,
              icon: RefreshCw,
              iconCls:
                metrics.dayPnl >= 0 ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50',
            },
          ].map(({ label, value, sub, icon: Icon, iconCls }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-gray-500 font-medium">{label}</span>
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${iconCls}`}>
                  <Icon size={13} />
                </div>
              </div>
              <div
                className={`text-lg font-semibold ${label.includes('P&L') ? (value.startsWith('+') ? 'text-green-600' : 'text-red-600') : 'text-gray-900'}`}
              >
                {value}
              </div>
              <div className="text-[11px] text-gray-400 mt-0.5">{sub}</div>
            </div>
          ))}
        </div>

        {/* Main grid */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          {/* Holdings table */}
          <div className="xl:col-span-2">
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="grid grid-cols-12 px-5 py-3 bg-gray-50 border-b border-gray-200">
                <div className="col-span-4 text-[11px] font-medium text-gray-500 uppercase tracking-wide">
                  Stock
                </div>
                <div className="col-span-2 text-[11px] font-medium text-gray-500 uppercase tracking-wide text-right">
                  Qty
                </div>
                <div className="col-span-2 text-[11px] font-medium text-gray-500 uppercase tracking-wide text-right">
                  Avg / CMP
                </div>
                <div className="col-span-2 text-[11px] font-medium text-gray-500 uppercase tracking-wide text-right">
                  P&L
                </div>
                <div className="col-span-2 text-[11px] font-medium text-gray-500 uppercase tracking-wide text-right">
                  Today
                </div>
              </div>

              {holdings.length === 0 && (
                <div className="py-16 flex flex-col items-center gap-3">
                  <Briefcase size={24} className="text-gray-300" />
                  <p className="text-sm text-gray-500">No holdings yet. Add your first stock.</p>
                  <button
                    onClick={() => setShowAdd(true)}
                    className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                  >
                    <Plus size={11} /> Add Holding
                  </button>
                </div>
              )}

              {holdings.map((h, i) => {
                const invested = h.quantity * h.avgBuyPrice;
                const current = h.quantity * h.currentPrice;
                const pnl = current - invested;
                const pnlPct = (pnl / invested) * 100;
                return (
                  <div
                    key={h.id}
                    className={`grid grid-cols-12 px-5 py-3.5 hover:bg-gray-50 transition-colors group ${i < holdings.length - 1 ? 'border-b border-gray-50' : ''}`}
                  >
                    <div className="col-span-4">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-7 h-7 rounded-md flex items-center justify-center text-[9px] font-bold shrink-0 ${pnl >= 0 ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}
                        >
                          {h.symbol.slice(0, 2)}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-gray-900">{h.symbol}</div>
                          <div className="text-[10px] text-gray-400 truncate max-w-[100px]">
                            {h.name}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="col-span-2 text-right self-center">
                      <div className="text-sm font-medium text-gray-800">{h.quantity}</div>
                      <div className="text-[10px] text-gray-400">{fmtCr(invested)}</div>
                    </div>
                    <div className="col-span-2 text-right self-center">
                      <div className="text-xs text-gray-500">₹{fmtPrice(h.avgBuyPrice)}</div>
                      <div className="text-xs font-semibold text-gray-900">
                        ₹{fmtPrice(h.currentPrice)}
                      </div>
                    </div>
                    <div className="col-span-2 text-right self-center">
                      <div className={`text-sm font-semibold ${pctColor(pnl)}`}>{fmtCr(pnl)}</div>
                      <div className={`text-[10px] ${pctColor(pnlPct)}`}>{fmtPct(pnlPct)}</div>
                    </div>
                    <div className="col-span-2 text-right self-center flex items-center justify-end gap-1">
                      <div>
                        <div className={`text-sm font-semibold ${pctColor(h.dayChangePct)}`}>
                          {fmtPct(h.dayChangePct)}
                        </div>
                        <div className={`text-[10px] ${pctColor(h.dayChange)}`}>
                          {h.dayChange >= 0 ? '+' : ''}₹{fmtPrice(Math.abs(h.dayChange))}
                        </div>
                      </div>
                      <button
                        onClick={() => handleDelete(h.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-50 text-gray-300 hover:text-red-500 transition-all shrink-0"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Allocation chart */}
          <div className="space-y-4">
            {/* Sector Pie */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <div className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-1.5">
                <PieChart size={14} className="text-blue-600" /> Sector Allocation
              </div>
              {metrics.sectors.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={180}>
                    <RechartsPie>
                      <Pie
                        data={metrics.sectors}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        dataKey="value"
                        paddingAngle={2}
                      >
                        {metrics.sectors.map((_, i) => (
                          <Cell key={i} fill={SECTOR_COLORS[i % SECTOR_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => fmtCr(v)} />
                    </RechartsPie>
                  </ResponsiveContainer>
                  <div className="space-y-2 mt-2">
                    {metrics.sectors.map((s, i) => (
                      <div key={s.name} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ background: SECTOR_COLORS[i % SECTOR_COLORS.length] }}
                          />
                          <span className="text-xs text-gray-600 truncate max-w-[120px]">
                            {s.name}
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-gray-800">
                          {s.pct.toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="h-40 flex items-center justify-center text-sm text-gray-400">
                  No data
                </div>
              )}
            </div>

            {/* Holdings Bar */}
            {holdings.length > 0 && (
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <div className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-1.5">
                  <BarChart2 size={14} className="text-blue-600" /> Holding Weight
                </div>
                <ResponsiveContainer width="100%" height={140}>
                  <BarChart
                    data={holdings.map((h) => ({
                      symbol: h.symbol,
                      value: h.quantity * h.currentPrice,
                      pnlPct: ((h.currentPrice - h.avgBuyPrice) / h.avgBuyPrice) * 100,
                    }))}
                    layout="vertical"
                    margin={{ top: 0, right: 10, left: 10, bottom: 0 }}
                  >
                    <XAxis type="number" hide />
                    <YAxis
                      dataKey="symbol"
                      type="category"
                      tick={{ fontSize: 10, fill: '#6B7280' }}
                      tickLine={false}
                      axisLine={false}
                      width={50}
                    />
                    <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="#F3F4F6" />
                    <Tooltip formatter={(v: number) => fmtCr(v)} />
                    <Bar dataKey="value" name="Value" fill="#3B82F6" radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
