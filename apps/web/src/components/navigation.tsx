'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  TrendingUp,
  Bell,
  Settings,
  BarChart2,
  ScanLine,
  LayoutDashboard,
  BookMarked,
  Briefcase,
  ChevronDown,
} from 'lucide-react';

const NAV_LINKS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/scanner', label: 'Scanner', icon: ScanLine },
  { href: '/stocks', label: 'Stocks', icon: BarChart2 },
  { href: '/charts', label: 'Charts', icon: TrendingUp },
  { href: '/portfolio', label: 'Portfolio', icon: Briefcase },
  { href: '/alerts', label: 'Alerts', icon: Bell },
];

function ISTClock() {
  const [time, setTime] = useState('');

  useEffect(() => {
    const tick = () => {
      const t = new Date().toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setTime(t);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <span suppressHydrationWarning className="text-xs font-medium text-gray-500 tabular-nums">
      {time} IST
    </span>
  );
}

function MarketStatusPill() {
  const [status, setStatus] = useState<{ isOpen: boolean; session: string } | null>(null);

  useEffect(() => {
    const check = () => {
      const istStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
      const ist = new Date(istStr);
      const day = ist.getDay();
      const totalMin = ist.getHours() * 60 + ist.getMinutes();
      const isOpen = day !== 0 && day !== 6 && totalMin >= 9 * 60 + 15 && totalMin <= 15 * 60 + 30;
      const session = isOpen
        ? 'Market Open'
        : totalMin < 9 * 60 + 15 && day !== 0 && day !== 6
          ? 'Pre-Market'
          : 'Market Closed';
      setStatus({ isOpen, session });
    };
    check();
    const id = setInterval(check, 60000);
    return () => clearInterval(id);
  }, []);

  if (!status) return null;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border ${
        status.isOpen
          ? 'border-green-200 text-green-700 bg-green-50'
          : 'border-gray-200 text-gray-600 bg-white'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          status.isOpen ? 'bg-green-500 animate-pulse' : 'bg-gray-400'
        }`}
      />
      {status.session}
    </span>
  );
}

export default function Navigation() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-[1600px] mx-auto px-4 md:px-6">
        <div className="flex items-center justify-between h-14">
          {/* Logo */}
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2 shrink-0">
              <div className="w-7 h-7 bg-blue-600 rounded-md flex items-center justify-center">
                <TrendingUp size={14} className="text-white" />
              </div>
              <span className="text-sm font-semibold text-gray-900 whitespace-nowrap">
                TradeScan <span className="text-blue-600">India</span>
              </span>
            </Link>

            {/* Desktop nav links */}
            <div className="hidden lg:flex items-center gap-0.5">
              {NAV_LINKS.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition-colors duration-100 ${
                      isActive
                        ? 'text-blue-600 font-medium bg-blue-50'
                        : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50 font-normal'
                    }`}
                  >
                    <link.icon size={14} />
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Right side */}
          <div className="flex items-center gap-2 md:gap-3">
            <ISTClock />
            <MarketStatusPill />

            <Link
              href="/alerts"
              className="hidden md:flex p-1.5 rounded-md hover:bg-gray-50 text-gray-500 hover:text-gray-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Bell size={16} />
            </Link>

            <Link
              href="/account/signin"
              className="hidden md:inline-flex items-center gap-1 bg-blue-600 text-white text-xs font-medium px-3 py-1.5 rounded-md hover:bg-blue-700 transition-colors"
            >
              Sign In
            </Link>

            {/* Mobile hamburger */}
            <button
              className="lg:hidden p-1.5 rounded-md hover:bg-gray-50 text-gray-500"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle menu"
            >
              <ChevronDown
                size={16}
                className={`transition-transform ${mobileOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </div>
        </div>

        {/* Mobile dropdown */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-gray-100 py-2">
            {NAV_LINKS.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 px-4 py-2.5 text-sm transition-colors ${
                    isActive
                      ? 'text-blue-600 font-medium bg-blue-50'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <link.icon size={15} />
                  {link.label}
                </Link>
              );
            })}
            <div className="px-4 py-2 border-t border-gray-100 mt-1">
              <Link
                href="/account/signin"
                className="block w-full text-center bg-blue-600 text-white text-sm font-medium px-4 py-2 rounded-md"
              >
                Sign In
              </Link>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
