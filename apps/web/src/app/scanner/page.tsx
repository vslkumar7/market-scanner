'use client';

import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import Navigation from '@/components/navigation';
import {
  ScanLine,
  Play,
  Filter,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  TrendingDown,
  Zap,
  BarChart2,
  Activity,
  Search,
  X,
  RefreshCw,
  Info,
  Download,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────
interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  timeframe: string;
  tags: string[];
}
interface ScanResult {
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
  bbUpper: number | null;
  bbLower: number | null;
  supertrendDir: number | null;
  atr14: number | null;
  volumeMA20: number | null;
  high52w: number;
  low52w: number;
  signalStrength: number;
  matchedConditions: string[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const catColors: Record<string, string> = {
  momentum: 'text-violet-700 bg-violet-50 border-violet-200',
  trend: 'text-blue-700 bg-blue-50 border-blue-200',
  volatility: 'text-orange-700 bg-orange-50 border-orange-200',
  volume: 'text-cyan-700 bg-cyan-50 border-cyan-200',
  pattern: 'text-emerald-700 bg-emerald-50 border-emerald-200',
};
const catIcons: Record<string, typeof Activity> = {
  momentum: Activity,
  trend: TrendingUp,
  volatility: Zap,
  volume: BarChart2,
  pattern: ScanLine,
};
function fmtPct(v: number) {
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
}
function fmtPrice(v: number) {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v);
}
function fmtVol(v: number) {
  if (v >= 10000000) return `${(v / 10000000).toFixed(2)}Cr`;
  if (v >= 100000) return `${(v / 100000).toFixed(2)}L`;
  return `${(v / 1000).toFixed(1)}K`;
}
function pctColor(v: number) {
  return v > 0 ? 'text-green-600' : v < 0 ? 'text-red-600' : 'text-gray-500';
}
function strengthColor(s: number) {
  if (s >= 75) return 'bg-green-500';
  if (s >= 55) return 'bg-blue-500';
  if (s >= 40) return 'bg-yellow-400';
  return 'bg-red-400';
}
function strengthLabel(s: number) {
  if (s >= 75) return 'Strong';
  if (s >= 55) return 'Moderate';
  if (s >= 40) return 'Weak';
  return 'Bearish';
}

// ─── RSI Pill ─────────────────────────────────────────────────────────────────
function RSIPill({ v }: { v: number | null }) {
  if (v === null) return <span className="text-gray-300">—</span>;
  const cls =
    v < 30
      ? 'text-green-700 bg-green-50 border-green-200'
      : v > 70
        ? 'text-red-700 bg-red-50 border-red-200'
        : 'text-gray-600 bg-gray-50 border-gray-200';
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold border ${cls}`}
    >
      {v.toFixed(1)}
    </span>
  );
}

// ─── Signal Bar ───────────────────────────────────────────────────────────────
function SignalBar({ s }: { s: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="h-1.5 w-16 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${strengthColor(s)}`}
          style={{ width: `${s}%` }}
        />
      </div>
      <span
        className={`text-[10px] font-medium ${
          s >= 75
            ? 'text-green-600'
            : s >= 55
              ? 'text-blue-600'
              : s >= 40
                ? 'text-yellow-600'
                : 'text-red-600'
        }`}
      >
        {strengthLabel(s)}
      </span>
    </div>
  );
}

