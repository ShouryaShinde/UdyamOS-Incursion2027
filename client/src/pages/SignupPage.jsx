import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import LanguageSwitcher from '../components/LanguageSwitcher';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Pill from '../components/ui/Pill';
import { ShopkeeperHeroSvg } from '../components/ui/ShopIllustrations';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import { updateBudget } from '../services/api';

export default function SignupPage() {
  const { isAuthenticated, register } = useAuth();
  const { tr } = useAppData();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    shopname: '',
    email: '',
    phone: '',
    weeklyBudget: '',
    password: '',
    confirmPassword: '',
    businessAddress: {
      street: '',
      city: '',
      state: '',
      pincode: '',
    },
    payerBankDetails: {
      accountHolderName: '',
      bankName: '',
      accountNumber: '',
      ifscCode: '',
      upiId: '',
    },
  });

  const [showAddress, setShowAddress] = useState(false);
  const [showPayerBank, setShowPayerBank] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
    if (formError) setFormError('');
  };

  const updateAddress = (key, value) => {
    setForm((prev) => ({
      ...prev,
      businessAddress: { ...prev.businessAddress, [key]: value },
    }));
    const errKey = `businessAddress.${key}`;
    if (fieldErrors[errKey]) {
      setFieldErrors((prev) => ({ ...prev, [errKey]: '' }));
    }
  };

  const updatePayerBank = (key, value) => {
    setForm((prev) => ({
      ...prev,
      payerBankDetails: { ...prev.payerBankDetails, [key]: value },
    }));
  };

  const validate = () => {
    const errors = {};
    if (!form.name.trim()) {
      errors.name = tr('signup.errName');
    }
    if (!form.shopname.trim()) {
      errors.shopname = tr('signup.errShopname');
    }
    const emailTrimmed = form.email.trim();
    if (!emailTrimmed) {
      errors.email = tr('signup.errEmptyEmail');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      errors.email = tr('signup.errInvalidEmail');
    }
    const phoneTrimmed = form.phone.trim();
    if (phoneTrimmed) {
      const digits = phoneTrimmed.replace(/[\s+-]/g, '');
      if (!/^(91)?[6-9]\d{9}$/.test(digits)) {
        errors.phone = tr('signup.errInvalidPhone');
      }
    }
    if (!form.password) {
      errors.password = tr('signup.errEmptyPassword');
    } else if (form.password.length < 8) {
      errors.password = tr('signup.errShortPassword');
    }
    if (!form.confirmPassword) {
      errors.confirmPassword = tr('signup.errEmptyConfirm');
    } else if (form.confirmPassword !== form.password) {
      errors.confirmPassword = tr('signup.errPasswordMismatch');
    }
    const pin = form.businessAddress.pincode.trim();
    if (pin && !/^\d{6}$/.test(pin)) {
      errors['businessAddress.pincode'] = tr('signup.errInvalidPincode');
    }
    const budgetVal = form.weeklyBudget.trim();
    if (budgetVal && (!Number.isFinite(Number(budgetVal)) || Number(budgetVal) <= 0)) {
      errors.weeklyBudget = tr('signup.errInvalidBudget');
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError('');
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const cleanAddress = Object.fromEntries(
      Object.entries(form.businessAddress)
        .map(([k, v]) => [k, v.trim()])
        .filter(([, v]) => v.length > 0)
    );
    const cleanPayerBank = Object.fromEntries(
      Object.entries(form.payerBankDetails)
        .map(([k, v]) => [k, k === 'ifscCode' ? v.trim().toUpperCase() : v.trim()])
        .filter(([, v]) => v.length > 0)
    );

    setIsSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        shopname: form.shopname.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || undefined,
        password: form.password,
        ...(Object.keys(cleanAddress).length > 0 ? { businessAddress: cleanAddress } : {}),
        ...(Object.keys(cleanPayerBank).length > 0 ? { payerBankDetails: cleanPayerBank } : {}),
      });
      if (form.weeklyBudget.trim()) {
        try {
          await updateBudget(Number(form.weeklyBudget));
        } catch {
          // Budget can also be configured later on the Invoices page
        }
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err?.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
        if (Object.keys(err.fieldErrors).some((k) => k.startsWith('businessAddress.'))) {
          setShowAddress(true);
        }
      } else {
        setFormError(err?.message || tr('common.genericError'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-2 lg:gap-14 lg:px-8">
        <div className="flex flex-col items-start">
          <div className="flex w-full items-start justify-between gap-3 lg:max-w-md">
            <Logo showTagline />
            <div className="flex items-center gap-2">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </div>
          <p className="mt-4 text-base text-muted sm:text-lg">
            {tr('brand.heroSub')}
          </p>

          <div className="mt-8 w-full max-w-md">
            <ShopkeeperHeroSvg className="h-auto w-full" />
          </div>

          <div className="mt-6 hidden max-w-md rounded-2xl bg-emphasis px-5 py-4 text-white lg:block">
            <p className="text-sm font-bold leading-snug">
              {tr('brand.pillLinePre')}{' '}
              <span className="text-brand-yellow">{tr('brand.pillLineHighlight')}</span>{' '}
              {tr('brand.pillLinePost')}
            </p>
          </div>
        </div>

        <div className="mx-auto w-full max-w-md">
          <Card className="p-6 sm:p-8">
            <Pill>{tr('signup.pill')}</Pill>
            <h1 className="mt-4 text-3xl font-black tracking-[-0.02em] text-ink">
              {tr('signup.title')}
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              {tr('signup.subtitle')}
            </p>

            {formError && (
              <div
                className="mt-5 rounded-xl border border-ink bg-brand-yellow-soft px-4 py-3 text-sm font-bold text-ink"
                role="alert"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              <Input
                id="signup-name"
                type="text"
                autoComplete="name"
                label={tr('signup.fullName')}
                placeholder={tr('signup.namePlaceholder')}
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                error={fieldErrors.name}
              />

              <Input
                id="signup-shopname"
                type="text"
                autoComplete="organization"
                label={tr('signup.shopName')}
                placeholder={tr('signup.shopPlaceholder')}
                value={form.shopname}
                onChange={(e) => updateField('shopname', e.target.value)}
                error={fieldErrors.shopname}
              />

              <Input
                id="signup-email"
                type="email"
                autoComplete="email"
                label={tr('signup.email')}
                placeholder={tr('signup.emailPlaceholder')}
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                error={fieldErrors.email}
              />

              <Input
                id="signup-phone"
                type="tel"
                autoComplete="tel"
                label={tr('signup.phone')}
                placeholder={tr('signup.phonePlaceholder')}
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                error={fieldErrors.phone}
              />

              <Input
                id="signup-weekly-budget"
                type="number"
                min="1"
                step="100"
                label={tr('signup.weeklyBudget')}
                placeholder={tr('signup.budgetPlaceholder')}
                value={form.weeklyBudget}
                onChange={(e) => updateField('weeklyBudget', e.target.value)}
                error={fieldErrors.weeklyBudget}
              />

              <Input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                label={tr('signup.password')}
                placeholder={tr('signup.passwordPlaceholder')}
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
                error={fieldErrors.password}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-card hover:text-ink"
                    aria-label={showPassword ? tr('signup.hidePassword') : tr('signup.showPassword')}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={2} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={2} />
                    )}
                  </button>
                }
              />

              <Input
                id="signup-confirm-password"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                label={tr('signup.confirmPassword')}
                placeholder={tr('signup.confirmPlaceholder')}
                value={form.confirmPassword}
                onChange={(e) => updateField('confirmPassword', e.target.value)}
                error={fieldErrors.confirmPassword}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-card hover:text-ink"
                    aria-label={showConfirm ? tr('signup.hideConfirm') : tr('signup.showConfirm')}
                  >
                    {showConfirm ? (
                      <EyeOff className="h-4 w-4" strokeWidth={2} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={2} />
                    )}
                  </button>
                }
              />

              <div className="rounded-xl border border-border bg-surface">
                <button
                  type="button"
                  onClick={() => setShowAddress((prev) => !prev)}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-between px-3.5 text-sm font-bold text-ink"
                >
                  <span>{tr('signup.addressToggle')}</span>
                  {showAddress ? (
                    <ChevronUp className="h-4 w-4 text-muted" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted" />
                  )}
                </button>
                {showAddress && (
                  <div className="space-y-3 border-t border-border p-3.5">
                    <Input
                      id="signup-street"
                      type="text"
                      label={tr('signup.street')}
                      placeholder={tr('signup.streetPlaceholder')}
                      value={form.businessAddress.street}
                      onChange={(e) => updateAddress('street', e.target.value)}
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        id="signup-city"
                        type="text"
                        label={tr('signup.city')}
                        placeholder={tr('signup.cityPlaceholder')}
                        value={form.businessAddress.city}
                        onChange={(e) => updateAddress('city', e.target.value)}
                      />
                      <Input
                        id="signup-state"
                        type="text"
                        label={tr('signup.state')}
                        placeholder={tr('signup.statePlaceholder')}
                        value={form.businessAddress.state}
                        onChange={(e) => updateAddress('state', e.target.value)}
                      />
                    </div>
                    <Input
                      id="signup-pincode"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      label={tr('signup.pincode')}
                      placeholder={tr('signup.pincodePlaceholder')}
                      value={form.businessAddress.pincode}
                      onChange={(e) => updateAddress('pincode', e.target.value)}
                      error={fieldErrors['businessAddress.pincode']}
                    />
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-border bg-surface">
                <button
                  type="button"
                  onClick={() => setShowPayerBank((prev) => !prev)}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-between px-3.5 text-sm font-bold text-ink"
                >
                  <span>{tr('signup.payerBankToggle')}</span>
                  {showPayerBank ? (
                    <ChevronUp className="h-4 w-4 text-muted" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted" />
                  )}
                </button>
                {showPayerBank && (
                  <div className="space-y-3 border-t border-border p-3.5">
                    <p className="text-xs text-muted">
                      {tr('signup.payerBankNote')}
                    </p>
                    <Input
                      id="signup-payer-holder"
                      type="text"
                      label={tr('signup.holderName')}
                      placeholder={tr('signup.holderPlaceholder')}
                      value={form.payerBankDetails.accountHolderName}
                      onChange={(e) => updatePayerBank('accountHolderName', e.target.value)}
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        id="signup-payer-bank"
                        type="text"
                        label={tr('signup.bankName')}
                        placeholder={tr('signup.bankPlaceholder')}
                        value={form.payerBankDetails.bankName}
                        onChange={(e) => updatePayerBank('bankName', e.target.value)}
                      />
                      <Input
                        id="signup-payer-ifsc"
                        type="text"
                        label={tr('signup.ifscCode')}
                        placeholder={tr('signup.ifscPlaceholder')}
                        value={form.payerBankDetails.ifscCode}
                        onChange={(e) => updatePayerBank('ifscCode', e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        id="signup-payer-account"
                        type="text"
                        label={tr('signup.accountNumber')}
                        placeholder={tr('signup.accountPlaceholder')}
                        value={form.payerBankDetails.accountNumber}
                        onChange={(e) => updatePayerBank('accountNumber', e.target.value)}
                      />
                      <Input
                        id="signup-payer-upi"
                        type="text"
                        label={tr('signup.upiId')}
                        placeholder={tr('signup.upiPlaceholder')}
                        value={form.payerBankDetails.upiId}
                        onChange={(e) => updatePayerBank('upiId', e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? tr('signup.submitting') : tr('signup.submit')}
                  <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                </Button>
              </div>
            </form>

            <p className="mt-6 text-center text-sm text-muted">
              {tr('signup.alreadyHave')}{' '}
              <Link
                to="/login"
                className="font-bold text-ink underline decoration-brand-yellow decoration-2 underline-offset-4 hover:opacity-80"
              >
                {tr('signup.loginLink')}
              </Link>
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
