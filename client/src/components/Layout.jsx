import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Camera,
  Package,
  MessageSquare,
  FileText,
  LogOut,
  CheckCircle2,
  AlertCircle,
  UserCog,
} from 'lucide-react';
import Logo from './Logo';
<<<<<<< HEAD
import ThemeToggle from './ThemeToggle';
=======
import OwnerProfileModal from './OwnerProfileModal';
>>>>>>> b0cfacdc37f2553c7ff9d94cd6ede6bebacffb16
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import { LANGUAGES } from '../i18n/translations';

const NAV_ITEMS = [
  { to: '/', label: 'Upload Invoice', icon: Camera, end: true },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/stock', label: 'Stock', icon: Package },
  { to: '/ask-ai', label: 'Ask AI', icon: MessageSquare },
  { to: '/invoices', label: 'Invoices', icon: FileText },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { pendingInvoices, lowStockItems, lang, setLang, toast } = useAppData();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-surface text-ink">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-card lg:flex">
        <div className="border-b border-border px-5 py-5">
          <NavLink to="/" className="inline-block">
            <Logo />
          </NavLink>
          <p className="mt-1.5 text-xs font-bold text-muted">
            Your Business, Simplified.
          </p>
        </div>

        <nav className="flex-1 space-y-1.5 p-3" aria-label="Main menu">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const badge =
              item.to === '/invoices' && pendingInvoices.length > 0
                ? pendingInvoices.length
                : item.to === '/stock' && lowStockItems.length > 0
                ? lowStockItems.length
                : 0;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-[46px] items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors ${
                    isActive
                      ? 'bg-brand-yellow text-brand-black'
                      : 'text-ink hover:bg-surface'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-3">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-full ${
                          isActive ? 'bg-emphasis text-brand-yellow' : 'bg-surface text-ink border border-border'
                        }`}
                      >
                        <Icon className="h-4 w-4" strokeWidth={2} />
                      </span>
                      {item.label}
                    </span>
                    {badge > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                          isActive
                            ? 'bg-emphasis text-white'
                            : 'bg-brand-yellow text-brand-black'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

<<<<<<< HEAD
        <div className="space-y-3 border-t border-border p-4">
          <div className="rounded-xl border border-border bg-surface p-3">
            <p className="truncate text-sm font-bold text-ink">
              {user?.shopname || user?.businessName || user?.name || 'Shop Owner'}
            </p>
            <p className="truncate text-xs text-muted">
=======
        <div className="space-y-3 border-t border-[#E4E4DF] p-4">
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="w-full cursor-pointer rounded-xl border border-[#E4E4DF] bg-white p-3 text-left transition-colors hover:border-[#111111]"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-bold text-[#111111]">
                {user?.shopname || user?.businessName || user?.name || 'Shop Owner'}
              </p>
              <UserCog className="h-4 w-4 shrink-0 text-[#666666]" />
            </div>
            <p className="truncate text-xs text-[#666666]">
>>>>>>> b0cfacdc37f2553c7ff9d94cd6ede6bebacffb16
              {user?.email || user?.phone || ''}
            </p>
            <p className="mt-1 text-[11px] font-bold text-[#111111] underline decoration-[#FFC914] decoration-2 underline-offset-2">
              {user?.payerBankDetails?.bankName
                ? `${user.payerBankDetails.bankName} · Edit details`
                : 'Add shop bank details'}
            </p>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-bold text-ink transition-colors hover:bg-emphasis hover:text-white"
          >
            <LogOut className="h-4 w-4" strokeWidth={2} />
            Log out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <NavLink to="/" className="lg:hidden">
              <Logo compact />
            </NavLink>
            <span className="truncate text-sm font-bold text-ink sm:text-base">
              {user?.shopname || user?.businessName || 'UdyamOS'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <div
              className="hidden items-center rounded-xl border border-border bg-card p-0.5 sm:inline-flex"
              role="group"
              aria-label="Language"
            >
              {LANGUAGES.map((item) => {
                const active = lang === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLang(item.code)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? 'bg-emphasis text-white'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E4E4DF] bg-white px-3 text-xs font-bold text-[#111111] hover:bg-[#F5F6F1]"
              title="Shop Profile & Payer Bank Details"
            >
              <UserCog className="h-4 w-4" strokeWidth={2} />
              <span className="hidden sm:inline">Shop Bank</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-ink hover:bg-card lg:hidden"
              aria-label="Log out"
              title="Log out"
            >
              <LogOut className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>

      <nav
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-border bg-surface px-1 py-1.5 lg:hidden"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-bold transition-colors ${
                  isActive ? 'bg-brand-yellow text-brand-black' : 'text-muted'
                }`
              }
            >
              <Icon className="h-5 w-5" strokeWidth={2} />
              <span className="truncate max-w-full">
                {item.label === 'Upload Invoice' ? 'Upload' : item.label}
              </span>
            </NavLink>
          );
        })}
      </nav>

      {toast && (
        <div
          className={`fixed bottom-20 right-4 z-50 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold lg:bottom-6 lg:right-6 ${
            toast.tone === 'error'
              ? 'border-ink bg-emphasis text-white'
              : 'border-ink bg-emphasis text-white'
          }`}
          role="status"
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-brand-yellow" strokeWidth={2} />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-yellow" strokeWidth={2} />
          )}
          <span>{toast.message}</span>
        </div>
      )}
      {profileOpen && <OwnerProfileModal onClose={() => setProfileOpen(false)} />}
    </div>
  );
}
