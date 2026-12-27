import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
  withCredentials: true,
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

function toPaise(rupees) {
  const num = Number(rupees);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

function fromPaise(paise) {
  const num = Number(paise);
  if (!Number.isFinite(num)) return 0;
  return num / 100;
}

function extractApiError(err, fallback = 'Something went wrong. Please try again.') {
  const serverMsg = err?.response?.data?.message;
  const details = err?.response?.data?.details;
  let message = typeof serverMsg === 'string' && serverMsg.trim() ? serverMsg.trim() : fallback;
  if (
    (message === 'Validation failed' || message === 'Database validation failed') &&
    Array.isArray(details) &&
    details.length > 0
  ) {
    message = details.map((d) => `${d.path ? `${d.path}: ` : ''}${d.message}`).join(' · ');
  }
  const error = new Error(message, { cause: err });
  error.status = err?.response?.status;
  error.details = details;
  return error;
}

function mapPaymentStatusToDecision(inv) {
  if (inv.decision) return inv.decision;
  switch (inv.paymentStatus) {
    case 'paid':
      return 'PAID';
    case 'approved':
      return 'APPROVED';
    case 'processing':
      return 'PROCESSING';
    case 'rejected':
    case 'failed':
      return 'BLOCKED';
    default:
      return 'HELD';
  }
}

function normalizeInvoice(inv) {
  if (!inv || typeof inv !== 'object') return null;
  const supplierObj = typeof inv.supplierId === 'object' && inv.supplierId !== null ? inv.supplierId : null;
  const poObj = typeof inv.purchaseOrderId === 'object' && inv.purchaseOrderId !== null ? inv.purchaseOrderId : null;

  const amount =
    inv.totalAmountPaise !== undefined && inv.totalAmountPaise !== null
      ? fromPaise(inv.totalAmountPaise)
      : Number(inv.amount) || 0;

  const subtotal =
    inv.subtotalPaise !== undefined && inv.subtotalPaise !== null
      ? fromPaise(inv.subtotalPaise)
      : amount;

  const taxRatePercent = Number(inv.taxRatePercent) || 0;
  const taxAmount =
    inv.taxAmountPaise !== undefined && inv.taxAmountPaise !== null
      ? fromPaise(inv.taxAmountPaise)
      : 0;

  const expectedAmount =
    poObj?.totalAmountPaise !== undefined
      ? fromPaise(poObj.totalAmountPaise)
      : inv.expectedAmount !== undefined && inv.expectedAmount !== null
      ? Number(inv.expectedAmount)
      : null;

  return {
    ...inv,
    id: inv._id || inv.id,
    supplierIdValue: supplierObj?._id || inv.supplierId || null,
    supplierName: supplierObj?.name || inv.supplierName || 'Unknown supplier',
    supplierVerified: supplierObj?.isVerified ?? inv.supplierVerified ?? false,
    poNumber: poObj?.orderNumber || inv.poNumber || null,
    subtotal,
    taxRatePercent,
    taxAmount,
    amount,
    expectedAmount,
    decision: mapPaymentStatusToDecision(inv),
    plainReason:
      inv.plainReason ||
      (inv.matchStatus === 'matched'
        ? 'Matched with purchase order.'
        : inv.matchStatus === 'mismatched'
        ? 'Invoice items or price do not match purchase order.'
        : inv.matchStatus === 'partially_matched'
        ? 'Partial delivery / subset of purchase order items.'
        : inv.matchStatus === 'unmatched'
        ? 'No linked purchase order — owner verification required.'
        : ''),
  };
}

function normalizeSupplier(s) {
  if (!s || typeof s !== 'object') return null;
  const pendingBankEntry = Array.isArray(s.bankDetailsHistory)
    ? [...s.bankDetailsHistory].reverse().find((h) => h.verificationStatus === 'pending') || null
    : null;

  return {
    ...s,
    id: s._id || s.id,
    city: s.address?.city || s.city || '',
    accountHolderName: s.bankDetails?.accountHolderName || s.accountHolderName || '',
    bankName: s.bankDetails?.bankName || s.bankName || '',
    accountNumber: s.bankDetails?.accountNumber || s.accountNumber || '',
    ifsc: s.bankDetails?.ifscCode || s.ifsc || '',
    upiId: s.bankDetails?.upiId || s.upiId || '',
    pendingBankEntry,
  };
}

function normalizePurchaseOrder(po) {
  if (!po || typeof po !== 'object') return null;
  const supplierObj = typeof po.supplierId === 'object' && po.supplierId !== null ? po.supplierId : null;
  const items = Array.isArray(po.productList)
    ? po.productList.map((it) => ({
        name: it.productName,
        qty: it.quantity,
        unitPrice: fromPaise(it.unitPricePaise),
        total: fromPaise(Math.round(it.quantity * it.unitPricePaise)),
      }))
    : Array.isArray(po.items)
    ? po.items
    : [];

  return {
    ...po,
    id: po._id || po.id,
    poNumber: po.orderNumber || po.poNumber,
    supplierIdValue: supplierObj?._id || po.supplierId || null,
    supplierName: supplierObj?.name || po.supplierName || '',
    subtotal:
      po.subtotalPaise !== undefined ? fromPaise(po.subtotalPaise) : undefined,
    taxRatePercent: Number(po.taxRatePercent) || 0,
    taxAmount:
      po.taxAmountPaise !== undefined ? fromPaise(po.taxAmountPaise) : 0,
    totalAmount:
      po.totalAmountPaise !== undefined ? fromPaise(po.totalAmountPaise) : Number(po.totalAmount) || 0,
    orderStatus: po.orderStatus || 'pending',
    status: po.orderStatus === 'completed' ? 'MATCHED' : po.orderStatus || po.status || 'pending',
    date: po.orderDate || po.date || po.createdAt,
    items,
  };
}

function normalizeBudget(payload) {
  const raw = payload?.budget ?? payload;
  if (!raw || typeof raw !== 'object') return null;

  if (raw.budgetLimitPaise !== undefined) {
    const limit = fromPaise(raw.budgetLimitPaise);
    const reserved = fromPaise(raw.reservedAmountPaise || 0);
    const spent = fromPaise(raw.spentAmountPaise || 0);
    const available =
      raw.availableAmountPaise !== undefined
        ? fromPaise(raw.availableAmountPaise)
        : Math.max(0, limit - reserved - spent);
    return {
      ...raw,
      limit,
      reserved,
      spent,
      available,
      currency: 'INR',
      weekLabel: 'This week',
    };
  }

  const limit = Number(raw.limit);
  if (!Number.isFinite(limit) || limit <= 0) return null;
  const spent = Number(raw.spent) || 0;
  const reserved = Number(raw.reserved) || 0;
  return {
    limit,
    reserved,
    spent,
    available: Math.max(0, limit - reserved - spent),
    currency: raw.currency || 'INR',
    weekLabel: raw.weekLabel || 'This week',
  };
}

function normalizePayment(p) {
  if (!p || typeof p !== 'object') return null;
  const invObj = typeof p.invoiceId === 'object' && p.invoiceId !== null ? p.invoiceId : null;
  const supObj = typeof p.supplierId === 'object' && p.supplierId !== null ? p.supplierId : null;
  const poObj =
    invObj && typeof invObj.purchaseOrderId === 'object' && invObj.purchaseOrderId !== null
      ? invObj.purchaseOrderId
      : null;
  return {
    ...p,
    id: p._id || p.id,
    invoiceNumber: invObj?.invoiceNumber || p.invoiceNumber || '',
    poNumber: poObj?.orderNumber || p.poNumber || '',
    supplierName: supObj?.name || p.supplierName || '',
    supplierEmail: supObj?.email || p.supplierEmail || '',
    gstin: supObj?.gstin || p.gstin || '',
    amount: p.amountPaise !== undefined ? fromPaise(p.amountPaise) : Number(p.amount) || 0,
  };
}

function buildAuthError(err, defaultMessage) {
  const status = err?.response?.status;
  const serverData = err?.response?.data;
  const fieldErrors = {};

  if (Array.isArray(serverData?.details)) {
    for (const issue of serverData.details) {
      if (issue?.path && issue?.message) {
        fieldErrors[issue.path] = issue.message;
      }
    }
  }

  let message = defaultMessage;
  if (status === 401) {
    message = 'Email/mobile or password is incorrect';
  } else if (typeof serverData?.message === 'string' && serverData.message.trim()) {
    message = serverData.message.trim();
  } else if (typeof serverData?.error === 'string' && serverData.error.trim()) {
    message = serverData.error.trim();
  }

  if (message === 'Validation failed' && Object.keys(fieldErrors).length > 0) {
    message = 'Please check the highlighted fields.';
  }

  const error = new Error(message, { cause: err });
  error.fieldErrors = fieldErrors;
  error.status = status;
  return error;
}

export async function loginRequest({ email, phone, password }) {
  try {
    const payload = email ? { email, password } : { phone, password };
    const res = await apiClient.post('/auth/login', payload);
    if (res.data?.token && res.data?.user) {
      return { token: res.data.token, user: res.data.user };
    }
    throw new Error('Could not sign in. Please try again.');
  } catch (err) {
    logApiError('POST /auth/login', err);
    throw buildAuthError(err, 'Could not sign in. Please try again.');
  }
}

export async function registerRequest({
  name,
  email,
  password,
  shopname,
  phone,
  businessAddress,
  payerBankDetails,
}) {
  try {
    const payload = {
      name,
      email,
      password,
      shopname,
      ...(phone ? { phone } : {}),
      ...(businessAddress && Object.values(businessAddress).some(Boolean)
        ? { businessAddress }
        : {}),
      ...(payerBankDetails && Object.values(payerBankDetails).some(Boolean)
        ? { payerBankDetails }
        : {}),
    };
    const res = await apiClient.post('/auth/register', payload);
    if (res.data?.token && res.data?.user) {
      return { token: res.data.token, user: res.data.user };
    }
    throw new Error('Could not create your account. Please try again.');
  } catch (err) {
    logApiError('POST /auth/register', err);
    throw buildAuthError(err, 'Could not create your account. Please try again.');
  }
}

export async function updateMeRequest(payload) {
  try {
    const res = await apiClient.patch('/auth/me', payload);
    if (res.data?.user) {
      return res.data.user;
    }
    throw new Error('Could not update shop profile.');
  } catch (err) {
    logApiError('PATCH /auth/me', err);
    throw buildAuthError(err, 'Could not update shop profile.');
  }
}

export async function logoutRequest() {
  try {
    await apiClient.post('/auth/logout');
  } catch (err) {
    logApiError('POST /auth/logout', err);
  }
}

export async function getMeRequest() {
  const res = await apiClient.get('/auth/me');
  return res.data?.user || null;
}

export async function getInvoices() {
  try {
    const res = await apiClient.get('/invoices');
    const list = res.data?.invoices ?? res.data;
    if (!Array.isArray(list)) return [];
    return list.map(normalizeInvoice).filter(Boolean);
  } catch (err) {
    logApiError('GET /invoices', err);
    throw extractApiError(err);
  }
}

export async function createInvoice(payload) {
  try {
    const trimmedInvNum =
      typeof payload.invoiceNumber === 'string' ? payload.invoiceNumber.trim() : '';
    const body = {
      ...(trimmedInvNum ? { invoiceNumber: trimmedInvNum } : {}),
      supplierId: payload.supplierId,
      purchaseOrderId: payload.purchaseOrderId || null,
      invoiceDate: payload.invoiceDate,
      dueDate: payload.dueDate,
      items: (payload.items || []).map((it) => ({
        productName: it.productName,
        quantity: Number(it.quantity),
        unitPricePaise:
          it.unitPricePaise !== undefined ? it.unitPricePaise : toPaise(it.unitPrice),
      })),
      ...(payload.taxRatePercent !== undefined && payload.taxRatePercent !== null
        ? { taxRatePercent: Number(payload.taxRatePercent) || 0 }
        : {}),
      ...(payload.taxAmountPaise !== undefined && payload.taxAmountPaise !== null
        ? { taxAmountPaise: payload.taxAmountPaise }
        : {}),
      ...(payload.claimedTotalPaise !== undefined && payload.claimedTotalPaise !== null
        ? { claimedTotalPaise: payload.claimedTotalPaise }
        : {}),
      ...(payload.extractedBankDetails ? { extractedBankDetails: payload.extractedBankDetails } : {}),
      ...(payload.extractedData ? { extractedData: payload.extractedData } : {}),
      ...(payload.fileHash ? { fileHash: payload.fileHash } : {}),
      ...(payload.invoiceImageUrl ? { invoiceImageUrl: payload.invoiceImageUrl } : {}),
      autoApproveIfValid: Boolean(payload.autoApproveIfValid),
      acceptPurchaseOnTheGo: Boolean(payload.acceptPurchaseOnTheGo),
    };
    const res = await apiClient.post('/invoices', body);
    return {
      invoice: normalizeInvoice(res.data?.invoice),
      payment: res.data?.payment ? normalizePayment(res.data.payment) : null,
      autoCreatedPo: res.data?.autoCreatedPo
        ? normalizePurchaseOrder(res.data.autoCreatedPo)
        : null,
      verification: res.data?.verification || null,
    };
  } catch (err) {
    logApiError('POST /invoices', err);
    throw extractApiError(err);
  }
}

export async function verifyInvoice(id, extractedBankDetails = null) {
  try {
    const res = await apiClient.post(`/invoices/${id}/verify`, {
      extractedBankDetails: extractedBankDetails || null,
    });
    return {
      invoice: normalizeInvoice(res.data?.invoice),
      verification: res.data?.verification || null,
    };
  } catch (err) {
    logApiError(`POST /invoices/${id}/verify`, err);
    throw extractApiError(err);
  }
}

export async function getSuppliers() {
  try {
    const res = await apiClient.get('/suppliers');
    const list = res.data?.suppliers ?? res.data;
    if (!Array.isArray(list)) return [];
    return list.map(normalizeSupplier).filter(Boolean);
  } catch (err) {
    logApiError('GET /suppliers', err);
    throw extractApiError(err);
  }
}

export async function createSupplier(supplier) {
  try {
    const body = supplier.bankDetails
      ? supplier
      : {
          name: supplier.name,
          email: supplier.email,
          ...(supplier.phone ? { phone: supplier.phone } : {}),
          ...(supplier.gstin ? { gstin: supplier.gstin } : {}),
          ...(supplier.city || supplier.pincode || supplier.street || supplier.state
            ? {
                address: {
                  ...(supplier.street ? { street: supplier.street } : {}),
                  ...(supplier.city ? { city: supplier.city } : {}),
                  ...(supplier.state ? { state: supplier.state } : {}),
                  ...(supplier.pincode ? { pincode: supplier.pincode } : {}),
                },
              }
            : {}),
          bankDetails: {
            accountHolderName: supplier.accountHolderName || supplier.name,
            accountNumber: supplier.accountNumber,
            ifscCode: supplier.ifscCode || supplier.ifsc,
            bankName: supplier.bankName,
            upiId: supplier.upiId || null,
          },
          markVerified: Boolean(supplier.markVerified),
        };

    const res = await apiClient.post('/suppliers', body);
    return normalizeSupplier(res.data?.supplier ?? res.data);
  } catch (err) {
    logApiError('POST /suppliers', err);
    throw extractApiError(err);
  }
}

export async function proposeSupplierBankChange(supplierId, bankDetails) {
  try {
    const res = await apiClient.post(`/suppliers/${supplierId}/bank-details`, bankDetails);
    return {
      ...normalizeSupplier(res.data?.supplier),
      historyEntryId: res.data?.historyEntryId || null,
    };
  } catch (err) {
    logApiError(`POST /suppliers/${supplierId}/bank-details`, err);
    throw extractApiError(err);
  }
}

export async function reviewSupplierBankChange(supplierId, historyId, { decision, reason }) {
  try {
    const res = await apiClient.patch(
      `/suppliers/${supplierId}/bank-details/${historyId}/review`,
      { decision, ...(reason ? { reason } : {}) }
    );
    return normalizeSupplier(res.data?.supplier);
  } catch (err) {
    logApiError(`PATCH /suppliers/${supplierId}/bank-details/${historyId}/review`, err);
    throw extractApiError(err);
  }
}

export async function updateSupplier(supplierId, data) {
  try {
    const profilePayload = {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.email !== undefined ? { email: data.email } : {}),
      ...(data.phone !== undefined ? { phone: data.phone || '' } : {}),
      ...(data.gstin !== undefined ? { gstin: data.gstin || '' } : {}),
      ...(data.isActive !== undefined ? { isActive: Boolean(data.isActive) } : {}),
      ...(data.city !== undefined ||
      data.street !== undefined ||
      data.state !== undefined ||
      data.pincode !== undefined
        ? {
            address: {
              ...(data.street !== undefined ? { street: data.street } : {}),
              ...(data.city !== undefined ? { city: data.city } : {}),
              ...(data.state !== undefined ? { state: data.state } : {}),
              ...(data.pincode !== undefined ? { pincode: data.pincode } : {}),
            },
          }
        : {}),
    };

    const res = await apiClient.patch(`/suppliers/${supplierId}`, profilePayload);
    let updated = normalizeSupplier(res.data?.supplier ?? res.data);

    if (data.updateBankDetails && data.bankDetails) {
      const proposeRes = await apiClient.post(`/suppliers/${supplierId}/bank-details`, {
        accountHolderName: data.bankDetails.accountHolderName,
        accountNumber: data.bankDetails.accountNumber,
        ifscCode: data.bankDetails.ifscCode,
        bankName: data.bankDetails.bankName,
        upiId: data.bankDetails.upiId || null,
        reason: data.bankDetails.reason || 'Updated by owner',
      });
      updated = normalizeSupplier(proposeRes.data?.supplier);
      const historyEntryId = proposeRes.data?.historyEntryId;
      if (data.markBankVerified && historyEntryId) {
        updated = await reviewSupplierBankChange(supplierId, historyEntryId, {
          decision: 'verified',
          reason: 'Verified during owner supplier edit',
        });
      }
    }

    return updated;
  } catch (err) {
    logApiError(`PATCH /suppliers/${supplierId}`, err);
    throw extractApiError(err);
  }
}

