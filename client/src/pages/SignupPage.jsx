import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Pill from '../components/ui/Pill';
import { ShopkeeperHeroSvg } from '../components/ui/ShopIllustrations';
import { useAuth } from '../context/AuthContext';

export default function SignupPage() {
  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    shopname: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    businessAddress: {
      street: '',
      city: '',
      state: '',
      pincode: '',
    },
  });

  const [showAddress, setShowAddress] = useState(false);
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

  const validate = () => {
    const errors = {};
    if (!form.name.trim()) {
      errors.name = 'Please enter your name.';
    }
    if (!form.shopname.trim()) {
      errors.shopname = 'Please enter your shop or business name.';
    }
    const emailTrimmed = form.email.trim();
    if (!emailTrimmed) {
      errors.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      errors.email = 'Enter a valid email address.';
    }
    const phoneTrimmed = form.phone.trim();
    if (phoneTrimmed) {
      const digits = phoneTrimmed.replace(/[\s+-]/g, '');
      if (!/^(91)?[6-9]\d{9}$/.test(digits)) {
        errors.phone = 'Enter a valid 10-digit mobile number.';
      }
    }
    if (!form.password) {
      errors.password = 'Please create a password.';
    } else if (form.password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }
    if (!form.confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (form.confirmPassword !== form.password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    const pin = form.businessAddress.pincode.trim();
    if (pin && !/^\d{6}$/.test(pin)) {
      errors['businessAddress.pincode'] = 'Enter a valid 6-digit pincode.';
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

    setIsSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        shopname: form.shopname.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || undefined,
        password: form.password,
        ...(Object.keys(cleanAddress).length > 0 ? { businessAddress: cleanAddress } : {}),
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err?.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
        if (Object.keys(err.fieldErrors).some((k) => k.startsWith('businessAddress.'))) {
          setShowAddress(true);
        }
      } else {
        setFormError(err?.message || 'Something went wrong. Please try again.');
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
            <ThemeToggle />
          </div>
          <p className="mt-4 text-base text-muted sm:text-lg">
            AI that understands business owners.
          </p>

          <div className="mt-8 w-full max-w-md">
            <ShopkeeperHeroSvg className="h-auto w-full" />
          </div>

          <div className="mt-6 hidden max-w-md rounded-2xl bg-emphasis px-5 py-4 text-white lg:block">
            <p className="text-sm font-bold leading-snug">
              AI reads.{' '}
              <span className="text-brand-yellow">The backend decides.</span>{' '}
              You confirm.
            </p>
          </div>
        </div>

        <div className="mx-auto w-full max-w-md">
          <Card className="p-6 sm:p-8">
            <Pill>Create Account</Pill>
            <h1 className="mt-4 text-3xl font-black tracking-[-0.02em] text-ink">
              Start with UdyamOS
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              Set up your shop account in under a minute.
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
                label="Full name"
                placeholder="Enter your name"
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                error={fieldErrors.name}
              />

              <Input
                id="signup-shopname"
                type="text"
                autoComplete="organization"
                label="Shop / business name"
                placeholder="Enter your shop name"
                value={form.shopname}
                onChange={(e) => updateField('shopname', e.target.value)}
                error={fieldErrors.shopname}
              />

              <Input
                id="signup-email"
                type="email"
                autoComplete="email"
                label="Email address"
                placeholder="Enter your email address"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                error={fieldErrors.email}
              />

              <Input
                id="signup-phone"
                type="tel"
                autoComplete="tel"
                label="Mobile number (optional)"
                placeholder="10-digit mobile number"
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                error={fieldErrors.phone}
              />

              <Input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                label="Password"
                placeholder="At least 8 characters"
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
                error={fieldErrors.password}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-card hover:text-ink"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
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
                label="Confirm password"
                placeholder="Re-enter your password"
                value={form.confirmPassword}
                onChange={(e) => updateField('confirmPassword', e.target.value)}
                error={fieldErrors.confirmPassword}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-card hover:text-ink"
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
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
                  <span>Business address (optional)</span>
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
                      label="Street"
                      placeholder="Street or market road"
                      value={form.businessAddress.street}
                      onChange={(e) => updateAddress('street', e.target.value)}
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        id="signup-city"
                        type="text"
                        label="City"
                        placeholder="City"
                        value={form.businessAddress.city}
                        onChange={(e) => updateAddress('city', e.target.value)}
                      />
                      <Input
                        id="signup-state"
                        type="text"
                        label="State"
                        placeholder="State"
                        value={form.businessAddress.state}
                        onChange={(e) => updateAddress('state', e.target.value)}
                      />
                    </div>
                    <Input
                      id="signup-pincode"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      label="Pincode"
                      placeholder="6-digit pincode"
                      value={form.businessAddress.pincode}
                      onChange={(e) => updateAddress('pincode', e.target.value)}
                      error={fieldErrors['businessAddress.pincode']}
                    />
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
                  {isSubmitting ? 'Creating account...' : 'Create account'}
                  <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                </Button>
              </div>
            </form>

            <p className="mt-6 text-center text-sm text-muted">
              Already have an account?{' '}
              <Link
                to="/login"
                className="font-bold text-ink underline decoration-brand-yellow decoration-2 underline-offset-4 hover:opacity-80"
              >
                Login
              </Link>
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
