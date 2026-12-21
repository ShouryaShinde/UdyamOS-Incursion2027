import { useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, ShieldAlert } from 'lucide-react';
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
  DEMO_SCENARIOS,
  INITIAL_BUDGET,
  INITIAL_INVOICES,
  INITIAL_POS,
  INITIAL_SUPPLIERS,
} from './data/mockScenarios';
import {
  createPurchaseOrder,
  createSupplier,
  fetchBootstrapState,
  persistLocalSnapshot,
  resetLocalDemoData,
  updateInvoiceDecision,
  uploadInvoice,
} from './services/api';
import { formatINR } from './utils/format';

export default function App() {
  const [lang, setLang] = useState('en');
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  const [invoices, setInvoices] = useState(INITIAL_INVOICES);
  const [suppliers, setSuppliers] = useState(INITIAL_SUPPLIERS);
  const [purchaseOrders, setPurchaseOrders] = useState(INITIAL_POS);
  const [budget, setBudget] = useState(INITIAL_BUDGET);
  const [apiMode, setApiMode] = useState('demo');

  const [activeResult, setActiveResult] = useState(null);
  const [activeScenarioId, setActiveScenarioId] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [revealedSteps, setRevealedSteps] = useState(0);

  const [drawerState, setDrawerState] = useState({ open: false, tab: 'suppliers' });
  const [modalState, setModalState] = useState({ open: false, mode: 'receipt', invoice: null });
  const [toast, setToast] = useState(null);

  const timersRef = useRef([]);
  const matchingCounterRef = useRef(58);
  const toastTimerRef = useRef(null);

  const clearScanTimers = () => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  };

  const showToast = (message, tone = 'safe') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, tone, id: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), 3600);
  };

  useEffect(() => {
    let active = true;
    fetchBootstrapState().then((state) => {
      if (!active) return;
      setInvoices(state.invoices);
      setSuppliers(state.suppliers);
      setPurchaseOrders(state.purchaseOrders);
      setBudget(state.budget);
      setApiMode(state.mode);
    });
    return () => {
      active = false;
      clearScanTimers();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    persistLocalSnapshot({ invoices, suppliers, purchaseOrders, budget });
  }, [invoices, suppliers, purchaseOrders, budget]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  const heldInvoices = useMemo(
    () => invoices.filter((inv) => inv.decision === 'HELD'),
    [invoices]
  );

  const reservedAmount = useMemo(
    () => heldInvoices.reduce((sum, inv) => sum + (Number(inv.amount) || 0), 0),
    [heldInvoices]
  );

  const runVerificationAnimation = (result) => {
    clearScanTimers();
    setActiveResult(result);
    setIsScanning(true);
    setRevealedSteps(1);

    for (let step = 2; step <= 6; step += 1) {
      const tid = setTimeout(() => {
        setRevealedSteps(step);
        if (step === 6) {
          setIsScanning(false);
          setInvoices((prev) => [result, ...prev.filter((item) => item.id !== result.id)]);
          if (result.decision === 'PAID') {
            setBudget((prev) => ({ ...prev, spent: prev.spent + result.amount }));
            showToast(
              `${result.invoiceNumber} auto-paid (${formatINR(result.amount)}) in Test Mode`,
              'safe'
            );
          } else if (result.decision === 'HELD') {
            showToast(`${result.invoiceNumber} paused in Pending Approvals`, 'hold');
          } else {
            showToast(`${result.invoiceNumber} blocked by safety rules`, 'block');
          }
        }
      }, step * 260);
      timersRef.current.push(tid);
    }
  };

  const handleSelectScenario = async (scenario) => {
    if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImagePreviewUrl(null);
    setActiveScenarioId(scenario.id);

    let payloadScenario = { ...scenario };
    if (scenario.id === 'matching') {
      const existingPaid = invoices.some(
        (inv) => inv.decision === 'PAID' && inv.invoiceNumber === payloadScenario.invoiceNumber
      );
      if (existingPaid) {
        matchingCounterRef.current += 1;
        payloadScenario.invoiceNumber = `INV-20${matchingCounterRef.current}`;
      }
    }

    const res = await uploadInvoice({
      scenario: payloadScenario,
      context: { suppliers, purchaseOrders, invoices, budget },
    });

    setApiMode(res.mode);
    runVerificationAnimation(res.data);
  };

  const handleUploadFile = async (file) => {
    setActiveScenarioId(null);
    if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    const localPreview = URL.createObjectURL(file);

    try {
      const res = await uploadInvoice({
        file,
        context: { suppliers, purchaseOrders, invoices, budget },
      });

      if (res.uploadedFile?.url) {
        URL.revokeObjectURL(localPreview);
        setImagePreviewUrl(res.uploadedFile.url);
      } else {
        setImagePreviewUrl(localPreview);
      }

      setApiMode(res.mode);
      runVerificationAnimation(res.data);
    } catch (err) {
      URL.revokeObjectURL(localPreview);
      showToast(err.message || 'Upload rejected by server', 'block');
    }
  };

  const handleSubmitText = async (rawText) => {
    setActiveScenarioId(null);
    if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImagePreviewUrl(null);

    const res = await uploadInvoice({
      text: rawText,
      context: { suppliers, purchaseOrders, invoices, budget },
    });

    setApiMode(res.mode);
    runVerificationAnimation(res.data);
  };

  const handleResetScanner = () => {
    clearScanTimers();
    if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImagePreviewUrl(null);
    setActiveResult(null);
    setActiveScenarioId(null);
    setIsScanning(false);
    setRevealedSteps(0);
  };

  const handleDecision = async (id, nextDecision) => {
    const target = invoices.find((inv) => inv.id === id);
    if (!target || target.decision !== 'HELD') return;

    await updateInvoiceDecision(id, nextDecision);

    const payoutId =
      nextDecision === 'PAID'
        ? `pout_TestOwner${String(Math.floor(100 + Math.random() * 899))}`
        : null;

    const updatedReason =
      nextDecision === 'PAID'
        ? {
            en: `Owner approved override. Paid ${formatINR(target.amount)} in Razorpay Test Mode (${payoutId}).`,
            hi: `मालिक ने मंज़ूरी दी। Razorpay टेस्ट मोड में ${formatINR(target.amount)} भुगतान हुआ।`,
            mr: `मालकाने मंजुरी दिली. Razorpay टेस्ट मोडमध्ये ${formatINR(target.amount)} पेमेंट झाले.`,
          }
        : {
            en: `Owner rejected & blocked ${target.invoiceNumber}. No funds moved.`,
            hi: `मालिक ने ${target.invoiceNumber} अस्वीकार कर ब्लॉक किया। कोई पैसा नहीं कटा।`,
            mr: `मालकाने ${target.invoiceNumber} नाकारले व ब्लॉक केले. कोणतेही पैसे कट झाले नाहीत.`,
          };

    const updatedInvoice = {
      ...target,
      decision: nextDecision,
      razorpayPayoutId: payoutId,
      reason: updatedReason,
    };

    setInvoices((prev) =>
      prev.map((inv) => (inv.id === id ? updatedInvoice : inv))
    );

    if (activeResult?.id === id) {
      setActiveResult(updatedInvoice);
    }

    if (nextDecision === 'PAID') {
      setBudget((prev) => ({ ...prev, spent: prev.spent + target.amount }));
      showToast(
        `${target.invoiceNumber} approved & paid (${formatINR(target.amount)})`,
        'safe'
      );
    } else {
      showToast(`${target.invoiceNumber} rejected & blocked`, 'block');
    }
  };

  const handleUpdateBudgetLimit = (nextLimit) => {
    setBudget((prev) => ({ ...prev, limit: Math.max(prev.spent, nextLimit) }));
  };

  const handleAddSupplier = async (data) => {
    const res = await createSupplier(data);
    setSuppliers((prev) => [res.data, ...prev]);
    setApiMode(res.mode);
    showToast(`Added verified supplier: ${res.data.name}`, 'safe');
  };

  const handleAddPo = async (data) => {
    const res = await createPurchaseOrder(data);
    setPurchaseOrders((prev) => [res.data, ...prev]);
    setApiMode(res.mode);
    showToast(`Created ${res.data.poNumber} (${formatINR(res.data.totalAmount)})`, 'safe');
  };

  const handleResetDemoData = () => {
    const fresh = resetLocalDemoData();
    handleResetScanner();
    setInvoices(fresh.invoices);
    setSuppliers(fresh.suppliers);
    setPurchaseOrders(fresh.purchaseOrders);
    setBudget(fresh.budget);
    matchingCounterRef.current = 58;
    showToast('Demo sandbox reset to initial state', 'hold');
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
          apiMode={apiMode}
          onOpenDrawer={(tab) => setDrawerState({ open: true, tab })}
        />

        <main>
          <HeroScanner
            t={t}
            lang={lang}
            scenarios={DEMO_SCENARIOS}
            activeResult={activeResult}
            activeScenarioId={activeScenarioId}
            imagePreviewUrl={imagePreviewUrl}
            isScanning={isScanning}
            revealedSteps={revealedSteps}
            onSelectScenario={handleSelectScenario}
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
            onUpdateLimit={handleUpdateBudgetLimit}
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

        <Footer t={t} apiMode={apiMode} onResetDemo={handleResetDemoData} />

        <MasterDataDrawer
          isOpen={drawerState.open}
          activeTab={drawerState.tab}
          onTabChange={(tab) => setDrawerState((prev) => ({ ...prev, tab }))}
          onClose={() => setDrawerState((prev) => ({ ...prev, open: false }))}
          t={t}
          suppliers={suppliers}
          purchaseOrders={purchaseOrders}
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
              className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg ${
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
