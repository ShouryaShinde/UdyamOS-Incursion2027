import { useState } from 'react';
import { X, Building2 } from 'lucide-react';
import Button from './ui/Button';
import { maskAccount } from '../utils/format';
import { useAppData } from '../context/AppDataContext';

export default function QuickAddSupplierModal({
  isOpen,
  onClose,
  onSaveSupplier,
  onCreated,
  supplier = null,
  initialName = '',
  initialBankDetails = null,
}) {
  const { tr } = useAppData();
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
      setFormError(tr('quickSupplier.errRequired'));
      return;
    }

    if (form.updateBankDetails) {
      if (
        !form.accountHolderName.trim() ||
        !form.bankName.trim() ||
        !form.accountNumber.trim() ||
        !form.ifscCode.trim()
      ) {
        setFormError(tr('quickSupplier.errBankRequired'));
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
      setFormError(err?.message || tr('quickSupplier.errSave'));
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
        aria-label={
          isEditing
            ? tr('quickSupplier.editTitle', { name: supplier.name })
            : tr('quickSupplier.addTitle')
        }
      >
        <div className="flex items-center justify-between border-b border-border bg-card px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-yellow text-brand-black">
              <Building2 className="h-4 w-4" strokeWidth={2.2} />
            </span>
            <div>
              <h3 className="text-base font-black text-ink">
                {isEditing
                  ? tr('quickSupplier.editTitle', { name: supplier.name })
                  : tr('quickSupplier.addTitle')}
              </h3>
              <p className="text-xs text-muted">
                {isEditing ? tr('quickSupplier.editSub') : tr('quickSupplier.addSub')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-ink hover:bg-brand-yellow hover:text-brand-black"
            aria-label={tr('common.close')}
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
              {tr('quickSupplier.nameLabel')}
            </label>
            <input
              required
              placeholder={tr('quickSupplier.namePlaceholder')}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-muted">
                {tr('quickSupplier.emailLabel')}
              </label>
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
              <label className="mb-1 block text-xs font-bold text-muted">
                {tr('quickSupplier.phoneLabel')}
              </label>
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
              <label className="mb-1 block text-xs font-bold text-muted">
                {tr('quickSupplier.cityLabel')}
              </label>
              <input
                placeholder={tr('quickSupplier.cityPlaceholder')}
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-muted">
                {tr('quickSupplier.gstinLabel')}
              </label>
              <input
                placeholder={tr('quickSupplier.gstinPlaceholder')}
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
              {tr('quickSupplier.activeLabel')}
            </label>
          )}

          <div className="border-t border-border pt-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black uppercase tracking-wider text-muted">
                {tr('quickSupplier.bankSectionTitle')}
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
                  {tr('quickSupplier.updateBankLabel')}
                </label>
              )}
            </div>

            {isEditing && !form.updateBankDetails && (
              <div className="mt-2 rounded-xl border border-border bg-card p-3 text-xs text-muted">
                {tr('quickSupplier.currentOnFile')}{' '}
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
                  {tr('quickSupplier.holderLabel')}
                </label>
                <input
                  required
                  placeholder={tr('quickSupplier.holderPlaceholder')}
                  value={form.accountHolderName}
                  onChange={(e) =>
                    setForm({ ...form, accountHolderName: e.target.value })
                  }
                  className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    {tr('quickSupplier.bankLabel')}
                  </label>
                  <input
                    required
                    placeholder={tr('quickSupplier.bankPlaceholder')}
                    value={form.bankName}
                    onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    {tr('quickSupplier.accountLabel')}
                  </label>
                  <input
                    required
                    placeholder={
                      isEditing
                        ? tr('quickSupplier.accountPlaceholderEdit')
                        : tr('quickSupplier.accountPlaceholderNew')
                    }
                    value={form.accountNumber}
                    onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    {tr('quickSupplier.ifscLabel')}
                  </label>
                  <input
                    required
                    placeholder={tr('quickSupplier.ifscPlaceholder')}
                    value={form.ifscCode}
                    onChange={(e) => setForm({ ...form, ifscCode: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-card px-3 text-sm uppercase text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    {tr('quickSupplier.upiLabel')}
                  </label>
                  <input
                    placeholder={tr('quickSupplier.upiPlaceholder')}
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
                {isEditing ? tr('quickSupplier.verifyNowEdit') : tr('quickSupplier.verifyNowNew')}
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              {tr('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving
                ? tr('common.saving')
                : isEditing
                ? tr('quickSupplier.saveChanges')
                : tr('quickSupplier.saveSelect')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
