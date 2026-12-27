import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  PackagePlus,
  Building2,
  X,
  AlertTriangle,
  Package,
} from 'lucide-react';
import Card from '../components/ui/Card';
import Pill from '../components/ui/Pill';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import IconCircle from '../components/ui/IconCircle';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews';
import MasterDataDrawer from '../components/MasterDataDrawer';
import { useAppData } from '../context/AppDataContext';
import { formatINR } from '../utils/format';

export default function StockPage() {
  const [searchParams] = useSearchParams();
  const initialFilter = searchParams.get('filter') === 'low' ? 'LOW' : 'ALL';

  const {
    stock,
    suppliers,
    purchaseOrders,
    tr,
    isLoading,
    error,
    refreshAll,
    saveStockEntry,
    saveSupplier,
    savePo,
  } = useAppData();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(initialFilter);
  const [entryModal, setEntryModal] = useState({ open: false, mode: 'purchase', stockId: '' });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState('suppliers');
  const [isSaving, setIsSaving] = useState(false);

  const [form, setForm] = useState({
    stockId: '',
    newName: '',
    category: '',
    unit: '',
    reorderLevel: '5',
    qty: '',
    unitPrice: '',
  });

  const lowCount = useMemo(
    () => stock.filter((item) => item.qty <= item.reorderLevel).length,
    [stock]
  );

  const totalValue = useMemo(
    () => stock.reduce((sum, item) => sum + item.qty * (item.unitPrice || 0), 0),
    [stock]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stock.filter((item) => {
      const isLow = item.qty <= item.reorderLevel;
      const matchesFilter =
        filter === 'ALL' || (filter === 'LOW' ? isLow : !isLow);
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q) ||
        (item.sku || '').toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [stock, query, filter]);

  const openModal = (mode, stockId = '') => {
    const existing = stock.find((s) => s.id === stockId);
    setForm({
      stockId,
      newName: '',
      category: existing?.category || '',
      unit: existing?.unit || '',
      reorderLevel: String(existing?.reorderLevel ?? 5),
      qty: '',
      unitPrice: existing ? String(existing.unitPrice) : '',
    });
    setEntryModal({ open: true, mode, stockId });
  };

  const handleSaveEntry = async (e) => {
    e.preventDefault();
    const qtyNum = Number(form.qty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) return;
    if (!form.stockId && !form.newName.trim()) return;

    setIsSaving(true);
    try {
      await saveStockEntry({
        entryType: entryModal.mode,
        stockId: form.stockId || undefined,
        newItem: form.stockId
          ? undefined
          : {
              name: form.newName.trim(),
              category: form.category.trim() || 'General',
              unit: form.unit.trim() || 'packs',
              reorderLevel: Number(form.reorderLevel) || 5,
            },
        qty: qtyNum,
        unitPrice: Number(form.unitPrice) || 0,
      });
      setEntryModal({ open: false, mode: 'purchase', stockId: '' });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <LoadingState label={tr('stock.loading')} />;
  if (error) return <ErrorState message={error} onRetry={refreshAll} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Pill>{tr('stock.pill')}</Pill>
          <h1 className="mt-3 text-3xl font-black tracking-[-0.02em] text-ink sm:text-4xl">
            {tr('stock.title')}
          </h1>
          <p className="mt-1 text-sm text-muted sm:text-base">
            {tr('stock.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button variant="primary" onClick={() => openModal('purchase')}>
            <Plus className="h-4 w-4" strokeWidth={2.3} />
            {tr('stock.addPurchase')}
          </Button>
          <Button variant="secondary" onClick={() => openModal('opening')}>
            <PackagePlus className="h-4 w-4" strokeWidth={2.2} />
            {tr('stock.openingStock')}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setDrawerTab('suppliers');
              setDrawerOpen(true);
            }}
          >
            <Building2 className="h-4 w-4" strokeWidth={2} />
            {tr('stock.suppliersAndOrders')}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm font-bold text-muted">{tr('stock.totalItems')}</p>
          <p className="mt-2 text-3xl font-black text-ink tabular-nums">{stock.length}</p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-muted">{tr('stock.lowStockAlerts')}</p>
            <IconCircle icon={AlertTriangle} size="sm" />
          </div>
          <p className="mt-2 text-3xl font-black text-ink tabular-nums">{lowCount}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm font-bold text-muted">{tr('stock.estimatedValue')}</p>
          <p className="mt-2 text-3xl font-black text-ink tabular-nums">
            {formatINR(totalValue)}
          </p>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'ALL', label: tr('stock.filterAll', { count: stock.length }) },
              { key: 'LOW', label: tr('stock.filterLow', { count: lowCount }) },
              { key: 'OK', label: tr('stock.filterOk', { count: stock.length - lowCount }) },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={`min-h-[38px] cursor-pointer rounded-full px-4 text-xs font-bold transition-colors ${
                  filter === item.key
                    ? 'bg-emphasis text-white'
                    : 'border border-border bg-card text-ink hover:bg-subtle'
                }`}
              >
                {item.label}
              </button>
            ))}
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
              placeholder={tr('stock.searchPlaceholder')}
              className="min-h-[42px] w-full rounded-xl border border-border bg-card pl-10 pr-3 text-sm text-ink placeholder:text-muted focus:border-ink focus:bg-surface focus:outline-none"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Package}
              title={stock.length === 0 ? tr('stock.emptyTitle') : tr('stock.emptyNoMatchTitle')}
              description={
                stock.length === 0
                  ? tr('stock.emptyDesc')
                  : tr('stock.emptyNoMatchDesc')
              }
              actionLabel={stock.length === 0 ? tr('stock.addOpeningCta') : undefined}
              onAction={stock.length === 0 ? () => openModal('opening') : undefined}
            />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-card text-xs font-bold uppercase tracking-wider text-muted">
                    <th className="px-5 py-3.5">{tr('stock.colProduct')}</th>
                    <th className="px-4 py-3.5">{tr('stock.colCategory')}</th>
                    <th className="px-4 py-3.5 text-right">{tr('stock.colInStock')}</th>
                    <th className="px-4 py-3.5 text-right">{tr('stock.colPrice')}</th>
                    <th className="px-4 py-3.5 text-right">{tr('stock.colValue')}</th>
                    <th className="px-4 py-3.5">{tr('stock.colStatus')}</th>
                    <th className="px-5 py-3.5 text-right">{tr('stock.colAction')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface">
                  {filtered.map((item) => {
                    const isLow = item.qty <= item.reorderLevel;
                    return (
                      <tr key={item.id} className="transition-colors hover:bg-card">
                        <td className="px-5 py-3.5">
                          <p className="font-bold text-ink">{item.name}</p>
                          <p className="text-xs text-muted">
                            {item.sku} · {tr('stock.reorderAt', { qty: item.reorderLevel, unit: item.unit })}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-muted">{item.category}</td>
                        <td className="px-4 py-3.5 text-right font-black text-ink tabular-nums">
                          {item.qty} {item.unit}
                        </td>
                        <td className="px-4 py-3.5 text-right text-muted tabular-nums">
                          {formatINR(item.unitPrice)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-ink tabular-nums">
                          {formatINR(item.qty * item.unitPrice)}
                        </td>
                        <td className="px-4 py-3.5">
                          {isLow ? (
                            <Pill variant="yellow" size="sm">{tr('status.lowStock')}</Pill>
                          ) : (
                            <Pill variant="green" size="sm">{tr('status.inStock')}</Pill>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openModal('purchase', item.id)}
                          >
                            {tr('stock.restock')}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border bg-surface md:hidden">
              {filtered.map((item) => {
                const isLow = item.qty <= item.reorderLevel;
                return (
                  <div key={item.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-bold text-ink">{item.name}</p>
                        <p className="text-xs text-muted">
                          {item.category} · {formatINR(item.unitPrice)} / {item.unit}
                        </p>
                      </div>
                      {isLow ? (
                        <Pill variant="yellow" size="sm">{tr('status.low')}</Pill>
                      ) : (
                        <Pill variant="green" size="sm">{tr('status.ok')}</Pill>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-ink tabular-nums">
                        {item.qty} {item.unit}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openModal('purchase', item.id)}
                      >
                        {tr('stock.restock')}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {entryModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-black/45 p-4">
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-surface p-6"
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-ink">
                {entryModal.mode === 'opening' ? tr('stock.modalOpeningTitle') : tr('stock.modalPurchaseTitle')}
              </h2>
              <button
                type="button"
                onClick={() => setEntryModal({ open: false, mode: 'purchase', stockId: '' })}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-border text-ink hover:bg-card"
                aria-label={tr('common.close')}
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>

            <form onSubmit={handleSaveEntry} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="stock-select" className="block text-sm font-bold text-ink">
                  {tr('stock.chooseItem')}
                </label>
                <select
                  id="stock-select"
                  value={form.stockId}
                  onChange={(e) => {
                    const id = e.target.value;
                    const found = stock.find((s) => s.id === id);
                    setForm((prev) => ({
                      ...prev,
                      stockId: id,
                      unitPrice: found ? String(found.unitPrice) : prev.unitPrice,
                    }));
                  }}
                  className="min-h-[46px] w-full rounded-xl border border-border bg-surface px-3 text-sm font-bold text-ink focus:border-ink focus:outline-none"
                >
                  <option value="">{tr('stock.addNewProduct')}</option>
                  {stock.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({tr('stock.nowLabel', { qty: s.qty, unit: s.unit })})
                    </option>
                  ))}
                </select>
              </div>

              {!form.stockId && (
                <>
                  <Input
                    id="new-item-name"
                    required
                    label={tr('stock.productName')}
                    placeholder={tr('stock.productPlaceholder')}
                    value={form.newName}
                    onChange={(e) => setForm({ ...form, newName: e.target.value })}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      id="new-item-category"
                      label={tr('stock.category')}
                      placeholder={tr('stock.category')}
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                    />
                    <Input
                      id="new-item-unit"
                      label={tr('stock.unit')}
                      placeholder={tr('stock.unit')}
                      value={form.unit}
                      onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    />
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-3">
                <Input
                  id="entry-qty"
                  type="number"
                  min="1"
                  required
                  label={entryModal.mode === 'opening' ? tr('stock.openingQty') : tr('stock.qtyPurchased')}
                  placeholder="0"
                  value={form.qty}
                  onChange={(e) => setForm({ ...form, qty: e.target.value })}
                />
                <Input
                  id="entry-price"
                  type="number"
                  min="0"
                  label={tr('stock.unitPrice')}
                  placeholder="0"
                  value={form.unitPrice}
                  onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <Button
                  variant="outline"
                  onClick={() => setEntryModal({ open: false, mode: 'purchase', stockId: '' })}
                >
                  {tr('common.cancel')}
                </Button>
                <Button type="submit" variant="primary" disabled={isSaving}>
                  {isSaving ? tr('common.saving') : tr('stock.saveStock')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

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
    </div>
  );
}
