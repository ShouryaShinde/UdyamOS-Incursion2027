import {
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Download,
} from 'lucide-react';
import Button from './ui/Button';
import IconCircle from './ui/IconCircle';
import { useAuth } from '../context/AuthContext';
import {
  downloadReceiptSummary,
  formatDateTime,
  formatINR,
  getLocalizedReason,
  maskAccount,
} from '../utils/format';

export default function ReceiptModal({ modalState, onClose, lang }) {
  const { user } = useAuth();
  const { open, mode, invoice } = modalState;
  if (!open || !invoice) return null;

  const fallbackPayer = {
    shopName: user?.shopname || user?.businessName || user?.name || '',
    accountHolderName: user?.payerBankDetails?.accountHolderName || user?.name || '',
    bankName: user?.payerBankDetails?.bankName || '',
    accountNumber: user?.payerBankDetails?.accountNumber || '',
    ifscCode: user?.payerBankDetails?.ifscCode || '',
    upiId: user?.payerBankDetails?.upiId || '',
  };

  const payer = {
    shopName: invoice.payerDetails?.shopName || fallbackPayer.shopName,
    accountHolderName:
      invoice.payerDetails?.accountHolderName || fallbackPayer.accountHolderName,
    bankName: invoice.payerDetails?.bankName || fallbackPayer.bankName,
    accountNumber: invoice.payerDetails?.accountNumber || fallbackPayer.accountNumber,
    ifscCode: invoice.payerDetails?.ifscCode || fallbackPayer.ifscCode,
    upiId: invoice.payerDetails?.upiId || fallbackPayer.upiId,
  };

  const payee = invoice.payeeDetails || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/45 p-4">
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E4E4DF] bg-white"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-[#E4E4DF] bg-[#FFC914] px-5 py-4 text-[#111111]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em]">
              {mode === 'receipt' ? 'Payment Slip' : 'Bill Checks'}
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
                    {invoice.paymentStatus === 'success' || invoice.decision === 'PAID'
                      ? 'Paid'
                      : invoice.paymentStatus || invoice.decision || 'Approved'}
                  </p>
                  <p className="text-xs font-bold text-[#111111]">
                    {invoice.razorpayPayoutId || 'RazorpayX Test Mode'}
                  </p>
                </div>
              </div>
              <p className="text-2xl font-black text-[#111111] tabular-nums">
                {formatINR(invoice.amount)}
              </p>
            </div>

            <div className="mt-4 rounded-2xl border border-[#E4E4DF] bg-[#F5F6F1] p-3.5 text-xs">
              <p className="text-[11px] font-black uppercase tracking-wider text-[#666666]">
                Paid From (Shop Owner)
              </p>
              <p className="mt-1 text-sm font-black text-[#111111]">
                {payer.shopName || payer.accountHolderName || 'Shop Owner'}
              </p>
              {payer.accountHolderName && payer.accountHolderName !== payer.shopName && (
                <p className="text-[#111111]">Holder: {payer.accountHolderName}</p>
              )}
              <p className="mt-0.5 text-[#666666]">
                {[payer.bankName, maskAccount(payer.accountNumber), payer.ifscCode]
                  .filter((v) => v && v !== '—')
                  .join(' · ') || 'No shop bank details added yet (edit via Shop Bank)'}
              </p>
              {payer.upiId && <p className="text-[#666666]">UPI: {payer.upiId}</p>}
            </div>

            <dl className="mt-4 divide-y divide-[#E4E4DF] rounded-2xl border border-[#E4E4DF] bg-white text-sm">
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-[#666666]">Paid To (Supplier)</dt>
                <dd className="font-bold text-[#111111]">
                  {invoice.supplierName || payee.accountHolderName || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-[#666666]">Beneficiary Bank</dt>
                <dd className="font-bold text-[#111111]">
                  {[
                    payee.bankName || invoice.bankName,
                    maskAccount(payee.accountNumber || invoice.bankAccount),
                  ]
                    .filter((v) => v && v !== '—')
                    .join(' ') || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-[#666666]">IFSC</dt>
                <dd className="font-bold text-[#111111]">
                  {payee.ifscCode || invoice.ifsc || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-[#666666]">Order #</dt>
                <dd className="font-bold text-[#111111]">{invoice.poNumber || '—'}</dd>
              </div>
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-[#666666]">Date</dt>
                <dd className="font-bold text-[#111111]">
                  {formatDateTime(
                    invoice.paidAt || invoice.approvedAt || invoice.timestamp || invoice.createdAt
                  )}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => downloadReceiptSummary(invoice, payer)}
              >
                <Download className="h-4 w-4" strokeWidth={2} />
                Download Slip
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
