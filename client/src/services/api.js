import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
});

function extractErrorMessage(err, fallbackMessage) {
  const serverMsg =
    err?.response?.data?.error ||
    err?.response?.data?.message;
  if (typeof serverMsg === 'string' && serverMsg.trim()) {
    return serverMsg.trim();
  }
  if (err?.code === 'ERR_NETWORK' || err?.message === 'Network Error') {
    return `Cannot reach backend API at ${API_BASE}. Make sure the server is running.`;
  }
  if (err?.code === 'ECONNABORTED') {
    return 'Request timed out while waiting for the backend server.';
  }
  if (err?.response?.status) {
    return `Request failed (${err.response.status}): ${fallbackMessage}`;
  }
  return fallbackMessage;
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
    weekLabel: raw.weekLabel || '',
  };
}

function normalizeInvoiceId(inv) {
  return inv?._id || inv?.id;
}

function normalizeInvoice(inv) {
  if (!inv || typeof inv !== 'object') return null;
  return {
    ...inv,
    id: normalizeInvoiceId(inv),
    amount: Number(inv.amount) || 0,
    expectedAmount:
      inv.expectedAmount !== undefined && inv.expectedAmount !== null
        ? Number(inv.expectedAmount)
        : null,
  };
}

export async function getInvoices() {
  try {
    const res = await apiClient.get('/invoices');
    const list = res.data?.invoices ?? res.data;
    if (!Array.isArray(list)) {
      throw new Error('Unexpected response format from GET /invoices.');
    }
    return list.map(normalizeInvoice).filter(Boolean);
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to load invoices.'), { cause: err });
  }
}

export async function getSuppliers() {
  try {
    const res = await apiClient.get('/suppliers');
    const list = res.data?.suppliers ?? res.data;
    if (!Array.isArray(list)) {
      throw new Error('Unexpected response format from GET /suppliers.');
    }
    return list.map((s) => ({ ...s, id: s._id || s.id }));
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to load suppliers.'), { cause: err });
  }
}

export async function getPurchaseOrders() {
  try {
    const res = await apiClient.get('/purchase-orders');
    const list = res.data?.purchaseOrders ?? res.data;
    if (!Array.isArray(list)) {
      throw new Error('Unexpected response format from GET /purchase-orders.');
    }
    return list.map((po) => ({ ...po, id: po._id || po.id }));
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to load purchase orders.'), { cause: err });
  }
}

export async function getBudget() {
  try {
    const res = await apiClient.get('/budget');
    return normalizeBudget(res.data);
  } catch (err) {
    if (err?.response?.status === 404) {
      return null;
    }
    throw new Error(extractErrorMessage(err, 'Failed to load weekly budget.'), { cause: err });
  }
}

export async function updateBudget(limit) {
  try {
    const res = await apiClient.patch('/budget', { limit: Number(limit) });
    const normalized = normalizeBudget(res.data);
    if (normalized) return normalized;
    return { limit: Number(limit), spent: 0, currency: 'INR', weekLabel: '' };
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to update weekly budget.'), { cause: err });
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

    const rawInvoice = res.data?.invoice ?? (res.data?.decision ? res.data : null);
    return {
      invoice: rawInvoice ? normalizeInvoice(rawInvoice) : null,
      file: res.data?.file || null,
      rawText: res.data?.rawText || text || null,
      message: res.data?.message || 'Invoice submitted.',
    };
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to upload invoice.'), { cause: err });
  }
}

export async function updateInvoiceDecision(id, decision, note = '') {
  try {
    const res = await apiClient.patch(`/invoices/${id}/decision`, { decision, note });
    const raw = res.data?.invoice ?? res.data;
    return raw ? normalizeInvoice(raw) : { id, decision, note };
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to update invoice decision.'), { cause: err });
  }
}

export async function createSupplier(supplier) {
  try {
    const res = await apiClient.post('/suppliers', supplier);
    const created = res.data?.supplier ?? res.data;
    return { ...created, id: created?._id || created?.id };
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to add supplier.'), { cause: err });
  }
}

export async function createPurchaseOrder(po) {
  try {
    const res = await apiClient.post('/purchase-orders', po);
    const created = res.data?.purchaseOrder ?? res.data;
    return { ...created, id: created?._id || created?.id };
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to create purchase order.'), { cause: err });
  }
}

export async function fetchBootstrapState() {
  const [invRes, supRes, poRes, budRes] = await Promise.allSettled([
    getInvoices(),
    getSuppliers(),
    getPurchaseOrders(),
    getBudget(),
  ]);

  const errors = [];
  if (invRes.status === 'rejected') errors.push(invRes.reason.message);
  if (supRes.status === 'rejected') errors.push(supRes.reason.message);
  if (poRes.status === 'rejected') errors.push(poRes.reason.message);
  if (budRes.status === 'rejected') errors.push(budRes.reason.message);

  const anyLive =
    invRes.status === 'fulfilled' ||
    supRes.status === 'fulfilled' ||
    poRes.status === 'fulfilled' ||
    budRes.status === 'fulfilled';

  return {
    invoices: invRes.status === 'fulfilled' ? invRes.value : [],
    suppliers: supRes.status === 'fulfilled' ? supRes.value : [],
    purchaseOrders: poRes.status === 'fulfilled' ? poRes.value : [],
    budget: budRes.status === 'fulfilled' ? budRes.value : null,
    online: anyLive && errors.length === 0,
    errors,
  };
}

export { API_BASE };
