import { useState } from 'react';
import {
  X,
  Plus,
  Building2,
  FileSpreadsheet,
  ShieldCheck,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Check,
  Pencil,
  Trash2,
} from 'lucide-react';
import Button from './ui/Button';
import Pill from './ui/Pill';
import QuickAddSupplierModal from './QuickAddSupplierModal';
import { formatINR, formatShortDate, maskAccount } from '../utils/format';

const EMPTY_SUPPLIER = {
  name: '',
  email: '',
  phone: '',
  city: '',
  gstin: '',
  accountHolderName: '',
  bankName: '',
  accountNumber: '',
  ifscCode: '',
  upiId: '',
  markVerified: true,
};

const EMPTY_PO = {
  supplierId: '',
  expectedDeliveryDate: '',
  taxRatePercent: '0',
  items: [{ productName: '', quantity: '1', unitPrice: '' }],
};

export default function MasterDataDrawer({
  isOpen,
  activeTab,
  onTabChange,
  onClose,
  suppliers,
  purchaseOrders,
  onAddSupplier,
  onUpdateSupplier,
  onDeleteSupplier,
  onReviewBankChange,
  onAddPo,
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedPoId, setExpandedPoId] = useState(null);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [supplierActionError, setSupplierActionError] = useState('');
  const [supForm, setSupForm] = useState(EMPTY_SUPPLIER);
  const [poForm, setPoForm] = useState(EMPTY_PO);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const handleTabSwitch = (nextTab) => {
    setShowAddForm(false);
    setFormError('');
    setConfirmDeleteId(null);
    setSupplierActionError('');
    onTabChange(nextTab);
  };

  const handleConfirmDeleteSupplier = async (supId) => {
    if (!onDeleteSupplier) return;
    setSupplierActionError('');
    setDeletingId(supId);
    try {
      await onDeleteSupplier(supId);
      setConfirmDeleteId(null);
    } catch (err) {
      setSupplierActionError(err?.message || 'Could not delete supplier.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSubmitSupplier = async (e) => {
    e.preventDefault();
    setFormError('');
    if (
      !supForm.name.trim() ||
      !supForm.email.trim() ||
      !supForm.accountHolderName.trim() ||
      !supForm.bankName.trim() ||
      !supForm.accountNumber.trim() ||
      !supForm.ifscCode.trim()
    ) {
      setFormError('Please fill all required supplier and payee bank fields.');
      return;
    }

    setIsSaving(true);
    try {
      await onAddSupplier({
        name: supForm.name.trim(),
        email: supForm.email.trim().toLowerCase(),
        phone: supForm.phone.trim() || undefined,
        city: supForm.city.trim() || undefined,
        gstin: supForm.gstin.trim().toUpperCase() || undefined,
        accountHolderName: supForm.accountHolderName.trim(),
        bankName: supForm.bankName.trim(),
        accountNumber: supForm.accountNumber.trim(),
        ifscCode: supForm.ifscCode.trim().toUpperCase(),
        upiId: supForm.upiId.trim() || null,
        markVerified: Boolean(supForm.markVerified),
      });
      setSupForm(EMPTY_SUPPLIER);
      setShowAddForm(false);
    } catch (err) {
      setFormError(err?.message || 'Could not save supplier.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitPo = async (e) => {
    e.preventDefault();
    setFormError('');
    const cleanItems = poForm.items
      .map((it) => ({
        productName: it.productName.trim(),
        quantity: Number(it.quantity) || 0,
        unitPrice: Number(it.unitPrice) || 0,
      }))
      .filter((it) => it.productName && it.quantity > 0);

    if (!poForm.supplierId || cleanItems.length === 0) {
      setFormError('Supplier and at least one item with positive quantity are required.');
      return;
    }

    setIsSaving(true);
    try {
      await onAddPo({
        supplierId: poForm.supplierId,
        expectedDeliveryDate: poForm.expectedDeliveryDate || undefined,
        taxRatePercent: Math.max(0, Math.min(100, Number(poForm.taxRatePercent) || 0)),
        items: cleanItems,
      });
      setPoForm(EMPTY_PO);
      setShowAddForm(false);
    } catch (err) {
      setFormError(err?.message || 'Could not save purchase order.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-brand-black/40"
        aria-hidden="true"
      />

      <aside
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border bg-surface"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-border bg-card px-5 py-4">
          <div>
            <h2 className="text-lg font-black text-ink">
              {activeTab === 'suppliers' ? 'Suppliers & Payee Details' : 'Purchase orders'}
            </h2>
            <p className="text-xs text-muted">
              {activeTab === 'suppliers'
                ? `${suppliers.length} saved suppliers (mock payee details & email for slips)`
                : `${purchaseOrders.length} purchase orders`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-ink hover:bg-brand-yellow hover:text-brand-black"
            aria-label="Close"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-5 py-3">
          <div className="inline-flex rounded-xl border border-border bg-card p-1">
            <button
              type="button"
              onClick={() => handleTabSwitch('suppliers')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                activeTab === 'suppliers' ? 'bg-emphasis text-white' : 'text-muted'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" strokeWidth={2} />
              Suppliers
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch('pos')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                activeTab === 'pos' ? 'bg-emphasis text-white' : 'text-muted'
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={2} />
              Orders
            </button>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setFormError('');
              setShowAddForm((prev) => !prev);
            }}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
            {activeTab === 'suppliers' ? 'Add supplier' : 'Add order'}
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {showAddForm && (
            <div className="mb-5 rounded-2xl border border-border bg-card p-4">
              {formError && (
                <div className="mb-3 rounded-xl border border-gold-border bg-brand-yellow-soft px-3 py-2 text-xs font-bold text-ink">
                  {formError}
                </div>
              )}

              {activeTab === 'suppliers' ? (
                <form onSubmit={handleSubmitSupplier} className="space-y-3">
                  <p className="text-sm font-black text-ink">New supplier (dummy test data)</p>
                  <input
                    required
                    placeholder="Supplier business name *"
                    value={supForm.name}
                    onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-ink focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      type="email"
                      placeholder="Billing email *"
                      value={supForm.email}
                      onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none"
                    />
                    <input
                      placeholder="10-digit phone"
                      maxLength={10}
                      value={supForm.phone}
                      onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="City"
                      value={supForm.city}
                      onChange={(e) => setSupForm({ ...supForm, city: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-ink focus:outline-none"
                    />
                    <input
                      placeholder="GSTIN (optional)"
                      value={supForm.gstin}
                      onChange={(e) => setSupForm({ ...supForm, gstin: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm uppercase focus:border-ink focus:outline-none"
                    />
                  </div>

                  <p className="pt-1 text-xs font-black uppercase tracking-wider text-muted">
                    Supplier Bank / Payee Details (Mock)
                  </p>
                  <input
                    required
                    placeholder="Account holder / beneficiary name *"
                    value={supForm.accountHolderName}
                    onChange={(e) => setSupForm({ ...supForm, accountHolderName: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="Bank name *"
                      value={supForm.bankName}
                      onChange={(e) => setSupForm({ ...supForm, bankName: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none"
                    />
                    <input
                      required
                      placeholder="Account number *"
                      value={supForm.accountNumber}
                      onChange={(e) => setSupForm({ ...supForm, accountNumber: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="IFSC code *"
                      value={supForm.ifscCode}
                      onChange={(e) => setSupForm({ ...supForm, ifscCode: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm uppercase text-ink focus:border-ink focus:outline-none"
                    />
                    <input
                      placeholder="UPI ID (optional)"
                      value={supForm.upiId}
                      onChange={(e) => setSupForm({ ...supForm, upiId: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-bold text-ink">
                    <input
                      type="checkbox"
                      checked={supForm.markVerified}
                      onChange={(e) => setSupForm({ ...supForm, markVerified: e.target.checked })}
                      className="h-4 w-4 accent-[#111111]"
                    />
                    Mark dummy payee bank details as verified now
                  </label>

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
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-black text-ink">New purchase order</p>
                    <Pill variant="yellow" size="sm">Order # Auto-generated</Pill>
                  </div>
                  <select
                    required
                    value={poForm.supplierId}
                    onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none"
                  >
                    <option value="">Select supplier *</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-muted">Order items</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPoForm((prev) => ({
                            ...prev,
                            items: [...prev.items, { productName: '', quantity: '1', unitPrice: '' }],
                          }))
                        }
                        className="cursor-pointer text-xs font-bold text-ink underline"
                      >
                        + Add item
                      </button>
                    </div>
                    {poForm.items.map((item, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2">
                        <input
                          required
                          placeholder="Item name *"
                          value={item.productName}
                          onChange={(e) => {
                            const next = [...poForm.items];
                            next[idx] = { ...next[idx], productName: e.target.value };
                            setPoForm({ ...poForm, items: next });
                          }}
                          className="col-span-5 min-h-[40px] rounded-xl border border-border bg-surface px-3 text-xs text-ink focus:border-ink focus:outline-none"
                        />
                        <input
                          required
                          type="number"
                          min="0.01"
                          step="any"
                          placeholder="Qty *"
                          value={item.quantity}
                          onChange={(e) => {
                            const next = [...poForm.items];
                            next[idx] = { ...next[idx], quantity: e.target.value };
                            setPoForm({ ...poForm, items: next });
                          }}
                          className="col-span-3 min-h-[40px] rounded-xl border border-border bg-surface px-2.5 text-xs text-ink tabular-nums focus:border-ink focus:outline-none"
                        />
                        <input
                          required
                          type="number"
                          min="0"
                          step="any"
                          placeholder="Rate (₹) *"
                          value={item.unitPrice}
                          onChange={(e) => {
                            const next = [...poForm.items];
                            next[idx] = { ...next[idx], unitPrice: e.target.value };
                            setPoForm({ ...poForm, items: next });
                          }}
                          className="col-span-3 min-h-[40px] rounded-xl border border-border bg-surface px-2.5 text-xs text-ink tabular-nums focus:border-ink focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={poForm.items.length === 1}
                          onClick={() =>
                            setPoForm((prev) => ({
                              ...prev,
                              items: prev.items.filter((_, i) => i !== idx),
                            }))
                          }
                          className="col-span-1 flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-muted disabled:opacity-40"
                          aria-label="Remove PO item"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-muted">
                        Expected delivery (optional)
                      </label>
                      <input
                        type="date"
                        value={poForm.expectedDeliveryDate}
                        onChange={(e) =>
                          setPoForm({ ...poForm, expectedDeliveryDate: e.target.value })
                        }
                        className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-ink focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-muted">
                        Tax Rate (%)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        placeholder="0"
                        value={poForm.taxRatePercent}
                        onChange={(e) =>
                          setPoForm({ ...poForm, taxRatePercent: e.target.value })
                        }
                        className="min-h-[42px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink tabular-nums focus:border-ink focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm font-black text-ink tabular-nums">
                      {(() => {
                        const sub = poForm.items.reduce(
                          (sum, it) =>
                            sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
                          0
                        );
                        const rate = Math.max(0, Math.min(100, Number(poForm.taxRatePercent) || 0));
                        const tax = Math.round((Math.round(sub * 100) * rate) / 100) / 100;
                        return `Total: ${formatINR(sub + tax)}${rate > 0 ? ` (incl. ${rate}% tax)` : ''}`;
                      })()}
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
              <div className="rounded-2xl border border-border bg-card p-8 text-center">
                <p className="text-sm font-bold text-ink">No suppliers saved yet</p>
                <p className="mt-1 text-xs text-muted">
                  Add a supplier with dummy bank details and email to verify bills and send payment slips.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {supplierActionError && (
                  <div className="rounded-xl border border-gold-border bg-brand-yellow-soft px-3.5 py-2.5 text-xs font-bold text-ink">
                    {supplierActionError}
                  </div>
                )}
                {suppliers.map((sup) => (
                  <div
                    key={sup.id}
                    className="rounded-2xl border border-border bg-card p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-black text-ink">{sup.name}</p>
                          {sup.isActive === false && (
                            <Pill variant="muted" size="sm">Inactive</Pill>
                          )}
                        </div>
                        <p className="text-xs text-muted">
                          {[sup.email, sup.city].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {sup.isVerified ? (
                          <Pill variant="green" size="sm">
                            <ShieldCheck className="h-3 w-3" strokeWidth={2.3} />
                            Verified
                          </Pill>
                        ) : (
                          <Pill variant="red" size="sm">
                            <ShieldAlert className="h-3 w-3" strokeWidth={2.3} />
                            Unverified
                          </Pill>
                        )}
                        {onUpdateSupplier && (
                          <button
                            type="button"
                            onClick={() => {
                              setSupplierActionError('');
                              setConfirmDeleteId(null);
                              setEditingSupplier(sup);
                            }}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-ink hover:bg-brand-yellow hover:text-brand-black"
                            title="Edit supplier"
                            aria-label={`Edit ${sup.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                          </button>
                        )}
                        {onDeleteSupplier && (
                          <button
                            type="button"
                            onClick={() => {
                              setSupplierActionError('');
                              setConfirmDeleteId((prev) => (prev === sup.id ? null : sup.id));
                            }}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-muted hover:border-red-400 hover:bg-red-50 hover:text-red-700"
                            title="Delete supplier"
                            aria-label={`Delete ${sup.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                          </button>
                        )}
                      </div>
                    </div>

                    {confirmDeleteId === sup.id && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900">
                        <span className="font-bold">Delete {sup.name}?</span>
                        <div className="flex gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={deletingId === sup.id}
                            onClick={() => handleConfirmDeleteSupplier(sup.id)}
                          >
                            {deletingId === sup.id ? 'Deleting...' : 'Confirm Delete'}
                          </Button>
                        </div>
                      </div>
                    )}
                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-border bg-surface p-3 text-xs">
                      <div>
                        <span className="text-muted">Payee &amp; Bank</span>
                        <p className="font-bold text-ink">
                          {sup.accountHolderName || sup.name}
                        </p>
                        <p className="text-muted">
                          {sup.bankName || '—'} · {maskAccount(sup.accountNumber)}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted">IFSC / UPI</span>
                        <p className="font-bold text-ink">{sup.ifsc || '—'}</p>
                        <p className="truncate text-muted">
                          {sup.upiId || sup.gstin || '—'}
                        </p>
                      </div>
                    </div>

                    {sup.pendingBankEntry && onReviewBankChange && (
                      <div className="mt-3 rounded-xl border border-[#111111] bg-[#FFF4C2] p-3 text-xs">
                        <p className="font-bold text-[#111111]">
                          Pending bank verification: {sup.pendingBankEntry.bankName}{' '}
                          {maskAccount(sup.pendingBankEntry.accountNumber)} ({sup.pendingBankEntry.ifscCode})
                        </p>
                        <div className="mt-2 flex gap-2">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              onReviewBankChange(sup.id, sup.pendingBankEntry._id, 'verified')
                            }
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                            Verify Bank Details
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              onReviewBankChange(sup.id, sup.pendingBankEntry._id, 'rejected')
                            }
                          >
                            Reject
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : purchaseOrders.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center">
              <p className="text-sm font-bold text-ink">No purchase orders yet</p>
              <p className="mt-1 text-xs text-muted">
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
                    className="overflow-hidden rounded-2xl border border-border bg-card"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedPoId(expanded ? null : po.id)}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-ink">{po.poNumber}</span>
                          <Pill
                            variant={
                              po.orderStatus === 'completed'
                                ? 'green'
                                : po.orderStatus === 'cancelled'
                                ? 'red'
                                : po.orderStatus === 'partially_received'
                                ? 'blue'
                                : po.orderStatus === 'confirmed'
                                ? 'yellow'
                                : 'softYellow'
                            }
                            size="sm"
                          >
                            {(po.orderStatus || po.status || 'pending').replace(/_/g, ' ')}
                          </Pill>
                        </div>
                        <p className="mt-1 truncate text-xs font-bold text-muted">
                          {po.supplierName}
                        </p>
                        <p className="text-[11px] text-muted">
                          {formatShortDate(po.date || po.createdAt)} · {items.length} items
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-sm font-black text-ink tabular-nums">
                          {formatINR(po.totalAmount)}
                        </span>
                        {expanded ? (
                          <ChevronUp className="h-4 w-4 text-ink" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-ink" />
                        )}
                      </div>
                    </button>
                    {expanded && items.length > 0 && (
                      <div className="space-y-2 border-t border-border bg-surface px-4 py-3 text-xs">
                        {items.map((item, idx) => (
                          <div key={idx} className="flex justify-between gap-2">
                            <span className="text-ink">
                              {item.name} ({item.qty} × {formatINR(item.unitPrice)})
                            </span>
                            <span className="font-bold text-ink tabular-nums">
                              {formatINR(item.total)}
                            </span>
                          </div>
                        ))}
                        {Number(po.taxRatePercent) > 0 && (
                          <div className="flex justify-between gap-2 border-t border-border pt-2 text-muted">
                            <span>Tax ({po.taxRatePercent}%)</span>
                            <span className="font-bold text-ink tabular-nums">
                              {formatINR(po.taxAmount)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {editingSupplier && onUpdateSupplier && (
        <QuickAddSupplierModal
          isOpen={Boolean(editingSupplier)}
          supplier={editingSupplier}
          onClose={() => setEditingSupplier(null)}
          onSaveSupplier={(payload, supId) => onUpdateSupplier(supId, payload)}
        />
      )}
    </div>
  );
}
