
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';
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

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { tr } = useAppData();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/';

  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const validate = () => {
    const errors = {};
    const trimmed = emailOrPhone.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    const digitsOnly = trimmed.replace(/[\s+-]/g, '');
    const isMobile = /^(91)?[6-9]\d{9}$/.test(digitsOnly);

    if (!trimmed) {
      errors.email = tr('login.errEmptyEmail');
    } else if (!isEmail && !isMobile) {
      errors.email = tr('login.errInvalidEmail');
    }

    if (!password) {
      errors.password = tr('login.errEmptyPassword');
    }

    return { errors, isEmail, trimmed };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError('');
    const { errors, isEmail, trimmed } = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      await login(
        isEmail
          ? { email: trimmed.toLowerCase(), password }
          : { phone: trimmed, password }
      );
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err?.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors({
          email: err.fieldErrors.email || err.fieldErrors.phone || '',
          password: err.fieldErrors.password || '',
        });
      }
      if (err?.status === 401) {
        setFormError(tr('login.errWrongCredentials'));
      } else if (!err?.fieldErrors || Object.keys(err.fieldErrors).length === 0) {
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
            <Pill>{tr('login.pill')}</Pill>
            <h1 className="mt-4 text-3xl font-black tracking-[-0.02em] text-ink">
              {tr('login.title')}
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              {tr('login.subtitle')}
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
                id="login-email"
                type="text"
                autoComplete="username"
                label={tr('login.emailOrMobile')}
                placeholder={tr('login.emailPlaceholder')}
                value={emailOrPhone}
                onChange={(e) => {
                  setEmailOrPhone(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: '' }));
                  }
                  if (formError) setFormError('');
                }}
                error={fieldErrors.email}
              />

              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                label={tr('login.password')}
                placeholder={tr('login.passwordPlaceholder')}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: '' }));
                  }
                  if (formError) setFormError('');
                }}
                error={fieldErrors.password}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-card hover:text-ink"
                    aria-label={showPassword ? tr('login.hidePassword') : tr('login.showPassword')}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={2} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={2} />
                    )}
                  </button>
                }
              />

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? tr('login.submitting') : tr('login.submit')}
                  <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                </Button>
              </div>
            </form>

            <p className="mt-6 text-center text-sm text-muted">
              {tr('login.newHere')}{' '}
              <Link
                to="/signup"
                className="font-bold text-ink underline decoration-brand-yellow decoration-2 underline-offset-4 hover:opacity-80"
              >
                {tr('login.createAccount')}
              </Link>
            </p>
          </Card>

          <p className="mt-4 text-center text-xs text-muted">
            {tr('login.footer')}
          </p>
        </div>
      </div>
    </div>
  );
}
