import { useState } from 'react';
import { X, Building2 } from 'lucide-react';
import Button from './ui/Button';
import { maskAccount } from '../utils/format';

export default function QuickAddSupplierModal({
  isOpen,
  onClose,
  onSaveSupplier,
  onCreated,
  supplier = null,
  initialName = '',
  initialBankDetails = null,
}) {
  const isEditing = Boolean(supplier?.id);

  const [form, setForm] = useState(() => ({
    name: supplier?.name || initialName || '',
    email: supplier?.email || '',
    phone: supplier?.phone || '',
    city: supplier?.city || supplier?.address?.city || '',
    gstin: supplier?.gstin || '',
    isActive: supplier ? supplier.isActive !== false : true,
    updateBankDetails: !isEditing,
    accountHolderName:
      supplier?.accountHolderName ||
      initialBankDetails?.accountHolderName ||
      supplier?.name ||
      initialName ||
      '',
    bankName: supplier?.bankName || initialBankDetails?.bankName || '',
    accountNumber: isEditing ? '' : initialBankDetails?.accountNumber || '',
    ifscCode: supplier?.ifsc || initialBankDetails?.ifscCode || '',
    upiId: supplier?.upiId || initialBankDetails?.upiId || '',
    markVerified: true,
  }));
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.name.trim() || !form.email.trim()) {
      setFormError('Supplier name and billing email are required.');
      return;
    }

    if (form.updateBankDetails) {
      if (
        !form.accountHolderName.trim() ||
        !form.bankName.trim() ||
        !form.accountNumber.trim() ||
        !form.ifscCode.trim()
      ) {
        setFormError('Please fill all required supplier and payee bank fields.');
        return;
      }
    }

    setIsSaving(true);
    try {
      const payload = isEditing
        ? {
            name: form.name.trim(),
            email: form.email.trim().toLowerCase(),
            phone: form.phone.trim(),
            city: form.city.trim(),
            gstin: form.gstin.trim().toUpperCase(),
            isActive: Boolean(form.isActive),
            updateBankDetails: Boolean(form.updateBankDetails),
            markBankVerified: Boolean(form.markVerified),
            ...(form.updateBankDetails
              ? {
                  bankDetails: {
                    accountHolderName: form.accountHolderName.trim(),
                    bankName: form.bankName.trim(),
                    accountNumber: form.accountNumber.trim(),
                    ifscCode: form.ifscCode.trim().toUpperCase(),
                    upiId: form.upiId.trim() || null,
                  },
                }
              : {}),
          }
        : {
            name: form.name.trim(),
            email: form.email.trim().toLowerCase(),
            phone: form.phone.trim() || undefined,
            city: form.city.trim() || undefined,
            gstin: form.gstin.trim().toUpperCase() || undefined,
            accountHolderName: form.accountHolderName.trim(),
            bankName: form.bankName.trim(),
            accountNumber: form.accountNumber.trim(),
            ifscCode: form.ifscCode.trim().toUpperCase(),
            upiId: form.upiId.trim() || null,
            markVerified: Boolean(form.markVerified),
          };

      const saved = await onSaveSupplier(payload, supplier?.id);
      onCreated?.(saved);
      onClose?.();
    } catch (err) {
      setFormError(err?.message || 'Could not save supplier.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-black/45 p-4">
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface"
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? 'Edit Supplier' : 'Add New Supplier'}
      >
        <div className="flex items-center justify-between border-b border-border bg-card px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-yellow text-brand-black">
              <Building2 className="h-4 w-4" strokeWidth={2.2} />
            </span>
            <div>
              <h3 className="text-base font-black text-ink">
                {isEditing ? `Edit Supplier · ${supplier.name}` : 'Add Supplier on the Go'}
              </h3>
              <p className="text-xs text-muted">
                {isEditing
                  ? 'Update supplier profile, active status, or payee bank details.'
                  : 'Saved directly to your suppliers and selected for this invoice.'}
              </p>
            </div>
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

        <form onSubmit={handleSubmit} className="space-y-3 p-5">
          {formError && (
            <div className="rounded-xl border border-gold-border bg-brand-yellow-soft px-3.5 py-2.5 text-xs font-bold text-ink">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              Supplier Business Name *
            </label>
            <input
              required
              placeholder="e.g. Zylker Electronics Hub"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-muted">Billing Email *</label>
              <input
                required
                type="email"
                placeholder="billing@supplier.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-muted">10-Digit Phone</label>
              <input
                placeholder="9876543210"
                maxLength={10}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-muted">City</label>
              <input
                placeholder="City (optional)"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-muted">GSTIN</label>
              <input
                placeholder="GSTIN (optional)"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm uppercase text-ink focus:border-ink focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          {isEditing && (
            <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-bold text-ink">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="h-4 w-4 accent-[#111111]"
              />
              Supplier is active (uncheck to deactivate without deleting history)
            </label>
          )}

          <div className="border-t border-border pt-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black uppercase tracking-wider text-muted">
                Supplier Bank / Payee Details (Mock)
              </p>
              {isEditing && (
                <label className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-ink">
                  <input
                    type="checkbox"
                    checked={form.updateBankDetails}
                    onChange={(e) =>
                      setForm({ ...form, updateBankDetails: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#111111]"
                  />
                  Update bank details
                </label>
              )}
            </div>

            {isEditing && !form.updateBankDetails && (
              <div className="mt-2 rounded-xl border border-border bg-card p-3 text-xs text-muted">
                Current on file:{' '}
                <span className="font-bold text-ink">
                  {supplier.bankName || '—'} · {maskAccount(supplier.accountNumber)} ·{' '}
                  {supplier.ifsc || '—'}
                </span>
              </div>
            )}
          </div>

          {form.updateBankDetails && (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">
                  Account Holder / Beneficiary Name *
                </label>
                <input
                  required
                  placeholder="Beneficiary name"
                  value={form.accountHolderName}
                  onChange={(e) =>
                    setForm({ ...form, accountHolderName: e.target.value })
                  }
                  className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">Bank Name *</label>
                  <input
                    required
                    placeholder="e.g. HDFC Bank"
                    value={form.bankName}
                    onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    Account Number *
                  </label>
                  <input
                    required
                    placeholder={
                      isEditing ? 'Enter full account number' : 'Min 4 digits'
                    }
                    value={form.accountNumber}
                    onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">IFSC Code *</label>
                  <input
                    required
                    placeholder="e.g. HDFC0001234"
                    value={form.ifscCode}
                    onChange={(e) => setForm({ ...form, ifscCode: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm uppercase text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">UPI ID</label>
                  <input
                    placeholder="UPI ID (optional)"
                    value={form.upiId}
                    onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-bold text-ink">
                <input
                  type="checkbox"
                  checked={form.markVerified}
                  onChange={(e) => setForm({ ...form, markVerified: e.target.checked })}
                  className="h-4 w-4 accent-[#111111]"
                />
                {isEditing
                  ? 'Verify updated bank details immediately'
                  : 'Mark supplier & payee bank details as verified now'}
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving
                ? 'Saving...'
                : isEditing
                ? 'Save Changes'
                : 'Save & Select Supplier'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