export async function deleteSupplier(supplierId) {
  try {
    const res = await apiClient.delete(`/suppliers/${supplierId}`);
    return res.data;
  } catch (err) {
    logApiError(`DELETE /suppliers/${supplierId}`, err);
    throw extractApiError(err);
  }
}

export async function getPurchaseOrders() {
  try {
    const res = await apiClient.get('/purchase-orders');
    const list = res.data?.purchaseOrders ?? res.data;
    if (!Array.isArray(list)) return [];
    return list.map(normalizePurchaseOrder).filter(Boolean);
  } catch (err) {
    logApiError('GET /purchase-orders', err);
    throw extractApiError(err);
  }
}

export async function createPurchaseOrder(po) {
  try {
    const rawOrderNumber = (po.orderNumber || po.poNumber || '').trim();
    const body = {
      ...(rawOrderNumber ? { orderNumber: rawOrderNumber } : {}),
      supplierId: po.supplierId,
      ...(po.expectedDeliveryDate ? { expectedDeliveryDate: po.expectedDeliveryDate } : {}),
      ...(po.taxRatePercent !== undefined && po.taxRatePercent !== null
        ? { taxRatePercent: Number(po.taxRatePercent) || 0 }
        : {}),
      productList: (po.productList || po.items || []).map((it) => ({
        productName: it.productName || it.name,
        quantity: Number(it.quantity ?? it.qty),
        unitPricePaise:
          it.unitPricePaise !== undefined ? it.unitPricePaise : toPaise(it.unitPrice),
      })),
    };
    const res = await apiClient.post('/purchase-orders', body);
    return normalizePurchaseOrder(res.data?.purchaseOrder ?? res.data);
  } catch (err) {
    logApiError('POST /purchase-orders', err);
    throw extractApiError(err);
  }
}

