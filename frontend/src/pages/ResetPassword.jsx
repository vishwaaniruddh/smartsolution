import React, { useState, useEffect, useId, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Lock,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  KeyRound,
  Loader2,
} from 'lucide-react';
import { apiBaseUrl } from '../utils/env.js';
import { useI18n } from '../i18n/I18nContext';
import AuthSplitShell from '../components/auth/AuthSplitShell';
import { Button, Input } from '../components/ui';

const ResetPassword = () => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') || '';
  const token = searchParams.get('token') || '';

  const uid = useId();
  const passId = `${uid}-new-pass`;
  const rulesId = `${uid}-pass-rules`;
  const passErrId = `${uid}-pass-err`;
  const confirmId = `${uid}-confirm-pass`;
  const confirmErrId = `${uid}-confirm-err`;

  const passRef = useRef(null);
  const confirmRef = useRef(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [invalidMap, setInvalidMap] = useState({ password: false, confirm: false });

  useEffect(() => {
    if (!email || !token) {
      setError(t('Invalid or missing password reset link.'));
    }
  }, [email, token, t]);

  const hasMinLen = password.length >= 6;
  const passwordsMatch = Boolean(confirmPassword) && password === confirmPassword;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email || !token) {
      setError(t('Invalid or missing password reset link.'));
      return;
    }

    if (!hasMinLen) {
      setInvalidMap((p) => ({ ...p, password: true }));
      passRef.current?.classList.add('user-invalid-fallback');
      passRef.current?.focus();
      setError(t('Password must be at least 6 characters.'));
      return;
    }

    if (!passwordsMatch) {
      setInvalidMap((p) => ({ ...p, confirm: true }));
      confirmRef.current?.classList.add('user-invalid-fallback');
      confirmRef.current?.focus();
      setError(t('Passwords do not match.'));
      return;
    }

    setError('');
    setLoading(true);

    fetch(`${apiBaseUrl}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'verify_and_reset',
        email,
        token,
        new_password: password,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setSuccess(data.message || t('Password updated successfully. You can now sign in.'));
        } else {
          setError(data.error || t('Failed to reset password.'));
        }
      })
      .catch((err) => {
        console.error('Reset error:', err);
        setError(t('Unable to connect to the server.'));
      })
      .finally(() => setLoading(false));
  };

  return (
    <AuthSplitShell>
      <section
        aria-label={t('Reset Password')}
        className="bg-white border border-neutral-200/90 rounded-2xl shadow-[0_14px_40px_-14px_rgba(15,23,42,0.12)] overflow-hidden"
      >
        <div className="h-1 w-full bg-gradient-to-r from-neutral-900 via-blue-600 to-emerald-500" />
        <div className="p-7 sm:p-8">
          <div className="mb-6">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-neutral-100 border border-neutral-200 text-[11px] font-semibold text-neutral-700 mb-3">
              <KeyRound className="h-3 w-3 text-blue-600" />
              <span>{t('Credential Recovery')}</span>
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-neutral-900">
              {t('Reset Password')}
            </h2>
            <p className="mt-1.5 text-xs text-neutral-500">
              {t('Create a new password for your account')}
              {email ? ` (${email})` : ''}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-xs text-red-800 flex items-start gap-2.5"
            >
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
              <span className="font-medium leading-relaxed">{error}</span>
            </div>
          )}

          {success ? (
            <div className="space-y-4">
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-3 text-xs text-emerald-800 flex items-start gap-2.5"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="font-medium leading-relaxed">{success}</span>
              </div>
              <Button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full min-h-[48px] text-sm font-semibold bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl shadow-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{t('Go to Login')}</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} method="POST" noValidate className="space-y-4">
              <div className="auth-field">
                <label
                  htmlFor={passId}
                  className="block text-xs font-semibold text-neutral-800 mb-1"
                >
                  {t('New Password')} <span aria-hidden="true" className="text-red-500">*</span>
                </label>

                {/* Complexity requirements above the input so keyboards/autofill never obscure them */}
                <ul
                  id={rulesId}
                  className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium"
                >
                  <li className={hasMinLen ? 'text-emerald-600' : 'text-neutral-500'}>
                    • {t('At least 6 characters')}
                  </li>
                  <li className={passwordsMatch ? 'text-emerald-600' : 'text-neutral-500'}>
                    • {t('Confirmation matches')}
                  </li>
                </ul>

                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
                  <Input
                    ref={passRef}
                    id={passId}
                    name="new_password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="new-password"
                    enterKeyHint="next"
                    minLength={6}
                    required
                    disabled={!email || !token}
                    placeholder="••••••••"
                    value={password}
                    aria-invalid={invalidMap.password ? 'true' : 'false'}
                    aria-describedby={invalidMap.password ? `${rulesId} ${passErrId}` : rulesId}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setInvalidMap((p) => ({ ...p, password: false }));
                      e.target.classList.remove('user-invalid-fallback');
                    }}
                    className="auth-input pl-10 pr-11 min-h-[46px] bg-white border-neutral-300 rounded-xl font-mono"
                  />
                  <button
                    type="button"
                    aria-pressed={showPass}
                    aria-label={showPass ? t('Hide password') : t('Show password')}
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-900 p-2 rounded-lg cursor-pointer"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div id={passErrId} className="auth-field-error">
                  <span role="img" aria-label={t('Error')}>!</span>
                  <span>{t('Password must be at least 6 characters.')}</span>
                </div>
              </div>

              <div className="auth-field">
                <label
                  htmlFor={confirmId}
                  className="block text-xs font-semibold text-neutral-800 mb-1.5"
                >
                  {t('Confirm New Password')} <span aria-hidden="true" className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
                  <Input
                    ref={confirmRef}
                    id={confirmId}
                    name="confirm_password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    enterKeyHint="done"
                    required
                    disabled={!email || !token}
                    placeholder="••••••••"
                    value={confirmPassword}
                    aria-invalid={invalidMap.confirm ? 'true' : 'false'}
                    aria-describedby={invalidMap.confirm ? confirmErrId : undefined}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setInvalidMap((p) => ({ ...p, confirm: false }));
                      e.target.classList.remove('user-invalid-fallback');
                    }}
                    className="auth-input pl-10 pr-11 min-h-[46px] bg-white border-neutral-300 rounded-xl font-mono"
                  />
                  <button
                    type="button"
                    aria-pressed={showConfirm}
                    aria-label={showConfirm ? t('Hide password') : t('Show password')}
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-900 p-2 rounded-lg cursor-pointer"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div id={confirmErrId} className="auth-field-error">
                  <span role="img" aria-label={t('Error')}>!</span>
                  <span>{t('Passwords do not match.')}</span>
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] text-sm font-semibold bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{t('Resetting...')}</span>
                  </>
                ) : (
                  <span>{t('Reset Password')}</span>
                )}
              </Button>

              <button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full text-xs font-semibold text-neutral-600 hover:text-neutral-900 flex items-center justify-center gap-1.5 pt-1 py-2 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{t('Back to Login')}</span>
              </button>
            </form>
          )}
        </div>
      </section>
    </AuthSplitShell>
  );
};

export default ResetPassword;
