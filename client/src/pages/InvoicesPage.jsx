import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Download,
  FileText,
  Camera,
  Check,
  X,
  Building2,
  AlertTriangle,
  Wallet,
  ReceiptText,
  ListChecks,
  Plus,
  CreditCard,
  Mail,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';
import Card from '../components/ui/Card';
import Pill from '../components/ui/Pill';
import Button from '../components/ui/Button';
import IconCircle from '../components/ui/IconCircle';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews';
import MasterDataDrawer from '../components/MasterDataDrawer';
import ReceiptModal from '../components/ReceiptModal';
import QuickAddSupplierModal from '../components/QuickAddSupplierModal';
import { useAppData } from '../context/AppDataContext';
import {
  downloadSummaryReport,
  exportLogsToCSV,
  formatDateTime,
  formatINR,
  formatShortDate,
  getLocalizedReason,
  maskAccount,
} from '../utils/format';

function StatusBadge({ decision, paymentStatus, tr }) {
  if (decision === 'PAID') return <Pill variant="green" size="sm">{tr('status.paid')}</Pill>;
  if (decision === 'APPROVED') return <Pill variant="yellow" size="sm">{tr('status.approved')}</Pill>;
  if (decision === 'PROCESSING') return <Pill variant="blue" size="sm">{tr('status.processing')}</Pill>;
  if (decision === 'HELD') return <Pill variant="softYellow" size="sm">{tr('status.needsCheck')}</Pill>;
  return (
    <Pill variant="red" size="sm">
      {paymentStatus === 'failed' ? tr('status.failed') : tr('status.rejected')}
    </Pill>
  );
}

function getPoStatusVariant(orderStatus) {
  switch (orderStatus) {
    case 'completed':
      return 'green';
    case 'confirmed':
      return 'yellow';
    case 'partially_received':
      return 'blue';
    case 'cancelled':
      return 'red';
    default:
      return 'softYellow';
  }
}

function getMatchStatusVariant(matchStatus) {
  switch (matchStatus) {
    case 'matched':
      return 'green';
    case 'partially_matched':
      return 'blue';
    case 'mismatched':
      return 'red';
    default:
      return 'softYellow';
  }
}

const todayStr = () => new Date().toISOString().slice(0, 10);
const plusDaysStr = (days) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const EMPTY_INVOICE_FORM = () => ({
  invoiceNumber: '',
  supplierId: '',
  purchaseOrderId: '',
  invoiceDate: todayStr(),
  dueDate: plusDaysStr(7),
  taxRatePercent: '0',
  items: [{ productName: '', quantity: '1', unitPrice: '' }],
  includeExtractedBank: false,
  extractedBankDetails: {
    accountHolderName: '',
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    upiId: '',
  },
  autoApproveIfValid: false,
  acceptPurchaseOnTheGo: false,
});