export async function getBudget() {
  try {
    const res = await apiClient.get('/budgets/current');
    if (res.data?.configured === false || !res.data?.budget) return null;
    return normalizeBudget(res.data);
  } catch (err) {
    if (err?.response?.status === 404) return null;
    logApiError('GET /budgets/current', err);
    throw extractApiError(err);
  }
}

export async function updateBudget(limitRupees) {
  try {
    const res = await apiClient.put('/budgets/current', {
      budgetLimitPaise: toPaise(limitRupees),
    });
    return normalizeBudget(res.data);
  } catch (err) {
    logApiError('PUT /budgets/current', err);
    throw extractApiError(err);
  }
}

export async function getPayments() {
  try {
    const res = await apiClient.get('/payments');
    const list = res.data?.payments ?? res.data;
    if (!Array.isArray(list)) return [];
    return list.map(normalizePayment).filter(Boolean);
  } catch (err) {
    logApiError('GET /payments', err);
    throw extractApiError(err);
  }
}

export async function approvePayment(id) {
  try {
    const res = await apiClient.post(`/payments/${id}/approve`);
    return normalizePayment(res.data?.payment);
  } catch (err) {
    logApiError(`POST /payments/${id}/approve`, err);
    throw extractApiError(err);
  }
}

export async function rejectPayment(id, reason = '') {
  try {
    const res = await apiClient.post(`/payments/${id}/reject`, { reason: reason || null });
    return normalizePayment(res.data?.payment);
  } catch (err) {
    logApiError(`POST /payments/${id}/reject`, err);
    throw extractApiError(err);
  }
}

