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
  const { showToast } = useAppData();

  const [form, setForm] = useState(() => buildInitialState(user));
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!form.name.trim() || !form.shopname.trim()) {
      setErrorMsg('Owner name and shop name are required.');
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
      showToast('Shop profile and bank details updated.');
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/45 p-4">
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E4E4DF] bg-white"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-[#E4E4DF] bg-[#FFC914] px-5 py-4 text-[#111111]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em]">
              Shop Owner Profile
            </p>
            <h2 className="text-lg font-black text-[#111111]">
              Business &amp; Payer Bank Details
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-[#111111] text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          {errorMsg && (
            <div className="rounded-xl border border-[#111111] bg-[#FFF4C2] px-4 py-3 text-sm font-bold text-[#111111]">
              {errorMsg}
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#666666]">
              <Building2 className="h-4 w-4 text-[#111111]" />
              Shop Owner Details
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                id="profile-name"
                label="Owner name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <Input
                id="profile-shopname"
                label="Shop / business name *"
                value={form.shopname}
                onChange={(e) => setForm({ ...form, shopname: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                id="profile-phone"
                label="Mobile number"
                placeholder="10-digit mobile"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <Input
                id="profile-city"
                label="City"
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
                label="Street"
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
                label="State"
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
                label="Pincode"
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

          <div className="space-y-3 rounded-2xl border border-[#E4E4DF] bg-[#F5F6F1] p-4">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#111111]">
              <Landmark className="h-4 w-4" />
              Shop Owner Bank Details (Demo Payment Slip Sender)
            </div>
            <p className="text-xs text-[#666666]">
              Stored in MongoDB and shown as the sender account on generated payment slips. Actual payouts are initiated via your RazorpayX Test Mode account.
            </p>
            <Input
              id="profile-payer-holder"
              label="Account holder name"
              placeholder="e.g. Aarav Sharma / Sharma Kirana"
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
                label="Bank name"
                placeholder="e.g. Mock Business Bank"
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
                label="IFSC code"
                placeholder="MOCK0009999"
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
                label="Account number (enter new to change)"
                placeholder="Dummy account number"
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
                label="UPI ID (optional)"
                placeholder="shop@mockupi"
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
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save profile'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
