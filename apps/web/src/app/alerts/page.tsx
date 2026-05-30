'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import Navigation from '@/components/navigation';
import {
  Bell,
  Plus,
  X,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Activity,
  Clock,
  Trash2,
  RefreshCw,
  History,
  Check,
  Send,
  Info,
  Play,
  Pause,
  ExternalLink,
  Zap,
} from 'lucide-react';
import { MOCK_UNIVERSE } from '@/app/api/utils/mock-data';
import { generateOHLCV } from '@/app/api/utils/ohlcv-generator';

// ─── Types ────────────────────────────────────────────────────────────────────
interface DbAlert {
  id: number;
  user_id: string;
  symbol: string;
  alert_type: string;
  condition: { type: string; threshold: number };
  is_active: boolean;
  triggered_at: string | null;
  created_at: string;
}

interface HistoryEntry {
  id: number;
  alert_id: number;
  symbol: string;
  message: string;
  price_at_trigger: number;
  triggered_at: string;
  alert_type: string;
  condition: { type: string; threshold: number };
}

interface CheckResult {
  checked: number;
  triggered: number;
  triggeredAlerts: { symbol: string; message: string; currentPrice: number; pricePct: number }[];
}

const USER_ID = 'guest';
const AUTO_CHECK_INTERVAL = 60; // seconds

const ALERT_TYPE_LABELS: Record<string, string> = {
  price_above: 'Price Above',
  price_below: 'Price Below',
  rsi_above: 'RSI Above',
  rsi_below: 'RSI Below',
  volume_surge: 'Volume Surge',
};

function fmtPrice(v: number) {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v);
}

function fmtDate(iso: string) {
  try {
    const clean = iso.replace('T', ' ');
    const [datePart, timePart] = clean.split(' ');
    if (!datePart) return iso;
    const parts = datePart.split('-');
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    const monthStr = months[parseInt(parts[1] ?? '1') - 1] ?? parts[1];
    const dayStr = parts[2] ?? '';
    const timeStr = timePart ? timePart.slice(0, 5) : '';
    return `${dayStr} ${monthStr} ${timeStr}`;
  } catch {
    return iso;
  }
}

// ─── Hooks ────────────────────────────────────────────────────────────────────
function useAlerts() {
  return useQuery<{ alerts: DbAlert[] }>({
    queryKey: ['alerts', USER_ID],
    queryFn: async () => {
      const res = await fetch(`/api/alerts?user_id=${USER_ID}`);
      if (!res.ok) throw new Error('Failed to load alerts');
      return res.json() as Promise<{ alerts: DbAlert[] }>;
    },
    refetchInterval: 60000,
    staleTime: 30000,
  });
}

function useAlertHistory() {
  return useQuery<{ history: HistoryEntry[] }>({
    queryKey: ['alert-history', USER_ID],
    queryFn: async () => {
      const res = await fetch(`/api/alerts/history?user_id=${USER_ID}`);
      if (!res.ok) throw new Error('Failed to load history');
      return res.json() as Promise<{ history: HistoryEntry[] }>;
    },
    staleTime: 30000,
  });
}

