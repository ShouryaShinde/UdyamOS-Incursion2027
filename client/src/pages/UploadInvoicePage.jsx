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
} from 'lucide-react';
import Card from '../components/ui/Card';
import Pill from '../components/ui/Pill';
import Button from '../components/ui/Button';
import IconCircle from '../components/ui/IconCircle';
import { LoadingState } from '../components/ui/StateViews';
import { uploadInvoice } from '../services/api';
import { useAppData } from '../context/AppDataContext';
import { formatINR } from '../utils/format';

const STEPS = [
  { num: 1, label: 'Upload' },
  { num: 2, label: 'Extract' },
  { num: 3, label: 'Confirm' },
  { num: 4, label: 'Update stock' },
];

export default function UploadInvoicePage() {
  const navigate = useNavigate();
  const { stock, confirmInvoice } = useAppData();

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
  const [draft, setDraft] = useState(null);
  const [lines, setLines] = useState([]);
  const [stockChanges, setStockChanges] = useState([]);
  const [choosingLineId, setChoosingLineId] = useState(null);

  const revokePreview = (url) => {
    if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
  };

  const resetAll = () => {
    revokePreview(previewUrl);
    setPreviewUrl(null);
    setUploadedFile(null);
    setUploadedFileName('');
    setDraft(null);
    setLines([]);
    setStockChanges([]);
    setErrorMsg('');
    setPasteText('');
    setChoosingLineId(null);
    setStep(1);
  };

  const runExtraction = async ({ file, text }) => {
    setErrorMsg('');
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
      const res = await uploadInvoice({ file, text });
      if (res.file) {
        setUploadedFile(res.file);
        if (res.file.url && file) {
          setPreviewUrl((prev) => {
            revokePreview(prev);
            return res.file.url;
          });
        }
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

  const unresolvedCount = lines.filter((l) => !l.resolved && !l.skipped).length;
  const activeTotal = lines
    .filter((l) => !l.skipped)
    .reduce((sum, l) => sum + (Number(l.qty) || 0) * (Number(l.unitPrice) || 0), 0);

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
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/*"
                onChange={(e) => {
                  handleFilePick(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  handleFilePick(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="hidden"
              />

              <IconCircle icon={UploadCloud} size="lg" />
              <h2 className="mt-4 text-xl font-black text-ink">
                Drop your bill photo or PDF here
              </h2>
              <p className="mt-1 text-sm text-muted">
                Supports JPG, PNG, WEBP, or PDF up to 10 MB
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
        <LoadingState label="Reading items from your invoice..." />
      )}

      {step === 3 && draft && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="p-5 lg:col-span-5">
            <h2 className="text-lg font-black text-ink">Bill summary</h2>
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

            {previewUrl && !uploadedFileName.toLowerCase().endsWith('.pdf') && (
              <div className="mt-4 overflow-hidden rounded-xl border border-border bg-surface p-2">
                <img
                  src={previewUrl}
                  alt="Uploaded bill preview"
                  className="max-h-64 w-full rounded-lg object-contain"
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
                  Found {lines.length} items.{' '}
                  {unresolvedCount > 0 ? (
                    <span className="rounded-md bg-brand-yellow text-brand-black px-2 py-0.5 text-base">
                      {unresolvedCount} {unresolvedCount === 1 ? 'needs' : 'need'} a quick check.
                    </span>
                  ) : (
                    <span className="text-muted font-bold">Ready to save.</span>
                  )}
                </h2>
              </div>

              <div className="mt-4 space-y-3">
                {lines.map((line) => {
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
                              <Pill variant="dark" size="sm">Quick check</Pill>
                            ) : !line.skipped ? (
                              <Pill variant="yellow" size="sm">Matched</Pill>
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
                    : 'Everything looks good. Ready to update stock.'}
                </p>
                <Button
                  variant="primary"
                  size="lg"
                  disabled={unresolvedCount > 0 || isConfirming}
                  onClick={handleFinalConfirm}
                >
                  {isConfirming ? 'Updating stock...' : 'Confirm & update stock'}
                  <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {step === 4 && (
        <Card className="p-6 sm:p-8">
          <div className="mx-auto max-w-2xl text-center">
            <IconCircle icon={Check} size="lg" className="mx-auto" />
            <div className="mx-auto mt-4 w-fit rounded-xl bg-brand-yellow-soft px-4 py-1.5 text-sm font-bold text-ink">
              {stockChanges.length > 0 ? 'Stock updated.' : 'Invoice uploaded.'}
            </div>
            <h2 className="mt-3 text-3xl font-black text-ink">
              {stockChanges.length > 0
                ? 'All set! Your inventory is up to date.'
                : 'Your bill has been saved.'}
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {stockChanges.length > 0
                ? `Invoice ${draft?.invoiceNumber || ''} was saved and your stock counts were updated safely.`
                : uploadedFile?.originalName
                ? `${uploadedFile.originalName} is saved safely. Extracted items will appear once processed.`
                : 'Your invoice details were submitted.'}
            </p>

            {previewUrl && !uploadedFileName.toLowerCase().endsWith('.pdf') && stockChanges.length === 0 && (
              <div className="mx-auto mt-5 max-w-sm overflow-hidden rounded-2xl border border-border bg-surface p-2">
                <img
                  src={previewUrl}
                  alt="Uploaded bill"
                  className="max-h-56 w-full rounded-xl object-contain"
                />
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
                    <Pill variant="yellow" size="sm">+{change.added}</Pill>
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
    </div>
  );
}
