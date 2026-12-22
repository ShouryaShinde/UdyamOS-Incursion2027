import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  addStockEntry,
  askAssistant,
  confirmInvoiceAndUpdateStock,
  createPurchaseOrder,
  createSupplier,
  fetchBootstrapState,
  getBudget,
  getInvoices,
  getPurchaseOrders,
  getStock,
  getSuppliers,
  updateBudget,
  updateInvoiceDecision,
} from '../services/api';
import { useAuth } from './AuthContext';

const AppDataContext = createContext(null);

export function AppDataProvider({ children }) {
  const { isAuthenticated } = useAuth();

  const [invoices, setInvoices] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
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
    async (id, decision) => {
      try {
        const updated = await updateInvoiceDecision(id, decision);
        const [invRes, budRes] = await Promise.allSettled([getInvoices(), getBudget()]);
        if (invRes.status === 'fulfilled') setInvoices(invRes.value);
        if (budRes.status === 'fulfilled') setBudget(budRes.value);
        showToast(decision === 'PAID' ? 'Invoice approved.' : 'Invoice rejected.');
        return updated;
      } catch (err) {
        showToast(err?.message || 'Something went wrong. Please try again.', 'error');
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
      saveStockEntry,
      decideInvoice,
      saveSupplier,
      savePo,
      saveBudgetLimit,
      ask,
    }),
    [
      invoices,
      suppliers,
      purchaseOrders,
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
      saveStockEntry,
      decideInvoice,
      saveSupplier,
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
    throw new Error('useAppData must be used inside AppDataProvider');
  }
  return ctx;
}
