import { useState } from 'react';
import { Menu, X, Building2, FileSpreadsheet, Wallet } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Logo from './Logo';
import { LANGUAGES } from '../i18n/translations';
import { formatINR } from '../utils/format';

export default function Navbar({
  t,
  lang,
  onLangChange,
  budget,
  pendingCount,
  apiStatus,
  onOpenDrawer,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const hasBudget = Boolean(budget && budget.limit > 0);
  const remaining = hasBudget ? Math.max(0, budget.limit - budget.spent) : 0;
  const usedRatio = hasBudget ? Math.min(100, (budget.spent / budget.limit) * 100) : 0;
  const remainingRatio = hasBudget ? (remaining / budget.limit) * 100 : 100;

  const barColor =
    remainingRatio < 15
      ? 'bg-[#DC2626]'
      : remainingRatio < 35
      ? 'bg-[#B45309]'
      : 'bg-[#059669]';

  const statusDot =
    apiStatus === 'online'
      ? 'bg-[#059669]'
      : apiStatus === 'loading'
      ? 'bg-[#94A3B8] animate-pulse-subtle'
      : 'bg-[#DC2626]';

  const navLinks = [
    { href: '#scan-invoice', label: t.nav.scan },
    { href: '#how-it-works', label: t.nav.howItWorks },
    { href: '#pending-approvals', label: t.nav.approvals, badge: pendingCount },
    { href: '#features', label: t.nav.features },
    { href: '#payment-log', label: t.nav.log },
  ];

  const handleLinkClick = () => {
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E5E7EB]/90 bg-[#FAF9F6]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-2 px-4 sm:px-6">
        <div className="flex shrink-0 items-center gap-2">
          <a href="#scan-invoice" className="inline-flex items-center focus:outline-none">
            <Logo />
          </a>
          <span className="hidden items-center gap-1 whitespace-nowrap rounded-full border border-[#E5E7EB] bg-white px-2 py-0.5 font-mono text-[9.5px] font-semibold tracking-wider text-[#475569] sm:inline-flex">
            <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
            {t.brand.mode}
          </span>
        </div>

        <nav className="hidden items-center gap-0.5 xl:flex 2xl:gap-1" aria-label="Primary navigation">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[12px] font-medium text-[#475569] transition-colors hover:bg-black/[0.04] hover:text-[#0F172A] 2xl:px-2.5 2xl:text-[13px]"
            >
              {item.label}
              {item.badge > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-1 font-mono text-[10px] font-semibold text-[#B45309] tabular-nums">
                  {item.badge}
                </span>
              )}
            </a>
          ))}
          <span className="mx-1 h-4 w-px bg-[#E5E7EB]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onOpenDrawer('suppliers')}
            className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[12px] font-medium text-[#0F172A] transition-colors hover:bg-black/[0.04] 2xl:px-2.5 2xl:text-[13px]"
          >
            <Building2 className="h-3.5 w-3.5 shrink-0 text-[#475569]" strokeWidth={1.75} />
            {t.nav.suppliers}
          </button>
          <button
            type="button"
            onClick={() => onOpenDrawer('pos')}
            className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[12px] font-medium text-[#0F172A] transition-colors hover:bg-black/[0.04] 2xl:px-2.5 2xl:text-[13px]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-[#475569]" strokeWidth={1.75} />
            {t.nav.pos}
          </button>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {hasBudget ? (
            <a
              href="#budget-guard"
              className="hidden flex-col rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-[#D1D5DB] md:flex"
            >
              <div className="flex items-center gap-1 whitespace-nowrap text-[10.5px] leading-none">
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {formatINR(remaining)}
                </span>
                <span className="text-[#94A3B8]">/</span>
                <span className="font-mono text-[#64748B] tabular-nums">
                  {formatINR(budget.limit)}
                </span>
                <span className="hidden text-[#475569] 2xl:inline">{t.nav.remainingSuffix}</span>
              </div>
              <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                  style={{ width: `${usedRatio}%` }}
                />
              </div>
            </a>
          ) : (
            <a
              href="#budget-guard"
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-[#111827] hover:bg-[#FAF9F6] md:inline-flex"
            >
              <Wallet className="h-3.5 w-3.5 text-[#059669]" strokeWidth={1.75} />
              {t.nav.setBudget}
            </a>
          )}

          <div
            className="inline-flex items-center rounded-lg border border-[#E5E7EB] bg-white p-0.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            role="group"
            aria-label="Language switcher"
          >
            {LANGUAGES.map((item) => {
              const active = lang === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onLangChange(item.code)}
                  title={item.fullName}
                  className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-semibold transition-all ${
                    active
                      ? 'bg-[#111827] text-white shadow-sm'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#0F172A] transition-colors hover:bg-[#F3F4F6] xl:hidden"
            aria-label={t.nav.menu}
          >
            {mobileOpen ? (
              <X className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="overflow-hidden border-t border-[#E5E7EB] bg-white xl:hidden"
          >
            <div className="space-y-1 px-4 py-3">
              {hasBudget ? (
                <a
                  href="#budget-guard"
                  onClick={handleLinkClick}
                  className="mb-2 flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 md:hidden"
                >
                  <span className="text-xs font-medium text-[#475569]">
                    {t.budget.remainingBudget}
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                    {formatINR(remaining)} / {formatINR(budget.limit)}
                  </span>
                </a>
              ) : (
                <a
                  href="#budget-guard"
                  onClick={handleLinkClick}
                  className="mb-2 flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-[#0F172A] md:hidden"
                >
                  <Wallet className="h-3.5 w-3.5 text-[#059669]" strokeWidth={1.75} />
                  {t.nav.setBudget}
                </a>
              )}

              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={handleLinkClick}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#FAF9F6]"
                >
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#B45309] tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </a>
              ))}

              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#E5E7EB] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenDrawer('suppliers');
                  }}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-[#0F172A]"
                >
                  <Building2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {t.nav.suppliers}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenDrawer('pos');
                  }}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-[#0F172A]"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {t.nav.pos}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
