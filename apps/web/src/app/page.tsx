'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import Navigation from '@/components/navigation';
import { RefreshCw, ChevronRight, Database, AlertCircle } from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────
interface IndexData {
  symbol: string;
  name: string;
  value: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
  high52w: number;
  low52w: number;
}
interface StockData {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  sector: string;
}
interface ActiveStockData {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  valueCr: number;
}
interface SectorData {
  name: string;
  todayChange: number;
  weekChange: number;
  monthChange: number;
  yearChange: number;
}
interface BreadthData {
  advances: number;
  declines: number;
  unchanged: number;
  total: number;
  ratio: number;
  nse52wHigh: number;
  nse52wLow: number;
}
interface VIXData {
  value: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
}
interface FIIDIIData {
  fii: { bought: number; sold: number; net: number };
  dii: { bought: number; sold: number; net: number };
  date: string;
}
interface HeatmapStock {
  symbol: string;
  name: string;
  change: number;
  weight: number;
}
interface HeatmapSector {
  sector: string;
  sectorChange: number;
  stocks: HeatmapStock[];
}
interface MarketOverview {
  indices: IndexData[];
  gainers: StockData[];
  losers: StockData[];
  mostActive: ActiveStockData[];
  sectors: SectorData[];
  breadth: BreadthData;
  vix: VIXData;
  fiiDii: FIIDIIData;
  heatmap: HeatmapSector[];
  marketStatus: { isOpen: boolean; session: string; nextEvent: string };
  lastUpdated: string;
  dataSource: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function fmtPrice(v: number) {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v);
}
function fmtVol(v: number) {
  if (v >= 10000000) return `${(v / 10000000).toFixed(2)}Cr`;
  if (v >= 100000) return `${(v / 100000).toFixed(2)}L`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}K`;
  return v.toString();
}
function pctColor(v: number) {
  return v > 0 ? 'text-green-600' : v < 0 ? 'text-red-600' : 'text-gray-500';
}
function pillColor(v: number) {
  return v > 0
    ? 'text-green-700 bg-green-50 border-green-200'
    : v < 0
      ? 'text-red-700 bg-red-50 border-red-200'
      : 'text-gray-600 bg-gray-50 border-gray-200';
}
function dotColor(v: number) {
  return v > 0 ? 'bg-green-500' : v < 0 ? 'bg-red-500' : 'bg-gray-400';
}
function fmtPct(v: number) {
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
}
function crFmt(v: number) {
  return `₹${Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 2 })} Cr`;
}

// ─── Market Heatmap ──────────────────────────────────────────────────────────
function heatColor(pct: number): string {
  if (pct >= 3) return 'bg-green-700 text-white';
  if (pct >= 2) return 'bg-green-600 text-white';
  if (pct >= 1) return 'bg-green-500 text-white';
  if (pct >= 0.25) return 'bg-green-400 text-white';
  if (pct > -0.25) return 'bg-gray-100 text-gray-700';
  if (pct > -1) return 'bg-red-300 text-white';
  if (pct > -2) return 'bg-red-500 text-white';
  if (pct > -3) return 'bg-red-600 text-white';
  return 'bg-red-700 text-white';
}

function MarketHeatmap({ heatmap }: { heatmap: HeatmapSector[] }) {
  const [hoveredSymbol, setHoveredSymbol] = useState<string | null>(null);

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="px-5 pt-4 pb-3 border-b border-gray-200 flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold text-gray-900">Market Heatmap</div>
          <div className="text-xs text-gray-500 mt-0.5">
            NSE stocks · colour = today&apos;s % change
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[10px]">
          <span className="w-4 h-3 rounded bg-red-600 inline-block" />
          <span className="text-gray-400 mr-1">−3%</span>
          <span className="w-4 h-3 rounded bg-red-400 inline-block" />
          <span className="text-gray-400 mr-1">−1%</span>
          <span className="w-4 h-3 rounded bg-gray-200 inline-block" />
          <span className="text-gray-400 mr-1">0%</span>
          <span className="w-4 h-3 rounded bg-green-400 inline-block" />
          <span className="text-gray-400 mr-1">+1%</span>
          <span className="w-4 h-3 rounded bg-green-600 inline-block" />
          <span className="text-gray-400">+3%</span>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {heatmap.map((sector) => (
          <div key={sector.sector}>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[11px] font-medium text-gray-600 uppercase tracking-wide">
                {sector.sector}
              </span>
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                  sector.sectorChange >= 0 ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                }`}
              >
                {sector.sectorChange >= 0 ? '+' : ''}
                {sector.sectorChange.toFixed(2)}%
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {sector.stocks.map((stock) => {
                const widthClass =
                  stock.weight >= 3 ? 'w-[90px]' : stock.weight === 2 ? 'w-[72px]' : 'w-[56px]';
                const isHovered = hoveredSymbol === stock.symbol;
                return (
                  <div
                    key={stock.symbol}
                    onMouseEnter={() => setHoveredSymbol(stock.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`${widthClass} h-10 rounded flex flex-col items-center justify-center cursor-default transition-all duration-100 ${heatColor(stock.change)} ${isHovered ? 'ring-2 ring-offset-1 ring-gray-400 z-10' : ''}`}
                    title={`${stock.symbol}: ${stock.change >= 0 ? '+' : ''}${stock.change.toFixed(2)}%`}
                  >
                    <span className="text-[10px] font-semibold leading-none">{stock.symbol}</span>
                    <span className="text-[9px] leading-none mt-0.5 opacity-90">
                      {stock.change >= 0 ? '+' : ''}
                      {stock.change.toFixed(2)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Index Card ───────────────────────────────────────────────────────────────
function IndexCard({ d }: { d: IndexData }) {
  const pos = d.change >= 0;
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 hover:border-gray-300 transition-colors duration-100">
      <div className="flex items-start justify-between mb-3">
        <span className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">
          {d.name}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${pillColor(d.change)}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${dotColor(d.change)}`} />
          {fmtPct(d.changePercent)}
        </span>
      </div>
      <div className="text-[26px] font-semibold text-gray-900 tracking-tight leading-tight mb-0.5">
        {fmtPrice(d.value)}
      </div>
      <div className={`text-sm font-medium mb-4 ${pctColor(d.change)}`}>
        {pos ? '+' : ''}
        {fmtPrice(Math.abs(d.change))}
      </div>
      <div className="grid grid-cols-4 gap-1 pt-3 border-t border-gray-100">
        {[
          ['O', d.open],
          ['H', d.high],
          ['L', d.low],
          ['PC', d.prevClose],
        ].map(([lbl, val]) => (
          <div key={String(lbl)}>
            <div className="text-[9px] text-gray-400 font-medium uppercase">{lbl}</div>
            <div className="text-[11px] font-medium text-gray-700">{fmtPrice(Number(val))}</div>
          </div>
        ))}
      </div>
      <div className="flex justify-between mt-2 pt-2 border-t border-gray-100">
        <span className="text-[10px] text-gray-400">
          52W H: <span className="text-gray-600 font-medium">{fmtPrice(d.high52w)}</span>
        </span>
        <span className="text-[10px] text-gray-400">
          52W L: <span className="text-gray-600 font-medium">{fmtPrice(d.low52w)}</span>
        </span>
      </div>
    </div>
  );
}

// ─── VIX Circular Gauge ───────────────────────────────────────────────────────
function VIXGauge({ vix }: { vix: VIXData }) {
  const max = 40;
  const pct = Math.min(vix.value / max, 1);
  const r = 34;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct);
  const signal =
    vix.value < 15
      ? { label: 'Low Volatility', color: 'text-green-600' }
      : vix.value < 20
        ? { label: 'Moderate', color: 'text-yellow-600' }
        : vix.value < 28
          ? { label: 'Elevated', color: 'text-orange-600' }
          : { label: 'High Fear', color: 'text-red-600' };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 hover:border-gray-300 transition-colors duration-100">
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">
            India VIX
          </div>
          <div className="text-[10px] text-gray-400">Volatility Index</div>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${pillColor(vix.change)}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${dotColor(vix.change)}`} />
          {fmtPct(vix.changePercent)}
        </span>
      </div>
      <div className="flex items-center gap-5">
        <div className="relative w-[82px] h-[82px] shrink-0">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
            <circle cx="50" cy="50" r={r} fill="none" stroke="#F3F4F6" strokeWidth="7" />
            <circle
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke="#EA580C"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={offset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-base font-semibold text-gray-900">{vix.value.toFixed(2)}</span>
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          <div>
            <div className="text-[10px] text-gray-400 font-medium">Change</div>
            <div
              className={`text-sm font-semibold ${vix.change >= 0 ? 'text-red-600' : 'text-green-600'}`}
            >
              {vix.change >= 0 ? '+' : ''}
              {vix.change.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-gray-400 font-medium">Range</div>
            <div className="text-xs text-gray-600">
              {vix.low.toFixed(2)} – {vix.high.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-gray-400 font-medium">Signal</div>
            <div className={`text-xs font-semibold ${signal.color}`}>{signal.label}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Market Breadth Card ──────────────────────────────────────────────────────
function BreadthCard({ b }: { b: BreadthData }) {
  const advPct = (b.advances / b.total) * 100;
  const decPct = (b.declines / b.total) * 100;
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 hover:border-gray-300 transition-colors duration-100">
      <div className="text-[11px] font-medium text-gray-500 uppercase tracking-wide mb-4">
        Market Breadth — NSE
      </div>
      <div className="flex items-end gap-4 mb-4">
        <div>
          <div className="text-2xl font-semibold text-gray-900">
            {b.advances.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-green-600 font-medium mt-0.5">Advances</div>
        </div>
        <div className="text-gray-300 text-2xl font-light pb-0.5">/</div>
        <div>
          <div className="text-2xl font-semibold text-gray-900">
            {b.declines.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-red-600 font-medium mt-0.5">Declines</div>
        </div>
        <div className="text-gray-300 text-2xl font-light pb-0.5">/</div>
        <div>
          <div className="text-xl font-semibold text-gray-400">{b.unchanged}</div>
          <div className="text-xs text-gray-400 font-medium mt-0.5">Unchanged</div>
        </div>
      </div>
      <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden flex mb-4">
        <div className="bg-green-500 h-full" style={{ width: `${advPct}%` }} />
        <div className="bg-red-500 h-full" style={{ width: `${decPct}%` }} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          {
            val: b.ratio.toFixed(2),
            lbl: 'A/D Ratio',
            bg: 'bg-gray-50',
            txt: 'text-gray-900',
            sub: 'text-gray-400',
          },
          {
            val: b.nse52wHigh,
            lbl: '52W High',
            bg: 'bg-green-50',
            txt: 'text-green-700',
            sub: 'text-green-500',
          },
          {
            val: b.nse52wLow,
            lbl: '52W Low',
            bg: 'bg-red-50',
            txt: 'text-red-700',
            sub: 'text-red-400',
          },
        ].map(({ val, lbl, bg, txt, sub }) => (
          <div key={lbl} className={`${bg} rounded-lg px-3 py-2 text-center`}>
            <div className={`text-sm font-semibold ${txt}`}>{val}</div>
            <div className={`text-[10px] ${sub}`}>{lbl}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── FII / DII Card ───────────────────────────────────────────────────────────
function FIIDIICard({ fiiDii }: { fiiDii: FIIDIIData }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 hover:border-gray-300 transition-colors duration-100">
      <div className="flex items-center justify-between mb-4">
        <div className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">
          FII / DII Activity
        </div>
        <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-medium border border-gray-200 text-gray-600 bg-white">
          {fiiDii.date}
        </span>
      </div>
      {[
        { label: 'FII (Foreign)', data: fiiDii.fii },
        { label: 'DII (Domestic)', data: fiiDii.dii },
      ].map(({ label, data }, idx) => (
        <div key={label} className={idx === 0 ? 'mb-4 pb-4 border-b border-gray-100' : ''}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-gray-900">{label}</span>
            <span
              className={`text-sm font-semibold ${data.net >= 0 ? 'text-green-600' : 'text-red-600'}`}
            >
              {data.net >= 0 ? '+' : '-'}
              {crFmt(data.net)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-[10px] text-gray-400">Bought</div>
              <div className="text-xs font-medium text-green-600">{crFmt(data.bought)}</div>
            </div>
            <div>
              <div className="text-[10px] text-gray-400">Sold</div>
              <div className="text-xs font-medium text-red-600">{crFmt(data.sold)}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Stock Movers (Tabbed) ────────────────────────────────────────────────────
type MoverTab = 'gainers' | 'losers' | 'active';
function StockMoversCard({
  gainers,
  losers,
  mostActive,
}: {
  gainers: StockData[];
  losers: StockData[];
  mostActive: ActiveStockData[];
}) {
  const [tab, setTab] = useState<MoverTab>('gainers');
  const tabs: { key: MoverTab; label: string }[] = [
    { key: 'gainers', label: 'Top Gainers' },
    { key: 'losers', label: 'Top Losers' },
    { key: 'active', label: 'Most Active' },
  ];

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="px-5 border-b border-gray-200">
        <div className="flex items-center gap-0">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`text-sm py-3.5 px-4 border-b-2 transition-colors duration-100 -mb-[1px] ${
                tab === t.key
                  ? 'text-gray-900 font-medium border-blue-600'
                  : 'text-gray-500 font-normal border-transparent hover:text-gray-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {/* Table header */}
      <div className="grid grid-cols-12 px-5 py-2.5 bg-gray-50 border-b border-gray-100">
        <div className="col-span-5 text-[11px] font-medium text-gray-500 uppercase tracking-wide">
          Symbol / Name
        </div>
        <div className="col-span-3 text-[11px] font-medium text-gray-500 uppercase tracking-wide text-right">
          Price (₹)
        </div>
        <div className="col-span-2 text-[11px] font-medium text-gray-500 uppercase tracking-wide text-right">
          Chg%
        </div>
        <div className="col-span-2 text-[11px] font-medium text-gray-500 uppercase tracking-wide text-right">
          {tab === 'active' ? 'Value' : 'Vol'}
        </div>
      </div>
      {/* Rows */}
      {(tab === 'gainers' ? gainers : tab === 'losers' ? losers : []).map(
        (s: StockData, i, arr) => (
          <div
            key={s.symbol}
            className={`grid grid-cols-12 px-5 py-3 hover:bg-gray-50 transition-colors duration-100 ${i < arr.length - 1 ? 'border-b border-gray-50' : ''}`}
          >
            <div className="col-span-5">
              <div className="text-sm font-semibold text-gray-900">{s.symbol}</div>
              <div className="text-[10px] text-gray-400 truncate pr-2">{s.name}</div>
            </div>
            <div className="col-span-3 text-sm font-medium text-gray-900 text-right self-center">
              {fmtPrice(s.price)}
            </div>
            <div className="col-span-2 text-right self-center">
              <span className={`text-xs font-semibold ${pctColor(s.changePercent)}`}>
                {fmtPct(s.changePercent)}
              </span>
            </div>
            <div className="col-span-2 text-xs text-gray-500 text-right self-center">
              {fmtVol(s.volume)}
            </div>
          </div>
        )
      )}
      {tab === 'active' &&
        mostActive.map((s, i) => (
          <div
            key={s.symbol}
            className={`grid grid-cols-12 px-5 py-3 hover:bg-gray-50 transition-colors duration-100 ${i < mostActive.length - 1 ? 'border-b border-gray-50' : ''}`}
          >
            <div className="col-span-5">
              <div className="text-sm font-semibold text-gray-900">{s.symbol}</div>
              <div className="text-[10px] text-gray-400 truncate pr-2">{s.name}</div>
            </div>
            <div className="col-span-3 text-sm font-medium text-gray-900 text-right self-center">
              {fmtPrice(s.price)}
            </div>
            <div className="col-span-2 text-right self-center">
              <span className={`text-xs font-semibold ${pctColor(s.changePercent)}`}>
                {fmtPct(s.changePercent)}
              </span>
            </div>
            <div className="col-span-2 text-xs text-gray-500 text-right self-center">
              ₹
              {s.valueCr.toLocaleString('en-IN', {
                minimumFractionDigits: 0,
                maximumFractionDigits: 0,
              })}
              Cr
            </div>
          </div>
        ))}
    </div>
  );
}

// ─── Sector Table ─────────────────────────────────────────────────────────────
function SectorTable({ sectors }: { sectors: SectorData[] }) {
  const sorted = [...sectors].sort((a, b) => b.todayChange - a.todayChange);
  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="px-5 pt-4 pb-3 border-b border-gray-200">
        <div className="text-sm font-semibold text-gray-900">Sector Performance</div>
        <div className="text-xs text-gray-500 mt-0.5">NSE sectoral indices · Today / 1W / 1M</div>
      </div>
      <div className="grid grid-cols-10 px-5 py-2 bg-gray-50 border-b border-gray-100">
        <div className="col-span-4 text-[11px] font-medium text-gray-500 uppercase tracking-wide">
          Sector
        </div>
        <div className="col-span-2 text-[11px] font-medium text-gray-500 uppercase tracking-wide text-right">
          Today
        </div>
        <div className="col-span-2 text-[11px] font-medium text-gray-500 uppercase tracking-wide text-right">
          1W
        </div>
        <div className="col-span-2 text-[11px] font-medium text-gray-500 uppercase tracking-wide text-right">
          1M
        </div>
      </div>
      {sorted.map((s, i) => (
        <div
          key={s.name}
          className={`grid grid-cols-10 px-5 py-3 hover:bg-gray-50 transition-colors duration-100 ${i < sorted.length - 1 ? 'border-b border-gray-50' : ''}`}
        >
          <div className="col-span-4 flex items-center gap-2">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor(s.todayChange)}`} />
            <span className="text-xs font-medium text-gray-800 truncate">{s.name}</span>
          </div>
          <div
            className={`col-span-2 text-xs font-semibold text-right self-center ${pctColor(s.todayChange)}`}
          >
            {fmtPct(s.todayChange)}
          </div>
          <div
            className={`col-span-2 text-xs font-medium text-right self-center ${pctColor(s.weekChange)}`}
          >
            {fmtPct(s.weekChange)}
          </div>
          <div
            className={`col-span-2 text-xs font-medium text-right self-center ${pctColor(s.monthChange)}`}
          >
            {fmtPct(s.monthChange)}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────
function Skeleton({ h }: { h: string }) {
  return (
    <div className={`bg-white rounded-xl border border-gray-200 p-5 ${h} animate-pulse`}>
      <div className="h-3 w-28 bg-gray-100 rounded mb-3" />
      <div className="h-7 w-36 bg-gray-100 rounded mb-2" />
      <div className="h-3 w-20 bg-gray-100 rounded" />
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const [lastUpdatedStr, setLastUpdatedStr] = useState('');

  const { data, isLoading, isError, refetch, isFetching } = useQuery<MarketOverview>({
    queryKey: ['market-overview'],
    queryFn: async () => {
      const res = await fetch('/api/market/overview');
      if (!res.ok) throw new Error(`Failed: ${res.status}`);
      return res.json() as Promise<MarketOverview>;
    },
    refetchInterval: 30000,
    staleTime: 15000,
  });

  useEffect(() => {
    if (data?.lastUpdated) {
      const formatted = new Date(data.lastUpdated).toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour12: false,
      });
      setLastUpdatedStr(formatted);
    }
  }, [data?.lastUpdated]);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />

      <main className="max-w-[1600px] mx-auto px-4 md:px-6 py-5">
        {/* ── Header ── */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-xl font-semibold text-gray-900 tracking-tight">Market Overview</h1>
            <p className="text-xs text-gray-500 mt-0.5" suppressHydrationWarning>
              NSE &amp; BSE &middot; All times in IST &middot;{' '}
              {lastUpdatedStr ? `Updated ${lastUpdatedStr}` : 'Loading...'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {data?.marketStatus && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border ${data.marketStatus.isOpen ? 'border-green-200 text-green-700 bg-green-50' : 'border-gray-200 text-gray-600 bg-white'}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${data.marketStatus.isOpen ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}
                />
                {data.marketStatus.session}
              </span>
            )}
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 border border-gray-200 rounded-md hover:bg-white hover:border-gray-300 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {/* ── Error Banner ── */}
        {isError && (
          <div className="mb-5 bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
            <AlertCircle size={15} className="text-red-600 shrink-0" />
            <p className="text-sm text-red-700">
              Could not load market data. Showing cached or mock values.
            </p>
          </div>
        )}

        {/* ── Demo Badge ── */}
        {data?.dataSource === 'mock' && (
          <div className="mb-4 flex items-center gap-1.5 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 w-fit">
            <Database size={11} />
            Demo data &mdash; live NSE / BSE API integration coming in Phase 2
          </div>
        )}

        {/* ── Indices Row ── */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
          {isLoading
            ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} h="h-52" />)
            : data?.indices.map((idx) => <IndexCard key={idx.symbol} d={idx} />)}
        </section>

        {/* ── Market Vitals Row ── */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} h="h-40" />)
          ) : (
            <>
              {data?.breadth && <BreadthCard b={data.breadth} />}
              {data?.vix && <VIXGauge vix={data.vix} />}
              {data?.fiiDii && <FIIDIICard fiiDii={data.fiiDii} />}
            </>
          )}
        </section>

        {/* ── Main Grid: Movers + Sectors ── */}
        <section className="grid grid-cols-1 xl:grid-cols-5 gap-4 mb-5">
          <div className="xl:col-span-3">
            {isLoading ? (
              <Skeleton h="h-[480px]" />
            ) : (
              data && (
                <StockMoversCard
                  gainers={data.gainers}
                  losers={data.losers}
                  mostActive={data.mostActive}
                />
              )
            )}
          </div>
          <div className="xl:col-span-2">
            {isLoading ? (
              <Skeleton h="h-[480px]" />
            ) : (
              data?.sectors && <SectorTable sectors={data.sectors} />
            )}
          </div>
        </section>

        {/* ── Market Heatmap ── */}
        <section className="mb-5">
          {isLoading ? (
            <Skeleton h="h-[520px]" />
          ) : (
            data?.heatmap && <MarketHeatmap heatmap={data.heatmap} />
          )}
        </section>

        {/* ── Phase 3 Live Block ── */}
        <section className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <div className="text-sm font-semibold text-gray-900">Now Live — Phase 3</div>
              <div className="text-xs text-gray-500 mt-0.5">
                DB-backed alerts, market heatmap, Telegram notifications & triggered history
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 bg-green-50 text-green-700 rounded-full px-3 py-1 text-xs font-medium border border-green-200">
              ✓ Live
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {[
              {
                label: 'DB-Backed Alerts',
                desc: 'Price, RSI & volume alerts persisted in PostgreSQL — create, toggle, delete and check in real time',
                href: '/alerts',
              },
              {
                label: 'Market Heatmap',
                desc: 'NSE stock heatmap grouped by sector — colour-coded by daily % change with size by market cap',
                href: '/',
              },
              {
                label: 'Alert History Log',
                desc: 'Every triggered alert logged with price at trigger, timestamp and full audit trail',
                href: '/alerts',
              },
              {
                label: 'Telegram Alerts',
                desc: 'Set TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID to receive instant Telegram messages on trigger',
                href: '/alerts',
              },
            ].map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="block border border-gray-200 rounded-lg p-4 hover:border-blue-300 hover:bg-blue-50 transition-colors duration-100"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm font-semibold text-gray-900">{item.label}</span>
                  <ChevronRight size={13} className="text-gray-400 shrink-0" />
                </div>
                <p className="text-xs text-gray-500 leading-relaxed">{item.desc}</p>
              </Link>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="max-w-[1600px] mx-auto px-6 py-4 mt-4">
        <div className="border-t border-gray-200 pt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-gray-400">
            <span className="font-medium text-gray-600">TradeScan India</span> &middot; NSE &amp;
            BSE data &middot; All times in IST (Asia/Kolkata)
          </p>
          <p className="text-xs text-gray-400">
            For educational purposes only. Not investment advice.
          </p>
        </div>
      </footer>
    </div>
  );
}
