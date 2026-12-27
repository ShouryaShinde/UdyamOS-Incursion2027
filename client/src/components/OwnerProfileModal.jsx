import { useState } from 'react';
import { X, Building2, Landmark } from 'lucide-react';
import Button from './ui/Button';
import Input from './ui/Input';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';

function buildInitialState(user) {
  return {
    name: user?.name || '',
    shopname: user?.shopname || user?.businessName || '',
    phone: user?.phone || '',
    businessAddress: {
      street: user?.businessAddress?.street || '',
      city: user?.businessAddress?.city || '',
      state: user?.businessAddress?.state || '',
      pincode: user?.businessAddress?.pincode || '',
    },
    payerBankDetails: {
      accountHolderName: user?.payerBankDetails?.accountHolderName || '',
      bankName: user?.payerBankDetails?.bankName || '',
      accountNumber: user?.payerBankDetails?.accountNumber || '',
      ifscCode: user?.payerBankDetails?.ifscCode || '',
      upiId: user?.payerBankDetails?.upiId || '',
    },
  };
}

export default function OwnerProfileModal({ onClose }) {
  const { user, updateProfile } = useAuth();
  const { showToast, tr } = useAppData();

  const [form, setForm] = useState(() => buildInitialState(user));
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!form.name.trim() || !form.shopname.trim()) {
      setErrorMsg(tr('profile.errRequired'));
      return;
    }

    const cleanAddress = Object.fromEntries(
      Object.entries(form.businessAddress).map(([k, v]) => [k, v.trim()])
    );

    const cleanPayerBank = {
      accountHolderName: form.payerBankDetails.accountHolderName.trim() || null,
      bankName: form.payerBankDetails.bankName.trim() || null,
      accountNumber: form.payerBankDetails.accountNumber.trim() || null,
      ifscCode: form.payerBankDetails.ifscCode.trim().toUpperCase() || null,
      upiId: form.payerBankDetails.upiId.trim() || null,
    };

    setIsSaving(true);
    try {
      await updateProfile({
        name: form.name.trim(),
        shopname: form.shopname.trim(),
        phone: form.phone.trim() || null,
        businessAddress: cleanAddress,
        payerBankDetails: cleanPayerBank,
      });
      showToast(tr('profile.successToast'));
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || tr('profile.errUpdate'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-black/45 p-4">
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-surface"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-border bg-brand-yellow px-5 py-4 text-brand-black">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em]">
              {tr('profile.eyebrow')}
            </p>
            <h2 className="text-lg font-black text-brand-black">
              {tr('profile.title')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-emphasis text-white"
            aria-label={tr('common.close')}
          >
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          {errorMsg && (
            <div className="rounded-xl border border-ink bg-brand-yellow-soft px-4 py-3 text-sm font-bold text-ink">
              {errorMsg}
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-muted">
              <Building2 className="h-4 w-4 text-ink" />
              {tr('profile.ownerSection')}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                id="profile-name"
                label={tr('profile.ownerName')}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <Input
                id="profile-shopname"
                label={tr('profile.shopName')}
                value={form.shopname}
                onChange={(e) => setForm({ ...form, shopname: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                id="profile-phone"
                label={tr('profile.phone')}
                placeholder={tr('profile.phonePlaceholder')}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <Input
                id="profile-city"
                label={tr('profile.city')}
                value={form.businessAddress.city}
                onChange={(e) =>
                  setForm({
                    ...form,
                    businessAddress: { ...form.businessAddress, city: e.target.value },
                  })
                }
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                id="profile-street"
                label={tr('profile.street')}
                value={form.businessAddress.street}
                onChange={(e) =>
                  setForm({
                    ...form,
                    businessAddress: { ...form.businessAddress, street: e.target.value },
                  })
                }
              />
              <Input
                id="profile-state"
                label={tr('profile.state')}
                value={form.businessAddress.state}
                onChange={(e) =>
                  setForm({
                    ...form,
                    businessAddress: { ...form.businessAddress, state: e.target.value },
                  })
                }
              />
              <Input
                id="profile-pincode"
                label={tr('profile.pincode')}
                maxLength={6}
                value={form.businessAddress.pincode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    businessAddress: { ...form.businessAddress, pincode: e.target.value },
                  })
                }
              />
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-ink">
              <Landmark className="h-4 w-4" />
              {tr('profile.bankSection')}
            </div>
            <p className="text-xs text-muted">
              {tr('profile.bankNote')}
            </p>
            <Input
              id="profile-payer-holder"
              label={tr('profile.holderName')}
              placeholder={tr('profile.holderPlaceholder')}
              value={form.payerBankDetails.accountHolderName}
              onChange={(e) =>
                setForm({
                  ...form,
                  payerBankDetails: {
                    ...form.payerBankDetails,
                    accountHolderName: e.target.value,
                  },
                })
              }
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                id="profile-payer-bank"
                label={tr('profile.bankName')}
                placeholder={tr('profile.bankPlaceholder')}
                value={form.payerBankDetails.bankName}
                onChange={(e) =>
                  setForm({
                    ...form,
                    payerBankDetails: { ...form.payerBankDetails, bankName: e.target.value },
                  })
                }
              />
              <Input
                id="profile-payer-ifsc"
                label={tr('profile.ifscCode')}
                placeholder={tr('profile.ifscPlaceholder')}
                value={form.payerBankDetails.ifscCode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    payerBankDetails: { ...form.payerBankDetails, ifscCode: e.target.value },
                  })
                }
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                id="profile-payer-account"
                label={tr('profile.accountNumber')}
                placeholder={tr('profile.accountPlaceholder')}
                value={form.payerBankDetails.accountNumber}
                onChange={(e) =>
                  setForm({
                    ...form,
                    payerBankDetails: {
                      ...form.payerBankDetails,
                      accountNumber: e.target.value,
                    },
                  })
                }
              />
              <Input
                id="profile-payer-upi"
                label={tr('profile.upiId')}
                placeholder={tr('profile.upiPlaceholder')}
                value={form.payerBankDetails.upiId}
                onChange={(e) =>
                  setForm({
                    ...form,
                    payerBankDetails: { ...form.payerBankDetails, upiId: e.target.value },
                  })
                }
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose}>
              {tr('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" disabled={isSaving}>
              {isSaving ? tr('common.saving') : tr('profile.saveProfile')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