export default function InvoicesPage() {
  const navigate = useNavigate();
  const {
    invoices,
    pendingInvoices,
    payments,
    budget,
    suppliers,
    purchaseOrders,
    lang,
    tr,
    isLoading,
    error,
    refreshAll,
    submitInvoice,
    decideInvoice,
    handlePaymentAction,
    executeMockPaymentAction,
    approveAndPayInvoice,
    reconcileAttemptAction,
    resendPaymentSlip,
    saveBudgetLimit,
    saveSupplier,
    editSupplier,
    removeSupplier,
    reviewBankChange,
    savePo,
  } = useAppData();

  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState('suppliers');
  const [modalState, setModalState] = useState({ open: false, mode: 'receipt', invoice: null });
  const [budgetDraft, setBudgetDraft] = useState(null);
  const [isSavingBudget, setIsSavingBudget] = useState(false);

  const [showCreateInvoice, setShowCreateInvoice] = useState(false);
  const [invForm, setInvForm] = useState(EMPTY_INVOICE_FORM);
  const [invFormError, setInvFormError] = useState('');
  const [isSubmittingInvoice, setIsSubmittingInvoice] = useState(false);
  const [quickSupplierOpen, setQuickSupplierOpen] = useState(false);
  const [overrideMap, setOverrideMap] = useState({});
  const [lastVerification, setLastVerification] = useState(null);
  const [busyPaymentId, setBusyPaymentId] = useState(null);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  const reservedAmount = useMemo(
    () =>
      budget?.reserved !== undefined
        ? budget.reserved
        : pendingInvoices.reduce((sum, inv) => sum + (Number(inv.amount) || 0), 0),
    [budget, pendingInvoices]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((inv) => {
      const matchesFilter = filter === 'ALL' || inv.decision === filter;
      const matchesQuery =
        !q ||
        (inv.supplierName || '').toLowerCase().includes(q) ||
        (inv.invoiceNumber || '').toLowerCase().includes(q) ||
        (inv.poNumber || '').toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [invoices, filter, query]);

  const completedOrBilledPoIds = useMemo(() => {
    const set = new Set();
    for (const inv of invoices) {
      const poId = inv.purchaseOrderId?._id || inv.purchaseOrderId;
      if (
        poId &&
        ['approved', 'processing', 'paid'].includes(inv.paymentStatus) &&
        inv.matchStatus !== 'partially_matched'
      ) {
        set.add(String(poId));
      }
    }
    return set;
  }, [invoices]);

  const supplierPos = useMemo(
    () =>
      purchaseOrders.filter(
        (po) =>
          !['completed', 'cancelled'].includes(po.orderStatus) &&
          !completedOrBilledPoIds.has(String(po.id)) &&
          (!invForm.supplierId || String(po.supplierIdValue) === String(invForm.supplierId))
      ),
    [purchaseOrders, completedOrBilledPoIds, invForm.supplierId]
  );

  const selectedPo = useMemo(
    () => supplierPos.find((po) => String(po.id) === String(invForm.purchaseOrderId)) || null,
    [supplierPos, invForm.purchaseOrderId]
  );

  const activePaymentQueue = useMemo(
    () => payments.filter((p) => !['success', 'cancelled'].includes(p.paymentStatus)),
    [payments]
  );

  const completedPayments = useMemo(
    () =>
      payments
        .filter((p) => p.paymentStatus === 'success')
        .sort(
          (a, b) =>
            new Date(b.paidAt || b.updatedAt || b.createdAt || 0) -
            new Date(a.paidAt || a.updatedAt || a.createdAt || 0)
        )
        .slice(0, 2),
    [payments]
  );

  const pendingPurchaseOrders = useMemo(
    () =>
      purchaseOrders
        .filter(
          (po) =>
            !['completed', 'cancelled'].includes(po.orderStatus) &&
            !completedOrBilledPoIds.has(String(po.id))
        )
        .sort(
          (a, b) =>
            new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0)
        ),
    [purchaseOrders, completedOrBilledPoIds]
  );

  if (isLoading) return <LoadingState label={tr('invoices.loading')} />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const inputLimit = budgetDraft ?? (budget ? String(budget.limit) : '');
  const remaining = budget
    ? budget.available !== undefined
      ? budget.available
      : Math.max(0, budget.limit - (budget.reserved || 0) - budget.spent)
    : 0;
  const committedPct =
    budget && budget.limit > 0
      ? Math.min(100, (((budget.spent || 0) + (budget.reserved || 0)) / budget.limit) * 100)
      : 0;

  const handleBudgetSubmit = async (e) => {
    e.preventDefault();
    const numeric = Number(inputLimit);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    setIsSavingBudget(true);
    try {
      await saveBudgetLimit(numeric);
      setBudgetDraft(null);
    } finally {
      setIsSavingBudget(false);
    }
  };

  const handleCreateInvoiceSubmit = async (e) => {
    e.preventDefault();
    setInvFormError('');

    const cleanItems = invForm.items
      .map((it) => ({
        productName: it.productName.trim(),
        quantity: Number(it.quantity),
        unitPrice: Number(it.unitPrice),
      }))
      .filter((it) => it.productName && it.quantity > 0 && Number.isFinite(it.unitPrice));

    if (!invForm.supplierId || cleanItems.length === 0) {
      setInvFormError(tr('invoices.errRequired'));
      return;
    }
    if (invForm.dueDate < invForm.invoiceDate) {
      setInvFormError(tr('invoices.errDueDate'));
      return;
    }

    const extractedBank =
      invForm.includeExtractedBank &&
      Object.values(invForm.extractedBankDetails).some((v) => String(v || '').trim())
        ? {
            accountHolderName: invForm.extractedBankDetails.accountHolderName.trim() || undefined,
            bankName: invForm.extractedBankDetails.bankName.trim() || undefined,
            accountNumber: invForm.extractedBankDetails.accountNumber.trim() || undefined,
            ifscCode: invForm.extractedBankDetails.ifscCode.trim().toUpperCase() || undefined,
            upiId: invForm.extractedBankDetails.upiId.trim() || null,
          }
        : null;

    setIsSubmittingInvoice(true);
    try {
      const result = await submitInvoice({
        invoiceNumber: invForm.invoiceNumber.trim() || null,
        supplierId: invForm.supplierId,
        purchaseOrderId: invForm.acceptPurchaseOnTheGo
          ? null
          : invForm.purchaseOrderId || null,
        invoiceDate: invForm.invoiceDate,
        dueDate: invForm.dueDate,
        taxRatePercent: Math.max(0, Math.min(100, Number(invForm.taxRatePercent) || 0)),
        items: cleanItems,
        extractedBankDetails: extractedBank,
        autoApproveIfValid: invForm.autoApproveIfValid,
        acceptPurchaseOnTheGo: invForm.acceptPurchaseOnTheGo,
      });
      setLastVerification(result);
      setInvForm(EMPTY_INVOICE_FORM());
      setShowCreateInvoice(false);
    } catch (err) {
      setInvFormError(err?.message || tr('invoices.errCreateFailed'));
    } finally {
      setIsSubmittingInvoice(false);
    }
  };

  const openSlipFromExecuteResult = (execRes) => {
    if (!execRes?.payment) return;
    setModalState({
      open: true,
      mode: 'receipt',
      invoice: {
        ...execRes.payment,
        latestAttempt: execRes.attempt || execRes.payment.latestAttempt,
        poNumber: execRes.slip?.poNumber || execRes.payment.poNumber,
        supplierEmail: execRes.slip?.payee?.email || execRes.payment.supplierEmail,
      },
    });
  };

  const handleConfirmAndPayInvoice = async (invoiceObj, options = {}) => {
    setBusyPaymentId(invoiceObj.id);
    try {
      const res = await approveAndPayInvoice(invoiceObj.id, options);
      setLastVerification(null);
      openSlipFromExecuteResult(res);
    } finally {
      setBusyPaymentId(null);
    }
  };

  const handleExecuteExistingPayment = async (paymentObj) => {
    setBusyPaymentId(paymentObj.id);
    try {
      const res = await executeMockPaymentAction(paymentObj.id);
      setLastVerification(null);
      openSlipFromExecuteResult(res);
    } finally {
      setBusyPaymentId(null);
    }
  };

  const handleSendSlipEmailFromModal = async (target) => {
    const paymentId = target.paymentStatus ? target.id : null;
    if (!paymentId) return;
    setIsSendingEmail(true);
    try {
      const res = await resendPaymentSlip(paymentId);
      if (res?.payment) {
        setModalState((prev) => ({
          ...prev,
          invoice: { ...prev.invoice, ...res.payment },
        }));
      }
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleCreateInvoiceFromPo = (po) => {
    setInvFormError('');
    setInvForm({
      ...EMPTY_INVOICE_FORM(),
      supplierId: String(po.supplierIdValue || ''),
      purchaseOrderId: String(po.id),
      taxRatePercent: String(po.taxRatePercent || 0),
      items:
        Array.isArray(po.items) && po.items.length > 0
          ? po.items.map((it) => ({
              productName: it.name,
              quantity: String(it.qty),
              unitPrice: String(it.unitPrice),
            }))
          : [{ productName: '', quantity: '1', unitPrice: '' }],
    });
    setShowCreateInvoice(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const formSubtotal = invForm.items.reduce(
    (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
    0
  );
  const formTaxRate = Math.max(0, Math.min(100, Number(invForm.taxRatePercent) || 0));
  const formTaxAmount = Math.round((Math.round(formSubtotal * 100) * formTaxRate) / 100) / 100;
  const formComputedTotal = formSubtotal + formTaxAmount;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Pill>{tr('invoices.pill')}</Pill>
          <h1 className="mt-3 text-3xl font-black tracking-[-0.02em] text-ink sm:text-4xl">
            {tr('invoices.title')}
          </h1>
          <p className="mt-1 text-sm text-muted sm:text-base">
            {tr('invoices.subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="primary"
            onClick={() => {
              setInvFormError('');
              setShowCreateInvoice((prev) => !prev);
            }}
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            {tr('invoices.newInvoice')}
          </Button>
          <Button variant="secondary" onClick={() => navigate('/upload')}>
            <Camera className="h-4 w-4" strokeWidth={2.2} />
            {tr('invoices.uploadBill')}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setDrawerTab('suppliers');
              setDrawerOpen(true);
            }}
          >
            <Building2 className="h-4 w-4" strokeWidth={2} />
            {tr('invoices.suppliersAndOrders')}
          </Button>
        </div>
      </div>

      {showCreateInvoice && (
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-black text-ink">
                {tr('invoices.createTitle')}
              </h2>
              <p className="text-xs text-muted">
                {tr('invoices.createSub')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateInvoice(false)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-ink"
              aria-label={tr('invoices.closeFormAria')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {invFormError && (
            <div className="mt-4 rounded-xl border border-ink bg-brand-yellow-soft px-4 py-3 text-sm font-bold text-ink">
              {invFormError}
            </div>
          )}

          <form onSubmit={handleCreateInvoiceSubmit} className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">
                  {tr('invoices.invNumLabel')}
                </label>
                <input
                  placeholder={tr('invoices.invNumPlaceholder')}
                  value={invForm.invoiceNumber}
                  onChange={(e) => setInvForm({ ...invForm, invoiceNumber: e.target.value })}
                  className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-muted">
                    {tr('invoices.supplierLabel')}
                  </label>
                  <button
                    type="button"
                    onClick={() => setQuickSupplierOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-black text-ink underline decoration-brand-yellow decoration-2 underline-offset-2"
                  >
                    <Plus className="h-3 w-3" strokeWidth={2.5} />
                    {tr('invoices.addNew')}
                  </button>
                </div>
                <select
                  required
                  value={invForm.supplierId}
                  onChange={(e) =>
                    setInvForm({
                      ...invForm,
                      supplierId: e.target.value,
                      purchaseOrderId: '',
                    })
                  }
                  className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none"
                >
                  <option value="">{tr('invoices.selectSupplier')}</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.isVerified ? tr('common.verified') : tr('common.unverified')})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">
                  {tr('invoices.poLabel')}
                </label>
                <select
                  value={invForm.acceptPurchaseOnTheGo ? '' : invForm.purchaseOrderId}
                  disabled={invForm.acceptPurchaseOnTheGo}
                  onChange={(e) => setInvForm({ ...invForm, purchaseOrderId: e.target.value })}
                  className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">
                    {invForm.acceptPurchaseOnTheGo
                      ? tr('invoices.poAutoCreating')
                      : tr('invoices.poAutoMatch')}
                  </option>
                  {supplierPos.map((po) => {
                    const itemSummary = (po.items || [])
                      .slice(0, 2)
                      .map((it) => `${it.name} x ${it.qty}`)
                      .join(', ');
                    const moreCount = Math.max(0, (po.items || []).length - 2);
                    return (
                      <option key={po.id} value={po.id}>
                        {po.poNumber} · {formatINR(po.totalAmount)}
                        {itemSummary ? ` · ${itemSummary}${moreCount ? ` +${moreCount}` : ''}` : ''}
                        {po.date ? ` · ${formatShortDate(po.date, lang)}` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-gold-border bg-brand-yellow-soft px-3.5 py-2.5 text-xs">
              <label className="flex cursor-pointer items-center gap-2 font-bold text-ink">
                <input
                  type="checkbox"
                  checked={invForm.acceptPurchaseOnTheGo}
                  onChange={(e) =>
                    setInvForm((prev) => ({
                      ...prev,
                      acceptPurchaseOnTheGo: e.target.checked,
                      purchaseOrderId: e.target.checked ? '' : prev.purchaseOrderId,
                      autoApproveIfValid: e.target.checked ? true : prev.autoApproveIfValid,
                    }))
                  }
                  className="h-4 w-4 accent-[#111111]"
                />
                {tr('invoices.acceptOnTheGo')}
              </label>
            </div>

            {selectedPo && (
              <div className="rounded-xl border border-border bg-card p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-black text-ink">
                      {tr('invoices.selectedPo', { number: selectedPo.poNumber, supplier: selectedPo.supplierName })}
                    </p>
                    <p className="text-muted">
                      {tr('invoices.poMeta', {
                        status: tr(`status.${selectedPo.orderStatus}`) || selectedPo.orderStatus,
                        date: formatShortDate(selectedPo.date, lang),
                      })}{' '}
                      <span className="font-bold text-ink">{formatINR(selectedPo.totalAmount)}</span>
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setInvForm((prev) => ({
                        ...prev,
                        taxRatePercent: String(selectedPo.taxRatePercent || 0),
                        items: (selectedPo.items || []).map((it) => ({
                          productName: it.name,
                          quantity: String(it.qty),
                          unitPrice: String(it.unitPrice),
                        })),
                      }))
                    }
                  >
                    {tr('invoices.fillFromPo')}
                  </Button>
                </div>
                {Array.isArray(selectedPo.items) && selectedPo.items.length > 0 && (
                  <div className="mt-2.5 space-y-1 rounded-lg border border-border bg-surface p-2.5">
                    {selectedPo.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between gap-2">
                        <span className="font-bold text-ink">
                          {it.name} ({it.qty} × {formatINR(it.unitPrice)})
                        </span>
                        <span className="font-black text-ink tabular-nums">
                          {formatINR(it.total)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">
                  {tr('invoices.invDateLabel')}
                </label>
                <input
                  required
                  type="date"
                  value={invForm.invoiceDate}
                  onChange={(e) => setInvForm({ ...invForm, invoiceDate: e.target.value })}
                  className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">
                  {tr('invoices.dueDateLabel')}
                </label>
                <input
                  required
                  type="date"
                  value={invForm.dueDate}
                  onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })}
                  className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">
                  {tr('invoices.taxRateLabel')}
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={invForm.taxRatePercent}
                  onChange={(e) => setInvForm({ ...invForm, taxRatePercent: e.target.value })}
                  placeholder="0"
                  className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink tabular-nums focus:border-ink focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-muted">
                  {tr('invoices.lineItems')}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setInvForm((prev) => ({
                      ...prev,
                      items: [...prev.items, { productName: '', quantity: '1', unitPrice: '' }],
                    }))
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  {tr('invoices.addItem')}
                </Button>
              </div>

              {invForm.items.map((item, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-12">
                  <input
                    required
                    placeholder={tr('invoices.productPlaceholder')}
                    value={item.productName}
                    onChange={(e) => {
                      const next = [...invForm.items];
                      next[idx] = { ...next[idx], productName: e.target.value };
                      setInvForm({ ...invForm, items: next });
                    }}
                    className="min-h-[42px] rounded-xl border border-border bg-surface px-3 text-sm text-ink sm:col-span-6 focus:border-ink focus:outline-none"
                  />
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="any"
                    placeholder={tr('invoices.qtyPlaceholder')}
                    value={item.quantity}
                    onChange={(e) => {
                      const next = [...invForm.items];
                      next[idx] = { ...next[idx], quantity: e.target.value };
                      setInvForm({ ...invForm, items: next });
                    }}
                    className="min-h-[42px] rounded-xl border border-border bg-surface px-3 text-sm text-ink tabular-nums sm:col-span-2 focus:border-ink focus:outline-none"
                  />
                  <input
                    required
                    type="number"
                    min="0"
                    step="any"
                    placeholder={tr('invoices.pricePlaceholder')}
                    value={item.unitPrice}
                    onChange={(e) => {
                      const next = [...invForm.items];
                      next[idx] = { ...next[idx], unitPrice: e.target.value };
                      setInvForm({ ...invForm, items: next });
                    }}
                    className="min-h-[42px] rounded-xl border border-border bg-surface px-3 text-sm text-ink tabular-nums sm:col-span-3 focus:border-ink focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={invForm.items.length === 1}
                    onClick={() =>
                      setInvForm((prev) => ({
                        ...prev,
                        items: prev.items.filter((_, i) => i !== idx),
                      }))
                    }
                    className="flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-muted hover:text-ink disabled:opacity-40 sm:col-span-1"
                    aria-label={tr('invoices.removeItemAria')}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-border bg-card p-3.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-ink">
                <input
                  type="checkbox"
                  checked={invForm.includeExtractedBank}
                  onChange={(e) =>
                    setInvForm({ ...invForm, includeExtractedBank: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#111111]"
                />
                {tr('invoices.includeBankLabel')}
              </label>

              {invForm.includeExtractedBank && (
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  <input
                    placeholder={tr('invoices.bankHolder')}
                    value={invForm.extractedBankDetails.accountHolderName}
                    onChange={(e) =>
                      setInvForm({
                        ...invForm,
                        extractedBankDetails: {
                          ...invForm.extractedBankDetails,
                          accountHolderName: e.target.value,
                        },
                      })
                    }
                    className="min-h-[40px] rounded-xl border border-border bg-surface px-3 text-xs text-ink focus:border-ink focus:outline-none"
                  />
                  <input
                    placeholder={tr('invoices.bankName')}
                    value={invForm.extractedBankDetails.bankName}
                    onChange={(e) =>
                      setInvForm({
                        ...invForm,
                        extractedBankDetails: {
                          ...invForm.extractedBankDetails,
                          bankName: e.target.value,
                        },
                      })
                    }
                    className="min-h-[40px] rounded-xl border border-border bg-surface px-3 text-xs text-ink focus:border-ink focus:outline-none"
                  />
                  <input
                    placeholder={tr('invoices.accountNumber')}
                    value={invForm.extractedBankDetails.accountNumber}
                    onChange={(e) =>
                      setInvForm({
                        ...invForm,
                        extractedBankDetails: {
                          ...invForm.extractedBankDetails,
                          accountNumber: e.target.value,
                        },
                      })
                    }
                    className="min-h-[40px] rounded-xl border border-border bg-surface px-3 text-xs text-ink focus:border-ink focus:outline-none"
                  />
                  <input
                    placeholder={tr('invoices.ifscCode')}
                    value={invForm.extractedBankDetails.ifscCode}
                    onChange={(e) =>
                      setInvForm({
                        ...invForm,
                        extractedBankDetails: {
                          ...invForm.extractedBankDetails,
                          ifscCode: e.target.value,
                        },
                      })
                    }
                    className="min-h-[40px] rounded-xl border border-border bg-surface px-3 text-xs uppercase text-ink focus:border-ink focus:outline-none"
                  />
                  <input
                    placeholder={tr('invoices.upiId')}
                    value={invForm.extractedBankDetails.upiId}
                    onChange={(e) =>
                      setInvForm({
                        ...invForm,
                        extractedBankDetails: {
                          ...invForm.extractedBankDetails,
                          upiId: e.target.value,
                        },
                      })
                    }
                    className="min-h-[40px] rounded-xl border border-border bg-surface px-3 text-xs text-ink focus:border-ink focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-sm font-black text-ink tabular-nums">
                  {tr('invoices.computedTotal', { total: formatINR(formComputedTotal) })}
                  {formTaxRate > 0 && (
                    <span className="ml-2 text-xs font-bold text-muted">
                      {tr('invoices.subtotalTax', {
                        subtotal: formatINR(formSubtotal),
                        rate: formTaxRate,
                        tax: formatINR(formTaxAmount),
                      })}
                    </span>
                  )}
                </p>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={invForm.autoApproveIfValid}
                    onChange={(e) =>
                      setInvForm({ ...invForm, autoApproveIfValid: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#111111]"
                  />
                  {tr('invoices.autoApproveCheck')}
                </label>
              </div>
              <Button type="submit" variant="primary" disabled={isSubmittingInvoice}>
                {isSubmittingInvoice ? tr('invoices.savingVerify') : tr('invoices.saveVerify')}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {lastVerification?.invoice && (
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <IconCircle
                icon={lastVerification.verification?.isRoutineAndValid ? CheckCircle2 : AlertTriangle}
                size="md"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-black text-ink">
                    {lastVerification.verification?.isRoutineAndValid
                      ? tr('invoices.allMatchedTitle')
                      : tr('invoices.approvalRequiredTitle')}
                  </h2>
                  <Pill
                    variant={
                      lastVerification.verification?.isRoutineAndValid
                        ? 'green'
                        : getMatchStatusVariant(lastVerification.verification?.matchStatus)
                    }
                    size="sm"
                  >
                    {tr(`status.${lastVerification.verification?.matchStatus || 'checked'}`)}
                  </Pill>
                </div>
                <p className="mt-1 text-xs text-muted">
                  {lastVerification.invoice.invoiceNumber} ·{' '}
                  {lastVerification.invoice.supplierName}
                  {lastVerification.verification?.matchedPurchaseOrder?.orderNumber
                    ? ` · PO ${lastVerification.verification.matchedPurchaseOrder.orderNumber} ${
                        lastVerification.autoCreatedPo
                          ? tr('invoices.acceptedOnGo')
                          : lastVerification.verification?.autoMatchedPo
                          ? tr('invoices.autoMatched')
                          : ''
                      }`
                    : ''}{' '}
                  · {formatINR(lastVerification.invoice.amount)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastVerification(null)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-ink"
              aria-label={tr('invoices.dismiss')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {Array.isArray(lastVerification.verification?.flags) &&
            lastVerification.verification.flags.length > 0 && (
              <div className="mt-4 space-y-2">
                {lastVerification.verification.flags.map((flag, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                      flag.severity === 'critical'
                        ? 'border-ink bg-brand-yellow-soft font-bold text-ink'
                        : 'border-border bg-card text-ink'
                    }`}
                  >
                    <span className="uppercase tracking-wider">[{flag.severity}] </span>
                    {flag.message}
                  </div>
                ))}
              </div>
            )}

          <div className="mt-4 flex flex-wrap gap-2">
            {lastVerification.verification?.isRoutineAndValid && (
              <Button
                variant="primary"
                size="sm"
                disabled={
                  busyPaymentId === (lastVerification.payment?.id || lastVerification.invoice.id)
                }
                onClick={() =>
                  lastVerification.payment
                    ? handleExecuteExistingPayment(lastVerification.payment)
                    : handleConfirmAndPayInvoice(lastVerification.invoice)
                }
              >
                <CreditCard className="h-4 w-4" />
                {busyPaymentId ? tr('invoices.payingMock') : tr('invoices.confirmPayMock')}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setLastVerification(null)}>
              {tr('invoices.dismiss')}
            </Button>
          </div>
        </Card>
      )}

      {pendingInvoices.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-black text-ink">{tr('invoices.needsYourCheck')}</h2>
            <Pill variant="yellow" size="sm">{pendingInvoices.length}</Pill>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {pendingInvoices.map((inv) => {
              const isBank = inv.holdType === 'BANK_MISMATCH';
              const isMismatched = inv.matchStatus === 'mismatched';
              const allowOverride = Boolean(overrideMap[inv.id]);
              return (
                <Card key={inv.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <IconCircle icon={AlertTriangle} size="sm" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-base font-black text-ink">{inv.supplierName}</p>
                          <Pill variant={getMatchStatusVariant(inv.matchStatus)} size="sm">
                            {tr(`status.${inv.matchStatus || 'pending'}`)}
                          </Pill>
                        </div>
                        <p className="text-xs text-muted">
                          {inv.invoiceNumber} · {inv.poNumber || tr('common.noPo')}
                        </p>
                      </div>
                    </div>
                    <p className="text-xl font-black text-ink tabular-nums">
                      {formatINR(inv.amount)}
                    </p>
                  </div>

                  <p className="mt-3 text-sm text-ink">
                    {getLocalizedReason(inv, lang)}
                  </p>

                  {isBank && (
                    <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                      <div className="rounded-xl border border-border bg-surface p-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                          {tr('invoices.onFile')}
                        </p>
                        <p className="mt-1 text-sm font-bold text-ink">
                          {inv.registeredBankName} {maskAccount(inv.registeredAccount)}
                        </p>
                        <p className="text-xs text-muted">{inv.registeredIfsc}</p>
                      </div>
                      <div className="rounded-xl border border-ink bg-brand-yellow-soft p-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-ink">
                          {tr('invoices.onBill')}
                        </p>
                        <p className="mt-1 text-sm font-bold text-ink">
                          {inv.bankName} {maskAccount(inv.bankAccount)}
                        </p>
                        <p className="text-xs text-ink">{inv.ifsc}</p>
                      </div>
                    </div>
                  )}

                  {isMismatched && (
                    <label className="mt-3 flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-ink">
                      <input
                        type="checkbox"
                        checked={allowOverride}
                        onChange={(e) =>
                          setOverrideMap((prev) => ({ ...prev, [inv.id]: e.target.checked }))
                        }
                        className="h-4 w-4 accent-[#111111]"
                      />
                      {tr('invoices.overrideLabel')}
                    </label>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={(isMismatched && !allowOverride) || busyPaymentId === inv.id}
                      onClick={() =>
                        handleConfirmAndPayInvoice(inv, { confirmOverride: allowOverride })
                      }
                    >
                      <CreditCard className="h-4 w-4" strokeWidth={2.2} />
                      {busyPaymentId === inv.id ? tr('invoices.paying') : tr('invoices.approvePayMock')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isMismatched && !allowOverride}
                      onClick={() =>
                        decideInvoice(inv.id, 'approve', { confirmOverride: allowOverride })
                      }
                    >
                      <Check className="h-4 w-4" strokeWidth={2.5} />
                      {tr('invoices.approveReserve')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => decideInvoice(inv.id, 'reject')}
                    >
                      <X className="h-4 w-4" strokeWidth={2.5} />
                      {tr('invoices.reject')}
                    </Button>
                    {Array.isArray(inv.ruleChecks) && inv.ruleChecks.length > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setModalState({ open: true, mode: 'rules', invoice: inv })
                        }
                      >
                        <ListChecks className="h-4 w-4" strokeWidth={2} />
                        {tr('invoices.details')}
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {activePaymentQueue.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-black text-ink">
              {tr('invoices.paymentQueueTitle')}
            </h2>
            <Pill variant="yellow" size="sm">{activePaymentQueue.length}</Pill>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {activePaymentQueue.map((pay) => (
              <Card key={pay.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <IconCircle icon={CreditCard} size="sm" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-black text-ink">
                          {pay.supplierName || tr('common.supplier')}
                        </p>
                        <Pill
                          variant={pay.approvalStatus === 'rejected' ? 'red' : 'yellow'}
                          size="sm"
                        >
                          {pay.approvalStatus === 'not_required'
                            ? tr('status.autoApproved')
                            : tr(`status.${pay.approvalStatus}`) || pay.approvalStatus}
                        </Pill>
                        <Pill
                          variant={
                            pay.paymentStatus === 'failed'
                              ? 'red'
                              : pay.paymentStatus === 'unknown'
                              ? 'softYellow'
                              : pay.paymentStatus === 'processing'
                              ? 'blue'
                              : 'muted'
                          }
                          size="sm"
                        >
                          {tr(`status.${pay.paymentStatus}`) || pay.paymentStatus}
                        </Pill>
                      </div>
                      <p className="text-xs text-muted">
                        {pay.invoiceNumber || pay.invoiceId}
                        {pay.poNumber ? ` · ${pay.poNumber}` : ''}
                      </p>
                    </div>
                  </div>
                  <p className="text-xl font-black text-ink tabular-nums">
                    {formatINR(pay.amount)}
                  </p>
                </div>

                {pay.payeeDetails && (
                  <div className="mt-3 rounded-xl border border-border bg-card p-3 text-xs">
                    <p className="font-bold text-ink">
                      {tr('invoices.payeeLabel', { name: pay.payeeDetails.accountHolderName })}
                    </p>
                    <p className="text-muted">
                      {pay.payeeDetails.bankName} · {maskAccount(pay.payeeDetails.accountNumber)} · IFSC{' '}
                      {pay.payeeDetails.ifscCode}
                      {pay.payeeDetails.upiId ? ` · UPI ${pay.payeeDetails.upiId}` : ''}
                    </p>
                    {pay.latestAttempt?.transactionReference && (
                      <p className="mt-1 font-bold text-ink">
                        {tr('invoices.txRef', {
                          ref: pay.latestAttempt.transactionReference,
                          num: pay.latestAttempt.attemptNumber,
                        })}
                      </p>
                    )}
                    {pay.slipEmail?.status === 'sent' && (
                      <p className="mt-1 text-ink">
                        {tr('invoices.slipEmailedTo', { recipient: pay.slipEmail.recipient })}
                      </p>
                    )}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {['approved', 'not_required'].includes(pay.approvalStatus) &&
                    ['pending', 'failed'].includes(pay.paymentStatus) && (
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={busyPaymentId === pay.id}
                        onClick={() => handleExecuteExistingPayment(pay)}
                      >
                        <CreditCard className="h-3.5 w-3.5" strokeWidth={2.2} />
                        {busyPaymentId === pay.id
                          ? tr('invoices.executing')
                          : pay.paymentStatus === 'failed'
                          ? tr('invoices.retryMockPay')
                          : tr('invoices.executeMockPay')}
                      </Button>
                    )}
                  {pay.paymentStatus === 'unknown' && pay.latestAttempt?._id && (
                    <>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          reconcileAttemptAction(pay.id, pay.latestAttempt._id, 'success')
                        }
                      >
                        {tr('invoices.reconcilePaid')}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          reconcileAttemptAction(pay.id, pay.latestAttempt._id, 'failed')
                        }
                      >
                        {tr('invoices.reconcileFailed')}
                      </Button>
                    </>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setModalState({ open: true, mode: 'receipt', invoice: pay })
                    }
                  >
                    <ReceiptText className="h-3.5 w-3.5" strokeWidth={2} />
                    {tr('invoices.paymentSlip')}
                  </Button>
                  {pay.paymentStatus === 'success' && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isSendingEmail}
                      onClick={() => resendPaymentSlip(pay.id)}
                    >
                      <Mail className="h-3.5 w-3.5" strokeWidth={2} />
                      {tr('invoices.emailSlip')}
                    </Button>
                  )}
                  {pay.approvalStatus === 'pending' && pay.paymentStatus === 'pending' && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handlePaymentAction('approve', pay.id)}
                    >
                      {tr('invoices.approvePayment')}
                    </Button>
                  )}
                  {!['processing', 'success', 'unknown', 'cancelled'].includes(pay.paymentStatus) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePaymentAction('cancel', pay.id)}
                    >
                      {tr('invoices.cancelRelease')}
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {completedPayments.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-black text-ink">
              {tr('invoices.recentCompletedTitle')}
            </h2>
            <Pill variant="green" size="sm">{completedPayments.length}</Pill>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {completedPayments.map((pay) => (
              <Card key={pay.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <IconCircle icon={CheckCircle2} size="sm" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-black text-ink">
                          {pay.supplierName || tr('common.supplier')}
                        </p>
                        <Pill variant="green" size="sm">{tr('status.paid')}</Pill>
                      </div>
                      <p className="text-xs text-muted">
                        {pay.invoiceNumber || pay.invoiceId}
                        {pay.poNumber ? ` · ${pay.poNumber}` : ''}
                      </p>
                    </div>
                  </div>
                  <p className="text-xl font-black text-ink tabular-nums">
                    {formatINR(pay.amount)}
                  </p>
                </div>

                <div className="mt-3 rounded-xl border border-border bg-card p-3 text-xs">
                  {pay.latestAttempt?.transactionReference && (
                    <p className="font-bold text-ink">
                      {tr('invoices.txRefShort', { ref: pay.latestAttempt.transactionReference })}
                    </p>
                  )}
                  <p className="text-muted">
                    {pay.slipEmail?.status === 'sent'
                      ? tr('invoices.slipEmailedMode', {
                          recipient: pay.slipEmail.recipient,
                          mode: pay.slipEmail.transportMode || 'smtp',
                        })
                      : pay.slipEmail?.status === 'failed'
                      ? tr('invoices.emailFailed', {
                          error: pay.slipEmail.error || tr('invoices.checkSmtp'),
                        })
                      : tr('invoices.emailNotSent')}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() =>
                      setModalState({ open: true, mode: 'receipt', invoice: pay })
                    }
                  >
                    <ReceiptText className="h-3.5 w-3.5" strokeWidth={2} />
                    {tr('invoices.paymentSlipPdf')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isSendingEmail}
                    onClick={() => resendPaymentSlip(pay.id)}
                  >
                    <Mail className="h-3.5 w-3.5" strokeWidth={2} />
                    {pay.slipEmail?.status === 'sent' ? tr('invoices.resendEmail') : tr('invoices.emailSlip')}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-black text-ink">
              {tr('invoices.pendingPosTitle')}
            </h2>
            <Pill variant="yellow" size="sm">{pendingPurchaseOrders.length}</Pill>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setDrawerTab('pos');
              setDrawerOpen(true);
            }}
          >
            <FileSpreadsheet className="h-4 w-4" strokeWidth={2} />
            {tr('invoices.manageOrders')}
          </Button>
        </div>

        {pendingPurchaseOrders.length === 0 ? (
          <Card className="p-5">
            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-bold text-ink">
                  {tr('invoices.noPendingPosTitle')}
                </p>
                <p className="text-xs text-muted">
                  {tr('invoices.noPendingPosDesc')}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDrawerTab('pos');
                  setDrawerOpen(true);
                }}
              >
                <Plus className="h-4 w-4" strokeWidth={2.2} />
                {tr('invoices.newPo')}
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {pendingPurchaseOrders.map((po) => (
              <Card key={po.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <IconCircle icon={FileSpreadsheet} size="sm" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-black text-ink">{po.poNumber}</p>
                        <Pill variant={getPoStatusVariant(po.orderStatus)} size="sm">
                          {tr(`status.${po.orderStatus || 'pending'}`)}
                        </Pill>
                      </div>
                      <p className="text-xs text-muted">
                        {po.supplierName || tr('common.supplier')} ·{' '}
                        {tr('invoices.orderedOn', { date: formatShortDate(po.date, lang) })}
                        {po.expectedDeliveryDate
                          ? ` · ${tr('invoices.dueOn', { date: formatShortDate(po.expectedDeliveryDate, lang) })}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <p className="text-xl font-black text-ink tabular-nums">
                    {formatINR(po.totalAmount)}
                  </p>
                </div>

                {Array.isArray(po.items) && po.items.length > 0 && (
                  <div className="mt-3 space-y-1 rounded-xl border border-border bg-card p-3 text-xs">
                    {po.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between gap-2">
                        <span className="font-bold text-ink">
                          {it.name} ({it.qty} × {formatINR(it.unitPrice)})
                        </span>
                        <span className="font-black text-ink tabular-nums">
                          {formatINR(it.total)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleCreateInvoiceFromPo(po)}
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
                    {tr('invoices.createInvoiceFromPo')}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Card id="budget" className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <IconCircle icon={Wallet} size="md" />
            <div>
              <h2 className="text-xl font-black text-ink">{tr('invoices.weeklyBudgetTitle')}</h2>
              {budget ? (
                <p className="mt-0.5 text-sm text-muted tabular-nums">
                  {tr('invoices.budgetSummary', {
                    spent: formatINR(budget.spent),
                    reserved: formatINR(budget.reserved || 0),
                    limit: formatINR(budget.limit),
                  })}{' '}
                  <span className="font-bold text-ink">
                    {tr('invoices.budgetLeft', { amount: formatINR(remaining) })}
                  </span>
                </p>
              ) : (
                <p className="mt-0.5 text-sm text-muted">
                  {tr('invoices.budgetEmpty')}
                </p>
              )}
            </div>
          </div>

          <form onSubmit={handleBudgetSubmit} className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
            <input
              type="number"
              min="1"
              step="100"
              value={inputLimit}
              onChange={(e) => setBudgetDraft(e.target.value)}
              placeholder={tr('invoices.budgetPlaceholder')}
              className="min-h-[44px] w-full rounded-xl border border-border bg-surface px-4 text-sm font-bold text-ink tabular-nums focus:border-ink focus:outline-none sm:w-48"
            />
            <Button type="submit" variant="secondary" disabled={isSavingBudget || !inputLimit}>
              {isSavingBudget ? tr('common.saving') : tr('invoices.saveLimit')}
            </Button>
          </form>
        </div>

        {budget && (
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full border border-border bg-surface">
            <div
              className="h-full rounded-full bg-brand-yellow transition-all duration-300"
              style={{ width: `${committedPct}%` }}
            />
          </div>
        )}
      </Card>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-black text-ink">{tr('invoices.allInvoicesTitle')}</h2>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={filtered.length === 0}
              onClick={() => exportLogsToCSV(filtered)}
            >
              <Download className="h-4 w-4" strokeWidth={2} />
              {tr('invoices.exportCsv')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={invoices.length === 0}
              onClick={() => downloadSummaryReport(invoices, budget, reservedAmount)}
            >
              <FileText className="h-4 w-4" strokeWidth={2} />
              {tr('invoices.summary')}
            </Button>
          </div>
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {['ALL', 'APPROVED', 'PAID', 'HELD', 'BLOCKED'].map((key) => {
                const label =
                  key === 'ALL'
                    ? tr('common.all')
                    : key === 'APPROVED'
                    ? tr('status.approved')
                    : key === 'PAID'
                    ? tr('status.paid')
                    : key === 'HELD'
                    ? tr('status.needsCheck')
                    : tr('status.rejected');
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`min-h-[38px] cursor-pointer rounded-full px-4 text-xs font-bold transition-colors ${
                      filter === key
                        ? 'bg-emphasis text-white'
                        : 'border border-border bg-card text-ink hover:bg-subtle'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                strokeWidth={2}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tr('invoices.searchPlaceholder')}
                className="min-h-[42px] w-full rounded-xl border border-border bg-card pl-10 pr-3 text-sm text-ink placeholder:text-muted focus:border-ink focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                useIllustration
                title={invoices.length === 0 ? tr('invoices.emptyTitle') : tr('invoices.emptyNoMatchTitle')}
                description={
                  invoices.length === 0
                    ? tr('invoices.emptyDesc')
                    : tr('invoices.emptyNoMatchDesc')
                }
                actionLabel={invoices.length === 0 ? tr('invoices.newInvoice') : undefined}
                onAction={invoices.length === 0 ? () => setShowCreateInvoice(true) : undefined}
              />
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-card text-xs font-bold uppercase tracking-wider text-muted">
                      <th className="px-5 py-3.5">{tr('invoices.colDate')}</th>
                      <th className="px-4 py-3.5">{tr('invoices.colSupplier')}</th>
                      <th className="px-4 py-3.5">{tr('invoices.colBill')}</th>
                      <th className="px-4 py-3.5 text-right">{tr('invoices.colAmount')}</th>
                      <th className="px-4 py-3.5">{tr('invoices.colStatus')}</th>
                      <th className="px-4 py-3.5">{tr('invoices.colNote')}</th>
                      <th className="px-5 py-3.5 text-right">{tr('invoices.colActions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-surface">
                    {filtered.map((inv) => (
                      <tr key={inv.id} className="hover:bg-card">
                        <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted">
                          {formatDateTime(inv.timestamp || inv.createdAt, lang)}
                        </td>
                        <td className="px-4 py-3.5 font-bold text-ink">
                          {inv.supplierName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs font-bold text-muted">
                          {inv.invoiceNumber}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-black text-ink tabular-nums">
                          {formatINR(inv.amount)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <StatusBadge decision={inv.decision} paymentStatus={inv.paymentStatus} tr={tr} />
                        </td>
                        <td className="max-w-xs px-4 py-3.5 text-xs text-muted">
                          {getLocalizedReason(inv, lang) || '—'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <div className="inline-flex gap-1.5">
                            {(inv.decision === 'PAID' || inv.decision === 'APPROVED') && (
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  const linkedPay = payments.find(
                                    (p) =>
                                      String(p.invoiceId?._id || p.invoiceId) === String(inv.id)
                                  );
                                  setModalState({
                                    open: true,
                                    mode: 'receipt',
                                    invoice: linkedPay ? { ...inv, ...linkedPay } : inv,
                                  });
                                }}
                              >
                                <ReceiptText className="h-3.5 w-3.5" strokeWidth={2} />
                                {tr('invoices.slip')}
                              </Button>
                            )}
                            {Array.isArray(inv.ruleChecks) && inv.ruleChecks.length > 0 && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  setModalState({ open: true, mode: 'rules', invoice: inv })
                                }
                              >
                                {tr('invoices.checks')}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-border bg-surface md:hidden">
                {filtered.map((inv) => (
                  <div key={inv.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-ink">{inv.supplierName}</p>
                        <p className="text-xs text-muted">
                          {inv.invoiceNumber} · {formatDateTime(inv.timestamp || inv.createdAt, lang)}
                        </p>
                      </div>
                      <p className="font-black text-ink tabular-nums">
                        {formatINR(inv.amount)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge decision={inv.decision} paymentStatus={inv.paymentStatus} tr={tr} />
                      <div className="flex gap-1.5">
                        {(inv.decision === 'PAID' || inv.decision === 'APPROVED') && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => {
                              const linkedPay = payments.find(
                                (p) =>
                                  String(p.invoiceId?._id || p.invoiceId) === String(inv.id)
                              );
                              setModalState({
                                open: true,
                                mode: 'receipt',
                                invoice: linkedPay ? { ...inv, ...linkedPay } : inv,
                              });
                            }}
                          >
                            {tr('invoices.slip')}
                          </Button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-muted">{getLocalizedReason(inv, lang)}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      <MasterDataDrawer
        isOpen={drawerOpen}
        activeTab={drawerTab}
        onTabChange={setDrawerTab}
        onClose={() => setDrawerOpen(false)}
        suppliers={suppliers}
        purchaseOrders={purchaseOrders}
        onAddSupplier={saveSupplier}
        onUpdateSupplier={editSupplier}
        onDeleteSupplier={removeSupplier}
        onReviewBankChange={reviewBankChange}
        onAddPo={savePo}
      />

      <ReceiptModal
        modalState={modalState}
        onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
        lang={lang}
        onSendSlipEmail={handleSendSlipEmailFromModal}
        isSendingEmail={isSendingEmail}
      />

      {quickSupplierOpen && (
        <QuickAddSupplierModal
          isOpen={quickSupplierOpen}
          onClose={() => setQuickSupplierOpen(false)}
          onSaveSupplier={saveSupplier}
          onCreated={(created) => {
            if (created?.id) {
              setInvForm((prev) => ({
                ...prev,
                supplierId: created.id,
                purchaseOrderId: '',
              }));
            }
          }}
        />
      )}
    </div>
  );
}
