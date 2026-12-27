import { useState } from 'react';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Download,
  Mail,
} from 'lucide-react';
import Button from './ui/Button';
import IconCircle from './ui/IconCircle';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import { downloadPaymentSlipPdf } from '../services/api';
import {
  downloadReceiptSummary,
  formatDateTime,
  formatINR,
  getLocalizedReason,
  maskAccount,
} from '../utils/format';

export default function ReceiptModal({
  modalState,
  onClose,
  lang,
  onSendSlipEmail,
  isSendingEmail = false,
}) {
  const { user } = useAuth();
  const { tr } = useAppData();
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [downloadError, setDownloadError] = useState('');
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
  const txRef =
    invoice.latestAttempt?.transactionReference ||
    invoice.transactionReference ||
    tr('receipt.txPending');
  const slipEmail = invoice.slipEmail || null;
  const isSettled = invoice.paymentStatus === 'success' || invoice.decision === 'PAID';

  const paymentId =
    invoice.payment?._id ||
    invoice.payment?.id ||
    (invoice.paymentMode || invoice.payeeDetails ? invoice.id || invoice._id : null);

  const handleDownloadPdf = async () => {
    setDownloadError('');
    if (!paymentId) {
      downloadReceiptSummary(invoice, payer);
      return;
    }
    setIsDownloadingPdf(true);
    try {
      await downloadPaymentSlipPdf(paymentId, invoice.invoiceNumber || paymentId);
    } catch (err) {
      setDownloadError(err?.message || tr('receipt.downloadErr'));
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-black/45 p-4">
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-border bg-brand-yellow px-5 py-4 text-brand-black">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em]">
              {mode === 'receipt' ? tr('receipt.slipTitle') : tr('receipt.checksTitle')}
            </p>
            <h3 className="text-lg font-black text-brand-black">
              {invoice.invoiceNumber}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-emphasis text-white"
            aria-label={tr('common.close')}
          >
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>

        {mode === 'receipt' ? (
          <div className="p-5">
            <div className="flex items-center justify-between rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center gap-3">
                <IconCircle icon={CheckCircle2} size="md" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    {isSettled
                      ? tr('status.paidMock')
                      : tr(`status.${invoice.paymentStatus}`) || invoice.paymentStatus || invoice.decision || tr('status.approved')}
                  </p>
                  <p className="text-xs font-bold text-ink">{txRef}</p>
                </div>
              </div>
              <p className="text-2xl font-black text-ink tabular-nums">
                {formatINR(invoice.amount)}
              </p>
            </div>

            {slipEmail && (
              <div className="mt-3 rounded-xl border border-gold-border bg-brand-yellow-soft px-3.5 py-2.5 text-xs text-ink">
                <p className="font-bold">
                  {slipEmail.status === 'sent'
                    ? tr('receipt.emailedMsg', {
                        recipient: slipEmail.recipient,
                        mode: slipEmail.transportMode || 'email',
                      })
                    : slipEmail.status === 'failed'
                    ? tr('receipt.emailFailedMsg', {
                        error: slipEmail.error || tr('receipt.unknownError'),
                      })
                    : tr('receipt.emailNotSent')}
                </p>
                {slipEmail.previewUrl && (
                  <a
                    href={slipEmail.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block font-bold underline"
                  >
                    {tr('receipt.openPreview')}
                  </a>
                )}
              </div>
            )}

            <div className="mt-4 rounded-2xl border border-border bg-card p-3.5 text-xs">
              <p className="text-[11px] font-black uppercase tracking-wider text-muted">
                {tr('receipt.paidFrom')}
              </p>
              <p className="mt-1 text-sm font-black text-ink">
                {payer.shopName || payer.accountHolderName || tr('nav.shopOwner')}
              </p>
              {payer.accountHolderName && payer.accountHolderName !== payer.shopName && (
                <p className="text-ink">{tr('receipt.holder', { name: payer.accountHolderName })}</p>
              )}
              <p className="mt-0.5 text-muted">
                {[payer.bankName, maskAccount(payer.accountNumber), payer.ifscCode]
                  .filter((v) => v && v !== '—')
                  .join(' · ') || tr('receipt.noBankAdded')}
              </p>
              {payer.upiId && <p className="text-muted">UPI: {payer.upiId}</p>}
            </div>

            <dl className="mt-4 divide-y divide-border rounded-2xl border border-border bg-surface text-sm">
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-muted">{tr('receipt.paidTo')}</dt>
                <dd className="font-bold text-ink">
                  {invoice.supplierName || payee.accountHolderName || '—'}
                </dd>
              </div>
              {invoice.supplierEmail && (
                <div className="flex justify-between gap-2 px-4 py-3">
                  <dt className="text-muted">{tr('receipt.supplierEmail')}</dt>
                  <dd className="font-bold text-ink">{invoice.supplierEmail}</dd>
                </div>
              )}
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-muted">{tr('receipt.beneficiaryBank')}</dt>
                <dd className="font-bold text-ink">
                  {[
                    payee.bankName || invoice.bankName,
                    maskAccount(payee.accountNumber || invoice.bankAccount),
                  ]
                    .filter((v) => v && v !== '—')
                    .join(' ') || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-muted">{tr('receipt.ifsc')}</dt>
                <dd className="font-bold text-ink">
                  {payee.ifscCode || invoice.ifsc || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-muted">{tr('receipt.orderNum')}</dt>
                <dd className="font-bold text-ink">{invoice.poNumber || '—'}</dd>
              </div>
              <div className="flex justify-between gap-2 px-4 py-3">
                <dt className="text-muted">{tr('receipt.date')}</dt>
                <dd className="font-bold text-ink">
                  {formatDateTime(
                    invoice.paidAt || invoice.approvedAt || invoice.timestamp || invoice.createdAt,
                    lang
                  )}
                </dd>
              </div>
            </dl>

            {downloadError && (
              <div className="mt-3 rounded-xl border border-gold-border bg-brand-yellow-soft px-3.5 py-2.5 text-xs font-bold text-ink">
                {downloadError}
              </div>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {isSettled && onSendSlipEmail && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isSendingEmail}
                  onClick={() => onSendSlipEmail(invoice)}
                >
                  <Mail className="h-4 w-4" strokeWidth={2} />
                  {isSendingEmail ? tr('receipt.emailing') : tr('receipt.emailSupplier')}
                </Button>
              )}
              <Button
                variant="primary"
                size="sm"
                disabled={isDownloadingPdf}
                onClick={handleDownloadPdf}
              >
                <Download className="h-4 w-4" strokeWidth={2} />
                {isDownloadingPdf ? tr('receipt.generatingPdf') : tr('receipt.downloadPdf')}
              </Button>
              <Button variant="secondary" size="sm" onClick={onClose}>
                {tr('common.close')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="p-5">
            <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
              <div>
                <p className="font-bold text-ink">{invoice.supplierName}</p>
                <p className="text-xs text-muted">
                  {invoice.invoiceNumber} · {invoice.poNumber || tr('common.noPo')}
                </p>
              </div>
              <p className="text-lg font-black text-ink tabular-nums">
                {formatINR(invoice.amount)}
              </p>
            </div>

            <div className="mt-4 space-y-2.5">
              {(invoice.ruleChecks || []).map((check) => (
                <div
                  key={check.rule}
                  className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${
                    check.status === 'pass'
                      ? 'border-border bg-card text-ink'
                      : 'border-ink bg-brand-yellow-soft text-ink'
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
                    <p className="text-xs text-muted">{check.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            {getLocalizedReason(invoice, lang) && (
              <p className="mt-4 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-ink">
                {getLocalizedReason(invoice, lang)}
              </p>
            )}

            <div className="mt-5 flex justify-end">
              <Button variant="secondary" size="sm" onClick={onClose}>
                {tr('common.close')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
