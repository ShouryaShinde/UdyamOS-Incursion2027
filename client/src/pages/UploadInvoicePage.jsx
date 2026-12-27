import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  UploadCloud,
  FileText,
  Check,
  X,
  ArrowRight,
  RotateCcw,
  Package,
  AlertCircle,
  LayoutDashboard,
  Copy,
  Plus,
  Trash2,
} from 'lucide-react';
import Card from '../components/ui/Card';
import Pill from '../components/ui/Pill';
import Button from '../components/ui/Button';
import IconCircle from '../components/ui/IconCircle';
import { LoadingState } from '../components/ui/StateViews';
import QuickAddSupplierModal from '../components/QuickAddSupplierModal';
import { extractInvoiceOCR, resolveAssetUrl, uploadInvoice } from '../services/api';
import { useAppData } from '../context/AppDataContext';
import { formatINR, formatShortDate } from '../utils/format';

const STEPS = [
  { num: 1, label: 'Upload' },
  { num: 2, label: 'Extract' },
  { num: 3, label: 'Review' },
  { num: 4, label: 'Done' },
];

function paiseToInputRupees(paise) {
  if (!Number.isFinite(Number(paise))) return '';
  const rupees = Number(paise) / 100;
  return Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2);
}

export default function UploadInvoicePage() {
  const navigate = useNavigate();
  const { stock, suppliers, purchaseOrders, invoices, confirmInvoice, submitInvoice, saveSupplier } =
    useAppData();

  const fileRef = useRef(null);
  const cameraRef = useRef(null);

  const [tab, setTab] = useState('upload');
  const [pasteText, setPasteText] = useState('');
  const [dragActive, setDragActive] = useState(false);

  const [step, setStep] = useState(1);
  const [isReading, setIsReading] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [ocrResult, setOcrResult] = useState(null);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [invoiceImageUrl, setInvoiceImageUrl] = useState(null);
  const [fileHash, setFileHash] = useState(null);
  const [extractedInvoiceNumber, setExtractedInvoiceNumber] = useState('');
  const [extractedSupplierName, setExtractedSupplierName] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [taxRatePercent, setTaxRatePercent] = useState('0');
  const [includeExtractedBankDetails, setIncludeExtractedBankDetails] = useState(false);
  const [draft, setDraft] = useState(null);
  const [lines, setLines] = useState([]);
  const [stockChanges, setStockChanges] = useState([]);
  const [choosingLineId, setChoosingLineId] = useState(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [selectedPoId, setSelectedPoId] = useState('');
  const [acceptPurchaseOnTheGo, setAcceptPurchaseOnTheGo] = useState(false);
  const [autoApproveOnTheGo, setAutoApproveOnTheGo] = useState(true);
  const [quickSupplierOpen, setQuickSupplierOpen] = useState(false);
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [isSubmittingPaymentCheck, setIsSubmittingPaymentCheck] = useState(false);

  const revokePreview = (url) => {
    if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
  };

  const resetAll = () => {
    revokePreview(previewUrl);
    setPreviewUrl(null);
    setUploadedFile(null);
    setUploadedFileName('');
    setOcrResult(null);
    setCopiedTranscript(false);
    setShowRawOcr(false);
    setInvoiceImageUrl(null);
    setFileHash(null);
    setExtractedInvoiceNumber('');
    setExtractedSupplierName('');
    setInvoiceDate(new Date().toISOString().slice(0, 10));
    setTaxRatePercent('0');
    setIncludeExtractedBankDetails(false);
    setDraft(null);
    setLines([]);
    setStockChanges([]);
    setErrorMsg('');
    setPasteText('');
    setChoosingLineId(null);
    setSelectedSupplierId('');
    setSelectedPoId('');
    setAcceptPurchaseOnTheGo(false);
    setAutoApproveOnTheGo(true);
    setQuickSupplierOpen(false);
    setStep(1);
  };

  const runExtraction = async ({ file, text }) => {
    setErrorMsg('');
    setOcrResult(null);
    setCopiedTranscript(false);
    setShowRawOcr(false);
    setInvoiceImageUrl(null);
    setFileHash(null);
    setIncludeExtractedBankDetails(false);
    setIsReading(true);
    setStep(2);

    if (file) {
      revokePreview(previewUrl);
      setPreviewUrl(URL.createObjectURL(file));
      setUploadedFileName(file.name);
    } else {
      revokePreview(previewUrl);
      setPreviewUrl(null);
      setUploadedFileName('');
    }

    try {
      if (file) {
        const res = await extractInvoiceOCR(file);
        setOcrResult(res);
        setInvoiceImageUrl(res.invoiceImageUrl || null);
        setFileHash(res.fileHash || null);
        setUploadedFile({
          originalName: res.filename || file.name,
          url: res.invoicePreviewUrl || res.invoiceImageUrl || null,
        });

        const sd = res.structuredData;
        if (sd) {
          setExtractedInvoiceNumber(sd.invoiceNumber || '');
          setExtractedSupplierName(sd.supplierName || '');
          setInvoiceDate(sd.invoiceDate || new Date().toISOString().slice(0, 10));
          setDueDate(
            sd.dueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
          );
          setTaxRatePercent(
            sd.taxRatePercent !== null && sd.taxRatePercent !== undefined
              ? String(sd.taxRatePercent)
              : '0'
          );

          // Pre-select supplier only when there is a clear name match (owner can always change it)
          if (sd.supplierName) {
            const needle = sd.supplierName.trim().toLowerCase();
            const matchedSupplier = suppliers.find(
              (s) =>
                s.name.trim().toLowerCase() === needle ||
                s.name.trim().toLowerCase().includes(needle) ||
                needle.includes(s.name.trim().toLowerCase())
            );
            setSelectedSupplierId(matchedSupplier ? matchedSupplier.id : '');
          } else {
            setSelectedSupplierId('');
          }

          const mappedItems = Array.isArray(sd.items)
            ? sd.items.map((item, idx) => {
                const unitPriceRupees = Number(paiseToInputRupees(item.unitPricePaise)) || 0;
                const qty = Number(item.quantity) || 1;
                return {
                  id: `llm-item-${idx}-${Date.now()}`,
                  rawName: item.productName,
                  suggestedName: item.productName,
                  qty,
                  unitPrice: unitPriceRupees,
                  total: qty * unitPriceRupees,
                  skipped: false,
                  resolved: true,
                  confirmed: true,
                };
              })
            : [];

          setDraft({
            source: 'llm',
            invoiceNumber: sd.invoiceNumber || '',
            supplierName: sd.supplierName || '',
            invoiceDate: sd.invoiceDate || new Date().toISOString().slice(0, 10),
            subtotalPaise: sd.subtotalPaise ?? sd.totalAmountPaise ?? 0,
            taxRatePercent: sd.taxRatePercent ?? 0,
            taxAmountPaise: sd.taxAmountPaise ?? 0,
            totalAmountPaise: sd.totalAmountPaise ?? 0,
            llmReportedTotalPaise: sd.llmReportedTotalPaise ?? null,
            totalMismatch: Boolean(sd.totalMismatch),
            bankDetails: sd.bankDetails || null,
            items: mappedItems,
          });
          setLines(mappedItems);
          setStep(3);
          return;
        }

        setDraft(null);
        setLines([]);
        setStep(4);
        return;
      }

      const res = await uploadInvoice({ text });
      if (res.file) {
        setUploadedFile(res.file);
      }
      if (res.draft && Array.isArray(res.draft.items) && res.draft.items.length > 0) {
        setDraft(res.draft);
        setLines(
          res.draft.items.map((item) => ({
            ...item,
            skipped: false,
            resolved: !item.needsCheck,
          }))
        );
        setStep(3);
      } else {
        setDraft(null);
        setLines([]);
        setStep(4);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Something went wrong. Please try again.');
      setStep(1);
    } finally {
      setIsReading(false);
    }
  };

  const handleFilePick = (file) => {
    if (!file) return;
    runExtraction({ file });
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFilePick(file);
  };

  const handleConfirmMatch = (lineId) => {
    setLines((prev) =>
      prev.map((l) =>
        l.id === lineId ? { ...l, confirmed: true, resolved: true, skipped: false } : l
      )
    );
    setChoosingLineId(null);
  };

  const handleRejectMatch = (lineId) => {
    setChoosingLineId(lineId);
  };

  const handlePickDifferentStock = (lineId, stockId) => {
    if (stockId === '__SKIP__') {
      setLines((prev) =>
        prev.map((l) =>
          l.id === lineId ? { ...l, skipped: true, resolved: true, confirmed: false } : l
        )
      );
    } else {
      const match = stock.find((s) => s.id === stockId);
      if (match) {
        setLines((prev) =>
          prev.map((l) =>
            l.id === lineId
              ? {
                  ...l,
                  matchedStockId: match.id,
                  suggestedName: match.name,
                  confirmed: true,
                  resolved: true,
                  skipped: false,
                }
              : l
          )
        );
      }
    }
    setChoosingLineId(null);
  };

  const handleQtyChange = (lineId, nextQty) => {
    const qty = Math.max(0, Number(nextQty) || 0);
    setLines((prev) =>
      prev.map((l) => (l.id === lineId ? { ...l, qty, total: qty * l.unitPrice } : l))
    );
  };

  const handleUnitPriceChange = (lineId, nextPrice) => {
    const unitPrice = Math.max(0, Number(nextPrice) || 0);
    setLines((prev) =>
      prev.map((l) => (l.id === lineId ? { ...l, unitPrice, total: l.qty * unitPrice } : l))
    );
  };

  const handleItemNameChange = (lineId, nextName) => {
    setLines((prev) =>
      prev.map((l) => (l.id === lineId ? { ...l, suggestedName: nextName, rawName: nextName } : l))
    );
  };

  const handleAddLineItem = () => {
    const nextId = `manual-item-${Date.now()}`;
    setLines((prev) => [
      ...prev,
      {
        id: nextId,
        rawName: '',
        suggestedName: '',
        qty: 1,
        unitPrice: 0,
        total: 0,
        skipped: false,
        resolved: true,
        confirmed: true,
      },
    ]);
  };

  const handleRemoveLineItem = (lineId) => {
    setLines((prev) => prev.filter((l) => l.id !== lineId));
  };

  const handleFinalConfirm = async () => {
    setErrorMsg('');
    setIsConfirming(true);
    try {
      const res = await confirmInvoice(draft, lines);
      setStockChanges(res.stockChanges || []);
      setStep(4);
    } catch (err) {
      console.warn('[UdyamOS] Invoice confirm failed:', err);
      setErrorMsg('Something went wrong. Please try again.');
    } finally {
      setIsConfirming(false);
    }
  };

  const handleSubmitForPaymentVerification = async () => {
    if (!selectedSupplierId) {
      setErrorMsg('Please select a supplier before submitting for payment verification.');
      return;
    }
    const activeLines = lines
      .filter((l) => !l.skipped && Number(l.qty) > 0 && (l.suggestedName || l.rawName || '').trim())
      .map((l) => ({
        productName: (l.suggestedName || l.rawName).trim(),
        quantity: Number(l.qty),
        unitPrice: Number(l.unitPrice) || 0,
      }));
    if (activeLines.length === 0) {
      setErrorMsg('At least one active line item with a product name is required.');
      return;
    }
    const finalInvNumber =
      draft?.source === 'llm'
        ? extractedInvoiceNumber.trim()
        : typeof draft?.invoiceNumber === 'string'
        ? draft.invoiceNumber.trim()
        : '';
    if (!finalInvNumber) {
      setErrorMsg('Please enter the invoice number before saving.');
      return;
    }
    const bankDetailsToSend =
      includeExtractedBankDetails && draft?.bankDetails
        ? {
            ...(draft.bankDetails.accountHolderName
              ? { accountHolderName: draft.bankDetails.accountHolderName }
              : {}),
            ...(draft.bankDetails.accountNumber
              ? { accountNumber: draft.bankDetails.accountNumber }
              : {}),
            ...(draft.bankDetails.ifscCode
              ? { ifscCode: draft.bankDetails.ifscCode }
              : {}),
            ...(draft.bankDetails.bankName
              ? { bankName: draft.bankDetails.bankName }
              : {}),
          }
        : null;
    setErrorMsg('');
    setIsSubmittingPaymentCheck(true);
    try {
      await submitInvoice({
        invoiceNumber: finalInvNumber,
        supplierId: selectedSupplierId,
        purchaseOrderId: acceptPurchaseOnTheGo ? null : selectedPoId || null,
        invoiceDate:
          draft?.source === 'llm'
            ? invoiceDate
            : draft?.invoiceDate || new Date().toISOString().slice(0, 10),
        dueDate,
        items: activeLines,
        ...(draft?.source === 'llm' ? { taxRatePercent: parsedTaxRate } : {}),
        ...(acceptPurchaseOnTheGo
          ? {
              acceptPurchaseOnTheGo: true,
              autoApproveIfValid: Boolean(autoApproveOnTheGo),
            }
          : {}),
        invoiceImageUrl: invoiceImageUrl || uploadedFile?.url || null,
        ...(fileHash ? { fileHash } : {}),
        extractedData: ocrResult?.structuredData || null,
        ...(bankDetailsToSend ? { extractedBankDetails: bankDetailsToSend } : {}),
      });
      navigate('/invoices');
    } catch (err) {
      setErrorMsg(err?.message || 'Could not submit invoice for payment verification.');
    } finally {
      setIsSubmittingPaymentCheck(false);
    }
  };

  const displayPreviewUrl =
    ocrResult?.invoicePreviewUrl ||
    previewUrl ||
    (invoiceImageUrl &&
    (invoiceImageUrl.startsWith('/uploads/') || /^https?:\/\//i.test(invoiceImageUrl))
      ? resolveAssetUrl(invoiceImageUrl)
      : '');

  const unresolvedCount = lines.filter((l) => !l.resolved && !l.skipped).length;
  const activeSubtotal = lines
    .filter((l) => !l.skipped)
    .reduce((sum, l) => sum + (Number(l.qty) || 0) * (Number(l.unitPrice) || 0), 0);
  const parsedTaxRate =
    draft?.source === 'llm'
      ? Math.max(0, Math.min(100, Number(taxRatePercent) || 0))
      : 0;
  const activeTaxAmount =
    draft?.source === 'llm'
      ? Math.round((Math.round(activeSubtotal * 100) * parsedTaxRate) / 100) / 100
      : 0;
  const activeTotal = activeSubtotal + activeTaxAmount;
  const liveTotalMismatch =
    draft?.llmReportedTotalPaise !== null &&
    draft?.llmReportedTotalPaise !== undefined &&
    Math.abs(draft.llmReportedTotalPaise - Math.round(activeTotal * 100)) > 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Pill>Upload Invoice</Pill>
          <h1 className="mt-3 text-3xl font-black tracking-[-0.02em] text-ink sm:text-4xl">
            From bill to stock in seconds
          </h1>
          <p className="mt-1 text-sm text-muted sm:text-base">
            Take a photo or upload a bill. Check any item that looks unsure, then confirm.
          </p>
        </div>
        {step > 1 && (
          <Button variant="outline" size="sm" onClick={resetAll}>
            <RotateCcw className="h-4 w-4" strokeWidth={2} />
            Start over
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {STEPS.map((s) => {
          const active = step === s.num;
          const done = step > s.num;
          return (
            <div
              key={s.num}
              className={`flex items-center gap-2.5 rounded-full border px-4 py-2.5 text-xs font-bold sm:text-sm ${
                active
                  ? 'border-brand-black bg-brand-yellow text-brand-black'
                  : done
                  ? 'border-ink bg-emphasis text-white'
                  : 'border-border bg-card text-muted'
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                  active
                    ? 'bg-emphasis text-brand-yellow'
                    : done
                    ? 'bg-brand-yellow text-brand-black'
                    : 'bg-surface text-muted'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : s.num}
              </span>
              <span className="truncate">{s.label}</span>
            </div>
          );
        })}
      </div>

      {errorMsg && (
        <div
          className="flex items-center gap-2.5 rounded-2xl border border-ink bg-brand-yellow-soft px-4 py-3 text-sm font-bold text-ink"
          role="alert"
        >
          <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} />
          <span>{errorMsg}</span>
        </div>
      )}

      {step === 1 && (
        <Card className="p-5 sm:p-8">
          <div className="mb-5 inline-flex rounded-xl border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => setTab('upload')}
              className={`min-h-[40px] cursor-pointer rounded-lg px-4 text-sm font-bold transition-colors ${
                tab === 'upload'
                  ? 'bg-emphasis text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Upload photo / PDF
            </button>
            <button
              type="button"
              onClick={() => setTab('text')}
              className={`min-h-[40px] cursor-pointer rounded-lg px-4 text-sm font-bold transition-colors ${
                tab === 'text'
                  ? 'bg-emphasis text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Paste text
            </button>
          </div>

          {tab === 'upload' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`flex min-h-[290px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
                dragActive
                  ? 'border-ink bg-brand-yellow-soft'
                  : 'border-control bg-surface'
              }`}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  handleFilePick(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <input
                ref={cameraRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={(e) => {
                  handleFilePick(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="hidden"
              />

              <IconCircle icon={UploadCloud} size="lg" />
              <h2 className="mt-4 text-xl font-black text-ink">
                Drop your bill photo here
              </h2>
              <p className="mt-1 text-sm text-muted">
                Supports JPG, JPEG, PNG, or WEBP up to 10 MB
              </p>

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button variant="primary" size="lg" onClick={() => fileRef.current?.click()}>
                  <FileText className="h-4 w-4" strokeWidth={2.2} />
                  Choose file
                </Button>
                <Button variant="secondary" size="lg" onClick={() => cameraRef.current?.click()}>
                  <Camera className="h-4 w-4" strokeWidth={2.2} />
                  Take photo
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <textarea
                rows={7}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste a supplier bill message from WhatsApp or SMS here..."
                className="w-full rounded-xl border border-border bg-surface p-4 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
              />
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  size="lg"
                  disabled={!pasteText.trim()}
                  onClick={() => runExtraction({ text: pasteText.trim() })}
                >
                  Read bill
                  <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {step === 2 && isReading && (
        <LoadingState label="Running OCR and extracting invoice details with AI..." />
      )}

      {step === 3 && draft && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="p-5 lg:col-span-5">
            <h2 className="text-lg font-black text-ink">Bill summary</h2>
            {draft.source === 'llm' ? (
              <div className="mt-4 space-y-3 rounded-xl border border-border bg-surface p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black uppercase tracking-wider text-muted">
                    Extracted Fields (Review & Edit)
                  </span>
                  {ocrResult?.modelMode && (
                    <Pill variant="yellow" size="sm">
                      OCR: {ocrResult.modelMode}
                    </Pill>
                  )}
                </div>
                <div>
                  <label className="mb-1 block font-bold text-ink">Invoice Number *</label>
                  <input
                    type="text"
                    value={extractedInvoiceNumber}
                    onChange={(e) => setExtractedInvoiceNumber(e.target.value)}
                    placeholder="e.g. INV-2026-001"
                    className="min-h-[40px] w-full rounded-xl border border-border bg-card px-3 text-xs font-bold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  />
                </div>
                {extractedSupplierName && (
                  <p className="rounded-lg bg-brand-yellow-soft px-3 py-2 text-[11px] font-bold text-ink">
                    Detected supplier: &ldquo;{extractedSupplierName}&rdquo;
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block font-bold text-ink">Invoice Date *</label>
                    <input
                      type="date"
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-border bg-card px-2.5 text-xs font-bold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-ink">Due Date *</label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-border bg-card px-2.5 text-xs font-bold text-ink focus:border-ink focus:bg-surface focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-ink">Tax Rate (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={taxRatePercent}
                    onChange={(e) => setTaxRatePercent(e.target.value)}
                    placeholder="0"
                    className="min-h-[40px] w-full rounded-xl border border-border bg-card px-3 text-xs font-bold text-ink tabular-nums focus:border-ink focus:bg-surface focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5 border-t border-border pt-2.5">
                  <div className="flex justify-between gap-2 text-xs text-muted">
                    <span>Items Subtotal</span>
                    <span className="font-bold text-ink tabular-nums">
                      {formatINR(activeSubtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 text-xs text-muted">
                    <span>Tax ({parsedTaxRate}%)</span>
                    <span className="font-bold text-ink tabular-nums">
                      {formatINR(activeTaxAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 pt-1 text-sm">
                    <span className="font-bold text-ink">Recomputed Total</span>
                    <span className="text-lg font-black text-ink tabular-nums">
                      {formatINR(activeTotal)}
                    </span>
                  </div>
                </div>
                {liveTotalMismatch && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#B91C1C] bg-[#FEE2E2] px-3 py-2 text-[11px] font-bold text-[#991B1B]">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
                    <span>
                      Printed/LLM total ({formatINR(draft.llmReportedTotalPaise / 100)}) does not
                      match recomputed total ({formatINR(activeTotal)}). Please verify items or tax rate.
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-2 rounded-xl border border-border bg-surface p-4 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-muted">Supplier</span>
                  <span className="font-bold text-ink text-right">{draft.supplierName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted">Invoice #</span>
                  <span className="font-bold text-ink">{draft.invoiceNumber}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted">Date</span>
                  <span className="font-bold text-ink">{draft.invoiceDate}</span>
                </div>
                <div className="flex justify-between gap-2 border-t border-border pt-2">
                  <span className="font-bold text-ink">Total</span>
                  <span className="text-lg font-black text-ink tabular-nums">
                    {formatINR(activeTotal)}
                  </span>
                </div>
              </div>
            )}

            {draft.bankDetails && (
              <div className="mt-4 space-y-2 rounded-xl border border-gold-border bg-brand-yellow-soft p-4 text-xs">
                <p className="font-black uppercase tracking-wider text-ink">
                  Bank Details Found on Invoice (Untrusted)
                </p>
                <div className="space-y-1 text-ink">
                  {draft.bankDetails.accountHolderName && (
                    <p>
                      Holder: <span className="font-bold">{draft.bankDetails.accountHolderName}</span>
                    </p>
                  )}
                  {draft.bankDetails.bankName && (
                    <p>
                      Bank: <span className="font-bold">{draft.bankDetails.bankName}</span>
                    </p>
                  )}
                  {draft.bankDetails.accountNumber && (
                    <p>
                      Account: <span className="font-bold">{draft.bankDetails.accountNumber}</span>
                    </p>
                  )}
                  {draft.bankDetails.ifscCode && (
                    <p>
                      IFSC: <span className="font-bold">{draft.bankDetails.ifscCode}</span>
                    </p>
                  )}
                </div>
                <label className="mt-2 flex cursor-pointer items-center gap-2 font-bold text-ink">
                  <input
                    type="checkbox"
                    checked={includeExtractedBankDetails}
                    onChange={(e) => setIncludeExtractedBankDetails(e.target.checked)}
                    className="h-4 w-4 accent-[#111111]"
                  />
                  <span>Check these against supplier&apos;s verified bank details</span>
                </label>
                <p className="text-[11px] text-muted">
                  Verified supplier bank details are never overwritten automatically.
                </p>
              </div>
            )}

            <div className="mt-4 space-y-3 rounded-xl border border-border bg-card p-4 text-xs">
              <p className="font-black uppercase tracking-wider text-muted">
                Payment Verification Details
              </p>
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="font-bold text-ink">Supplier *</label>
                  <button
                    type="button"
                    onClick={() => setQuickSupplierOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-black text-ink underline decoration-brand-yellow decoration-2 underline-offset-2"
                  >
                    <Plus className="h-3 w-3" strokeWidth={2.5} />
                    Add new supplier
                  </button>
                </div>
                <select
                  value={selectedSupplierId}
                  onChange={(e) => {
                    setSelectedSupplierId(e.target.value);
                    setSelectedPoId('');
                  }}
                  className="min-h-[40px] w-full rounded-xl border border-border bg-surface px-3 text-xs font-bold text-ink focus:border-ink focus:outline-none"
                >
                  <option value="">Select verified supplier...</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.isVerified ? 'Verified' : 'Unverified'})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-ink">
                  Purchase Order (auto-matches if left blank)
                </label>
                <select
                  value={acceptPurchaseOnTheGo ? '' : selectedPoId}
                  disabled={acceptPurchaseOnTheGo}
                  onChange={(e) => setSelectedPoId(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-border bg-surface px-3 text-xs font-bold text-ink focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">
                    {acceptPurchaseOnTheGo
                      ? 'Auto-creating confirmed PO on the go'
                      : 'Auto-match open PO (or No PO)'}
                  </option>
                  {purchaseOrders
                    .filter(
                      (po) =>
                        !['completed', 'cancelled'].includes(po.orderStatus) &&
                        !invoices.some(
                          (inv) =>
                            String(inv.purchaseOrderId?._id || inv.purchaseOrderId) ===
                              String(po.id) &&
                            ['approved', 'processing', 'paid'].includes(inv.paymentStatus) &&
                            inv.matchStatus !== 'partially_matched'
                        ) &&
                        (!selectedSupplierId ||
                          String(po.supplierIdValue) === String(selectedSupplierId))
                    )
                    .map((po) => {
                      const summary = (po.items || [])
                        .slice(0, 2)
                        .map((it) => `${it.name} x ${it.qty}`)
                        .join(', ');
                      return (
                        <option key={po.id} value={po.id}>
                          {po.poNumber} · {formatINR(po.totalAmount)}
                          {summary ? ` · ${summary}` : ''}
                          {po.date ? ` · ${formatShortDate(po.date)}` : ''}
                        </option>
                      );
                    })}
                </select>
              </div>
              <div className="space-y-2 rounded-xl border border-gold-border bg-brand-yellow-soft p-3">
                <label className="flex cursor-pointer items-start gap-2 font-bold text-ink">
                  <input
                    type="checkbox"
                    checked={acceptPurchaseOnTheGo}
                    onChange={(e) => {
                      setAcceptPurchaseOnTheGo(e.target.checked);
                      if (e.target.checked) setSelectedPoId('');
                    }}
                    className="mt-0.5 h-4 w-4 accent-[#111111]"
                  />
                  <span>
                    Accept purchase on the go (no manual PO needed)
                    <span className="mt-0.5 block text-[11px] font-normal text-muted">
                      Confirm these items, prices &amp; tax as an accepted Purchase Order and verify immediately.
                    </span>
                  </span>
                </label>
                {acceptPurchaseOnTheGo && (
                  <label className="flex cursor-pointer items-center gap-2 pl-6 text-[11px] font-bold text-ink">
                    <input
                      type="checkbox"
                      checked={autoApproveOnTheGo}
                      onChange={(e) => setAutoApproveOnTheGo(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#111111]"
                    />
                    Auto-approve &amp; reserve weekly budget if all checks pass
                  </label>
                )}
              </div>
            {draft.source !== 'llm' && (
              <div>
                <label className="mb-1 block font-bold text-[#111111]">Due Date *</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-xs font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
            )}
            </div>

            {displayPreviewUrl && !uploadedFileName.toLowerCase().endsWith('.pdf') && (
              <div className="mt-4 overflow-hidden rounded-xl border border-border bg-surface p-2">
                <img
                  src={displayPreviewUrl}
                  alt="Uploaded bill preview"
                  className="max-h-72 w-full rounded-lg object-contain"
                />
              </div>
            )}

            {uploadedFileName.toLowerCase().endsWith('.pdf') && (
              <div className="mt-4 flex items-center gap-3 rounded-xl border border-border bg-surface p-4">
                <IconCircle icon={FileText} size="sm" />
                <span className="truncate text-sm font-bold text-ink">
                  {uploadedFileName}
                </span>
              </div>
            )}
          </Card>

          <div className="space-y-4 lg:col-span-7">
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-black text-ink">
                  Found {lines.length} {lines.length === 1 ? 'item' : 'items'}.{' '}
                  {unresolvedCount > 0 ? (
                    <span className="rounded-md bg-brand-yellow text-brand-black px-2 py-0.5 text-base">
                      {unresolvedCount} {unresolvedCount === 1 ? 'needs' : 'need'} a quick check.
                    </span>
                  ) : (
                    <span className="text-muted font-bold">
                      {draft.source === 'llm' ? 'Review & edit before saving.' : 'Ready to save.'}
                    </span>
                  )}
                </h2>
                {draft.source === 'llm' && (
                  <Button variant="outline" size="sm" onClick={handleAddLineItem}>
                    <Plus className="h-4 w-4" strokeWidth={2.2} />
                    Add item
                  </Button>
                )}
              </div>

              <div className="mt-4 space-y-3">
                {draft.source === 'llm' && lines.length === 0 && (
                  <p className="rounded-xl border border-dashed border-[#C8C8C1] bg-[#F5F6F1] p-4 text-sm text-[#666666]">
                    No line items were detected automatically. Click <strong>Add item</strong> to enter them manually.
                  </p>
                )}
                {lines.map((line) => {
                  if (draft.source === 'llm') {
                    return (
                      <div
                        key={line.id}
                        className="rounded-2xl border border-[#E4E4DF] bg-white p-4"
                      >
                        <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
                          <div className="sm:col-span-5">
                            <label className="mb-1 block text-[11px] font-bold text-[#666666]">
                              Item Name
                            </label>
                            <input
                              type="text"
                              value={line.suggestedName}
                              onChange={(e) => handleItemNameChange(line.id, e.target.value)}
                              placeholder="Product name"
                              className="min-h-[40px] w-full rounded-xl border border-[#E4E4DF] bg-[#F5F6F1] px-3 text-xs font-bold text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-[11px] font-bold text-[#666666]">
                              Qty
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={line.qty}
                              onChange={(e) => handleQtyChange(line.id, e.target.value)}
                              className="min-h-[40px] w-full rounded-xl border border-[#E4E4DF] bg-[#F5F6F1] px-2.5 text-center text-xs font-black text-[#111111] tabular-nums focus:border-[#111111] focus:bg-white focus:outline-none"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="mb-1 block text-[11px] font-bold text-[#666666]">
                              Unit Price (₹)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={line.unitPrice}
                              onChange={(e) => handleUnitPriceChange(line.id, e.target.value)}
                              className="min-h-[40px] w-full rounded-xl border border-[#E4E4DF] bg-[#F5F6F1] px-2.5 text-right text-xs font-black text-[#111111] tabular-nums focus:border-[#111111] focus:bg-white focus:outline-none"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end">
                            <span className="text-sm font-black text-[#111111] tabular-nums">
                              {formatINR((Number(line.qty) || 0) * (Number(line.unitPrice) || 0))}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveLineItem(line.id)}
                              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E4E4DF] text-[#666666] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                              aria-label="Remove item"
                            >
                              <Trash2 className="h-4 w-4" strokeWidth={2} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  const needsDecision = !line.resolved && !line.skipped;
                  return (
                    <div
                      key={line.id}
                      className={`rounded-2xl border p-4 ${
                        needsDecision
                          ? 'border-ink bg-brand-yellow-soft'
                          : line.skipped
                          ? 'border-border bg-surface opacity-60'
                          : 'border-border bg-surface'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-base font-bold text-ink">
                              {line.skipped ? `${line.rawName} (Skipped)` : line.suggestedName}
                            </p>
                            {needsDecision ? (
                              <Pill variant="yellow" size="sm">Quick check</Pill>
                            ) : !line.skipped ? (
                              <Pill variant="green" size="sm">Matched</Pill>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-xs text-muted">
                            Read as &ldquo;{line.rawName}&rdquo; · {formatINR(line.unitPrice)} each
                          </p>
                        </div>

                        {!line.skipped && (
                          <div className="flex items-center gap-2">
                            <label className="sr-only" htmlFor={`qty-${line.id}`}>
                              Quantity
                            </label>
                            <input
                              id={`qty-${line.id}`}
                              type="number"
                              min="0"
                              value={line.qty}
                              onChange={(e) => handleQtyChange(line.id, e.target.value)}
                              className="min-h-[40px] w-20 rounded-xl border border-border bg-card px-2.5 text-center text-sm font-black text-ink tabular-nums focus:border-ink focus:bg-surface focus:outline-none"
                            />
                            <span className="min-w-[72px] text-right text-sm font-black text-ink tabular-nums">
                              {formatINR(line.qty * line.unitPrice)}
                            </span>
                          </div>
                        )}
                      </div>

                      {needsDecision && (
                        <div className="mt-3 rounded-xl border border-border bg-surface p-3.5">
                          <p className="text-sm font-bold text-ink">
                            Is &ldquo;{line.rawName}&rdquo; = {line.suggestedName}?
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleConfirmMatch(line.id)}
                            >
                              <Check className="h-4 w-4" strokeWidth={2.5} />
                              Yes
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRejectMatch(line.id)}
                            >
                              <X className="h-4 w-4" strokeWidth={2.5} />
                              No
                            </Button>
                          </div>

                          {choosingLineId === line.id && (
                            <div className="mt-3 border-t border-border pt-3">
                              <label className="block text-xs font-bold text-muted">
                                Choose the right item or skip:
                              </label>
                              <select
                                defaultValue=""
                                onChange={(e) => {
                                  if (e.target.value) {
                                    handlePickDifferentStock(line.id, e.target.value);
                                  }
                                }}
                                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm font-bold text-ink focus:border-ink focus:outline-none"
                              >
                                <option value="" disabled>
                                  Select item from your stock...
                                </option>
                                {stock.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name} ({s.qty} {s.unit})
                                  </option>
                                ))}
                                <option value="__SKIP__">Skip this item</option>
                              </select>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted">
                  {unresolvedCount > 0
                    ? `Confirm ${unresolvedCount} remaining ${unresolvedCount === 1 ? 'item' : 'items'} to continue.`
                    : draft.source === 'llm'
                    ? 'Select a supplier and save to run verification checks.'
                    : 'Everything looks good. Ready to update stock.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant={draft.source === 'llm' ? 'primary' : 'secondary'}
                    size="lg"
                    disabled={unresolvedCount > 0 || isSubmittingPaymentCheck || !selectedSupplierId}
                    onClick={handleSubmitForPaymentVerification}
                  >
                    {isSubmittingPaymentCheck ? 'Verifying...' : 'Save for Payment Verification'}
                  </Button>
                  {draft.source !== 'llm' && (
                    <Button
                      variant="primary"
                      size="lg"
                      disabled={unresolvedCount > 0 || isConfirming}
                      onClick={handleFinalConfirm}
                    >
                      {isConfirming ? 'Updating stock...' : 'Confirm & update stock'}
                      <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                    </Button>
                  )}
                </div>
              </div>
            </Card>

            {ocrResult?.ocrText && (
              <Card className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRawOcr((prev) => !prev)}
                    className="cursor-pointer text-sm font-black text-[#111111] underline-offset-2 hover:underline"
                  >
                    {showRawOcr ? 'Hide raw OCR text' : 'Show raw OCR text'}
                  </button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(ocrResult.ocrText);
                        setCopiedTranscript(true);
                        setTimeout(() => setCopiedTranscript(false), 2000);
                      } catch {
                        // ignore clipboard permission errors
                      }
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" strokeWidth={2} />
                    {copiedTranscript ? 'Copied' : 'Copy text'}
                  </Button>
                </div>
                {showRawOcr && (
                  <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-[#F5F6F1] p-4 font-mono text-xs leading-relaxed text-[#111111]">
                    {ocrResult.ocrText}
                  </pre>
                )}
              </Card>
            )}
          </div>
        </div>
      )}

      {step === 4 && (
        <Card className="p-6 sm:p-8">
          <div className="mx-auto max-w-2xl text-center">
            <IconCircle icon={Check} size="lg" className="mx-auto" />
            <div className="mx-auto mt-4 w-fit rounded-xl bg-brand-yellow-soft px-4 py-1.5 text-sm font-bold text-ink">
              {stockChanges.length > 0
                ? 'Stock updated.'
                : ocrResult
                ? 'OCR extraction complete.'
                : 'Invoice uploaded.'}
            </div>
            <h2 className="mt-3 text-3xl font-black text-ink">
              {stockChanges.length > 0
                ? 'All set! Your inventory is up to date.'
                : ocrResult
                ? 'Extracted text from your invoice'
                : 'Your bill has been saved.'}
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {stockChanges.length > 0
                ? `Invoice ${draft?.invoiceNumber || ''} was saved and your stock counts were updated safely.`
                : ocrResult
                ? `${ocrResult.filename} was processed using the ${ocrResult.modelMode} OCR engine.`
                : uploadedFile?.originalName
                ? `${uploadedFile.originalName} is saved safely. Extracted items will appear once processed.`
                : 'Your invoice details were submitted.'}
            </p>

            {displayPreviewUrl && !uploadedFileName.toLowerCase().endsWith('.pdf') && stockChanges.length === 0 && (
              <div className="mx-auto mt-5 max-w-sm overflow-hidden rounded-2xl border border-border bg-surface p-2">
                <img
                  src={displayPreviewUrl}
                  alt="Uploaded bill"
                  className="max-h-56 w-full rounded-xl object-contain"
                />
              </div>
            )}

            {ocrResult && (
              <div className="mt-6 rounded-2xl border border-[#E4E4DF] bg-white p-4 text-left">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4DF] pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-black text-[#111111]">OCR Transcript</span>
                    <Pill variant="yellow" size="sm">
                      {ocrResult.modelMode}
                    </Pill>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      if (!ocrResult.transcript) return;
                      try {
                        await navigator.clipboard.writeText(ocrResult.transcript);
                        setCopiedTranscript(true);
                        setTimeout(() => setCopiedTranscript(false), 2000);
                      } catch {
                        // ignore clipboard permission errors
                      }
                    }}
                    disabled={!ocrResult.transcript}
                  >
                    <Copy className="h-3.5 w-3.5" strokeWidth={2} />
                    {copiedTranscript ? 'Copied' : 'Copy text'}
                  </Button>
                </div>
                {ocrResult.transcript ? (
                  <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-[#F5F6F1] p-4 font-mono text-xs leading-relaxed text-[#111111]">
                    {ocrResult.transcript}
                  </pre>
                ) : (
                  <p className="rounded-xl bg-[#F5F6F1] p-4 text-sm text-[#666666]">
                    No text was detected in this image. Try uploading a clearer photo.
                  </p>
                )}
              </div>
            )}

            {stockChanges.length > 0 && (
              <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-surface text-left">
                {stockChanges.map((change) => (
                  <div
                    key={change.id}
                    className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5 last:border-b-0"
                  >
                    <div>
                      <p className="text-sm font-bold text-ink">{change.name}</p>
                      <p className="text-xs text-muted tabular-nums">
                        {change.before} → {change.after} {change.unit}
                      </p>
                    </div>
                    <Pill variant="green" size="sm">+{change.added}</Pill>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Button variant="primary" size="lg" onClick={() => navigate('/dashboard')}>
                <LayoutDashboard className="h-4 w-4" strokeWidth={2.2} />
                Go to Dashboard
              </Button>
              <Button variant="secondary" size="lg" onClick={() => navigate('/stock')}>
                <Package className="h-4 w-4" strokeWidth={2.2} />
                View stock
              </Button>
              <Button variant="outline" size="lg" onClick={resetAll}>
                Upload another bill
              </Button>
            </div>
          </div>
        </Card>
      )}

      {quickSupplierOpen && (
        <QuickAddSupplierModal
          isOpen={quickSupplierOpen}
          onClose={() => setQuickSupplierOpen(false)}
          onSaveSupplier={saveSupplier}
          onCreated={(created) => {
            if (created?.id) {
              setSelectedSupplierId(created.id);
              setSelectedPoId('');
            }
          }}
          initialName={extractedSupplierName || draft?.supplierName || ''}
          initialBankDetails={draft?.bankDetails || null}
        />
      )}
    </div>
  );
}
