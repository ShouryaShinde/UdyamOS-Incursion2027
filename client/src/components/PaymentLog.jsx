import { useMemo, useState } from 'react';
import {
  Search,
  Download,
  FileText,
  ReceiptText,
  ListChecks,
  FileSearch,
} from 'lucide-react';
import {
  downloadSummaryReport,
  exportLogsToCSV,
  formatDateTime,
  formatINR,
  getLocalizedReason,
} from '../utils/format';

const FILTER_KEYS = ['ALL', 'PAID', 'HELD', 'BLOCKED'];

function DecisionPill({ decision, label }) {
  const cls =
    decision === 'PAID'
      ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]'
      : decision === 'HELD'
      ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
      : 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-bold ${cls}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          decision === 'PAID'
            ? 'bg-[#059669]'
            : decision === 'HELD'
            ? 'bg-[#B45309]'
            : 'bg-[#DC2626]'
        }`}
      />
      {label}
    </span>
  );
}

export default function PaymentLog({
  t,
  lang,
  invoices,
  budget,
  reservedAmount,
  onOpenReceipt,
  onOpenRules,
}) {
  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');

  const counts = useMemo(
    () => ({
      ALL: invoices.length,
      PAID: invoices.filter((i) => i.decision === 'PAID').length,
      HELD: invoices.filter((i) => i.decision === 'HELD').length,
      BLOCKED: invoices.filter((i) => i.decision === 'BLOCKED').length,
    }),
    [invoices]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((inv) => {
      const matchesFilter = filter === 'ALL' || inv.decision === filter;
      const matchesQuery =
        !q ||
        (inv.supplierName || '').toLowerCase().includes(q) ||
        (inv.invoiceNumber || '').toLowerCase().includes(q) ||
        (inv.poNumber || '').toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [invoices, filter, query]);

  const hasRows = invoices.length > 0;
  const emptyMessage = hasRows ? t.log.noMatches : t.log.empty;

  return (
    <section id="payment-log" className="scroll-mt-20 bg-white py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#64748B]">
              <span className="text-[#0F172A]">{t.log.sectionTag}</span>
              <span className="h-px w-6 bg-[#CBD5E1]" />
              <span>Audit Ledger</span>
            </div>
            <h2 className="mt-2 font-display text-[28px] font-bold tracking-[-0.025em] text-[#0F172A] sm:text-[32px]">
              {t.log.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              {t.log.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() => exportLogsToCSV(filtered)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#FAF9F6] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-white"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              {t.log.exportCsv}
            </button>
            <button
              type="button"
              disabled={!hasRows}
              onClick={() => downloadSummaryReport(invoices, budget, reservedAmount)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#111827] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1F2937] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-[#111827]"
            >
              <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
              {t.log.downloadSummary}
            </button>
          </div>
        </div>

        <div className="mt-8 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-col gap-3 border-b border-[#E5E7EB] bg-[#FAF9F6]/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {FILTER_KEYS.map((key) => {
                const active = filter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#111827] bg-[#111827] text-white'
                        : 'border-[#E5E7EB] bg-white text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    <span>{t.log.filters[key]}</span>
                    <span
                      className={`rounded-full px-1.5 font-mono text-[10px] tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-[#F3F4F6] text-[#64748B]'
                      }`}
                    >
                      {counts[key]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]"
                strokeWidth={1.75}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.log.searchPlaceholder}
                className="w-full rounded-xl border border-[#E5E7EB] bg-white py-2 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#111827] focus:outline-none"
              />
            </div>
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#FAF9F6] text-[10.5px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="whitespace-nowrap px-4 py-3">{t.log.cols.date}</th>
                  <th className="px-4 py-3">{t.log.cols.supplier}</th>
                  <th className="whitespace-nowrap px-4 py-3">{t.log.cols.invoice}</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right">{t.log.cols.amount}</th>
                  <th className="whitespace-nowrap px-4 py-3">{t.log.cols.decision}</th>
                  <th className="px-4 py-3">{t.log.cols.reason}</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right">{t.log.cols.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-14 text-center">
                      <div className="mx-auto flex max-w-md flex-col items-center">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FAF9F6] text-[#64748B]">
                          <FileSearch className="h-5 w-5" strokeWidth={1.75} />
                        </div>
                        <p className="mt-3 text-xs leading-relaxed text-[#64748B]">
                          {emptyMessage}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filtered.map((inv) => (
                    <tr
                      key={inv.id}
                      className="transition-colors hover:bg-[#FAF9F6]/80"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[11px] text-[#64748B] tabular-nums">
                        {formatDateTime(inv.timestamp || inv.createdAt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#0F172A]">{inv.supplierName || '—'}</p>
                        {inv.poNumber && (
                          <p className="font-mono text-[10px] text-[#64748B]">{inv.poNumber}</p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono font-semibold text-[#0F172A]">
                        {inv.invoiceNumber || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-bold text-[#0F172A] tabular-nums">
                        {formatINR(inv.amount)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <DecisionPill
                          decision={inv.decision}
                          label={t.badges[inv.decision] || inv.decision}
                        />
                      </td>
                      <td className="max-w-xs px-4 py-3.5 text-[11.5px] leading-relaxed text-[#475569]">
                        {getLocalizedReason(inv, lang) || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {inv.decision === 'PAID' && (
                            <button
                              type="button"
                              onClick={() => onOpenReceipt(inv)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1.5 text-[11px] font-semibold text-[#059669] transition-colors hover:bg-[#D1FAE5]"
                            >
                              <ReceiptText className="h-3 w-3" strokeWidth={1.75} />
                              {t.log.receiptBtn}
                            </button>
                          )}
                          {Array.isArray(inv.ruleChecks) && inv.ruleChecks.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onOpenRules(inv)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#334155] transition-colors hover:bg-[#F3F4F6]"
                            >
                              <ListChecks className="h-3 w-3" strokeWidth={1.75} />
                              {t.log.rulesBtn}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-[#E5E7EB] md:hidden">
            {filtered.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-xs leading-relaxed text-[#64748B]">{emptyMessage}</p>
              </div>
            ) : (
              filtered.map((inv) => (
                <div key={inv.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#0F172A]">
                        {inv.supplierName || '—'}
                      </p>
                      <p className="font-mono text-[10.5px] text-[#64748B]">
                        {inv.invoiceNumber || '—'} · {formatDateTime(inv.timestamp || inv.createdAt)}
                      </p>
                    </div>
                    <p className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                      {formatINR(inv.amount)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <DecisionPill
                      decision={inv.decision}
                      label={t.badges[inv.decision] || inv.decision}
                    />
                    <div className="flex items-center gap-1.5">
                      {inv.decision === 'PAID' && (
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(inv)}
                          className="cursor-pointer rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#059669]"
                        >
                          {t.log.receiptBtn}
                        </button>
                      )}
                      {Array.isArray(inv.ruleChecks) && inv.ruleChecks.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onOpenRules(inv)}
                          className="cursor-pointer rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155]"
                        >
                          {t.log.rulesBtn}
                        </button>
                      )}
                    </div>
                  </div>
                  {getLocalizedReason(inv, lang) && (
                    <p className="text-xs leading-relaxed text-[#475569]">
                      {getLocalizedReason(inv, lang)}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