export async function cancelPayment(id) {
  try {
    const res = await apiClient.post(`/payments/${id}/cancel`);
    return normalizePayment(res.data?.payment);
  } catch (err) {
    logApiError(`POST /payments/${id}/cancel`, err);
    throw extractApiError(err);
  }
}

export async function executePayment(id, options = {}) {
  try {
    const headers = options.idempotencyKey
      ? { 'Idempotency-Key': options.idempotencyKey }
      : undefined;
    const res = await apiClient.post(
      `/payments/${id}/execute`,
      {
        ...(options.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : {}),
        ...(options.simulateOutcome ? { simulateOutcome: options.simulateOutcome } : {}),
        ...(options.failureReason ? { failureReason: options.failureReason } : {}),
      },
      headers ? { headers } : undefined
    );
    return {
      payment: normalizePayment(res.data?.payment),
      attempt: res.data?.attempt || null,
      slip: res.data?.slip || null,
      emailResult: res.data?.emailResult || null,
      idempotentReplay: Boolean(res.data?.idempotentReplay),
    };
  } catch (err) {
    logApiError(`POST /payments/${id}/execute`, err);
    throw extractApiError(err);
  }
}

export async function reconcilePaymentAttempt(
  paymentId,
  attemptId,
  resolvedStatus,
  failureReason = ''
) {
  try {
    const res = await apiClient.post(
      `/payments/${paymentId}/attempts/${attemptId}/reconcile`,
      {
        resolvedStatus,
        ...(failureReason ? { failureReason } : {}),
      }
    );
    return {
      payment: normalizePayment(res.data?.payment),
      attempt: res.data?.attempt || null,
      slip: res.data?.slip || null,
      emailResult: res.data?.emailResult || null,
    };
  } catch (err) {
    logApiError(`POST /payments/${paymentId}/attempts/${attemptId}/reconcile`, err);
    throw extractApiError(err);
  }
}

