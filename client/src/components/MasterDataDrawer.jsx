import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Plus,
  Building2,
  FileSpreadsheet,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { formatINR, formatShortDate, maskAccount } from '../utils/format';

export default function MasterDataDrawer({
  isOpen,
  activeTab,
  onTabChange,
  onClose,
  t,
  suppliers,
  purchaseOrders,
  onAddSupplier,
  onAddPo,
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedPoId, setExpandedPoId] = useState(null);

  const [supForm, setSupForm] = useState({
    name: '',
    category: 'General Grocery',
    city: 'Pune, MH',
    gstin: '',
    bankName: 'HDFC Bank',
    accountNumber: '',
    ifsc: '',
    phone: '',
  });

  const [poForm, setPoForm] = useState({
    poNumber: 'PO-2026-448',
    supplierId: suppliers[0]?.id || '',
    itemName: '',
    qty: '10',
    unitPrice: '500',
  });

  const handleTabSwitch = (nextTab) => {
    setShowAddForm(false);
    onTabChange(nextTab);
  };

  const handleSubmitSupplier = (e) => {
    e.preventDefault();
    if (!supForm.name.trim() || !supForm.accountNumber.trim() || !supForm.ifsc.trim()) return;
    onAddSupplier({
      ...supForm,
      name: supForm.name.trim(),
      gstin: supForm.gstin.trim() || '27AABCU9603R1ZM',
      ifsc: supForm.ifsc.trim().toUpperCase(),
      accountNumber: supForm.accountNumber.trim(),
      phone: supForm.phone.trim() || '+91 98000 00000',
    });
    setSupForm({
      name: '',
      category: 'General Grocery',
      city: 'Pune, MH',
      gstin: '',
      bankName: 'HDFC Bank',
      accountNumber: '',
      ifsc: '',
      phone: '',
    });
    setShowAddForm(false);
  };

  const handleSubmitPo = (e) => {
    e.preventDefault();
    const qty = Number(poForm.qty) || 0;
    const unitPrice = Number(poForm.unitPrice) || 0;
    const total = qty * unitPrice;
    const supplier = suppliers.find((s) => s.id === poForm.supplierId) || suppliers[0];
    if (!poForm.itemName.trim() || total <= 0 || !supplier) return;

    onAddPo({
      poNumber: poForm.poNumber.trim() || `PO-2026-${Math.floor(450 + Math.random() * 99)}`,
      supplierId: supplier.id,
      supplierName: supplier.name,
      totalAmount: total,
      items: [{ name: poForm.itemName.trim(), qty, unitPrice, total }],
    });

    setPoForm({
      poNumber: `PO-2026-${Math.floor(460 + Math.random() * 90)}`,
      supplierId: suppliers[0]?.id || '',
      itemName: '',
      qty: '10',
      unitPrice: '500',
    });
    setShowAddForm(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0F172A]/35 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#E5E7EB] bg-[#FAF9F6] shadow-2xl"
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-white px-5 py-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#0F172A]">
                  {activeTab === 'suppliers' ? t.drawer.suppliersTitle : t.drawer.posTitle}
                </h2>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  {activeTab === 'suppliers'
                    ? `${suppliers.length} verified records`
                    : `${purchaseOrders.length} total purchase orders`}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#E5E7EB] text-[#475569] hover:bg-[#F3F4F6] hover:text-[#0F172A]"
                aria-label={t.modal.close}
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] bg-white px-5 py-2.5">
              <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] p-0.5">
                <button
                  type="button"
                  onClick={() => handleTabSwitch('suppliers')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === 'suppliers'
                      ? 'bg-[#111827] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {t.nav.suppliers}
                </button>
                <button
                  type="button"
                  onClick={() => handleTabSwitch('pos')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === 'pos'
                      ? 'bg-[#111827] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {t.nav.pos}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#059669] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#047857]"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                {activeTab === 'suppliers' ? t.drawer.addSupplier : t.drawer.addPo}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <AnimatePresence>
                {showAddForm && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="mb-5 rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-sm"
                  >
                    {activeTab === 'suppliers' ? (
                      <form onSubmit={handleSubmitSupplier} className="space-y-3">
                        <p className="font-display text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                          {t.drawer.addSupplier}
                        </p>
                        <input
                          required
                          placeholder="Supplier Business Name"
                          value={supForm.name}
                          onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
                          className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 text-xs focus:border-[#111827] focus:bg-white focus:outline-none"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            placeholder="Category"
                            value={supForm.category}
                            onChange={(e) => setSupForm({ ...supForm, category: e.target.value })}
                            className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 text-xs focus:border-[#111827] focus:bg-white focus:outline-none"
                          />
                          <input
                            placeholder="City"
                            value={supForm.city}
                            onChange={(e) => setSupForm({ ...supForm, city: e.target.value })}
                            className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 text-xs focus:border-[#111827] focus:bg-white focus:outline-none"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            placeholder="GSTIN (optional)"
                            value={supForm.gstin}
                            onChange={(e) => setSupForm({ ...supForm, gstin: e.target.value })}
                            className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 font-mono text-xs focus:border-[#111827] focus:bg-white focus:outline-none"
                          />
                          <input
                            placeholder="Bank Name"
                            value={supForm.bankName}
                            onChange={(e) => setSupForm({ ...supForm, bankName: e.target.value })}
                            className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 text-xs focus:border-[#111827] focus:bg-white focus:outline-none"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            required
                            placeholder="Account Number"
                            value={supForm.accountNumber}
                            onChange={(e) =>
                              setSupForm({ ...supForm, accountNumber: e.target.value })
                            }
                            className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 font-mono text-xs focus:border-[#111827] focus:bg-white focus:outline-none"
                          />
                          <input
                            required
                            placeholder="IFSC Code"
                            value={supForm.ifsc}
                            onChange={(e) => setSupForm({ ...supForm, ifsc: e.target.value })}
                            className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 font-mono text-xs uppercase focus:border-[#111827] focus:bg-white focus:outline-none"
                          />
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setShowAddForm(false)}
                            className="cursor-pointer rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-semibold text-[#475569]"
                          >
                            {t.drawer.cancelBtn}
                          </button>
                          <button
                            type="submit"
                            className="cursor-pointer rounded-lg bg-[#111827] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1F2937]"
                          >
                            {t.drawer.saveBtn}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <form onSubmit={handleSubmitPo} className="space-y-3">
                        <p className="font-display text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                          {t.drawer.addPo}
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            required
                            placeholder="PO Number"
                            value={poForm.poNumber}
                            onChange={(e) => setPoForm({ ...poForm, poNumber: e.target.value })}
                            className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 font-mono text-xs focus:border-[#111827] focus:bg-white focus:outline-none"
                          />
                          <select
                            value={poForm.supplierId}
                            onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}
                            className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-2.5 py-2 text-xs focus:border-[#111827] focus:bg-white focus:outline-none"
                          >
                            {suppliers.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <input
                          required
                          placeholder="Line Item Description (e.g. Basmati Rice 25kg)"
                          value={poForm.itemName}
                          onChange={(e) => setPoForm({ ...poForm, itemName: e.target.value })}
                          className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 text-xs focus:border-[#111827] focus:bg-white focus:outline-none"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            required
                            type="number"
                            min="1"
                            placeholder="Quantity"
                            value={poForm.qty}
                            onChange={(e) => setPoForm({ ...poForm, qty: e.target.value })}
                            className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 font-mono text-xs tabular-nums focus:border-[#111827] focus:bg-white focus:outline-none"
                          />
                          <input
                            required
                            type="number"
                            min="1"
                            placeholder="Unit Price (₹)"
                            value={poForm.unitPrice}
                            onChange={(e) => setPoForm({ ...poForm, unitPrice: e.target.value })}
                            className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2 font-mono text-xs tabular-nums focus:border-[#111827] focus:bg-white focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="font-mono text-xs font-bold text-[#0F172A] tabular-nums">
                            Total: {formatINR((Number(poForm.qty) || 0) * (Number(poForm.unitPrice) || 0))}
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setShowAddForm(false)}
                              className="cursor-pointer rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-semibold text-[#475569]"
                            >
                              {t.drawer.cancelBtn}
                            </button>
                            <button
                              type="submit"
                              className="cursor-pointer rounded-lg bg-[#111827] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1F2937]"
                            >
                              {t.drawer.saveBtn}
                            </button>
                          </div>
                        </div>
                      </form>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {activeTab === 'suppliers' ? (
                <div className="space-y-3">
                  {suppliers.map((sup) => (
                    <div
                      key={sup.id}
                      className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-[#0F172A]">{sup.name}</h3>
                          <p className="mt-0.5 text-[11px] text-[#64748B]">
                            {sup.category} · {sup.city}
                          </p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#059669]">
                          <ShieldCheck className="h-3 w-3" strokeWidth={2} />
                          {t.drawer.verifiedBadge}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] p-2.5 text-[11px]">
                        <div>
                          <span className="text-[10px] text-[#64748B]">Bank & A/C</span>
                          <p className="font-semibold text-[#0F172A]">{sup.bankName}</p>
                          <p className="font-mono text-[#334155]">
                            {maskAccount(sup.accountNumber)}
                          </p>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#64748B]">IFSC & GSTIN</span>
                          <p className="font-mono font-semibold text-[#0F172A]">{sup.ifsc}</p>
                          <p className="truncate font-mono text-[10px] text-[#64748B]">
                            {sup.gstin}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {purchaseOrders.map((po) => {
                    const expanded = expandedPoId === po.id;
                    return (
                      <div
                        key={po.id}
                        className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedPoId(expanded ? null : po.id)}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left hover:bg-[#FAF9F6]/60"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#0F172A]">
                                {po.poNumber}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-bold ${
                                  po.status === 'OPEN'
                                    ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                                    : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]'
                                }`}
                              >
                                {po.status === 'OPEN'
                                  ? t.drawer.openBadge
                                  : t.drawer.matchedBadge}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-xs font-medium text-[#334155]">
                              {po.supplierName}
                            </p>
                            <p className="mt-0.5 text-[10.5px] text-[#64748B]">
                              {formatShortDate(po.date)} · {po.items.length} {t.drawer.itemsLabel}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                              {formatINR(po.totalAmount)}
                            </span>
                            {expanded ? (
                              <ChevronUp className="h-4 w-4 text-[#64748B]" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-[#64748B]" />
                            )}
                          </div>
                        </button>

                        {expanded && (
                          <div className="border-t border-[#E5E7EB] bg-[#FAF9F6] px-4 py-3">
                            <div className="space-y-1.5">
                              {po.items.map((item, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between text-xs"
                                >
                                  <span className="text-[#334155]">
                                    {item.name}{' '}
                                    <span className="font-mono text-[10.5px] text-[#64748B]">
                                      ({item.qty} × {formatINR(item.unitPrice)})
                                    </span>
                                  </span>
                                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                                    {formatINR(item.total)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
