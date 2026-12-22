import {
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Download,
} from 'lucide-react';
import Button from './ui/Button';
import IconCircle from './ui/IconCircle';
import {
  downloadReceiptSummary,
  formatDateTime,
  formatINR,
  getLocalizedReason,
  maskAccount,
} from '../utils/format';

export default function ReceiptModal({ modalState, onClose, lang }) {
  const { open, mode, invoice } = modalState;
  if (!open || !invoice) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/45 p-4">
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E4E4DF] bg-white"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-[#E4E4DF] bg-[#FFC914] px-5 py-4 text-[#111111]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em]">
              {mode === 'receipt' ? 'Payment Receipt' : 'Bill Checks'}
            </p>
            <h3 className="text-lg font-black text-[#111111]">
              {invoice.invoiceNumber}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-[#111111] text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>

        {mode === 'receipt' ? (
          <div className="p-5">
            <div className="flex items-center justify-between rounded-2xl border border-[#E4E4DF] bg-[#F5F6F1] p-4">
              <div className="flex items-center gap-3">
                <IconCircle icon={CheckCircle2} size="md" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#666666]">
                    Paid
                  </p>
                  <p className="text-sm font-bold text-[#111111]">
                    {invoice.razorpayPayoutId || 'Recorded'}
                  </p>
                </div>
              </div>
              <p className="text-2xl font-black text-[#111111] tabular-nums">
                {formatINR(invoice.amount)}
              </p>
            </div>

            <dl className="mt-4 divide-y divide-[#E4E4DF] rounded-2xl border border-[#E4E4DF] bg-white text-sm">
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-[#666666]">Supplier</dt>
                <dd className="font-bold text-[#111111]">{invoice.supplierName || '—'}</dd>
              </div>
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-[#666666]">Order #</dt>
                <dd className="font-bold text-[#111111]">{invoice.poNumber || '—'}</dd>
              </div>
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-[#666666]">Bank</dt>
                <dd className="font-bold text-[#111111]">
                  {[invoice.bankName, maskAccount(invoice.bankAccount)].filter(Boolean).join(' ') || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-[#666666]">Date</dt>
                <dd className="font-bold text-[#111111]">
                  {formatDateTime(invoice.timestamp || invoice.createdAt)}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="primary" size="sm" onClick={() => downloadReceiptSummary(invoice)}>
                <Download className="h-4 w-4" strokeWidth={2} />
                Download
              </Button>
              <Button variant="secondary" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        ) : (
          <div className="p-5">
            <div className="flex items-center justify-between rounded-2xl border border-[#E4E4DF] bg-[#F5F6F1] px-4 py-3">
              <div>
                <p className="font-bold text-[#111111]">{invoice.supplierName}</p>
                <p className="text-xs text-[#666666]">
                  {invoice.invoiceNumber} · {invoice.poNumber || 'No PO'}
                </p>
              </div>
              <p className="text-lg font-black text-[#111111] tabular-nums">
                {formatINR(invoice.amount)}
              </p>
            </div>

            <div className="mt-4 space-y-2.5">
              {(invoice.ruleChecks || []).map((check) => (
                <div
                  key={check.rule}
                  className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${
                    check.status === 'pass'
                      ? 'border-[#E4E4DF] bg-[#F5F6F1] text-[#111111]'
                      : 'border-[#111111] bg-[#FFF4C2] text-[#111111]'
                  }`}
                >
                  {check.status === 'pass' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.2} />
                  ) : check.status === 'warn' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.2} />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.2} />
                  )}
                  <div>
                    <p className="font-bold">{check.rule}</p>
                    <p className="text-xs text-[#666666]">{check.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            {getLocalizedReason(invoice, lang) && (
              <p className="mt-4 rounded-xl border border-[#E4E4DF] bg-white px-4 py-3 text-xs text-[#111111]">
                {getLocalizedReason(invoice, lang)}
              </p>
            )}

            <div className="mt-5 flex justify-end">
              <Button variant="secondary" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