export async function getPaymentSlip(paymentId) {
  try {
    const res = await apiClient.get(`/payments/${paymentId}/slip`);
    return {
      slip: res.data?.slip || null,
      emailStatus: res.data?.emailStatus || null,
    };
  } catch (err) {
    logApiError(`GET /payments/${paymentId}/slip`, err);
    throw extractApiError(err);
  }
}

export async function downloadPaymentSlipPdf(paymentId, invoiceNumber = 'payment') {
  try {
    const res = await apiClient.get(`/payments/${paymentId}/slip`, {
      params: { format: 'pdf' },
      responseType: 'blob',
    });

    const safeInv = String(invoiceNumber || paymentId)
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-');
    const blob = new Blob([res.data], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `payment-slip-${safeInv}.pdf`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    return true;
  } catch (err) {
    logApiError(`GET /payments/${paymentId}/slip?format=pdf`, err);
    throw extractApiError(err, 'Could not download payment slip PDF.');
  }
}

export async function sendPaymentSlipEmail(paymentId) {
  try {
    const res = await apiClient.post(`/payments/${paymentId}/send-slip`);
    return {
      slip: res.data?.slip || null,
      emailResult: res.data?.emailResult || null,
      payment: res.data?.payment ? normalizePayment(res.data.payment) : null,
    };
  } catch (err) {
    logApiError(`POST /payments/${paymentId}/send-slip`, err);
    throw extractApiError(err);
  }
}

export async function updateInvoiceDecision(id, decision, options = {}) {
  const mappedDecision =
    decision === 'PAID' || decision === 'approve' ? 'approve' : 'reject';
  try {
    const res = await apiClient.post(`/invoices/${id}/decision`, {
      decision: mappedDecision,
      confirmOverride: Boolean(options.confirmOverride),
      reason: options.reason || null,
    });
    const normalized = normalizeInvoice(res.data?.invoice ?? res.data);
    if (normalized && res.data?.payment) {
      normalized.payment = normalizePayment(res.data.payment);
    }
    return normalized;
  } catch (err) {
    logApiError(`POST /invoices/${id}/decision`, err);
    throw extractApiError(err);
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
    throw extractApiError(err);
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
    throw extractApiError(err);
  }
}

export function resolveAssetUrl(assetPath) {
  if (!assetPath) return '';
  if (/^https?:\/\//i.test(assetPath) || assetPath.startsWith('blob:') || assetPath.startsWith('data:')) {
    return assetPath;
  }
  const origin = API_BASE.replace(/\/api\/?$/, '');
  return `${origin}${assetPath.startsWith('/') ? '' : '/'}${assetPath}`;
}

export async function extractInvoiceOCR(file) {
  try {
    const formData = new FormData();
    formData.append('invoice', file);

    // Do not set Content-Type manually so Axios/browser attaches the multipart boundary.
    const res = await apiClient.post('/ocr/extract', formData, {
      timeout: 180000,
    });

    const ocrText =
      typeof res.data?.ocrText === 'string'
        ? res.data.ocrText
        : typeof res.data?.transcript === 'string'
        ? res.data.transcript
        : '';

    return {
      success: Boolean(res.data?.success),
      filename: res.data?.filename || file?.name || '',
      modelMode: res.data?.modelMode || 'unknown',
      transcript: ocrText,
      ocrText,
      structuredData: res.data?.structuredData || null,
      fileHash: res.data?.fileHash || null,
      invoiceImageKey: res.data?.invoiceImageKey || res.data?.invoiceImageUrl || null,
      invoiceImageUrl: res.data?.invoiceImageUrl || null,
      invoicePreviewUrl: res.data?.invoicePreviewUrl || null,
    };
  } catch (err) {
    logApiError('POST /ocr/extract', err);
    throw extractApiError(err, 'Failed to extract text from the invoice image.');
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
    throw extractApiError(err);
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
    throw extractApiError(err);
  }
}

export async function addStockEntry(payload) {
  try {
    const res = await apiClient.post('/stock/entries', payload);
    return res.data?.item ?? res.data;
  } catch (err) {
    logApiError('POST /stock/entries', err);
    throw extractApiError(err);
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
    throw extractApiError(err);
  }
}

export async function fetchBootstrapState() {
  const [invRes, supRes, poRes, budRes, payRes, stkRes, salesRes] = await Promise.allSettled([
    getInvoices(),
    getSuppliers(),
    getPurchaseOrders(),
    getBudget(),
    getPayments(),
    getStock(),
    getSalesSummary(),
  ]);

  return {
    invoices: invRes.status === 'fulfilled' ? invRes.value : [],
    suppliers: supRes.status === 'fulfilled' ? supRes.value : [],
    purchaseOrders: poRes.status === 'fulfilled' ? poRes.value : [],
    budget: budRes.status === 'fulfilled' ? budRes.value : null,
    payments: payRes.status === 'fulfilled' ? payRes.value : [],
    stock: stkRes.status === 'fulfilled' ? stkRes.value : [],
    weeklySales: salesRes.status === 'fulfilled' ? salesRes.value.weeklySales : [],
    salesToday: salesRes.status === 'fulfilled' ? salesRes.value.salesToday : 0,
  };
}
