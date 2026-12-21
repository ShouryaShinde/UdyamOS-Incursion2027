import axios from 'axios';
import {
  INITIAL_BUDGET,
  INITIAL_INVOICES,
  INITIAL_POS,
  INITIAL_SUPPLIERS,
} from '../data/mockScenarios';
import { evaluateInvoiceRules, parseInvoiceText } from '../utils/rulesEngine';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 2200,
});

const STORAGE_KEY = 'udyamos_payment_agent_v1';

function readLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    return null;
  }
  return null;
}

function writeLocalState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    return undefined;
  }
}

function ensureLocalState() {
  const existing = readLocalState();
  if (existing && Array.isArray(existing.invoices) && existing.budget) {
    return existing;
  }
  const seeded = {
    invoices: INITIAL_INVOICES,
    suppliers: INITIAL_SUPPLIERS,
    purchaseOrders: INITIAL_POS,
    budget: INITIAL_BUDGET,
  };
  writeLocalState(seeded);
  return seeded;
}

export async function getInvoices() {
  try {
    const res = await apiClient.get('/invoices');
    if (Array.isArray(res.data?.invoices || res.data)) {
      return { data: res.data.invoices || res.data, mode: 'live' };
    }
  } catch {
    return { data: ensureLocalState().invoices, mode: 'demo' };
  }
  return { data: ensureLocalState().invoices, mode: 'demo' };
}

export async function getSuppliers() {
  try {
    const res = await apiClient.get('/suppliers');
    if (Array.isArray(res.data?.suppliers || res.data)) {
      return { data: res.data.suppliers || res.data, mode: 'live' };
    }
  } catch {
    return { data: ensureLocalState().suppliers, mode: 'demo' };
  }
  return { data: ensureLocalState().suppliers, mode: 'demo' };
}

export async function getPurchaseOrders() {
  try {
    const res = await apiClient.get('/purchase-orders');
    if (Array.isArray(res.data?.purchaseOrders || res.data)) {
      return { data: res.data.purchaseOrders || res.data, mode: 'live' };
    }
  } catch {
    return { data: ensureLocalState().purchaseOrders, mode: 'demo' };
  }
  return { data: ensureLocalState().purchaseOrders, mode: 'demo' };
}

export async function getBudget() {
  try {
    const res = await apiClient.get('/budget');
    if (res.data?.limit || res.data?.budget?.limit) {
      return { data: res.data.budget || res.data, mode: 'live' };
    }
  } catch {
    return { data: ensureLocalState().budget, mode: 'demo' };
  }
  return { data: ensureLocalState().budget, mode: 'demo' };
}

export async function uploadInvoice({ file, text, scenario, context }) {
  let uploadedFile = null;
  let uploadMode = 'demo';

  try {
    const formData = new FormData();
    if (file) formData.append('invoice', file);
    if (text) formData.append('rawText', text);
    if (scenario) formData.append('scenarioId', scenario.id);

    const res = await apiClient.post('/invoices/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    if (res.data?.invoice || res.data?.decision) {
      return {
        data: res.data.invoice || res.data,
        uploadedFile: res.data?.file || null,
        mode: 'live',
      };
    }

    if (res.data?.file?.url) {
      uploadedFile = res.data.file;
      uploadMode = 'live';
    }
  } catch (err) {
    if (err?.response?.status === 400 && err.response?.data?.error) {
      throw new Error(err.response.data.error, { cause: err });
    }
  }

  let candidate = scenario;
  if (!candidate && text) {
    candidate = parseInvoiceText(text, context.suppliers, context.purchaseOrders);
  } else if (!candidate && file) {
    const sup = context.suppliers[0] || INITIAL_SUPPLIERS[0];
    const po = context.purchaseOrders.find((p) => p.status === 'OPEN') || INITIAL_POS[0];
    candidate = {
      supplierId: sup.id,
      supplierName: sup.name,
      city: sup.city,
      gstin: sup.gstin,
      invoiceNumber: `INV-${Math.floor(2100 + Math.random() * 800)}`,
      invoiceDate: new Date().toISOString().slice(0, 10),
      poNumber: po.poNumber,
      amount: po.totalAmount,
      expectedAmount: po.totalAmount,
      bankName: sup.bankName,
      bankAccount: sup.accountNumber,
      ifsc: sup.ifsc,
      registeredBankName: sup.bankName,
      registeredAccount: sup.accountNumber,
      registeredIfsc: sup.ifsc,
      items: po.items.map((item) => ({ ...item, poQty: item.qty, poRate: item.unitPrice })),
      confidence: {
        supplierName: 96,
        invoiceNumber: 97,
        amount: 95,
        bank: 94,
        poNumber: 95,
        date: 98,
      },
      sourceType: 'file',
      fileName: uploadedFile?.originalName || file.name,
      fileUrl: uploadedFile?.url || null,
    };
  }

  const evaluated = evaluateInvoiceRules(candidate, context);
  return { data: evaluated, uploadedFile, mode: uploadMode };
}

export async function updateInvoiceDecision(id, decision, note = '') {
  try {
    const res = await apiClient.patch(`/invoices/${id}/decision`, { decision, note });
    if (res.data?.invoice || res.data?.decision) {
      return { data: res.data.invoice || res.data, mode: 'live' };
    }
  } catch {
    return { data: { id, decision, note }, mode: 'demo' };
  }
  return { data: { id, decision, note }, mode: 'demo' };
}

export async function createSupplier(supplier) {
  try {
    const res = await apiClient.post('/suppliers', supplier);
    if (res.data?.supplier || res.data?.id) {
      return { data: res.data.supplier || res.data, mode: 'live' };
    }
  } catch {
    return {
      data: {
        ...supplier,
        id: `sup-${Date.now()}`,
        verified: true,
        verifiedSince: new Date().toISOString().slice(0, 10),
      },
      mode: 'demo',
    };
  }
  return { data: { ...supplier, id: `sup-${Date.now()}`, verified: true }, mode: 'demo' };
}

export async function createPurchaseOrder(po) {
  try {
    const res = await apiClient.post('/purchase-orders', po);
    if (res.data?.purchaseOrder || res.data?.id) {
      return { data: res.data.purchaseOrder || res.data, mode: 'live' };
    }
  } catch {
    return {
      data: {
        ...po,
        id: `po-${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
        status: 'OPEN',
      },
      mode: 'demo',
    };
  }
  return { data: { ...po, id: `po-${Date.now()}`, status: 'OPEN' }, mode: 'demo' };
}

export async function persistLocalSnapshot(snapshot) {
  writeLocalState(snapshot);
}

export function resetLocalDemoData() {
  const seeded = {
    invoices: INITIAL_INVOICES,
    suppliers: INITIAL_SUPPLIERS,
    purchaseOrders: INITIAL_POS,
    budget: INITIAL_BUDGET,
  };
  writeLocalState(seeded);
  return seeded;
}

export async function fetchBootstrapState() {
  const [invRes, supRes, poRes, budRes] = await Promise.all([
    getInvoices(),
    getSuppliers(),
    getPurchaseOrders(),
    getBudget(),
  ]);

  const live =
    invRes.mode === 'live' &&
    supRes.mode === 'live' &&
    poRes.mode === 'live' &&
    budRes.mode === 'live';

  return {
    invoices: invRes.data,
    suppliers: supRes.data,
    purchaseOrders: poRes.data,
    budget: budRes.data,
    mode: live ? 'live' : 'demo',
  };
}
