import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  addStockEntry,
  approvePayment,
  askAssistant,
  cancelPayment,
  confirmInvoiceAndUpdateStock,
  createInvoice,
  createPurchaseOrder,
  createSupplier,
  deleteSupplier,
  executePayment,
  fetchBootstrapState,
  getBudget,
  getInvoices,
  getPayments,
  getPurchaseOrders,
  getStock,
  getSuppliers,
  reconcilePaymentAttempt,
  rejectPayment,
  reviewSupplierBankChange,
  sendPaymentSlipEmail,
  updateBudget,
  updateInvoiceDecision,
  updateSupplier,
} from '../services/api';
import { useAuth } from './AuthContext';
import { createTranslator, TRANSLATIONS } from '../i18n/translations';

const LANG_STORAGE_KEY = 'udyamos_lang';

function readStoredLang() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && TRANSLATIONS[saved]) return saved;
  } catch {
    return 'en';
  }
  return 'en';
}

const AppDataContext = createContext(null);

export function AppDataProvider({ children }) {
  const { isAuthenticated } = useAuth();

  const [invoices, setInvoices] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [budget, setBudget] = useState(null);
  const [stock, setStock] = useState([]);
  const [weeklySales, setWeeklySales] = useState([]);
  const [salesToday, setSalesToday] = useState(0);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [lang, setLangState] = useState(readStoredLang);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const tr = useMemo(() => createTranslator(lang), [lang]);

  const setLang = useCallback((nextLang) => {
    const safe = TRANSLATIONS[nextLang] ? nextLang : 'en';
    setLangState(safe);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, safe);
    } catch {
      undefined;
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = tr('meta.title');
  }, [lang, tr]);

  const showToast = useCallback((message, tone = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, tone, id: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), 3600);
  }, []);

  const refreshAll = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const state = await fetchBootstrapState();
      setInvoices(state.invoices);
      setSuppliers(state.suppliers);
      setPurchaseOrders(state.purchaseOrders);
      setPayments(state.payments);
      setBudget(state.budget);
      setStock(state.stock);
      setWeeklySales(state.weeklySales);
      setSalesToday(state.salesToday);
    } catch (err) {
      console.warn('[UdyamOS] Data refresh failed:', err);
      setError(tr('common.genericError'));
    } finally {
      setIsRefreshing(false);
    }
  }, [tr]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let active = true;
    fetchBootstrapState()
      .then((state) => {
        if (!active) return;
        setInvoices(state.invoices);
        setSuppliers(state.suppliers);
        setPurchaseOrders(state.purchaseOrders);
        setPayments(state.payments);
        setBudget(state.budget);
        setStock(state.stock);
        setWeeklySales(state.weeklySales);
        setSalesToday(state.salesToday);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        console.warn('[UdyamOS] Initial load failed:', err);
        setError(tr('common.genericError'));
      })
      .finally(() => {
        if (active) setHasLoaded(true);
      });

    return () => {
      active = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [isAuthenticated, tr]);

  const isLoading = isRefreshing || (isAuthenticated && !hasLoaded);

  const confirmInvoice = useCallback(
    async (draft, confirmedLines) => {
      const res = await confirmInvoiceAndUpdateStock(draft, confirmedLines);
      const [invRes, stkRes, budRes] = await Promise.allSettled([
        getInvoices(),
        getStock(),
        getBudget(),
      ]);
      if (invRes.status === 'fulfilled') setInvoices(invRes.value);
      if (stkRes.status === 'fulfilled') setStock(stkRes.value);
      if (budRes.status === 'fulfilled') setBudget(budRes.value);
      showToast(tr('toasts.stockUpdated'));
      return res;
    },
    [showToast, tr]
  );

  const submitInvoice = useCallback(
    async (payload) => {
      try {
        const res = await createInvoice(payload);
        const [invRes, payRes, budRes, supRes, poRes] = await Promise.allSettled([
          getInvoices(),
          getPayments(),
          getBudget(),
          getSuppliers(),
          getPurchaseOrders(),
        ]);
        if (invRes.status === 'fulfilled') setInvoices(invRes.value);
        if (payRes.status === 'fulfilled') setPayments(payRes.value);
        if (budRes.status === 'fulfilled') setBudget(budRes.value);
        if (supRes.status === 'fulfilled') setSuppliers(supRes.value);
        if (poRes.status === 'fulfilled') setPurchaseOrders(poRes.value);
        showToast(
          res.verification?.requiresOwnerReview
            ? res.autoCreatedPo
              ? tr('toasts.poAcceptedFlagged', { poNumber: res.autoCreatedPo.poNumber })
              : tr('toasts.invoiceFlagged')
            : res.autoCreatedPo
            ? tr('toasts.poAcceptedVerified', { poNumber: res.autoCreatedPo.poNumber })
            : tr('toasts.invoiceVerified')
        );
        return res;
      } catch (err) {
        showToast(err?.message || tr('common.genericError'), 'error');
        throw err;
      }
    },
    [showToast, tr]
  );

  const saveStockEntry = useCallback(
    async (payload) => {
      try {
        const saved = await addStockEntry(payload);
        const list = await getStock();
        setStock(list);
        showToast(
          payload.entryType === 'opening' ? tr('toasts.openingSaved') : tr('toasts.purchaseAdded')
        );
        return saved;
      } catch (err) {
        showToast(err?.message || tr('common.genericError'), 'error');
        throw err;
      }
    },
    [showToast, tr]
  );

  const decideInvoice = useCallback(
    async (id, decision, options = {}) => {
      try {
        const updated = await updateInvoiceDecision(id, decision, options);
        const [invRes, payRes, budRes] = await Promise.allSettled([
          getInvoices(),
          getPayments(),
          getBudget(),
        ]);
        if (invRes.status === 'fulfilled') setInvoices(invRes.value);
        if (payRes.status === 'fulfilled') setPayments(payRes.value);
        if (budRes.status === 'fulfilled') setBudget(budRes.value);
        const isApprove = decision === 'PAID' || decision === 'approve';
        showToast(
          isApprove ? tr('toasts.invoiceApproved') : tr('toasts.invoiceRejected')
        );
        return updated;
      } catch (err) {
        showToast(err?.message || tr('common.genericError'), 'error');
        throw err;
      }
    },
    [showToast, tr]
  );

  const handlePaymentAction = useCallback(
    async (action, id, reason = '') => {
      try {
        const fn =
          action === 'approve'
            ? approvePayment
            : action === 'reject'
            ? (pid) => rejectPayment(pid, reason)
            : cancelPayment;
        const updated = await fn(id);
        const [invRes, payRes, budRes] = await Promise.allSettled([
          getInvoices(),
          getPayments(),
          getBudget(),
        ]);
        if (invRes.status === 'fulfilled') setInvoices(invRes.value);
        if (payRes.status === 'fulfilled') setPayments(payRes.value);
        if (budRes.status === 'fulfilled') setBudget(budRes.value);
        showToast(tr('toasts.paymentActioned', { action }));
        return updated;
      } catch (err) {
        showToast(err?.message || tr('common.genericError'), 'error');
        throw err;
      }
    },
    [showToast, tr]
  );

  const executeMockPaymentAction = useCallback(
    async (paymentId, options = {}) => {
      try {
        const res = await executePayment(paymentId, options);
        const [invRes, payRes, budRes, poRes] = await Promise.allSettled([
          getInvoices(),
          getPayments(),
          getBudget(),
          getPurchaseOrders(),
        ]);
        if (invRes.status === 'fulfilled') setInvoices(invRes.value);
        if (payRes.status === 'fulfilled') setPayments(payRes.value);
        if (budRes.status === 'fulfilled') setBudget(budRes.value);
        if (poRes.status === 'fulfilled') setPurchaseOrders(poRes.value);

        if (res.attempt?.status === 'success') {
          if (res.emailResult?.sent) {
            showToast(tr('toasts.mockPayEmailed', { recipient: res.emailResult.recipient }));
          } else {
            showToast(
              tr('toasts.mockPayNoEmail', {
                error: res.emailResult?.error || tr('invoices.checkSmtp'),
              }),
              'error'
            );
          }
        } else if (res.attempt?.status === 'failed') {
          showToast(tr('toasts.mockPayFailed'), 'error');
        } else {
          showToast(tr('toasts.paymentUnknown'), 'error');
        }
        return res;
      } catch (err) {
        showToast(err?.message || tr('toasts.paymentExecFailed'), 'error');
        throw err;
      }
    },
    [showToast, tr]
  );

  const approveAndPayInvoice = useCallback(
    async (invoiceId, options = {}) => {
      const updatedInv = await decideInvoice(invoiceId, 'approve', options);
      const paymentId = updatedInv?.payment?.id;
      if (!paymentId) {
        throw new Error(tr('toasts.paymentExecFailed'));
      }
      return executeMockPaymentAction(paymentId, options);
    },
    [decideInvoice, executeMockPaymentAction, tr]
  );

  const reconcileAttemptAction = useCallback(
    async (paymentId, attemptId, resolvedStatus, failureReason = '') => {
      try {
        const res = await reconcilePaymentAttempt(
          paymentId,
          attemptId,
          resolvedStatus,
          failureReason
        );
        const [invRes, payRes, budRes, poRes] = await Promise.allSettled([
          getInvoices(),
          getPayments(),
          getBudget(),
          getPurchaseOrders(),
        ]);
        if (invRes.status === 'fulfilled') setInvoices(invRes.value);
        if (payRes.status === 'fulfilled') setPayments(payRes.value);
        if (budRes.status === 'fulfilled') setBudget(budRes.value);
        if (poRes.status === 'fulfilled') setPurchaseOrders(poRes.value);
        showToast(
          resolvedStatus === 'success'
            ? tr('toasts.reconciledPaid')
            : tr('toasts.reconciledFailed')
        );
        return res;
      } catch (err) {
        showToast(err?.message || tr('toasts.reconcileFailed'), 'error');
        throw err;
      }
    },
    [showToast, tr]
  );

  const resendPaymentSlip = useCallback(
    async (paymentId) => {
      try {
        const res = await sendPaymentSlipEmail(paymentId);
        const list = await getPayments();
        setPayments(list);
        showToast(
          res.emailResult?.sent
            ? tr('toasts.slipEmailed', { recipient: res.emailResult.recipient })
            : res.emailResult?.error || tr('toasts.slipEmailFailed'),
          res.emailResult?.sent ? 'success' : 'error'
        );
        return res;
      } catch (err) {
        const list = await getPayments().catch(() => null);
        if (list) setPayments(list);
        showToast(err?.message || tr('toasts.slipEmailFailed'), 'error');
        throw err;
      }
    },
    [showToast, tr]
  );

  const saveSupplier = useCallback(
    async (data) => {
      try {
        const created = await createSupplier(data);
        const list = await getSuppliers();
        setSuppliers(list);
        showToast(tr('toasts.supplierSaved'));
        return created;
      } catch (err) {
        showToast(err?.message || tr('common.genericError'), 'error');
        throw err;
      }
    },
    [showToast, tr]
  );

  const editSupplier = useCallback(
    async (supplierId, data) => {
      try {
        const updated = await updateSupplier(supplierId, data);
        const list = await getSuppliers();
        setSuppliers(list);
        showToast(tr('toasts.supplierUpdated'));
        return updated;
      } catch (err) {
        showToast(err?.message || tr('toasts.supplierUpdateFailed'), 'error');
        throw err;
      }
    },
    [showToast, tr]
  );

  const removeSupplier = useCallback(
    async (supplierId) => {
      try {
        const res = await deleteSupplier(supplierId);
        const list = await getSuppliers();
        setSuppliers(list);
        showToast(tr('toasts.supplierDeleted'));
        return res;
      } catch (err) {
        showToast(err?.message || tr('toasts.supplierDeleteFailed'), 'error');
        throw err;
      }
    },
    [showToast, tr]
  );

  const reviewBankChange = useCallback(
    async (supplierId, historyId, decision, reason = '') => {
      try {
        const updated = await reviewSupplierBankChange(supplierId, historyId, {
          decision,
          reason,
        });
        const list = await getSuppliers();
        setSuppliers(list);
        showToast(
          decision === 'verified'
            ? tr('toasts.bankVerified')
            : tr('toasts.bankRejected')
        );
        return updated;
      } catch (err) {
        showToast(err?.message || tr('common.genericError'), 'error');
        throw err;
      }
    },
    [showToast, tr]
  );

  const savePo = useCallback(
    async (data) => {
      try {
        const created = await createPurchaseOrder(data);
        const list = await getPurchaseOrders();
        setPurchaseOrders(list);
        showToast(tr('toasts.poSaved'));
        return created;
      } catch (err) {
        showToast(err?.message || tr('common.genericError'), 'error');
        throw err;
      }
    },
    [showToast, tr]
  );

  const saveBudgetLimit = useCallback(
    async (limit) => {
      try {
        const updated = await updateBudget(limit);
        setBudget(updated);
        showToast(tr('toasts.budgetUpdated'));
        return updated;
      } catch (err) {
        showToast(err?.message || tr('common.genericError'), 'error');
        throw err;
      }
    },
    [showToast, tr]
  );

  const ask = useCallback(async (question) => askAssistant(question), []);

  const lowStockItems = useMemo(
    () => stock.filter((item) => item.qty <= item.reorderLevel),
    [stock]
  );

  const pendingInvoices = useMemo(
    () => invoices.filter((inv) => inv.decision === 'HELD'),
    [invoices]
  );

  const value = useMemo(
    () => ({
      invoices,
      suppliers,
      purchaseOrders,
      payments,
      budget,
      stock,
      weeklySales,
      salesToday,
      lowStockItems,
      pendingInvoices,
      isLoading,
      error,
      lang,
      setLang,
      tr,
      toast,
      showToast,
      refreshAll,
      confirmInvoice,
      submitInvoice,
      saveStockEntry,
      decideInvoice,
      handlePaymentAction,
      executeMockPaymentAction,
      approveAndPayInvoice,
      reconcileAttemptAction,
      resendPaymentSlip,
      saveSupplier,
      editSupplier,
      removeSupplier,
      reviewBankChange,
      savePo,
      saveBudgetLimit,
      ask,
    }),
    [
      invoices,
      suppliers,
      purchaseOrders,
      payments,
      budget,
      stock,
      weeklySales,
      salesToday,
      lowStockItems,
      pendingInvoices,
      isLoading,
      error,
      lang,
      setLang,
      tr,
      toast,
      showToast,
      refreshAll,
      confirmInvoice,
      submitInvoice,
      saveStockEntry,
      decideInvoice,
      handlePaymentAction,
      executeMockPaymentAction,
      approveAndPayInvoice,
      reconcileAttemptAction,
      resendPaymentSlip,
      saveSupplier,
      editSupplier,
      removeSupplier,
      reviewBankChange,
      savePo,
      saveBudgetLimit,
      ask,
    ]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside AuthProvider');
  }
  return ctx;
}
