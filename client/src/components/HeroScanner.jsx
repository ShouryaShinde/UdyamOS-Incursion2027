import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud,
  Camera,
  FileText,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ReceiptText,
  ListChecks,
  ArrowRight,
  CopyX,
  IndianRupee,
  Landmark,
  Wallet,
  Sparkles,
  ScanLine,
} from 'lucide-react';
import InvoiceDocumentCard from './InvoiceDocumentCard';
import { formatINR, getLocalizedReason, maskAccount } from '../utils/format';

const SCENARIO_META = {
  matching: {
    icon: CheckCircle2,
    chipClass:
      'border-[#A7F3D0] bg-[#ECFDF5]/65 text-[#065F46] hover:bg-[#ECFDF5]',
    dotClass: 'bg-[#059669]',
  },
  duplicate: {
    icon: CopyX,
    chipClass:
      'border-[#FECACA] bg-[#FEF2F2]/65 text-[#991B1B] hover:bg-[#FEF2F2]',
    dotClass: 'bg-[#DC2626]',
  },
  wrong_amount: {
    icon: IndianRupee,
    chipClass:
      'border-[#FDE68A] bg-[#FFFBEB]/75 text-[#92400E] hover:bg-[#FFFBEB]',
    dotClass: 'bg-[#B45309]',
  },
  changed_bank: {
    icon: Landmark,
    chipClass:
      'border-[#FECACA] bg-[#FEF2F2]/65 text-[#991B1B] hover:bg-[#FEF2F2]',
    dotClass: 'bg-[#DC2626]',
  },
  over_budget: {
    icon: Wallet,
    chipClass:
      'border-[#E5E7EB] bg-white text-[#1E293B] hover:border-[#FECACA] hover:bg-[#FEF2F2]/60',
    dotClass: 'bg-[#DC2626]',
  },
};

