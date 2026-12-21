import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, RefreshCw, ShieldAlert, X } from 'lucide-react';
import Navbar from './components/Navbar';
import HeroScanner from './components/HeroScanner';
import PendingApprovals from './components/PendingApprovals';
import BudgetGuard from './components/BudgetGuard';
import FeaturesBento from './components/FeaturesBento';
import PaymentLog from './components/PaymentLog';
import MasterDataDrawer from './components/MasterDataDrawer';
import ReceiptModal from './components/ReceiptModal';
import Footer from './components/Footer';
import { TRANSLATIONS } from './i18n/translations';
import {
  createPurchaseOrder,
  createSupplier,
  fetchBootstrapState,
  getBudget,
  getInvoices,
  getPurchaseOrders,
  getSuppliers,
  updateBudget,
  updateInvoiceDecision,
  uploadInvoice,
} from './services/api';

const EMPTY_UPLOAD_STATE = {
  hasSubmission: false,
  isUploading: false,
  invoice: null,
  file: null,
  rawText: null,
  previewUrl: null,
};

export default function App() {
  const [lang, setLang] = useState('en');
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  const [invoices, setInvoices] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [budget, setBudget] = useState(null);
  const [apiStatus, setApiStatus] = useState('loading');
  const [apiError, setApiError] = useState(null);

  const [uploadState, setUploadState] = useState(EMPTY_UPLOAD_STATE);
  const [isSavingBudget, setIsSavingBudget] = useState(false);
  const [isSavingMaster, setIsSavingMaster] = useState(false);

  const [drawerState, setDrawerState] = useState({ open: false, tab: 'suppliers' });
  const [modalState, setModalState] = useState({ open: false, mode: 'receipt', invoice: null });
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, tone = 'safe') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, tone, id: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), 4200);
  }, []);

  const loadAll = useCallback(async () => {
    setApiStatus('loading');
    const state = await fetchBootstrapState();
    setInvoices(state.invoices);
    setSuppliers(state.suppliers);
    setPurchaseOrders(state.purchaseOrders);
    setBudget(state.budget);
    setApiStatus(state.online ? 'online' : 'offline');
    if (state.errors.length > 0) {
      setApiError(state.errors[0]);
    } else {
      setApiError(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchBootstrapState().then((state) => {
      if (!active) return;
      setInvoices(state.invoices);
      setSuppliers(state.suppliers);
      setPurchaseOrders(state.purchaseOrders);
      setBudget(state.budget);
      setApiStatus(state.online ? 'online' : 'offline');
      setApiError(state.errors.length > 0 ? state.errors[0] : null);
    });
    return () => {
      active = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (uploadState.previewUrl && uploadState.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(uploadState.previewUrl);
      }
    };
  }, [uploadState.previewUrl]);

  const refreshInvoicesAndBudget = useCallback(async () => {
    const [invRes, budRes] = await Promise.allSettled([getInvoices(), getBudget()]);
    if (invRes.status === 'fulfilled') setInvoices(invRes.value);
    if (budRes.status === 'fulfilled') setBudget(budRes.value);
    if (invRes.status === 'fulfilled' && budRes.status === 'fulfilled') {
      setApiStatus('online');
      setApiError(null);
    }
  }, []);

  const heldInvoices = useMemo(
    () => invoices.filter((inv) => inv.decision === 'HELD'),
    [invoices]
  );

  const reservedAmount = useMemo(
    () => heldInvoices.reduce((sum, inv) => sum + (Number(inv.amount) || 0), 0),
    [heldInvoices]
  );

  const revokePreviewIfBlob = (url) => {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  };

  const handleResetScanner = () => {
    revokePreviewIfBlob(uploadState.previewUrl);
    setUploadState(EMPTY_UPLOAD_STATE);
  };

  const handleUploadFile = async (file) => {
    revokePreviewIfBlob(uploadState.previewUrl);
    const localPreview = URL.createObjectURL(file);

    setUploadState({
      hasSubmission: true,
      isUploading: true,
      invoice: null,
      file: { originalName: file.name, mimeType: file.type, size: file.size },
      rawText: null,
      previewUrl: localPreview,
    });

    try {
      const result = await uploadInvoice({ file });
      const resolvedUrl = result.file?.url || localPreview;
      if (result.file?.url) {
        revokePreviewIfBlob(localPreview);
      }

      setUploadState({
        hasSubmission: true,
        isUploading: false,
        invoice: result.invoice,
        file: result.file || { originalName: file.name, mimeType: file.type, size: file.size },
        rawText: result.rawText,
        previewUrl: resolvedUrl,
      });

      setApiStatus('online');
      setApiError(null);
      showToast(result.message || 'Invoice uploaded successfully.', 'safe');
      await refreshInvoicesAndBudget();
    } catch (err) {
      revokePreviewIfBlob(localPreview);
      setUploadState(EMPTY_UPLOAD_STATE);
      setApiError(err.message);
      showToast(err.message, 'block');
    }
  };

  const handleSubmitText = async (rawText) => {
    revokePreviewIfBlob(uploadState.previewUrl);

    setUploadState({
      hasSubmission: true,
      isUploading: true,
      invoice: null,
      file: null,
      rawText,
      previewUrl: null,
    });

    try {
      const result = await uploadInvoice({ text: rawText });
      setUploadState({
        hasSubmission: true,
        isUploading: false,
        invoice: result.invoice,
        file: result.file,
        rawText,
        previewUrl: result.file?.url || null,
      });

      setApiStatus('online');
      setApiError(null);
      showToast(result.message || 'Invoice text processed.', 'safe');
      await refreshInvoicesAndBudget();
    } catch (err) {
      setUploadState(EMPTY_UPLOAD_STATE);
      setApiError(err.message);
      showToast(err.message, 'block');
    }
  };

  const handleDecision = async (id, nextDecision) => {
    try {
      const updated = await updateInvoiceDecision(id, nextDecision);
      if (uploadState.invoice?.id === id) {
        setUploadState((prev) => ({
          ...prev,
          invoice: { ...prev.invoice, ...updated, decision: nextDecision },
        }));
      }
      showToast(
        nextDecision === 'PAID'
          ? 'Invoice approved & marked paid.'
          : 'Invoice rejected & blocked.',
        nextDecision === 'PAID' ? 'safe' : 'block'
      );
      await refreshInvoicesAndBudget();
    } catch (err) {
      setApiError(err.message);
      showToast(err.message, 'block');
    }
  };

  const handleSaveBudgetLimit = async (limit) => {
    setIsSavingBudget(true);
    try {
      const updated = await updateBudget(limit);
      setBudget(updated);
      setApiError(null);
      showToast('Weekly budget cap saved.', 'safe');
      await refreshInvoicesAndBudget();
      return true;
    } catch (err) {
      setApiError(err.message);
      showToast(err.message, 'block');
      return false;
    } finally {
      setIsSavingBudget(false);
    }
  };

  const handleAddSupplier = async (data) => {
    setIsSavingMaster(true);
    try {
      await createSupplier(data);
      const list = await getSuppliers();
      setSuppliers(list);
      setApiStatus('online');
      setApiError(null);
      showToast('Supplier added successfully.', 'safe');
      return true;
    } catch (err) {
      setApiError(err.message);
      showToast(err.message, 'block');
      return false;
    } finally {
      setIsSavingMaster(false);
    }
  };

  const handleAddPo = async (data) => {
    setIsSavingMaster(true);
    try {
      await createPurchaseOrder(data);
      const list = await getPurchaseOrders();
      setPurchaseOrders(list);
      setApiStatus('online');
      setApiError(null);
      showToast('Purchase order created successfully.', 'safe');
      return true;
    } catch (err) {
      setApiError(err.message);
      showToast(err.message, 'block');
      return false;
    } finally {
      setIsSavingMaster(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF9F6] text-[#0F172A]">
        <Navbar
          t={t}
          lang={lang}
          onLangChange={setLang}
          budget={budget}
          pendingCount={heldInvoices.length}
          apiStatus={apiStatus}
          onOpenDrawer={(tab) => setDrawerState({ open: true, tab })}
        />

        <AnimatePresence>
          {apiError && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-b border-[#FECACA] bg-[#FEF2F2]"
              role="alert"
            >
              <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs sm:px-6">
                <div className="flex items-center gap-2 text-[#991B1B]">
                  <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.85} />
                  <span>{apiError}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={loadAll}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                  >
                    <RefreshCw className="h-3 w-3" strokeWidth={1.75} />
                    {t.banner.retry}
                  </button>
                  <button
                    type="button"
                    onClick={() => setApiError(null)}
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[#991B1B] hover:bg-[#FEE2E2]"
                    aria-label={t.banner.dismiss}
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <main>
          <HeroScanner
            t={t}
            lang={lang}
            uploadState={uploadState}
            onUploadFile={handleUploadFile}
            onSubmitText={handleSubmitText}
            onResetScanner={handleResetScanner}
            onOpenReceipt={(invoice) =>
              setModalState({ open: true, mode: 'receipt', invoice })
            }
            onOpenRules={(invoice) =>
              setModalState({ open: true, mode: 'rules', invoice })
            }
            onDecisionAction={handleDecision}
          />

          <PendingApprovals
            t={t}
            lang={lang}
            heldInvoices={heldInvoices}
            onDecision={handleDecision}
            onInspectRules={(invoice) =>
              setModalState({ open: true, mode: 'rules', invoice })
            }
          />

          <BudgetGuard
            t={t}
            budget={budget}
            reservedAmount={reservedAmount}
            isSaving={isSavingBudget}
            onSaveLimit={handleSaveBudgetLimit}
          />

          <FeaturesBento t={t} />

          <PaymentLog
            t={t}
            lang={lang}
            invoices={invoices}
            budget={budget}
            reservedAmount={reservedAmount}
            onOpenReceipt={(invoice) =>
              setModalState({ open: true, mode: 'receipt', invoice })
            }
            onOpenRules={(invoice) =>
              setModalState({ open: true, mode: 'rules', invoice })
            }
          />
        </main>

        <Footer t={t} apiStatus={apiStatus} />

        <MasterDataDrawer
          isOpen={drawerState.open}
          activeTab={drawerState.tab}
          onTabChange={(tab) => setDrawerState((prev) => ({ ...prev, tab }))}
          onClose={() => setDrawerState((prev) => ({ ...prev, open: false }))}
          t={t}
          suppliers={suppliers}
          purchaseOrders={purchaseOrders}
          isSubmitting={isSavingMaster}
          onAddSupplier={handleAddSupplier}
          onAddPo={handleAddPo}
        />

        <ReceiptModal
          modalState={modalState}
          onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
          t={t}
          lang={lang}
        />

        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg ${
                toast.tone === 'safe'
                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                  : toast.tone === 'hold'
                  ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              }`}
              role="status"
            >
              {toast.tone === 'safe' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} />
              ) : toast.tone === 'hold' ? (
                <Info className="h-4 w-4 shrink-0" strokeWidth={2} />
              ) : (
                <ShieldAlert className="h-4 w-4 shrink-0" strokeWidth={2} />
              )}
              <span>{toast.message}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
