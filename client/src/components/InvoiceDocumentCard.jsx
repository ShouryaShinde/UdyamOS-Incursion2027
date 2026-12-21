import { FileText, MessageSquareText } from 'lucide-react';
import { formatINR, maskAccount } from '../utils/format';

export default function InvoiceDocumentCard({
  invoice,
  uploadedFile,
  rawText,
  imagePreviewUrl,
  isScanning,
  t,
}) {
  const displayName = uploadedFile?.originalName || invoice?.fileName || '';
  const isPdf =
    uploadedFile?.mimeType === 'application/pdf' ||
    displayName.toLowerCase().endsWith('.pdf');

  const isBankChanged =
    invoice?.holdType === 'BANK_MISMATCH' ||
    (invoice?.registeredAccount &&
      invoice?.bankAccount &&
      invoice.registeredAccount !== invoice.bankAccount);

  const isAmountMismatch =
    invoice?.holdType === 'AMOUNT_MISMATCH' ||
    (invoice?.expectedAmount !== null &&
      invoice?.expectedAmount !== undefined &&
      invoice?.amount !== undefined &&
      Math.abs(invoice.amount - invoice.expectedAmount) > 1);

  return (
    <div className="relative overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
      {isScanning && (
        <div className="pointer-events-none absolute inset-0 z-20 bg-[#059669]/[0.03]">
          <div className="animate-scan-beam absolute left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#059669] to-transparent shadow-[0_0_16px_2px_rgba(5,150,105,0.55)]" />
        </div>
      )}

      {imagePreviewUrl ? (
        <div className="relative flex h-[270px] flex-col bg-[#F8FAFC]">
          <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] bg-white px-3 py-1.5">
            <span className="font-mono text-[10px] font-semibold tracking-wider text-[#475569]">
              {t.scanner.uploadedBillBadge}
            </span>
            <span className="max-w-[150px] truncate font-mono text-[10px] text-[#64748B]">
              {displayName || 'document'}
            </span>
          </div>
          <div className="flex flex-1 items-center justify-center overflow-hidden p-2">
            {isPdf ? (
              <div className="flex flex-col items-center gap-2 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white">
                  <FileText className="h-6 w-6 text-[#111827]" strokeWidth={1.75} />
                </div>
                <p className="max-w-[200px] truncate font-mono text-xs font-medium text-[#0F172A]">
                  {displayName || 'invoice.pdf'}
                </p>
                {uploadedFile?.url && (
                  <a
                    href={uploadedFile.url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#059669] hover:bg-[#ECFDF5]"
                  >
                    Open PDF
                  </a>
                )}
              </div>
            ) : (
              <img
                src={imagePreviewUrl}
                alt="Uploaded supplier invoice"
                className="h-full w-full rounded-lg object-contain"
              />
            )}
          </div>
        </div>
      ) : rawText ? (
        <div className="flex h-[270px] flex-col bg-[#F8FAFC]">
          <div className="flex items-center gap-1.5 border-b border-[#E5E7EB] bg-white px-3 py-1.5">
            <MessageSquareText className="h-3.5 w-3.5 text-[#059669]" strokeWidth={1.75} />
            <span className="font-mono text-[10px] font-semibold tracking-wider text-[#475569]">
              {t.scanner.textBillBadge}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-3.5">
            <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#334155]">
              {rawText}
            </pre>
          </div>
        </div>
      ) : invoice ? (
        <div className="invoice-paper flex min-h-[270px] flex-col justify-between p-4 text-[#0F172A]">
          <div>
            <div className="flex items-start justify-between gap-2 border-b border-[#E5E7EB] pb-2.5">
              <div className="min-w-0">
                <p className="truncate font-display text-[13px] font-bold tracking-tight text-[#0F172A]">
                  {invoice.supplierName || '—'}
                </p>
                {invoice.gstin && (
                  <p className="mt-0.5 font-mono text-[9.5px] text-[#64748B]">
                    GSTIN: {invoice.gstin}
                  </p>
                )}
              </div>
              <span className="shrink-0 rounded border border-[#E5E7EB] bg-[#FAF9F6] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#475569]">
                {t.scanner.processedBillBadge}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
              <div>
                <span className="text-[#64748B]">INV #: </span>
                <span className="font-mono font-semibold text-[#0F172A]">
                  {invoice.invoiceNumber || '—'}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[#64748B]">Date: </span>
                <span className="font-mono text-[#0F172A]">{invoice.invoiceDate || '—'}</span>
              </div>
              <div>
                <span className="text-[#64748B]">PO Ref: </span>
                <span className="font-mono font-medium text-[#0F172A]">
                  {invoice.poNumber || '—'}
                </span>
              </div>
            </div>

            {Array.isArray(invoice.items) && invoice.items.length > 0 && (
              <div className="mt-3 overflow-hidden rounded-md border border-[#E5E7EB] bg-white">
                <div className="grid grid-cols-12 border-b border-[#E5E7EB] bg-[#F8FAFC] px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <span className="col-span-6">Item</span>
                  <span className="col-span-2 text-right">Qty</span>
                  <span className="col-span-4 text-right">Total</span>
                </div>
                <div className="divide-y divide-[#F1F5F9]">
                  {invoice.items.slice(0, 3).map((item, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 items-center px-2 py-1.5 text-[10px]"
                    >
                      <span className="col-span-6 truncate pr-1 font-medium text-[#1E293B]">
                        {item.name}
                      </span>
                      <span className="col-span-2 text-right font-mono text-[#475569] tabular-nums">
                        {item.qty}
                      </span>
                      <span
                        className={`col-span-4 text-right font-mono font-semibold tabular-nums ${
                          isAmountMismatch ? 'text-[#B45309]' : 'text-[#0F172A]'
                        }`}
                      >
                        {formatINR(item.total)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-3 space-y-2 border-t border-dashed border-[#CBD5E1] pt-2.5">
            {(invoice.bankName || invoice.bankAccount || invoice.ifsc) && (
              <div
                className={`rounded-md border px-2 py-1.5 text-[9.5px] ${
                  isBankChanged
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                    : 'border-[#E5E7EB] bg-[#FAF9F6] text-[#475569]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold uppercase tracking-wide">
                    {invoice.bankName || 'Bank'}
                  </span>
                  <span className="font-mono font-semibold">{invoice.ifsc || '—'}</span>
                </div>
                <div className="mt-0.5 font-mono">
                  A/C: {maskAccount(invoice.bankAccount)}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
                Total
              </span>
              <span
                className={`font-mono text-[15px] font-bold tabular-nums ${
                  isAmountMismatch ? 'text-[#B45309]' : 'text-[#0F172A]'
                }`}
              >
                {formatINR(invoice.amount)}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex h-[270px] items-center justify-center bg-[#F8FAFC] p-4 text-xs text-[#64748B]">
          —
        </div>
      )}
    </div>
  );
}