export default function HeroScanner({
  t,
  lang,
  scenarios,
  activeResult,
  activeScenarioId,
  imagePreviewUrl,
  isScanning,
  revealedSteps,
  onSelectScenario,
  onUploadFile,
  onSubmitText,
  onResetScanner,
  onOpenReceipt,
  onOpenRules,
  onDecisionAction,
}) {
  const [inputTab, setInputTab] = useState('upload');
  const [dragActive, setDragActive] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) onUploadFile(file);
    e.target.value = '';
  };

  const handlePasteRun = () => {
    if (!pasteText.trim()) return;
    onSubmitText(pasteText.trim());
  };

  const showPipeline = Boolean(activeResult);
  const pipelineDone = showPipeline && !isScanning && revealedSteps >= 6;

  const extractedRows = activeResult
    ? [
        {
          label: t.scanner.fields.supplier,
          value: activeResult.supplierName,
          score: activeResult.confidence?.supplierName ?? 96,
          mono: false,
        },
        {
          label: t.scanner.fields.invoiceNumber,
          value: activeResult.invoiceNumber,
          score: activeResult.confidence?.invoiceNumber ?? 98,
          mono: true,
        },
        {
          label: t.scanner.fields.amount,
          value: formatINR(activeResult.amount),
          score: activeResult.confidence?.amount ?? 97,
          mono: true,
        },
        {
          label: t.scanner.fields.bank,
          value: `${maskAccount(activeResult.bankAccount)} · ${activeResult.ifsc}`,
          score: activeResult.confidence?.bank ?? 94,
          mono: true,
        },
        {
          label: t.scanner.fields.poNumber,
          value: activeResult.poNumber || '—',
          score: activeResult.confidence?.poNumber ?? 95,
          mono: true,
        },
      ]
    : [];

  const verdictStyle =
    activeResult?.decision === 'PAID'
      ? {
          wrap: 'border-[#A7F3D0] bg-[#ECFDF5]',
          iconWrap: 'bg-[#059669] text-white',
          title: 'text-[#065F46]',
          body: 'text-[#047857]',
          Icon: ShieldCheck,
        }
      : activeResult?.decision === 'HELD'
      ? {
          wrap: 'border-[#FDE68A] bg-[#FFFBEB]',
          iconWrap: 'bg-[#B45309] text-white',
          title: 'text-[#92400E]',
          body: 'text-[#B45309]',
          Icon: AlertTriangle,
        }
      : {
          wrap: 'border-[#FECACA] bg-[#FEF2F2]',
          iconWrap: 'bg-[#DC2626] text-white',
          title: 'text-[#991B1B]',
          body: 'text-[#B91C1C]',
          Icon: ShieldAlert,
        };

  return (
    <section
      id="scan-invoice"
      className="relative border-b border-[#E5E7EB]/80 bg-[#FAF9F6] pt-8 pb-12 sm:pt-10 lg:pt-12 lg:pb-14"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5 lg:pt-2">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            >
              <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#059669]" />
                <span className="truncate text-[11px] font-semibold tracking-tight text-[#334155]">
                  {t.hero.eyebrow}
                </span>
              </div>

              <h1 className="mt-5 font-display text-[36px] font-extrabold leading-[1.08] tracking-[-0.035em] text-[#0F172A] sm:text-[44px] lg:text-[46px]">
                {t.hero.headline}
              </h1>

              <p className="mt-4 max-w-xl text-[15px] leading-[1.65] text-[#475569]">
                {t.hero.subtext}
              </p>

              <div className="mt-7">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0F172A]">
                    <Sparkles className="h-3.5 w-3.5 text-[#059669]" strokeWidth={1.75} />
                    {t.hero.demoLabel}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#64748B]">{t.hero.demoSub}</p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {scenarios.map((scenario) => {
                    const meta = SCENARIO_META[scenario.id] || SCENARIO_META.matching;
                    const Icon = meta.icon;
                    const isActive = activeScenarioId === scenario.id;
                    const copy = t.hero.scenarios[scenario.id];
                    return (
                      <button
                        key={scenario.id}
                        type="button"
                        onClick={() => onSelectScenario(scenario)}
                        className={`group inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm ${
                          isActive
                            ? 'ring-2 ring-[#111827] ring-offset-1 ring-offset-[#FAF9F6]'
                            : ''
                        } ${meta.chipClass}`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
                        <span className="whitespace-nowrap">{copy?.title}</span>
                        <span className="hidden rounded-full bg-white/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#475569] sm:inline">
                          {copy?.outcome}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 flex items-center gap-2 text-xs text-[#64748B]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#059669]" strokeWidth={1.75} />
                <span>{t.hero.trustNote}</span>
              </div>
            </motion.div>
          </div>

          <div className="lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.06, ease: 'easeOut' }}
              className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_36px_-16px_rgba(15,23,42,0.12)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#FAF9F6]/70 px-4 py-2.5 sm:px-5">
                <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setInputTab('upload')}
                    className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      inputTab === 'upload' && !activeResult
                        ? 'bg-[#111827] text-white'
                        : inputTab === 'upload'
                        ? 'bg-[#F3F4F6] text-[#0F172A]'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {t.scanner.tabUpload}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (activeResult) onResetScanner();
                      setInputTab('paste');
                    }}
                    className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      inputTab === 'paste' && !activeResult
                        ? 'bg-[#111827] text-white'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {t.scanner.tabPaste}
                  </button>
                </div>

                {activeResult ? (
                  <button
                    type="button"
                    onClick={onResetScanner}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F3F4F6]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {t.scanner.scanAnother}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium text-[#64748B]">
                    <ScanLine className="h-3.5 w-3.5 text-[#059669]" strokeWidth={1.75} />
                    OCR + Rules v1.0
                  </span>
                )}
              </div>

              <div className="p-4 sm:p-5">
                <AnimatePresence mode="wait">
                  {!activeResult ? (
                    inputTab === 'upload' ? (
                      <motion.div
                        key="dropzone"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        onDragEnter={(e) => {
                          e.preventDefault();
                          setDragActive(true);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragActive(true);
                        }}
                        onDragLeave={(e) => {
                          e.preventDefault();
                          setDragActive(false);
                        }}
                        onDrop={handleDrop}
                        className={`flex min-h-[300px] flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-all ${
                          dragActive
                            ? 'border-[#059669] bg-[#ECFDF5]/60'
                            : 'border-[#CBD5E1] bg-[#FAF9F6]/70 hover:border-[#94A3B8] hover:bg-[#FAF9F6]'
                        }`}
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,.pdf,image/*"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                        <input
                          ref={cameraInputRef}
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={handleFileChange}
                          className="hidden"
                        />

                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
                          <UploadCloud className="h-6 w-6 text-[#111827]" strokeWidth={1.75} />
                        </div>

                        <h2 className="mt-4 font-display text-base font-bold text-[#0F172A]">
                          {t.scanner.dropTitle}
                        </h2>
                        <p className="mt-1 text-xs text-[#64748B]">{t.scanner.dropSub}</p>

                        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#111827] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#1F2937]"
                          >
                            <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                            {t.scanner.browseBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => cameraInputRef.current?.click()}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] shadow-sm transition-all hover:bg-[#F3F4F6]"
                          >
                            <Camera className="h-3.5 w-3.5 text-[#059669]" strokeWidth={1.75} />
                            {t.scanner.cameraBtn}
                          </button>
                        </div>

                        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-[#64748B]">
                          <span>PO Matching</span>
                          <span className="h-1 w-1 rounded-full bg-[#CBD5E1]" />
                          <span>Bank Change Alert</span>
                          <span className="h-1 w-1 rounded-full bg-[#CBD5E1]" />
                          <span>Duplicate Blocker</span>
                          <span className="h-1 w-1 rounded-full bg-[#CBD5E1]" />
                          <span>Weekly Budget Guard</span>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="paste"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        className="space-y-3"
                      >
                        <textarea
                          value={pasteText}
                          onChange={(e) => setPasteText(e.target.value)}
                          rows={9}
                          placeholder={t.scanner.pastePlaceholder}
                          className="w-full resize-none rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-3.5 font-mono text-xs leading-relaxed text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#111827] focus:bg-white focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPasteText(
                                'Shree Ganesh Agro Traders\nINV-2099 | PO-2026-412\nAmount: ₹11,800\nBank A/C: 50200018494821\nIFSC: HDFC0001248'
                              )
                            }
                            className="cursor-pointer text-xs font-medium text-[#475569] underline decoration-[#CBD5E1] underline-offset-4 hover:text-[#0F172A]"
                          >
                            Insert sample WhatsApp text
                          </button>
                          <button
                            type="button"
                            onClick={handlePasteRun}
                            disabled={!pasteText.trim()}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#111827] px-4 py-2.5 text-xs font-semibold text-white transition-all hover:bg-[#1F2937] disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {t.scanner.pasteBtn}
                            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      </motion.div>
                    )
                  ) : (
                    <motion.div
                      key={activeResult.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="space-y-4"
                    >
                      <div className="grid gap-4 sm:grid-cols-12">
                        <div className="sm:col-span-5">
                          <InvoiceDocumentCard
                            invoice={activeResult}
                            imagePreviewUrl={imagePreviewUrl}
                            isScanning={isScanning}
                            t={t}
                          />
                        </div>

                        <div className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-[#FAF9F6]/70 p-3.5 sm:col-span-7">
                          <div>
                            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E5E7EB]">
                              <span className="text-xs font-bold text-[#0F172A]">
                                {t.scanner.extractedTitle}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#059669] border border-[#A7F3D0]">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full bg-[#059669] ${
                                    isScanning ? 'animate-pulse-subtle' : ''
                                  }`}
                                />
                                {isScanning ? 'OCR...' : 'AI READ'}
                              </span>
                            </div>

                            <div className="mt-2.5 space-y-2.5">
                              {extractedRows.map((row, idx) => (
                                <motion.div
                                  key={row.label}
                                  initial={{ opacity: 0, x: 8 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: 0.08 * idx, duration: 0.25 }}
                                  className="space-y-1"
                                >
                                  <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-[10.5px] font-medium text-[#64748B]">
                                      {row.label}
                                    </span>
                                    <span
                                      className={`rounded px-1.5 py-0.2 font-mono text-[10px] font-semibold tabular-nums ${
                                        row.score >= 95
                                          ? 'bg-[#ECFDF5] text-[#059669]'
                                          : 'bg-[#FFFBEB] text-[#B45309]'
                                      }`}
                                    >
                                      {row.score}%
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`truncate text-xs font-semibold text-[#0F172A] ${
                                        row.mono ? 'font-mono tabular-nums' : ''
                                      }`}
                                    >
                                      {row.value}
                                    </span>
                                  </div>
                                  <div className="h-1 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                                    <motion.div
                                      initial={{ width: 0 }}
                                      animate={{ width: `${row.score}%` }}
                                      transition={{ duration: 0.45, delay: 0.08 * idx }}
                                      className={`h-full rounded-full ${
                                        row.score >= 95 ? 'bg-[#059669]' : 'bg-[#B45309]'
                                      }`}
                                    />
                                  </div>
                                </motion.div>
                              ))}
                            </div>
                          </div>

                          <p className="mt-3 text-[10px] text-[#64748B]">
                            {isScanning ? t.scanner.scanningLabel : t.scanner.demoDisclaimer}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                            {t.scanner.pipelineTitle}
                          </span>
                          <span className="font-mono text-[10px] text-[#64748B]">
                            {isScanning ? t.scanner.checkingLabel : '6 / 6'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-6">
                          {t.scanner.steps.map((stepMeta, idx) => {
                            const detail = activeResult.pipelineSteps?.[idx];
                            const revealed = idx < revealedSteps;
                            const status = detail?.status || 'pass';

                            const style = !revealed
                              ? 'border-[#E5E7EB] bg-[#F8FAFC] text-[#94A3B8]'
                              : status === 'pass'
                              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                              : status === 'warn'
                              ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                              : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]';

                            return (
                              <motion.div
                                key={stepMeta.key}
                                initial={{ opacity: 0.45, scale: 0.98 }}
                                animate={{
                                  opacity: revealed ? 1 : 0.45,
                                  scale: revealed ? 1 : 0.98,
                                }}
                                transition={{ duration: 0.22 }}
                                className={`rounded-lg border px-2 py-2 ${style}`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="truncate text-[10px] font-bold">
                                    {stepMeta.label}
                                  </span>
                                  {revealed && status === 'pass' && (
                                    <CheckCircle2 className="h-3 w-3 shrink-0" strokeWidth={2} />
                                  )}
                                  {revealed && status === 'warn' && (
                                    <AlertTriangle className="h-3 w-3 shrink-0" strokeWidth={2} />
                                  )}
                                  {revealed && status === 'fail' && (
                                    <XCircle className="h-3 w-3 shrink-0" strokeWidth={2} />
                                  )}
                                </div>
                                <p className="mt-1 truncate font-mono text-[9.5px] opacity-85">
                                  {revealed ? detail?.note : '...'}
                                </p>
                              </motion.div>
                            );
                          })}
                        </div>
                      </div>

                      <AnimatePresence>
                        {pipelineDone && (
                          <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.28 }}
                            className={`rounded-xl border p-4 ${verdictStyle.wrap}`}
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div className="flex items-start gap-3">
                                <div
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${verdictStyle.iconWrap}`}
                                >
                                  <verdictStyle.Icon className="h-5 w-5" strokeWidth={1.9} />
                                </div>
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className={`font-mono text-xs font-bold tracking-wider ${verdictStyle.title}`}
                                    >
                                      {t.scanner.verdicts[activeResult.decision]}
                                    </span>
                                    <span className="font-mono text-[11px] font-semibold text-[#0F172A] tabular-nums">
                                      {formatINR(activeResult.amount)}
                                    </span>
                                  </div>
                                  <p className={`mt-1 text-xs leading-relaxed ${verdictStyle.body}`}>
                                    {getLocalizedReason(activeResult, lang)}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <div className="mt-3.5 flex flex-wrap items-center gap-2">
                              {activeResult.decision === 'PAID' && (
                                <button
                                  type="button"
                                  onClick={() => onOpenReceipt(activeResult)}
                                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#059669] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#047857]"
                                >
                                  <ReceiptText className="h-3.5 w-3.5" strokeWidth={1.75} />
                                  {t.scanner.actions.viewReceipt}
                                </button>
                              )}

                              {activeResult.decision === 'HELD' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onDecisionAction(activeResult.id, 'PAID')}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#111827] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1F2937]"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                                    {t.scanner.actions.approveNow}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDecisionAction(activeResult.id, 'BLOCKED')}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-3 py-2 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#FEF2F2]"
                                  >
                                    <XCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
                                    {t.scanner.actions.rejectNow}
                                  </button>
                                </>
                              )}

                              <button
                                type="button"
                                onClick={() => onOpenRules(activeResult)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-black/10 bg-white/90 px-3 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-white"
                              >
                                <ListChecks className="h-3.5 w-3.5" strokeWidth={1.75} />
                                {t.scanner.actions.inspectRules}
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </div>
        </div>

        <div
          id="how-it-works"
          className="mt-10 scroll-mt-24 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5"
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {t.scanner.steps.map((step, idx) => (
              <div key={step.key} className="relative flex items-start gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] font-mono text-[11px] font-bold text-[#0F172A]">
                  0{idx + 1}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0F172A]">
                    {step.label.replace(/^\d+\.\s*/, '')}
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-snug text-[#64748B]">
                    {idx === 0 && 'OCR + field confidence'}
                    {idx === 1 && 'Qty & rate vs open PO'}
                    {idx === 2 && 'A/C & IFSC fingerprint'}
                    {idx === 3 && 'Hash & weekly cap check'}
                    {idx === 4 && 'Deterministic verdict'}
                    {idx === 5 && 'Plain-language log'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
