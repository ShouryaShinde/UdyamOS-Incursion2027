import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Download,
  ShieldCheck,
} from 'lucide-react';
import {
  downloadReceiptSummary,
  formatDateTime,
  formatINR,
  getLocalizedReason,
  maskAccount,
} from '../utils/format';

export default function ReceiptModal({ modalState, onClose, t, lang }) {
  const { open, mode, invoice } = modalState;

  return (
    <AnimatePresence>
      {open && invoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl"
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#FAF9F6] px-5 py-4">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#059669]">
                  {t.modal.testBadge}
                </p>
                <h3 className="mt-0.5 font-display text-base font-bold text-[#0F172A]">
                  {mode === 'receipt' ? t.modal.receiptTitle : t.modal.rulesTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#475569] hover:bg-[#F3F4F6] hover:text-[#0F172A]"
                aria-label={t.modal.close}
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            {mode === 'receipt' ? (
              <div className="p-5">
                <div className="flex items-center justify-between rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#059669] text-white">
                      <ShieldCheck className="h-5 w-5" strokeWidth={1.85} />
                    </div>
                    <div>
                      <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#065F46]">
                        {t.scanner.verdicts.PAID}
                      </p>
                      <p className="font-mono text-xs text-[#047857]">
                        {invoice.razorpayPayoutId || '—'}
                      </p>
                    </div>
                  </div>
                  <p className="font-mono text-xl font-bold text-[#065F46] tabular-nums">
                    {formatINR(invoice.amount)}
                  </p>
                </div>

                <dl className="mt-4 divide-y divide-[#E5E7EB] rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] text-xs">
                  <div className="flex justify-between px-4 py-2.5">
                    <dt className="text-[#64748B]">Beneficiary</dt>
                    <dd className="font-semibold text-[#0F172A]">{invoice.supplierName || '—'}</dd>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <dt className="text-[#64748B]">GSTIN</dt>
                    <dd className="font-mono text-[#0F172A]">{invoice.gstin || '—'}</dd>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <dt className="text-[#64748B]">Invoice / PO</dt>
                    <dd className="font-mono font-semibold text-[#0F172A]">
                      {invoice.invoiceNumber || '—'} · {invoice.poNumber || '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <dt className="text-[#64748B]">Bank Account</dt>
                    <dd className="font-mono text-[#0F172A]">
                      {[invoice.bankName, maskAccount(invoice.bankAccount)].filter(Boolean).join(' ')}
                    </dd>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <dt className="text-[#64748B]">IFSC Code</dt>
                    <dd className="font-mono text-[#0F172A]">{invoice.ifsc || '—'}</dd>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <dt className="text-[#64748B]">Timestamp</dt>
                    <dd className="font-mono text-[#0F172A]">
                      {formatDateTime(invoice.timestamp || invoice.createdAt)}
                    </dd>
                  </div>
                </dl>

                {getLocalizedReason(invoice, lang) && (
                  <p className="mt-3 text-[11px] leading-relaxed text-[#64748B]">
                    {getLocalizedReason(invoice, lang)}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => downloadReceiptSummary(invoice)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#111827] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F2937]"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {t.modal.downloadBtn}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="cursor-pointer rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F3F4F6]"
                  >
                    {t.modal.close}
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-5">
                <div className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-4 py-3">
                  <div>
                    <p className="text-sm font-bold text-[#0F172A]">{invoice.supplierName || '—'}</p>
                    <p className="font-mono text-[11px] text-[#64748B]">
                      {invoice.invoiceNumber || '—'} · {invoice.poNumber || '—'}
                    </p>
                  </div>
                  <p className="font-mono text-base font-bold text-[#0F172A] tabular-nums">
                    {formatINR(invoice.amount)}
                  </p>
                </div>

                <div className="mt-4 space-y-2">
                  {(invoice.ruleChecks || []).map((check) => {
                    const cls =
                      check.status === 'pass'
                        ? 'border-[#A7F3D0] bg-[#ECFDF5]/60 text-[#065F46]'
                        : check.status === 'warn'
                        ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                        : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]';
                    return (
                      <div
                        key={check.rule}
                        className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 ${cls}`}
                      >
                        {check.status === 'pass' ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
                        ) : check.status === 'warn' ? (
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
                        ) : (
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold">{check.rule}</p>
                          <p className="mt-0.5 font-mono text-[11px] opacity-90">
                            {check.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {getLocalizedReason(invoice, lang) && (
                  <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-3.5 py-2.5 text-xs text-[#334155]">
                    {getLocalizedReason(invoice, lang)}
                  </div>
                )}

                <div className="mt-5 flex justify-end">
                  <button
                    type="button"
                    onClick={onClose}
                    className="cursor-pointer rounded-xl bg-[#111827] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F2937]"
                  >
                    {t.modal.close}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