// ─── Template Card ────────────────────────────────────────────────────────────
function TemplateCard({
  t,
  selected,
  onSelect,
}: {
  t: Template;
  selected: boolean;
  onSelect: () => void;
}) {
  const Icon = catIcons[t.category] || Activity;
  const colorCls = catColors[t.category] || 'text-gray-600 bg-gray-50 border-gray-200';
  return (
    <button
      onClick={onSelect}
      className={`w-full text-left rounded-xl border p-4 transition-all duration-100 hover:border-gray-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
        selected ? 'border-blue-400 bg-blue-50 ring-1 ring-blue-300' : 'border-gray-200 bg-white'
      }`}
    >
      <div className="flex items-start justify-between mb-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium border ${colorCls}`}
        >
          <Icon size={9} />
          {t.category}
        </span>
        {selected && (
          <span className="w-4 h-4 rounded-full bg-blue-600 flex items-center justify-center shrink-0">
            <span className="text-white text-[8px] font-bold">✓</span>
          </span>
        )}
      </div>
      <div className="text-sm font-semibold text-gray-900 mb-1 leading-tight">{t.name}</div>
      <div className="text-[11px] text-gray-500 leading-relaxed line-clamp-2">{t.description}</div>
      <div className="flex flex-wrap gap-1 mt-2">
        {t.tags.slice(0, 3).map((tag) => (
          <span key={tag} className="text-[9px] text-gray-400 bg-gray-100 rounded px-1.5 py-0.5">
            {tag}
          </span>
        ))}
      </div>
    </button>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ScannerPage() {
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [exchange, setExchange] = useState('ALL');
  const [indexFilter, setIndexFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'signalStrength' | 'changePercent' | 'rsi14' | 'volume'>(
    'signalStrength'
  );
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [showFilters, setShowFilters] = useState(false);
  const [runAt, setRunAt] = useState<string>('');
  const [scanCount, setScanCount] = useState(0);
  const runAtRef = useRef<string>('');

  // Load templates
  const { data: templatesData } = useQuery<{ templates: Template[] }>({
    queryKey: ['scan-templates'],
    queryFn: async () => {
      const r = await fetch('/api/scanner/templates');
      if (!r.ok) throw new Error('Failed');
      return r.json();
    },
    staleTime: Infinity,
  });

  // Run scan
  const {
    mutate: runScan,
    data: scanData,
    isPending,
    reset,
  } = useMutation({
    mutationFn: async () => {
      const r = await fetch('/api/scanner/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId: selectedTemplate, exchange, indexFilter, limit: 100 }),
      });
      if (!r.ok) throw new Error('Scan failed');
      return r.json() as Promise<{ results: ScanResult[]; total: number; scannedCount: number }>;
    },
    onSuccess: () => {
      setScanCount((c) => c + 1);
    },
  });

  // Set run timestamp client-side only, after scan completes
  useEffect(() => {
    if (scanCount > 0) {
      const t = new Date().toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour12: false,
      });
      runAtRef.current = t;
      setRunAt(t);
    }
  }, [scanCount]);

  // Auto-run on first template select
  useEffect(() => {
    if (selectedTemplate) runScan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTemplate]);

  const templates = templatesData?.templates ?? [];
  const categories = ['all', ...Array.from(new Set(templates.map((t) => t.category)))];

  const visibleTemplates = templates.filter((t) => {
    const catOk = activeCategory === 'all' || t.category === activeCategory;
    const searchOk =
      !searchTerm ||
      t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.tags.some((tag) => tag.toLowerCase().includes(searchTerm.toLowerCase()));
    return catOk && searchOk;
  });

  // Sort & filter results
  let results: ScanResult[] = scanData?.results ?? [];
  results = [...results].sort((a, b) => {
    const av = a[sortBy] ?? 0;
    const bv = b[sortBy] ?? 0;
    return sortDir === 'desc' ? Number(bv) - Number(av) : Number(av) - Number(bv);
  });

  function toggleSort(col: typeof sortBy) {
    if (sortBy === col) setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else {
      setSortBy(col);
      setSortDir('desc');
    }
  }

  function SortIcon({ col }: { col: typeof sortBy }) {
    if (sortBy !== col) return <ChevronDown size={10} className="text-gray-300" />;
    return sortDir === 'desc' ? (
      <ChevronDown size={10} className="text-blue-600" />
    ) : (
      <ChevronUp size={10} className="text-blue-600" />
    );
  }

  function downloadCSV() {
    if (!results.length) return;
    const headers = ['Symbol', 'Name', 'Sector', 'Price', 'Change%', 'RSI14', 'Signal'];
    const rows = results.map((r) =>
      [
        r.symbol,
        r.name,
        r.sector,
        r.price.toFixed(2),
        r.changePercent.toFixed(2),
        r.rsi14?.toFixed(1) ?? '',
        r.signalStrength,
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `scan-${selectedTemplate}-${scanCount}.csv`;
    a.click();
  }

  const selectedTemplateObj = templates.find((t) => t.id === selectedTemplate);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      <main className="max-w-[1600px] mx-auto px-4 md:px-6 py-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-xl font-semibold text-gray-900 tracking-tight flex items-center gap-2">
              <ScanLine size={18} className="text-blue-600" /> Stock Scanner
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {templates.length} pre-built scan templates &middot; NSE &amp; BSE
            </p>
          </div>
          <div className="flex items-center gap-2">
            {scanData && (
              <span className="text-xs text-gray-500">
                Scanned <strong>{scanData.scannedCount}</strong> stocks &middot;{' '}
                <strong>{scanData.total}</strong> matched
                {runAtRef.current && ` · ${runAtRef.current}`}
              </span>
            )}
            {scanData && (
              <button
                onClick={downloadCSV}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 border border-gray-200 rounded-md hover:bg-white transition-colors"
              >
                <Download size={12} /> CSV
              </button>
            )}
            {selectedTemplate && (
              <button
                onClick={() => runScan()}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-60"
              >
                {isPending ? <RefreshCw size={12} className="animate-spin" /> : <Play size={12} />}
                {isPending ? 'Scanning…' : 'Run Scan'}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* ── Left: Template Picker ── */}
          <div className="xl:col-span-4 2xl:col-span-3 space-y-3">
            {/* Search */}
            <div className="relative">
              <Search
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search scans…"
                className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-400 text-gray-900 placeholder-gray-400"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5"
                >
                  <X size={12} className="text-gray-400" />
                </button>
              )}
            </div>

            {/* Category pills */}
            <div className="flex flex-wrap gap-1.5">
              {categories.map((c) => (
                <button
                  key={c}
                  onClick={() => setActiveCategory(c)}
                  className={`capitalize text-xs font-medium px-3 py-1 rounded-full border transition-colors ${
                    activeCategory === c
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300 hover:text-gray-700'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Filters toggle */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="w-full flex items-center justify-between px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm text-gray-600 hover:border-gray-300 transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <Filter size={12} /> Filters
              </span>
              <ChevronDown
                size={12}
                className={`transition-transform ${showFilters ? 'rotate-180' : ''}`}
              />
            </button>
            {showFilters && (
              <div className="bg-white border border-gray-200 rounded-lg p-3 space-y-3">
                {[
                  {
                    label: 'Exchange',
                    value: exchange,
                    set: setExchange,
                    opts: ['ALL', 'NSE', 'BSE'],
                  },
                  {
                    label: 'Universe',
                    value: indexFilter,
                    set: setIndexFilter,
                    opts: [
                      'ALL',
                      'nifty50',
                      'nifty100',
                      'nifty200',
                      'nifty500',
                      'midcap',
                      'smallcap',
                    ],
                  },
                ].map(({ label, value, set, opts }) => (
                  <div key={label}>
                    <label className="text-[11px] font-medium text-gray-500 uppercase tracking-wide block mb-1">
                      {label}
                    </label>
                    <select
                      value={value}
                      onChange={(e) => set(e.target.value)}
                      className="w-full text-sm bg-gray-50 border border-gray-200 rounded-md px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      {opts.map((o) => (
                        <option key={o} value={o}>
                          {o === 'ALL' ? 'All' : o.replace('nifty', 'Nifty ')}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}

            {/* Template list */}
            <div className="space-y-2 max-h-[calc(100vh-320px)] overflow-y-auto pr-0.5">
              {visibleTemplates.length === 0 && (
                <div className="text-center py-8 text-sm text-gray-400">
                  No scans match your filter.
                </div>
              )}
              {visibleTemplates.map((t) => (
                <TemplateCard
                  key={t.id}
                  t={t}
                  selected={selectedTemplate === t.id}
                  onSelect={() => {
                    setSelectedTemplate(t.id);
                    reset();
                  }}
                />
              ))}
            </div>
          </div>

          {/* ── Right: Results ── */}
          <div className="xl:col-span-8 2xl:col-span-9">
            {!selectedTemplate && (
              <div className="bg-white rounded-xl border border-gray-200 h-96 flex flex-col items-center justify-center gap-3">
                <div className="w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center">
                  <ScanLine size={24} className="text-blue-600" />
                </div>
                <p className="text-sm font-semibold text-gray-900">Select a scan template</p>
                <p className="text-xs text-gray-500 text-center max-w-xs">
                  Choose a pre-built scan from the left panel to find stocks matching technical
                  conditions.
                </p>
              </div>
            )}

            {selectedTemplate && (
              <>
                {/* Scan Info Bar */}
                {selectedTemplateObj && (
                  <div className="bg-white rounded-xl border border-gray-200 p-4 mb-3 flex flex-wrap items-start gap-3 justify-between">
                    <div>
                      <div className="text-sm font-semibold text-gray-900">
                        {selectedTemplateObj.name}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                        <Info size={10} /> {selectedTemplateObj.description}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedTemplateObj.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] font-medium bg-gray-100 text-gray-600 rounded-full px-2 py-0.5"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Results table */}
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  {/* Table header */}
                  <div className="grid grid-cols-12 px-4 py-2.5 bg-gray-50 border-b border-gray-100">
                    {[
                      { label: 'Symbol', col: 'symbol' as const, span: 3 },
                      { label: 'Price (₹)', col: 'price' as const, span: 2 },
                      { label: 'Change%', col: 'changePercent' as const, span: 2 },
                      { label: 'RSI(14)', col: 'rsi14' as const, span: 2 },
                      { label: 'Volume', col: 'volume' as const, span: 2 },
                      { label: 'Signal', col: 'signalStrength' as const, span: 1 },
                    ].map(({ label, col, span }) => (
                      <button
                        key={label}
                        onClick={() =>
                          col !== 'symbol' && col !== 'price'
                            ? toggleSort(col as typeof sortBy)
                            : undefined
                        }
                        className={`col-span-${span} flex items-center gap-0.5 text-[11px] font-medium text-gray-500 uppercase tracking-wide ${col !== 'symbol' ? 'justify-end cursor-pointer hover:text-gray-700' : ''}`}
                      >
                        {label}
                        {col !== 'symbol' && col !== 'price' && (
                          <SortIcon col={col as typeof sortBy} />
                        )}
                      </button>
                    ))}
                  </div>

                  {/* Loading state */}
                  {isPending && (
                    <div className="py-16 flex flex-col items-center gap-3">
                      <RefreshCw size={20} className="animate-spin text-blue-500" />
                      <p className="text-sm text-gray-500">
                        Scanning {indexFilter === 'ALL' ? 'full NSE universe' : indexFilter}…
                      </p>
                    </div>
                  )}

                  {/* No results */}
                  {!isPending && results.length === 0 && (
                    <div className="py-16 flex flex-col items-center gap-3">
                      <Search size={20} className="text-gray-300" />
                      <p className="text-sm font-medium text-gray-500">
                        No stocks matched this scan
                      </p>
                      <p className="text-xs text-gray-400">
                        Try a different template, exchange, or universe filter.
                      </p>
                    </div>
                  )}

                  {/* Rows */}
                  {!isPending &&
                    results.map((r, i) => (
                      <div
                        key={r.symbol}
                        className={`grid grid-cols-12 px-4 py-3 hover:bg-gray-50 transition-colors duration-100 ${i < results.length - 1 ? 'border-b border-gray-50' : ''}`}
                      >
                        <div className="col-span-3">
                          <div className="flex items-center gap-1.5">
                            <div>
                              <div className="text-sm font-semibold text-gray-900">{r.symbol}</div>
                              <div className="text-[10px] text-gray-400 truncate max-w-[120px]">
                                {r.name}
                              </div>
                            </div>
                          </div>
                          <div className="mt-1">
                            <span className="text-[9px] text-gray-400 bg-gray-100 rounded px-1.5 py-0.5">
                              {r.sector}
                            </span>
                          </div>
                        </div>
                        <div className="col-span-2 text-right self-center">
                          <div className="text-sm font-semibold text-gray-900">
                            ₹{fmtPrice(r.price)}
                          </div>
                          <div className="text-[10px] text-gray-400">
                            52W: {fmtPrice(r.low52w)}–{fmtPrice(r.high52w)}
                          </div>
                        </div>
                        <div className="col-span-2 text-right self-center">
                          <div className={`text-sm font-semibold ${pctColor(r.changePercent)}`}>
                            {fmtPct(r.changePercent)}
                          </div>
                          <div className={`text-[10px] ${pctColor(r.change)}`}>
                            {r.change >= 0 ? '+' : ''}
                            {fmtPrice(Math.abs(r.change))}
                          </div>
                        </div>
                        <div className="col-span-2 flex justify-end self-center">
                          <RSIPill v={r.rsi14} />
                        </div>
                        <div className="col-span-2 text-right self-center">
                          <div className="text-xs font-medium text-gray-700">
                            {fmtVol(r.volume)}
                          </div>
                          {r.volumeMA20 && (
                            <div className="text-[10px] text-gray-400">
                              {(r.volume / r.volumeMA20).toFixed(1)}x avg
                            </div>
                          )}
                        </div>
                        <div className="col-span-1 flex justify-end self-center">
                          <div className="w-1.5 h-8 rounded-full bg-gray-100 overflow-hidden flex flex-col-reverse">
                            <div
                              className={`rounded-full w-full ${strengthColor(r.signalStrength)}`}
                              style={{ height: `${r.signalStrength}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                </div>

                {/* Summary bar */}
                {!isPending && results.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
                    <span className="text-xs text-gray-500">
                      Showing <strong>{results.length}</strong> of{' '}
                      <strong>{scanData?.total ?? 0}</strong> matching stocks
                    </span>
                    <div className="flex items-center gap-3">
                      {[
                        {
                          label: 'Bullish',
                          count: results.filter((r) => r.supertrendDir === 1).length,
                          cls: 'text-green-600',
                        },
                        {
                          label: 'Bearish',
                          count: results.filter((r) => r.supertrendDir === -1).length,
                          cls: 'text-red-600',
                        },
                        {
                          label: 'Avg RSI',
                          count: Math.round(
                            results.reduce((a, r) => a + (r.rsi14 ?? 50), 0) / results.length
                          ),
                          cls: 'text-gray-600',
                        },
                      ].map(({ label, count, cls }) => (
                        <span key={label} className="text-xs text-gray-500">
                          {label}: <strong className={cls}>{count}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