// ─── Alert Card ───────────────────────────────────────────────────────────────
function AlertCard({
  alert,
  onDelete,
  onToggle,
}: {
  alert: DbAlert;
  onDelete: () => void;
  onToggle: () => void;
}) {
  const type = alert.alert_type;
  const { threshold } = alert.condition;
  const isAbove = type === 'price_above' || type === 'rsi_above';
  const isPrice = type === 'price_above' || type === 'price_below';
  const triggered = !!alert.triggered_at;

  return (
    <div
      className={`bg-white rounded-xl border p-4 transition-all duration-100 ${
        triggered
          ? 'border-orange-200 bg-orange-50'
          : alert.is_active
            ? 'border-gray-200'
            : 'border-gray-100 opacity-60'
      }`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              triggered ? 'bg-orange-100' : isAbove ? 'bg-green-50' : 'bg-red-50'
            }`}
          >
            {triggered ? (
              <AlertTriangle size={14} className="text-orange-600" />
            ) : isAbove ? (
              <TrendingUp size={14} className="text-green-600" />
            ) : (
              <TrendingDown size={14} className="text-red-600" />
            )}
          </div>
          <div>
            <div className="text-sm font-semibold text-gray-900">{alert.symbol}</div>
            <div className="text-[11px] text-gray-500">
              {MOCK_UNIVERSE.find((s) => s.symbol === alert.symbol)?.name ?? alert.symbol}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {triggered && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-orange-700 bg-orange-100 rounded-full px-2 py-0.5">
              <AlertTriangle size={8} /> Triggered
            </span>
          )}
          <button
            onClick={onToggle}
            disabled={triggered}
            className={`relative w-9 h-5 rounded-full transition-colors duration-200 disabled:opacity-40 ${alert.is_active ? 'bg-blue-600' : 'bg-gray-200'}`}
          >
            <span
              className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform duration-200 ${alert.is_active ? 'translate-x-4' : 'translate-x-0.5'}`}
            />
          </button>
          <button
            onClick={onDelete}
            className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-red-500 transition-colors"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="text-[10px] text-gray-400 font-medium uppercase tracking-wide">
            Condition
          </div>
          <div className="text-sm font-semibold text-gray-800 mt-0.5">
            {ALERT_TYPE_LABELS[type]}{' '}
            <span className={isAbove ? 'text-green-600' : 'text-red-600'}>
              {isPrice
                ? `₹${fmtPrice(threshold)}`
                : type === 'volume_surge'
                  ? `${threshold}x avg`
                  : threshold.toFixed(0)}
            </span>
          </div>
        </div>
        <div>
          <div className="text-[10px] text-gray-400 font-medium uppercase tracking-wide">
            Status
          </div>
          <div
            className={`text-sm font-semibold mt-0.5 ${triggered ? 'text-orange-600' : alert.is_active ? 'text-green-600' : 'text-gray-400'}`}
          >
            {triggered ? 'Triggered' : alert.is_active ? 'Watching' : 'Paused'}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 mt-3 pt-3 border-t border-gray-100">
        <div className="flex items-center gap-1 text-[10px] text-gray-400">
          <Clock size={9} /> {fmtDate(alert.created_at)}
        </div>
        {alert.triggered_at && (
          <div className="flex items-center gap-1 text-[10px] text-orange-600">
            <Check size={9} /> {fmtDate(alert.triggered_at)}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Create Alert Modal ───────────────────────────────────────────────────────
function CreateAlertModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (data: {
    symbol: string;
    alert_type: string;
    condition: { type: string; threshold: number };
  }) => void;
}) {
  const [symbol, setSymbol] = useState('RELIANCE');
  const [alertType, setAlertType] = useState('price_above');
  const [threshold, setThreshold] = useState('');
  const [search, setSearch] = useState('');

  const isPrice = alertType === 'price_above' || alertType === 'price_below';
  const filteredStocks = MOCK_UNIVERSE.filter(
    (s) =>
      s.symbol.toLowerCase().includes(search.toLowerCase()) ||
      s.name.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 8);

  const bars = generateOHLCV(symbol, 5);
  const currentPrice = bars[bars.length - 1]?.close ?? 0;

  function handleSubmit() {
    if (!threshold) return;
    onCreate({
      symbol,
      alert_type: alertType,
      condition: { type: alertType, threshold: parseFloat(threshold) },
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-md shadow-lg">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <Bell size={15} className="text-blue-600" />
            <span className="text-sm font-semibold text-gray-900">Create New Alert</span>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100 text-gray-400">
            <X size={15} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="text-xs font-medium text-gray-500 uppercase tracking-wide block mb-1.5">
              Stock Symbol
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
                <div className="absolute z-10 top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-md overflow-hidden max-h-40 overflow-y-auto">
                  {filteredStocks.map((s) => (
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
            <p className="text-[10px] text-gray-400 mt-1">
              Current price: ₹{fmtPrice(currentPrice)}
            </p>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-500 uppercase tracking-wide block mb-1.5">
              Alert Type
            </label>
            <select
              value={alertType}
              onChange={(e) => setAlertType(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="price_above">Price rises above</option>
              <option value="price_below">Price falls below</option>
              <option value="rsi_above">RSI(14) rises above</option>
              <option value="rsi_below">RSI(14) falls below</option>
              <option value="volume_surge">Volume surge (Nx avg)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-500 uppercase tracking-wide block mb-1.5">
              {isPrice
                ? 'Target Price (₹)'
                : alertType === 'volume_surge'
                  ? 'Volume Multiplier'
                  : 'RSI Level'}
            </label>
            <input
              type="number"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              placeholder={
                isPrice ? fmtPrice(currentPrice) : alertType === 'volume_surge' ? '2' : '70'
              }
              className="w-full px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 px-5 pb-5">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!threshold}
            className="flex-1 px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            Create Alert
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── History Tab ──────────────────────────────────────────────────────────────
function HistoryTab() {
  const { data, isLoading, isError } = useAlertHistory();
  const history = data?.history ?? [];

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-xl border border-gray-200 p-4 h-16 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-5 text-center">
        <p className="text-sm text-red-700">Failed to load alert history.</p>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 py-20 flex flex-col items-center gap-3">
        <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center">
          <History size={22} className="text-gray-400" />
        </div>
        <p className="text-sm font-semibold text-gray-900">No triggered alerts yet</p>
        <p className="text-xs text-gray-500 text-center max-w-xs">
          Create alerts and click "Check Now" — triggered ones will be logged here with full
          details.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="grid grid-cols-12 px-5 py-2.5 bg-gray-50 border-b border-gray-100">
        <div className="col-span-2 text-[11px] font-medium text-gray-500 uppercase tracking-wide">
          Symbol
        </div>
        <div className="col-span-6 text-[11px] font-medium text-gray-500 uppercase tracking-wide">
          Message
        </div>
        <div className="col-span-2 text-[11px] font-medium text-gray-500 uppercase tracking-wide text-right">
          Trigger Price
        </div>
        <div className="col-span-2 text-[11px] font-medium text-gray-500 uppercase tracking-wide text-right">
          Time (IST)
        </div>
      </div>
      {history.map((entry, i) => (
        <div
          key={entry.id}
          className={`grid grid-cols-12 px-5 py-3 hover:bg-gray-50 transition-colors ${i < history.length - 1 ? 'border-b border-gray-50' : ''}`}
        >
          <div className="col-span-2">
            <span className="text-sm font-semibold text-gray-900">{entry.symbol}</span>
          </div>
          <div className="col-span-6 pr-4">
            <span className="text-xs text-gray-600 leading-relaxed">{entry.message}</span>
          </div>
          <div className="col-span-2 text-right">
            <span className="text-xs font-medium text-gray-800">
              ₹{fmtPrice(Number(entry.price_at_trigger))}
            </span>
          </div>
          <div className="col-span-2 text-right">
            <span className="text-[10px] text-gray-400">{fmtDate(entry.triggered_at)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AlertsPage() {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'triggered'>('all');
  const [tab, setTab] = useState<'alerts' | 'history'>('alerts');
  const [autoCheck, setAutoCheck] = useState(false);
  const [countdown, setCountdown] = useState(AUTO_CHECK_INTERVAL);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoCheckRef = useRef(false);

  const { data, isLoading, isError, refetch, isFetching } = useAlerts();
  const alerts = data?.alerts ?? [];

  // ── Check mutation ──
  const checkMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/alerts/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: USER_ID }),
      });
      if (!res.ok) throw new Error('Check failed');
      return res.json() as Promise<CheckResult>;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['alerts', USER_ID] });
      queryClient.invalidateQueries({ queryKey: ['alert-history', USER_ID] });
      if (result.triggered > 0) {
        result.triggeredAlerts.forEach((a) => {
          toast.warning(`🔔 ${a.symbol}: ${a.message}`, { duration: 8000 });
        });
      } else {
        toast.success(
          `Checked ${result.checked} alert${result.checked !== 1 ? 's' : ''} — no triggers`,
          { duration: 3000 }
        );
      }
    },
    onError: () => toast.error('Alert check failed'),
  });

  // ── Telegram test mutation ──
  const telegramTestMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/alerts/telegram-test', { method: 'POST' });
      const data = (await res.json()) as {
        ok: boolean;
        message?: string;
        error?: string;
        hint?: string;
      };
      if (!data.ok) throw new Error(data.error ?? 'Test failed');
      return data;
    },
    onSuccess: () =>
      toast.success('✅ Telegram test message sent! Check your bot.', { duration: 6000 }),
    onError: (err: Error) =>
      toast.error(`❌ Telegram test failed: ${err.message}`, { duration: 8000 }),
  });

  // ── Other mutations ──
  const createMutation = useMutation({
    mutationFn: async (payload: {
      symbol: string;
      alert_type: string;
      condition: { type: string; threshold: number };
    }) => {
      const res = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, user_id: USER_ID }),
      });
      if (!res.ok) throw new Error('Failed to create alert');
      return res.json() as Promise<{ alert: DbAlert }>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts', USER_ID] });
      toast.success('Alert created');
    },
    onError: () => toast.error('Failed to create alert'),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: number; is_active: boolean }) => {
      const res = await fetch(`/api/alerts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active }),
      });
      if (!res.ok) throw new Error('Failed to toggle');
      return res.json() as Promise<{ alert: DbAlert }>;
    },
    onSuccess: (_, { is_active }) => {
      queryClient.invalidateQueries({ queryKey: ['alerts', USER_ID] });
      toast.success(is_active ? 'Alert enabled' : 'Alert paused');
    },
    onError: () => toast.error('Failed to update alert'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/alerts/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      return res.json() as Promise<{ success: boolean }>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts', USER_ID] });
      toast.success('Alert deleted');
    },
    onError: () => toast.error('Failed to delete alert'),
  });

  // ── Auto-check countdown ──
  const runCheck = useCallback(() => {
    checkMutation.mutate();
    setCountdown(AUTO_CHECK_INTERVAL);
  }, [checkMutation]);

  useEffect(() => {
    autoCheckRef.current = autoCheck;
  }, [autoCheck]);

  useEffect(() => {
    if (countdownRef.current) clearInterval(countdownRef.current);

    if (autoCheck) {
      setCountdown(AUTO_CHECK_INTERVAL);
      countdownRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            if (autoCheckRef.current) {
              checkMutation.mutate();
            }
            return AUTO_CHECK_INTERVAL;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoCheck]);

  const visible = alerts.filter((a) => {
    if (filter === 'active') return a.is_active && !a.triggered_at;
    if (filter === 'triggered') return !!a.triggered_at;
    return true;
  });

  const activeCount = alerts.filter((a) => a.is_active && !a.triggered_at).length;
  const triggeredCount = alerts.filter((a) => !!a.triggered_at).length;
  const canCheck = activeCount > 0 && !checkMutation.isPending;
  const progressPct = ((AUTO_CHECK_INTERVAL - countdown) / AUTO_CHECK_INTERVAL) * 100;

  // App URL for cron instructions
  const appUrl = typeof window !== 'undefined' ? window.location.origin : 'https://your-app.com';

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      {showCreate && (
        <CreateAlertModal
          onClose={() => setShowCreate(false)}
          onCreate={(payload) => createMutation.mutate(payload)}
        />
      )}

      <main className="max-w-[1600px] mx-auto px-4 md:px-6 py-5">
        {/* ── Header ── */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-xl font-semibold text-gray-900 tracking-tight flex items-center gap-2">
              <Bell size={18} className="text-blue-600" /> Price Alerts
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              DB-backed — create conditions, auto-check triggers, get Telegram notifications
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Auto-check toggle with countdown */}
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-colors ${autoCheck ? 'bg-green-50 border-green-200' : 'bg-white border-gray-200'}`}
            >
              <button
                onClick={() => setAutoCheck((v) => !v)}
                disabled={!canCheck && !autoCheck}
                className="flex items-center gap-1.5 text-xs font-medium disabled:opacity-50"
              >
                {autoCheck ? (
                  <Pause size={11} className="text-green-600" />
                ) : (
                  <Play size={11} className="text-gray-500" />
                )}
                <span className={autoCheck ? 'text-green-700' : 'text-gray-600'}>
                  {autoCheck ? 'Auto-Check ON' : 'Auto-Check'}
                </span>
              </button>
              {autoCheck && (
                <div className="flex items-center gap-1.5">
                  <div className="w-16 h-1 rounded-full bg-green-100 overflow-hidden">
                    <div
                      className="h-full bg-green-500 rounded-full transition-all duration-1000"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-green-700 w-6 text-right">
                    {countdown}s
                  </span>
                </div>
              )}
            </div>

            <button
              onClick={runCheck}
              disabled={!canCheck}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 border border-gray-200 bg-white rounded-lg hover:border-gray-300 transition-colors disabled:opacity-50"
            >
              {checkMutation.isPending ? (
                <RefreshCw size={11} className="animate-spin" />
              ) : (
                <Activity size={11} />
              )}
              Check Now
            </button>
            <button
              onClick={() => void refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 border border-gray-200 bg-white rounded-lg hover:border-gray-300 transition-colors disabled:opacity-50"
            >
              <RefreshCw size={11} className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus size={14} /> New Alert
            </button>
          </div>
        </div>

        {/* ── Stats ── */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          {[
            {
              label: 'Total Alerts',
              value: alerts.length,
              icon: Bell,
              color: 'text-blue-600 bg-blue-50',
            },
            {
              label: 'Active',
              value: activeCount,
              icon: Activity,
              color: 'text-green-600 bg-green-50',
            },
            {
              label: 'Triggered',
              value: triggeredCount,
              icon: AlertTriangle,
              color: 'text-orange-600 bg-orange-50',
            },
          ].map(({ label, value, icon: Icon, color }) => (
            <div
              key={label}
              className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-3"
            >
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
                <Icon size={16} />
              </div>
              <div>
                <div className="text-xl font-semibold text-gray-900">{isLoading ? '–' : value}</div>
                <div className="text-xs text-gray-500">{label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ── Tabs ── */}
        <div className="flex items-center gap-0 border-b border-gray-200 mb-4">
          {[
            { key: 'alerts' as const, label: 'My Alerts', icon: Bell },
            { key: 'history' as const, label: 'Triggered History', icon: History },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-1.5 text-sm py-3 px-5 border-b-2 transition-colors duration-100 -mb-[1px] ${
                tab === key
                  ? 'text-gray-900 font-medium border-blue-600'
                  : 'text-gray-500 font-normal border-transparent hover:text-gray-700'
              }`}
            >
              <Icon size={13} />
              {label}
              {key === 'history' && triggeredCount > 0 && (
                <span className="ml-1 bg-orange-100 text-orange-700 text-[10px] font-semibold rounded-full px-1.5 py-0.5">
                  {triggeredCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === 'history' ? (
          <HistoryTab />
        ) : (
          <>
            <div className="flex items-center gap-2 mb-4">
              {(['all', 'active', 'triggered'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`capitalize text-sm font-medium px-4 py-1.5 rounded-lg border transition-colors ${
                    filter === f
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {isError && (
              <div className="mb-4 bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
                Could not load alerts from the database.
              </div>
            )}

            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="bg-white rounded-xl border border-gray-200 p-4 h-36 animate-pulse"
                  />
                ))}
              </div>
            ) : visible.length === 0 ? (
              <div className="bg-white rounded-xl border border-gray-200 py-20 flex flex-col items-center gap-3">
                <div className="w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center">
                  <Bell size={24} className="text-blue-600" />
                </div>
                <p className="text-sm font-semibold text-gray-900">
                  {filter === 'all' ? 'No alerts yet' : `No ${filter} alerts`}
                </p>
                <p className="text-xs text-gray-500 text-center max-w-xs">
                  {filter === 'all'
                    ? 'Create price alerts to get notified when stocks hit your target conditions.'
                    : 'Try switching to "All" to see all your alerts.'}
                </p>
                {filter === 'all' && (
                  <button
                    onClick={() => setShowCreate(true)}
                    className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg"
                  >
                    <Plus size={13} /> Create First Alert
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {visible.map((alert) => (
                  <AlertCard
                    key={alert.id}
                    alert={alert}
                    onDelete={() => deleteMutation.mutate(alert.id)}
                    onToggle={() =>
                      toggleMutation.mutate({ id: alert.id, is_active: !alert.is_active })
                    }
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* ── Info boxes ── */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Telegram setup */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center shrink-0 mt-0.5">
                <Send size={14} className="text-blue-600" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="text-sm font-semibold text-blue-900">Telegram Notifications</div>
                  <button
                    onClick={() => telegramTestMutation.mutate()}
                    disabled={telegramTestMutation.isPending}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 shrink-0"
                  >
                    {telegramTestMutation.isPending ? (
                      <RefreshCw size={9} className="animate-spin" />
                    ) : (
                      <Zap size={9} />
                    )}
                    Send Test
                  </button>
                </div>
                <p className="text-xs text-blue-700 leading-relaxed mb-2">
                  Rich alert messages with price, % change &amp; condition details — sent to your
                  Telegram bot instantly on trigger.
                </p>
                <ol className="text-[11px] text-blue-700 space-y-0.5 list-decimal list-inside mb-2">
                  <li>
                    Create a bot with{' '}
                    <span className="font-mono bg-blue-100 px-1 rounded">@BotFather</span> → copy
                    the token
                  </li>
                  <li>
                    Get your chat ID from{' '}
                    <span className="font-mono bg-blue-100 px-1 rounded">@userinfobot</span>
                  </li>
                  <li>
                    Add{' '}
                    <span className="font-mono bg-blue-100 px-1 rounded">TELEGRAM_BOT_TOKEN</span> +{' '}
                    <span className="font-mono bg-blue-100 px-1 rounded">TELEGRAM_CHAT_ID</span> as
                    env vars
                  </li>
                  <li>
                    Click <strong>Send Test</strong> to verify
                  </li>
                </ol>
              </div>
            </div>
          </div>

          {/* Cron / external trigger */}
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center shrink-0 mt-0.5">
                <Info size={14} className="text-gray-600" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="text-sm font-semibold text-gray-900">Run Every Minute (Cron)</div>
                  <a
                    href="https://cron-job.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:border-gray-300 transition-colors shrink-0"
                  >
                    <ExternalLink size={9} />
                    cron-job.org
                  </a>
                </div>
                <p className="text-xs text-gray-600 leading-relaxed mb-2">
                  Use the cron endpoint so alerts fire even when you're not on the page:
                </p>
                <div className="bg-white border border-gray-200 rounded-lg px-3 py-2 font-mono text-[10px] text-gray-700 break-all mb-2">
                  GET {appUrl}/api/alerts/cron?secret=YOUR_CRON_SECRET
                </div>
                <ul className="text-[11px] text-gray-500 space-y-0.5">
                  <li>
                    — Set <span className="font-mono bg-gray-100 px-1 rounded">CRON_SECRET</span>{' '}
                    env var to lock the endpoint
                  </li>
                  <li>— Paste the URL into cron-job.org, UptimeRobot, or GitHub Actions</li>
                  <li>— Checks ALL active alerts across all users every minute</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
