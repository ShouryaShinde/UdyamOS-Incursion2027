import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  ListChecks,
  ArrowRight,
  Landmark,
  IndianRupee,
  Inbox,
} from 'lucide-react';
import { formatDateTime, formatINR, getLocalizedReason, maskAccount } from '../utils/format';

export default function PendingApprovals({
  t,
  lang,
  heldInvoices,
  onDecision,
  onInspectRules,
}) {
  return (
    <section
      id="pending-approvals"
      className="scroll-mt-20 border-b border-[#E5E7EB]/80 bg-[#FAF9F6] py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#64748B]">
              <span className="text-[#B45309]">{t.approvals.sectionTag}</span>
              <span className="h-px w-6 bg-[#CBD5E1]" />
              <span>Hold Queue</span>
            </div>
            <h2 className="mt-2 font-display text-[28px] font-bold tracking-[-0.025em] text-[#0F172A] sm:text-[32px]">
              {t.approvals.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              {t.approvals.subtitle}
            </p>
          </div>

          {heldInvoices.length > 0 && (
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-1.5">
              <span className="h-2 w-2 rounded-full bg-[#B45309]" />
              <span className="font-mono text-xs font-semibold text-[#92400E] tabular-nums">
                {heldInvoices.length} {t.approvals.waitingCount}
              </span>
            </div>
          )}
        </div>

        <div className="mt-10">
          {heldInvoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FAF9F6] text-[#475569]">
                <Inbox className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <h3 className="mt-3.5 font-display text-base font-bold text-[#0F172A]">
                {t.approvals.emptyTitle}
              </h3>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-[#64748B]">
                {t.approvals.emptySub}
              </p>
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              <AnimatePresence mode="popLayout">
                {heldInvoices.map((inv) => {
                  const isBank = inv.holdType === 'BANK_MISMATCH';
                  const expected = inv.expectedAmount ?? inv.amount;
                  const diff = inv.amount - expected;
                  const pct = expected > 0 ? ((diff / expected) * 100).toFixed(1) : '0.0';

                  return (
                    <motion.article
                      key={inv.id}
                      layout
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
                      className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-14px_rgba(15,23,42,0.09)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D1D5DB]"
                    >
                      <div>
                        <div
                          className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3 ${
                            isBank
                              ? 'border-[#FECACA] bg-[#FEF2F2]'
                              : 'border-[#FDE68A] bg-[#FFFBEB]'
                          }`}
                        >
                          <div className="inline-flex items-center gap-2">
                            {isBank ? (
                              <ShieldAlert
                                className="h-4 w-4 text-[#DC2626]"
                                strokeWidth={1.85}
                              />
                            ) : (
                              <AlertTriangle
                                className="h-4 w-4 text-[#B45309]"
                                strokeWidth={1.85}
                              />
                            )}
                            <span
                              className={`font-mono text-[11px] font-bold tracking-wider ${
                                isBank ? 'text-[#991B1B]' : 'text-[#92400E]'
                              }`}
                            >
                              {isBank ? t.approvals.fraudTag : t.approvals.amountTag}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-[#475569]">
                            {inv.invoiceNumber || '—'} · {formatDateTime(inv.timestamp || inv.createdAt)}
                          </span>
                        </div>

                        <div className="p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                                {inv.supplierName}
                              </h3>
                              <p className="mt-0.5 font-mono text-[11px] text-[#64748B]">
                                {inv.poNumber || '—'}
                                {inv.gstin ? ` · GSTIN ${inv.gstin}` : ''}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-mono text-xl font-bold text-[#0F172A] tabular-nums">
                                {formatINR(inv.amount)}
                              </p>
                              <p className="text-[11px] font-medium text-[#64748B]">
                                {isBank
                                  ? t.approvals.bankMismatchTitle
                                  : t.approvals.amountMismatchTitle}
                              </p>
                            </div>
                          </div>

                          <p className="mt-3 text-xs leading-relaxed text-[#475569]">
                            {getLocalizedReason(inv, lang)}
                          </p>

                          {isBank ? (
                            <div className="mt-4 grid gap-2.5 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-3">
                                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#065F46]">
                                  <Landmark className="h-3.5 w-3.5" strokeWidth={1.75} />
                                  {t.approvals.registeredLabel}
                                </div>
                                <p className="mt-1.5 text-xs font-semibold text-[#0F172A]">
                                  {inv.registeredBankName || '—'}
                                </p>
                                <p className="mt-0.5 font-mono text-xs font-semibold text-[#065F46] tabular-nums">
                                  {maskAccount(inv.registeredAccount)}
                                </p>
                                <p className="font-mono text-[10.5px] text-[#047857]">
                                  IFSC: {inv.registeredIfsc || '—'}
                                </p>
                              </div>

                              <div className="hidden justify-center sm:flex">
                                <ArrowRight className="h-4 w-4 text-[#DC2626]" strokeWidth={2} />
                              </div>

                              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2]/80 p-3">
                                <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider text-[#991B1B]">
                                  <span>{t.approvals.invoiceLabel}</span>
                                  <span className="rounded bg-[#DC2626] px-1.5 py-0.5 font-mono text-[9px] text-white">
                                    {t.approvals.mismatchTag}
                                  </span>
                                </div>
                                <p className="mt-1.5 text-xs font-semibold text-[#0F172A]">
                                  {inv.bankName || '—'}
                                </p>
                                <p className="mt-0.5 font-mono text-xs font-semibold text-[#DC2626] tabular-nums">
                                  {maskAccount(inv.bankAccount)}
                                </p>
                                <p className="font-mono text-[10.5px] text-[#B91C1C]">
                                  IFSC: {inv.ifsc || '—'}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                              <div className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3">
                                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                                  <IndianRupee className="h-3 w-3" strokeWidth={1.75} />
                                  {t.approvals.poExpected}
                                </div>
                                <p className="mt-1.5 font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                                  {formatINR(expected)}
                                </p>
                                <p className="font-mono text-[10px] text-[#64748B]">
                                  {inv.poNumber || '—'}
                                </p>
                              </div>

                              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/80 p-3">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-[#92400E]">
                                  {t.approvals.billedAmount}
                                </div>
                                <p className="mt-1.5 font-mono text-sm font-bold text-[#B45309] tabular-nums">
                                  {formatINR(inv.amount)}
                                </p>
                                <p className="font-mono text-[10px] text-[#92400E]">
                                  {inv.invoiceNumber || '—'}
                                </p>
                              </div>

                              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2]/75 p-3">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-[#991B1B]">
                                  {t.approvals.varianceLabel}
                                </div>
                                <p className="mt-1.5 font-mono text-sm font-bold text-[#DC2626] tabular-nums">
                                  {diff >= 0 ? '+' : '-'}
                                  {formatINR(Math.abs(diff))}
                                </p>
                                <p className="font-mono text-[10px] text-[#B91C1C] tabular-nums">
                                  {diff >= 0 ? '+' : ''}
                                  {pct}% vs PO
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] bg-[#FAF9F6]/60 px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onDecision(inv.id, 'PAID')}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#111827] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#059669]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                            {t.approvals.approveBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDecision(inv.id, 'BLOCKED')}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3.5 py-2 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#FEF2F2]"
                          >
                            <XCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
                            {t.approvals.rejectBtn}
                          </button>
                        </div>

                        {Array.isArray(inv.ruleChecks) && inv.ruleChecks.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onInspectRules(inv)}
                            className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#475569] transition-colors hover:text-[#0F172A]"
                          >
                            <ListChecks className="h-3.5 w-3.5" strokeWidth={1.75} />
                            {t.approvals.inspectBtn}
                          </button>
                        )}
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
