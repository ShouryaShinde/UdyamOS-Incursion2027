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
  const [lang, setLang] = useState('en');
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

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
      setError('Something went wrong. Please try again.');
    } finally {
      setIsRefreshing(false);
    }
  }, []);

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
        setError('Something went wrong. Please try again.');
      })
      .finally(() => {
        if (active) setHasLoaded(true);
      });

    return () => {
      active = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [isAuthenticated]);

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
      showToast('Stock updated.');
      return res;
    },
    [showToast]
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
              ? `PO ${res.autoCreatedPo.poNumber} accepted on the go; invoice flagged for review.`
              : 'Invoice saved and flagged for owner review.'
            : res.autoCreatedPo
            ? `PO ${res.autoCreatedPo.poNumber} accepted & invoice verified.`
            : 'Invoice verified and saved.'
        );
        return res;
      } catch (err) {
        showToast(err?.message || 'Something went wrong. Please try again.', 'error');
        throw err;
      }
    },
    [showToast]
  );

  const saveStockEntry = useCallback(
    async (payload) => {
      try {
        const saved = await addStockEntry(payload);
        const list = await getStock();
        setStock(list);
        showToast(
          payload.entryType === 'opening' ? 'Opening stock saved.' : 'Purchase added to stock.'
        );
        return saved;
      } catch (err) {
        showToast(err?.message || 'Something went wrong. Please try again.', 'error');
        throw err;
      }
    },
    [showToast]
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
          isApprove ? 'Invoice approved and budget reserved.' : 'Invoice rejected.'
        );
        return updated;
      } catch (err) {
        showToast(err?.message || 'Something went wrong. Please try again.', 'error');
        throw err;
      }
    },
    [showToast]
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
        showToast(`Payment ${action}d.`);
        return updated;
      } catch (err) {
        showToast(err?.message || 'Something went wrong. Please try again.', 'error');
        throw err;
      }
    },
    [showToast]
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
            showToast(`Mock payment confirmed! Slip emailed to ${res.emailResult.recipient}.`);
          } else {
            showToast(
              `Mock payment confirmed, but email was not sent: ${
                res.emailResult?.error || 'check SMTP configuration'
              }`,
              'error'
            );
          }
        } else if (res.attempt?.status === 'failed') {
          showToast('Mock payment failed and budget reservation released.', 'error');
        } else {
          showToast('Payment outcome is unknown — reconcile before retrying.', 'error');
        }
        return res;
      } catch (err) {
        showToast(err?.message || 'Payment execution failed.', 'error');
        throw err;
      }
    },
    [showToast]
  );

  const approveAndPayInvoice = useCallback(
    async (invoiceId, options = {}) => {
      const updatedInv = await decideInvoice(invoiceId, 'approve', options);
      const paymentId = updatedInv?.payment?.id;
      if (!paymentId) {
        throw new Error('Payment record was not created after approval.');
      }
      return executeMockPaymentAction(paymentId, options);
    },
    [decideInvoice, executeMockPaymentAction]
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
            ? 'Attempt reconciled as paid.'
            : 'Attempt reconciled as failed and budget released.'
        );
        return res;
      } catch (err) {
        showToast(err?.message || 'Could not reconcile attempt.', 'error');
        throw err;
      }
    },
    [showToast]
  );

  const resendPaymentSlip = useCallback(
    async (paymentId) => {
      try {
        const res = await sendPaymentSlipEmail(paymentId);
        const list = await getPayments();
        setPayments(list);
        showToast(
          res.emailResult?.sent
            ? `Payment slip emailed to ${res.emailResult.recipient}.`
            : res.emailResult?.error || 'Could not send payment slip email.',
          res.emailResult?.sent ? 'success' : 'error'
        );
        return res;
      } catch (err) {
        const list = await getPayments().catch(() => null);
        if (list) setPayments(list);
        showToast(err?.message || 'Could not send payment slip email.', 'error');
        throw err;
      }
    },
    [showToast]
  );

  const saveSupplier = useCallback(
    async (data) => {
      try {
        const created = await createSupplier(data);
        const list = await getSuppliers();
        setSuppliers(list);
        showToast('Supplier saved.');
        return created;
      } catch (err) {
        showToast(err?.message || 'Something went wrong. Please try again.', 'error');
        throw err;
      }
    },
    [showToast]
  );

  const editSupplier = useCallback(
    async (supplierId, data) => {
      try {
        const updated = await updateSupplier(supplierId, data);
        const list = await getSuppliers();
        setSuppliers(list);
        showToast('Supplier details updated.');
        return updated;
      } catch (err) {
        showToast(err?.message || 'Could not update supplier.', 'error');
        throw err;
      }
    },
    [showToast]
  );

  const removeSupplier = useCallback(
    async (supplierId) => {
      try {
        const res = await deleteSupplier(supplierId);
        const list = await getSuppliers();
        setSuppliers(list);
        showToast('Supplier deleted.');
        return res;
      } catch (err) {
        showToast(err?.message || 'Could not delete supplier.', 'error');
        throw err;
      }
    },
    [showToast]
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
            ? 'Supplier bank details verified.'
            : 'Pending bank change rejected.'
        );
        return updated;
      } catch (err) {
        showToast(err?.message || 'Something went wrong. Please try again.', 'error');
        throw err;
      }
    },
    [showToast]
  );

  const savePo = useCallback(
    async (data) => {
      try {
        const created = await createPurchaseOrder(data);
        const list = await getPurchaseOrders();
        setPurchaseOrders(list);
        showToast('Purchase order saved.');
        return created;
      } catch (err) {
        showToast(err?.message || 'Something went wrong. Please try again.', 'error');
        throw err;
      }
    },
    [showToast]
  );

  const saveBudgetLimit = useCallback(
    async (limit) => {
      try {
        const updated = await updateBudget(limit);
        setBudget(updated);
        showToast('Weekly limit updated.');
        return updated;
      } catch (err) {
        showToast(err?.message || 'Something went wrong. Please try again.', 'error');
        throw err;
      }
    },
    [showToast]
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
