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
} from 'lucide-react';
import Card from '../components/ui/Card';
import Pill from '../components/ui/Pill';
import Button from '../components/ui/Button';
import IconCircle from '../components/ui/IconCircle';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews';
import MasterDataDrawer from '../components/MasterDataDrawer';
import ReceiptModal from '../components/ReceiptModal';
import { useAppData } from '../context/AppDataContext';
import {
  downloadSummaryReport,
  exportLogsToCSV,
  formatDateTime,
  formatINR,
  getLocalizedReason,
  maskAccount,
} from '../utils/format';

function StatusBadge({ decision }) {
  if (decision === 'PAID') return <Pill variant="yellow" size="sm">Paid</Pill>;
  if (decision === 'HELD') return <Pill variant="dark" size="sm">Needs check</Pill>;
  return <Pill variant="muted" size="sm">Stopped</Pill>;
}

export default function InvoicesPage() {
  const navigate = useNavigate();
  const {
    invoices,
    pendingInvoices,
    budget,
    suppliers,
    purchaseOrders,
    lang,
    isLoading,
    error,
    refreshAll,
    decideInvoice,
    saveBudgetLimit,
    saveSupplier,
    savePo,
  } = useAppData();

  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState('suppliers');
  const [modalState, setModalState] = useState({ open: false, mode: 'receipt', invoice: null });
  const [budgetDraft, setBudgetDraft] = useState(null);
  const [isSavingBudget, setIsSavingBudget] = useState(false);

  const reservedAmount = useMemo(
    () => pendingInvoices.reduce((sum, inv) => sum + (Number(inv.amount) || 0), 0),
    [pendingInvoices]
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

  if (isLoading) return <LoadingState label="Loading your invoices..." />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  const inputLimit = budgetDraft ?? (budget ? String(budget.limit) : '');
  const remaining = budget ? Math.max(0, budget.limit - budget.spent) : 0;
  const spentPct = budget && budget.limit > 0 ? Math.min(100, (budget.spent / budget.limit) * 100) : 0;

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

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Pill>Invoices</Pill>
          <h1 className="mt-3 text-3xl font-black tracking-[-0.02em] text-[#111111] sm:text-4xl">
            Invoices &amp; approvals
          </h1>
          <p className="mt-1 text-sm text-[#666666] sm:text-base">
            Review flagged bills, manage your weekly budget, and export records.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="primary" onClick={() => navigate('/upload')}>
            <Camera className="h-4 w-4" strokeWidth={2.2} />
            Upload Invoice
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setDrawerTab('suppliers');
              setDrawerOpen(true);
            }}
          >
            <Building2 className="h-4 w-4" strokeWidth={2} />
            Suppliers &amp; Orders
          </Button>
        </div>
      </div>

      {pendingInvoices.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-black text-[#111111]">Needs your check</h2>
            <Pill variant="yellow" size="sm">{pendingInvoices.length}</Pill>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {pendingInvoices.map((inv) => {
              const isBank = inv.holdType === 'BANK_MISMATCH';
              return (
                <Card key={inv.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <IconCircle icon={AlertTriangle} size="sm" />
                      <div>
                        <p className="text-base font-black text-[#111111]">{inv.supplierName}</p>
                        <p className="text-xs text-[#666666]">
                          {inv.invoiceNumber} · {inv.poNumber || 'No PO'}
                        </p>
                      </div>
                    </div>
                    <p className="text-xl font-black text-[#111111] tabular-nums">
                      {formatINR(inv.amount)}
                    </p>
                  </div>

                  <p className="mt-3 text-sm text-[#111111]">
                    {getLocalizedReason(inv, lang)}
                  </p>

                  {isBank && (
                    <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#E4E4DF] bg-white p-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#666666]">
                          On file
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#111111]">
                          {inv.registeredBankName} {maskAccount(inv.registeredAccount)}
                        </p>
                        <p className="text-xs text-[#666666]">{inv.registeredIfsc}</p>
                      </div>
                      <div className="rounded-xl border border-[#111111] bg-[#FFF4C2] p-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                          On bill
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#111111]">
                          {inv.bankName} {maskAccount(inv.bankAccount)}
                        </p>
                        <p className="text-xs text-[#111111]">{inv.ifsc}</p>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => decideInvoice(inv.id, 'PAID')}
                    >
                      <Check className="h-4 w-4" strokeWidth={2.5} />
                      Approve
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => decideInvoice(inv.id, 'BLOCKED')}
                    >
                      <X className="h-4 w-4" strokeWidth={2.5} />
                      Reject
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
                        Details
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      <Card id="budget" className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <IconCircle icon={Wallet} size="md" />
            <div>
              <h2 className="text-xl font-black text-[#111111]">Weekly budget limit</h2>
              {budget ? (
                <p className="mt-0.5 text-sm text-[#666666] tabular-nums">
                  Spent {formatINR(budget.spent)} of {formatINR(budget.limit)} ·{' '}
                  <span className="font-bold text-[#111111]">
                    {formatINR(remaining)} left
                  </span>
                </p>
              ) : (
                <p className="mt-0.5 text-sm text-[#666666]">
                  Set a weekly spend limit to protect your cash flow.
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
              placeholder="Weekly limit (₹)"
              className="min-h-[44px] w-full rounded-xl border border-[#E4E4DF] bg-white px-4 text-sm font-bold text-[#111111] tabular-nums focus:border-[#111111] focus:outline-none sm:w-48"
            />
            <Button type="submit" variant="secondary" disabled={isSavingBudget || !inputLimit}>
              {isSavingBudget ? 'Saving...' : 'Save limit'}
            </Button>
          </form>
        </div>

        {budget && (
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full border border-[#E4E4DF] bg-white">
            <div
              className="h-full rounded-full bg-[#FFC914] transition-all duration-300"
              style={{ width: `${spentPct}%` }}
            />
          </div>
        )}
      </Card>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-black text-[#111111]">All invoices</h2>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={filtered.length === 0}
              onClick={() => exportLogsToCSV(filtered)}
            >
              <Download className="h-4 w-4" strokeWidth={2} />
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={invoices.length === 0}
              onClick={() => downloadSummaryReport(invoices, budget, reservedAmount)}
            >
              <FileText className="h-4 w-4" strokeWidth={2} />
              Summary
            </Button>
          </div>
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-[#E4E4DF] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {['ALL', 'PAID', 'HELD', 'BLOCKED'].map((key) => {
                const label =
                  key === 'ALL'
                    ? 'All'
                    : key === 'PAID'
                    ? 'Paid'
                    : key === 'HELD'
                    ? 'Needs check'
                    : 'Stopped';
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`min-h-[38px] cursor-pointer rounded-full px-4 text-xs font-bold transition-colors ${
                      filter === key
                        ? 'bg-[#111111] text-white'
                        : 'border border-[#E4E4DF] bg-[#F5F6F1] text-[#111111] hover:bg-[#EAECE4]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#666666]"
                strokeWidth={2}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search supplier or bill #..."
                className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-[#F5F6F1] pl-10 pr-3 text-sm text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                useIllustration
                title={invoices.length === 0 ? 'No invoices yet' : 'No matching invoices'}
                description={
                  invoices.length === 0
                    ? 'Upload your first supplier bill to build your record.'
                    : 'Try another search word or filter.'
                }
                actionLabel={invoices.length === 0 ? 'Upload Invoice' : undefined}
                onAction={invoices.length === 0 ? () => navigate('/upload') : undefined}
              />
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E4E4DF] bg-[#F5F6F1] text-xs font-bold uppercase tracking-wider text-[#666666]">
                      <th className="px-5 py-3.5">Date</th>
                      <th className="px-4 py-3.5">Supplier</th>
                      <th className="px-4 py-3.5">Bill #</th>
                      <th className="px-4 py-3.5 text-right">Amount</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5">Note</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4DF] bg-white">
                    {filtered.map((inv) => (
                      <tr key={inv.id} className="hover:bg-[#F5F6F1]">
                        <td className="whitespace-nowrap px-5 py-3.5 text-xs text-[#666666]">
                          {formatDateTime(inv.timestamp || inv.createdAt)}
                        </td>
                        <td className="px-4 py-3.5 font-bold text-[#111111]">
                          {inv.supplierName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs font-bold text-[#666666]">
                          {inv.invoiceNumber}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-black text-[#111111] tabular-nums">
                          {formatINR(inv.amount)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <StatusBadge decision={inv.decision} />
                        </td>
                        <td className="max-w-xs px-4 py-3.5 text-xs text-[#666666]">
                          {getLocalizedReason(inv, lang) || '—'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <div className="inline-flex gap-1.5">
                            {inv.decision === 'PAID' && (
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() =>
                                  setModalState({ open: true, mode: 'receipt', invoice: inv })
                                }
                              >
                                <ReceiptText className="h-3.5 w-3.5" strokeWidth={2} />
                                Receipt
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
                                Checks
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-[#E4E4DF] bg-white md:hidden">
                {filtered.map((inv) => (
                  <div key={inv.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#111111]">{inv.supplierName}</p>
                        <p className="text-xs text-[#666666]">
                          {inv.invoiceNumber} · {formatDateTime(inv.timestamp || inv.createdAt)}
                        </p>
                      </div>
                      <p className="font-black text-[#111111] tabular-nums">
                        {formatINR(inv.amount)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge decision={inv.decision} />
                      <div className="flex gap-1.5">
                        {inv.decision === 'PAID' && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              setModalState({ open: true, mode: 'receipt', invoice: inv })
                            }
                          >
                            Receipt
                          </Button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-[#666666]">{getLocalizedReason(inv, lang)}</p>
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
        onAddPo={savePo}
      />

      <ReceiptModal
        modalState={modalState}
        onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
        lang={lang}
      />
    </div>
  );
}
