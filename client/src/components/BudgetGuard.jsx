import { AlertTriangle, ShieldAlert, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { formatINR } from '../utils/format';

const PRESETS = [50000, 75000, 100000, 150000];

export default function BudgetGuard({ t, budget, reservedAmount, onUpdateLimit }) {
  const limit = Math.max(budget.spent, budget.limit);
  const remaining = Math.max(0, limit - budget.spent);
  const freeAfterHold = limit - budget.spent - reservedAmount;

  const spentPct = limit > 0 ? Math.min(100, (budget.spent / limit) * 100) : 0;
  const reservedPct =
    limit > 0 ? Math.min(100 - spentPct, (reservedAmount / limit) * 100) : 0;

  const bufferRatio = limit > 0 ? freeAfterHold / limit : 0;
  const isCritical = freeAfterHold < 0;
  const isLowCash = !isCritical && bufferRatio < 0.25;

  const minSlider = Math.max(25000, Math.ceil(budget.spent / 5000) * 5000);

  return (
    <section
      id="budget-guard"
      className="scroll-mt-20 border-b border-[#E5E7EB]/80 bg-white py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#64748B]">
              <span className="text-[#059669]">{t.budget.sectionTag}</span>
              <span className="h-px w-6 bg-[#CBD5E1]" />
              <span>{budget.weekLabel}</span>
            </div>
            <h2 className="mt-2 font-display text-[28px] font-bold tracking-[-0.025em] text-[#0F172A] sm:text-[32px]">
              {t.budget.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              {t.budget.subtitle}
            </p>
          </div>
        </div>

        <div className="mt-10 rounded-2xl border border-[#E5E7EB] bg-[#FAF9F6] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-7">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                {t.budget.weeklyLimit}
              </span>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
                {formatINR(limit)}
              </p>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <span className="h-2 w-2 rounded-full bg-[#059669]" />
                {t.budget.paidSpent}
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#059669] tabular-nums">
                {formatINR(budget.spent)}
              </p>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <span className="h-2 w-2 rounded-full bg-[#B45309]" />
                {t.budget.reservedHeld}
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#B45309] tabular-nums">
                {formatINR(reservedAmount)}
              </p>
            </div>

            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                {t.budget.remainingBudget}
              </span>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
                {formatINR(remaining)}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#64748B] tabular-nums">
                {t.budget.safeBuffer}:{' '}
                <span
                  className={`font-semibold ${
                    isCritical
                      ? 'text-[#DC2626]'
                      : isLowCash
                      ? 'text-[#B45309]'
                      : 'text-[#059669]'
                  }`}
                >
                  {formatINR(Math.max(0, freeAfterHold))}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex h-3.5 w-full overflow-hidden rounded-full border border-[#E5E7EB] bg-white p-0.5">
              <div
                className="h-full rounded-l-full bg-[#059669] transition-all duration-500"
                style={{ width: `${spentPct}%` }}
                title={`${t.budget.paidSpent}: ${formatINR(budget.spent)}`}
              />
              {reservedPct > 0 && (
                <div
                  className="h-full bg-[#F59E0B] transition-all duration-500"
                  style={{ width: `${reservedPct}%` }}
                  title={`${t.budget.reservedHeld}: ${formatINR(reservedAmount)}`}
                />
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#059669]" />
                  {t.budget.paidSpent} ({spentPct.toFixed(0)}%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                  {t.budget.reservedHeld} ({reservedPct.toFixed(0)}%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#E5E7EB]" />
                  {t.budget.safeBuffer} ({Math.max(0, 100 - spentPct - reservedPct).toFixed(0)}%)
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-4 rounded-xl border border-[#E5E7EB] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#FAF9F6]">
                <SlidersHorizontal className="h-4 w-4 text-[#0F172A]" strokeWidth={1.75} />
              </div>
              <div>
                <p className="text-xs font-bold text-[#0F172A]">{t.budget.adjustLabel}</p>
                <p className="text-[11px] text-[#64748B]">₹25,000 – ₹2,00,000 weekly</p>
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center lg:max-w-xl">
              <input
                type="range"
                min={minSlider}
                max={200000}
                step={2500}
                value={limit}
                onChange={(e) => onUpdateLimit(Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#E5E7EB] accent-[#111827]"
                aria-label={t.budget.adjustLabel}
              />
              <div className="relative w-full shrink-0 sm:w-36">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-[#64748B]">
                  ₹
                </span>
                <input
                  type="number"
                  min={minSlider}
                  max={500000}
                  step={1000}
                  value={limit}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    if (!Number.isNaN(next) && next >= budget.spent) {
                      onUpdateLimit(next);
                    }
                  }}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] py-2 pl-7 pr-3 font-mono text-xs font-bold text-[#0F172A] tabular-nums focus:border-[#111827] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={preset < budget.spent}
                  onClick={() => onUpdateLimit(preset)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors tabular-nums disabled:cursor-not-allowed disabled:opacity-40 ${
                    limit === preset
                      ? 'border-[#111827] bg-[#111827] text-white'
                      : 'border-[#E5E7EB] bg-[#FAF9F6] text-[#334155] hover:bg-[#F3F4F6]'
                  }`}
                >
                  ₹{preset / 1000}K
                </button>
              ))}
            </div>
          </div>

          <div
            className={`mt-4 flex items-start gap-3 rounded-xl border p-4 ${
              isCritical
                ? 'border-[#FECACA] bg-[#FEF2F2]'
                : isLowCash
                ? 'border-[#FDE68A] bg-[#FFFBEB]'
                : 'border-[#A7F3D0] bg-[#ECFDF5]'
            }`}
          >
            {isCritical ? (
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" strokeWidth={1.8} />
            ) : isLowCash ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" strokeWidth={1.8} />
            ) : (
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]" strokeWidth={1.8} />
            )}
            <div>
              <p
                className={`text-xs font-bold ${
                  isCritical
                    ? 'text-[#991B1B]'
                    : isLowCash
                    ? 'text-[#92400E]'
                    : 'text-[#065F46]'
                }`}
              >
                {isCritical
                  ? t.budget.criticalCashTitle
                  : isLowCash
                  ? t.budget.lowCashTitle
                  : t.budget.healthyTitle}
              </p>
              <p
                className={`mt-0.5 text-xs leading-relaxed ${
                  isCritical
                    ? 'text-[#B91C1C]'
                    : isLowCash
                    ? 'text-[#B45309]'
                    : 'text-[#047857]'
                }`}
              >
                {isCritical
                  ? t.budget.criticalCashMsg
                  : isLowCash
                  ? t.budget.lowCashMsg
                  : t.budget.healthyMsg}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
