import { useState } from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import { formatINR } from '../utils/format';

export default function BudgetGuard({
  t,
  budget,
  reservedAmount,
  isSaving,
  onSaveLimit,
}) {
  const hasBudget = Boolean(budget && budget.limit > 0);
  const [draftOverride, setDraftOverride] = useState(null);
  const draftLimit = draftOverride ?? (hasBudget ? String(budget.limit) : '');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numeric = Number(draftLimit);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    const saved = await onSaveLimit(numeric);
    if (saved) setDraftOverride(null);
  };

  if (!hasBudget) {
    return (
      <section
        id="budget-guard"
        className="scroll-mt-20 border-b border-[#E5E7EB]/80 bg-white py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#64748B]">
              <span className="text-[#059669]">{t.budget.sectionTag}</span>
              <span className="h-px w-6 bg-[#CBD5E1]" />
              <span>Cash-Flow Guard</span>
            </div>
            <h2 className="mt-2 font-display text-[28px] font-bold tracking-[-0.025em] text-[#0F172A] sm:text-[32px]">
              {t.budget.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              {t.budget.subtitle}
            </p>
          </div>

          <div className="mt-10 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#FAF9F6] p-6 sm:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#E5E7EB] bg-white text-[#0F172A]">
                  <Wallet className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    {t.budget.emptyTitle}
                  </h3>
                  <p className="mt-1 max-w-lg text-xs leading-relaxed text-[#64748B]">
                    {t.budget.emptySub}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="flex w-full flex-col gap-2.5 sm:flex-row lg:w-auto">
                <div className="relative flex-1 sm:w-56">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-[#64748B]">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="1"
                    step="100"
                    required
                    value={draftLimit}
                    onChange={(e) => setDraftOverride(e.target.value)}
                    placeholder={t.budget.inputPlaceholder}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white py-2.5 pl-7 pr-3 font-mono text-xs font-semibold text-[#0F172A] tabular-nums placeholder:font-sans placeholder:font-normal placeholder:text-[#94A3B8] focus:border-[#111827] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSaving || !draftLimit || Number(draftLimit) <= 0}
                  className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-[#111827] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1F2937] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isSaving ? t.budget.savingBtn : t.budget.saveBtn}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const limit = budget.limit;
  const spent = budget.spent;
  const remaining = Math.max(0, limit - spent);
  const freeAfterHold = limit - spent - reservedAmount;

  const spentPct = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
  const reservedPct =
    limit > 0 ? Math.min(100 - spentPct, (reservedAmount / limit) * 100) : 0;

  const bufferRatio = limit > 0 ? freeAfterHold / limit : 0;
  const isCritical = freeAfterHold < 0;
  const isLowCash = !isCritical && bufferRatio < 0.25;

  const numericDraft = Number(draftLimit);
  const isDirty = Number.isFinite(numericDraft) && numericDraft > 0 && numericDraft !== limit;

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
              <span>{budget.weekLabel || 'Current Week'}</span>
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
                {formatINR(spent)}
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
              />
              {reservedPct > 0 && (
                <div
                  className="h-full bg-[#F59E0B] transition-all duration-500"
                  style={{ width: `${reservedPct}%` }}
                />
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-[#64748B]">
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

          <form
            onSubmit={handleSubmit}
            className="mt-6 flex flex-col gap-4 rounded-xl border border-[#E5E7EB] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#FAF9F6]">
                <SlidersHorizontal className="h-4 w-4 text-[#0F172A]" strokeWidth={1.75} />
              </div>
              <p className="text-xs font-bold text-[#0F172A]">{t.budget.adjustLabel}</p>
            </div>

            <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-end">
              <div className="relative w-full sm:w-48">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-[#64748B]">
                  ₹
                </span>
                <input
                  type="number"
                  min={Math.max(1, spent)}
                  step="100"
                  required
                  value={draftLimit}
                  onChange={(e) => setDraftOverride(e.target.value)}
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] py-2 pl-7 pr-3 font-mono text-xs font-bold text-[#0F172A] tabular-nums focus:border-[#111827] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isSaving || !isDirty || numericDraft < spent}
                className="cursor-pointer rounded-lg bg-[#111827] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1F2937] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isSaving ? t.budget.savingBtn : t.budget.saveBtn}
              </button>
            </div>
          </form>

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
