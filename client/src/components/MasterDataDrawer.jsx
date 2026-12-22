import { useState } from 'react';
import {
  X,
  Plus,
  Building2,
  FileSpreadsheet,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import Button from './ui/Button';
import Pill from './ui/Pill';
import { formatINR, formatShortDate, maskAccount } from '../utils/format';

const EMPTY_SUPPLIER = {
  name: '',
  category: '',
  city: '',
  gstin: '',
  bankName: '',
  accountNumber: '',
  ifsc: '',
  phone: '',
};

const EMPTY_PO = {
  poNumber: '',
  supplierId: '',
  supplierName: '',
  itemName: '',
  qty: '',
  unitPrice: '',
};

export default function MasterDataDrawer({
  isOpen,
  activeTab,
  onTabChange,
  onClose,
  suppliers,
  purchaseOrders,
  onAddSupplier,
  onAddPo,
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedPoId, setExpandedPoId] = useState(null);
  const [supForm, setSupForm] = useState(EMPTY_SUPPLIER);
  const [poForm, setPoForm] = useState(EMPTY_PO);
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const handleTabSwitch = (nextTab) => {
    setShowAddForm(false);
    onTabChange(nextTab);
  };

  const handleSubmitSupplier = async (e) => {
    e.preventDefault();
    if (!supForm.name.trim() || !supForm.accountNumber.trim() || !supForm.ifsc.trim()) return;
    setIsSaving(true);
    try {
      await onAddSupplier({
        name: supForm.name.trim(),
        category: supForm.category.trim(),
        city: supForm.city.trim(),
        gstin: supForm.gstin.trim().toUpperCase(),
        bankName: supForm.bankName.trim(),
        accountNumber: supForm.accountNumber.trim(),
        ifsc: supForm.ifsc.trim().toUpperCase(),
        phone: supForm.phone.trim(),
      });
      setSupForm(EMPTY_SUPPLIER);
      setShowAddForm(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitPo = async (e) => {
    e.preventDefault();
    const qty = Number(poForm.qty) || 0;
    const unitPrice = Number(poForm.unitPrice) || 0;
    const total = qty * unitPrice;
    const matchedSupplier = suppliers.find((s) => s.id === poForm.supplierId);
    const resolvedName = matchedSupplier?.name || poForm.supplierName.trim();
    if (!poForm.poNumber.trim() || !poForm.itemName.trim() || total <= 0 || !resolvedName) return;

    setIsSaving(true);
    try {
      await onAddPo({
        poNumber: poForm.poNumber.trim().toUpperCase(),
        supplierId: matchedSupplier?.id || undefined,
        supplierName: resolvedName,
        totalAmount: total,
        items: [{ name: poForm.itemName.trim(), qty, unitPrice, total }],
      });
      setPoForm(EMPTY_PO);
      setShowAddForm(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#111111]/40"
        aria-hidden="true"
      />

      <aside
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#E4E4DF] bg-white"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-[#E4E4DF] bg-[#F5F6F1] px-5 py-4">
          <div>
            <h2 className="text-lg font-black text-[#111111]">
              {activeTab === 'suppliers' ? 'Suppliers' : 'Purchase orders'}
            </h2>
            <p className="text-xs text-[#666666]">
              {activeTab === 'suppliers'
                ? `${suppliers.length} saved suppliers`
                : `${purchaseOrders.length} purchase orders`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#E4E4DF] bg-white text-[#111111] hover:bg-[#FFC914]"
            aria-label="Close"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-[#E4E4DF] bg-white px-5 py-3">
          <div className="inline-flex rounded-xl border border-[#E4E4DF] bg-[#F5F6F1] p-1">
            <button
              type="button"
              onClick={() => handleTabSwitch('suppliers')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                activeTab === 'suppliers' ? 'bg-[#111111] text-white' : 'text-[#666666]'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" strokeWidth={2} />
              Suppliers
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch('pos')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                activeTab === 'pos' ? 'bg-[#111111] text-white' : 'text-[#666666]'
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={2} />
              Orders
            </button>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
            {activeTab === 'suppliers' ? 'Add supplier' : 'Add order'}
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {showAddForm && (
            <div className="mb-5 rounded-2xl border border-[#E4E4DF] bg-[#F5F6F1] p-4">
              {activeTab === 'suppliers' ? (
                <form onSubmit={handleSubmitSupplier} className="space-y-3">
                  <p className="text-sm font-black text-[#111111]">New supplier</p>
                  <input
                    required
                    placeholder="Supplier business name"
                    value={supForm.name}
                    onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-sm focus:border-[#111111] focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="Category"
                      value={supForm.category}
                      onChange={(e) => setSupForm({ ...supForm, category: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-sm focus:border-[#111111] focus:outline-none"
                    />
                    <input
                      placeholder="City"
                      value={supForm.city}
                      onChange={(e) => setSupForm({ ...supForm, city: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-sm focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="GSTIN"
                      value={supForm.gstin}
                      onChange={(e) => setSupForm({ ...supForm, gstin: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-sm uppercase focus:border-[#111111] focus:outline-none"
                    />
                    <input
                      placeholder="Bank name"
                      value={supForm.bankName}
                      onChange={(e) => setSupForm({ ...supForm, bankName: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-sm focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="Account number"
                      value={supForm.accountNumber}
                      onChange={(e) => setSupForm({ ...supForm, accountNumber: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-sm focus:border-[#111111] focus:outline-none"
                    />
                    <input
                      required
                      placeholder="IFSC code"
                      value={supForm.ifsc}
                      onChange={(e) => setSupForm({ ...supForm, ifsc: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-sm uppercase focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <Button variant="outline" size="sm" onClick={() => setShowAddForm(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="secondary" size="sm" disabled={isSaving}>
                      {isSaving ? 'Saving...' : 'Save supplier'}
                    </Button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSubmitPo} className="space-y-3">
                  <p className="text-sm font-black text-[#111111]">New purchase order</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="Order number"
                      value={poForm.poNumber}
                      onChange={(e) => setPoForm({ ...poForm, poNumber: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-sm uppercase focus:border-[#111111] focus:outline-none"
                    />
                    {suppliers.length > 0 ? (
                      <select
                        required
                        value={poForm.supplierId}
                        onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}
                        className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-sm focus:border-[#111111] focus:outline-none"
                      >
                        <option value="">Select supplier</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        required
                        placeholder="Supplier name"
                        value={poForm.supplierName}
                        onChange={(e) => setPoForm({ ...poForm, supplierName: e.target.value })}
                        className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-sm focus:border-[#111111] focus:outline-none"
                      />
                    )}
                  </div>
                  <input
                    required
                    placeholder="Item name"
                    value={poForm.itemName}
                    onChange={(e) => setPoForm({ ...poForm, itemName: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-sm focus:border-[#111111] focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      type="number"
                      min="1"
                      placeholder="Quantity"
                      value={poForm.qty}
                      onChange={(e) => setPoForm({ ...poForm, qty: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-sm tabular-nums focus:border-[#111111] focus:outline-none"
                    />
                    <input
                      required
                      type="number"
                      min="1"
                      placeholder="Price each (₹)"
                      value={poForm.unitPrice}
                      onChange={(e) => setPoForm({ ...poForm, unitPrice: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#E4E4DF] bg-white px-3 text-sm tabular-nums focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm font-black text-[#111111] tabular-nums">
                      Total: {formatINR((Number(poForm.qty) || 0) * (Number(poForm.unitPrice) || 0))}
                    </span>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setShowAddForm(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="secondary" size="sm" disabled={isSaving}>
                        {isSaving ? 'Saving...' : 'Save order'}
                      </Button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          )}

          {activeTab === 'suppliers' ? (
            suppliers.length === 0 ? (
              <div className="rounded-2xl border border-[#E4E4DF] bg-[#F5F6F1] p-8 text-center">
                <p className="text-sm font-bold text-[#111111]">No suppliers saved yet</p>
                <p className="mt-1 text-xs text-[#666666]">
                  Add a supplier with bank details to check incoming bills safely.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {suppliers.map((sup) => (
                  <div
                    key={sup.id}
                    className="rounded-2xl border border-[#E4E4DF] bg-[#F5F6F1] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-black text-[#111111]">{sup.name}</p>
                        {(sup.category || sup.city) && (
                          <p className="text-xs text-[#666666]">
                            {[sup.category, sup.city].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                      <Pill variant="yellow" size="sm">
                        <ShieldCheck className="h-3 w-3" strokeWidth={2.3} />
                        Verified
                      </Pill>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-[#E4E4DF] bg-white p-3 text-xs">
                      <div>
                        <span className="text-[#666666]">Bank</span>
                        <p className="font-bold text-[#111111]">{sup.bankName || '—'}</p>
                        <p className="text-[#666666]">{maskAccount(sup.accountNumber)}</p>
                      </div>
                      <div>
                        <span className="text-[#666666]">IFSC</span>
                        <p className="font-bold text-[#111111]">{sup.ifsc || '—'}</p>
                        <p className="truncate text-[#666666]">{sup.gstin || '—'}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : purchaseOrders.length === 0 ? (
            <div className="rounded-2xl border border-[#E4E4DF] bg-[#F5F6F1] p-8 text-center">
              <p className="text-sm font-bold text-[#111111]">No purchase orders yet</p>
              <p className="mt-1 text-xs text-[#666666]">
                Add an order to compare prices and quantities on supplier bills.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {purchaseOrders.map((po) => {
                const expanded = expandedPoId === po.id;
                const items = Array.isArray(po.items) ? po.items : [];
                return (
                  <div
                    key={po.id}
                    className="overflow-hidden rounded-2xl border border-[#E4E4DF] bg-[#F5F6F1]"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedPoId(expanded ? null : po.id)}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-[#111111]">{po.poNumber}</span>
                          <Pill variant={po.status === 'MATCHED' ? 'yellow' : 'white'} size="sm">
                            {po.status === 'MATCHED' ? 'Matched' : 'Open'}
                          </Pill>
                        </div>
                        <p className="mt-1 truncate text-xs font-bold text-[#666666]">
                          {po.supplierName}
                        </p>
                        <p className="text-[11px] text-[#666666]">
                          {formatShortDate(po.date || po.createdAt)} · {items.length} items
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-sm font-black text-[#111111] tabular-nums">
                          {formatINR(po.totalAmount)}
                        </span>
                        {expanded ? (
                          <ChevronUp className="h-4 w-4 text-[#111111]" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-[#111111]" />
                        )}
                      </div>
                    </button>
                    {expanded && items.length > 0 && (
                      <div className="space-y-2 border-t border-[#E4E4DF] bg-white px-4 py-3 text-xs">
                        {items.map((item, idx) => (
                          <div key={idx} className="flex justify-between gap-2">
                            <span className="text-[#111111]">
                              {item.name} ({item.qty} × {formatINR(item.unitPrice)})
                            </span>
                            <span className="font-bold text-[#111111] tabular-nums">
                              {formatINR(item.total)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
