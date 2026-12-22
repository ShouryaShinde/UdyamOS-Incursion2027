import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  try {
    const raw = localStorage.getItem('udyamos_auth');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.token) {
        config.headers.Authorization = `Bearer ${parsed.token}`;
      }
    }
  } catch {
    return config;
  }
  return config;
});

function logApiError(endpoint, err) {
  console.warn(`[UdyamOS] ${endpoint} failed:`, err?.message || err);
}

function normalizeInvoice(inv) {
  if (!inv || typeof inv !== 'object') return null;
  return {
    ...inv,
    id: inv._id || inv.id,
    amount: Number(inv.amount) || 0,
    expectedAmount:
      inv.expectedAmount !== undefined && inv.expectedAmount !== null
        ? Number(inv.expectedAmount)
        : null,
  };
}

function normalizeBudget(payload) {
  const raw = payload?.budget ?? payload;
  if (!raw || typeof raw !== 'object') return null;
  const limit = Number(raw.limit);
  if (!Number.isFinite(limit) || limit <= 0) return null;
  const spent = Number(raw.spent);
  return {
    limit,
    spent: Number.isFinite(spent) && spent >= 0 ? spent : 0,
    currency: raw.currency || 'INR',
    weekLabel: raw.weekLabel || 'This week',
  };
}

export async function loginRequest({ identifier, password }) {
  try {
    const res = await apiClient.post('/auth/login', { identifier, password });
    if (res.data?.token && res.data?.user) {
      return { token: res.data.token, user: res.data.user };
    }
    throw new Error('Could not sign in. Please try again.');
  } catch (err) {
    logApiError('POST /auth/login', err);
    const serverMsg = err?.response?.data?.error || err?.response?.data?.message;
    if (typeof serverMsg === 'string' && serverMsg.trim()) {
      throw new Error(serverMsg.trim(), { cause: err });
    }
    throw new Error('Could not sign in. Please try again.', { cause: err });
  }
}

export async function getInvoices() {
  try {
    const res = await apiClient.get('/invoices');
    const list = res.data?.invoices ?? res.data;
    if (!Array.isArray(list)) return [];
    return list.map(normalizeInvoice).filter(Boolean);
  } catch (err) {
    logApiError('GET /invoices', err);
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function getSuppliers() {
  try {
    const res = await apiClient.get('/suppliers');
    const list = res.data?.suppliers ?? res.data;
    if (!Array.isArray(list)) return [];
    return list.map((s) => ({ ...s, id: s._id || s.id }));
  } catch (err) {
    logApiError('GET /suppliers', err);
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function getPurchaseOrders() {
  try {
    const res = await apiClient.get('/purchase-orders');
    const list = res.data?.purchaseOrders ?? res.data;
    if (!Array.isArray(list)) return [];
    return list.map((po) => ({ ...po, id: po._id || po.id }));
  } catch (err) {
    logApiError('GET /purchase-orders', err);
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function getBudget() {
  try {
    const res = await apiClient.get('/budget');
    return normalizeBudget(res.data);
  } catch (err) {
    if (err?.response?.status === 404) return null;
    logApiError('GET /budget', err);
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function getStock() {
  try {
    const res = await apiClient.get('/stock');
    const list = res.data?.stock ?? res.data?.items ?? res.data;
    if (!Array.isArray(list)) return [];
    return list.map((s) => ({ ...s, id: s._id || s.id }));
  } catch (err) {
    logApiError('GET /stock', err);
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function getSalesSummary() {
  try {
    const res = await apiClient.get('/sales/weekly');
    const list = res.data?.weeklySales ?? res.data;
    if (!Array.isArray(list)) return { weeklySales: [], salesToday: 0 };
    const today = Number(res.data?.salesToday) || list[list.length - 1]?.amount || 0;
    return { weeklySales: list, salesToday: today };
  } catch (err) {
    logApiError('GET /sales/weekly', err);
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function uploadInvoice({ file, text }) {
  try {
    const formData = new FormData();
    if (file) formData.append('invoice', file);
    if (text) formData.append('rawText', text);

    const res = await apiClient.post('/invoices/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    const draft = res.data?.draft || (Array.isArray(res.data?.items) ? res.data : null);
    return {
      draft,
      file: res.data?.file || null,
      rawText: res.data?.rawText || text || null,
      message: res.data?.message || 'Invoice uploaded.',
    };
  } catch (err) {
    logApiError('POST /invoices/upload', err);
    if (err?.response?.status === 400) {
      throw new Error('Please upload a JPG, PNG, WEBP, or PDF file under 10 MB.', {
        cause: err,
      });
    }
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function confirmInvoiceAndUpdateStock(draft, confirmedLines) {
  try {
    const res = await apiClient.post('/invoices/confirm', {
      draftId: draft.draftId,
      items: confirmedLines,
    });
    return {
      invoice: normalizeInvoice(res.data?.invoice),
      stockChanges: Array.isArray(res.data?.stockChanges) ? res.data.stockChanges : [],
    };
  } catch (err) {
    logApiError('POST /invoices/confirm', err);
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function addStockEntry(payload) {
  try {
    const res = await apiClient.post('/stock/entries', payload);
    return res.data?.item ?? res.data;
  } catch (err) {
    logApiError('POST /stock/entries', err);
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function updateInvoiceDecision(id, decision, note = '') {
  try {
    const res = await apiClient.patch(`/invoices/${id}/decision`, { decision, note });
    return normalizeInvoice(res.data?.invoice ?? res.data);
  } catch (err) {
    logApiError(`PATCH /invoices/${id}/decision`, err);
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function createSupplier(supplier) {
  try {
    const res = await apiClient.post('/suppliers', supplier);
    const created = res.data?.supplier ?? res.data;
    return { ...created, id: created?._id || created?.id };
  } catch (err) {
    logApiError('POST /suppliers', err);
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function createPurchaseOrder(po) {
  try {
    const res = await apiClient.post('/purchase-orders', po);
    const created = res.data?.purchaseOrder ?? res.data;
    return { ...created, id: created?._id || created?.id };
  } catch (err) {
    logApiError('POST /purchase-orders', err);
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function updateBudget(limit) {
  try {
    const res = await apiClient.patch('/budget', { limit: Number(limit) });
    return normalizeBudget(res.data);
  } catch (err) {
    logApiError('PATCH /budget', err);
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function askAssistant(question) {
  try {
    const res = await apiClient.post('/assistant/ask', { question });
    return {
      text: res.data?.text || res.data?.answer || 'No answer returned yet.',
      highlight: res.data?.highlight || null,
    };
  } catch (err) {
    logApiError('POST /assistant/ask', err);
    throw new Error('Something went wrong. Please try again.', { cause: err });
  }
}

export async function fetchBootstrapState() {
  const [invRes, supRes, poRes, budRes, stkRes, salesRes] = await Promise.allSettled([
    getInvoices(),
    getSuppliers(),
    getPurchaseOrders(),
    getBudget(),
    getStock(),
    getSalesSummary(),
  ]);

  return {
    invoices: invRes.status === 'fulfilled' ? invRes.value : [],
    suppliers: supRes.status === 'fulfilled' ? supRes.value : [],
    purchaseOrders: poRes.status === 'fulfilled' ? poRes.value : [],
    budget: budRes.status === 'fulfilled' ? budRes.value : null,
    stock: stkRes.status === 'fulfilled' ? stkRes.value : [],
    weeklySales: salesRes.status === 'fulfilled' ? salesRes.value.weeklySales : [],
    salesToday: salesRes.status === 'fulfilled' ? salesRes.value.salesToday : 0,
  };
}
