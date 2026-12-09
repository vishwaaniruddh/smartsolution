import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Rect, Path, Circle } from 'react-native-svg';
import {
  ShieldCheck,
  Eye,
  EyeOff,
  Mail,
  Lock,
  ArrowLeft,
  RefreshCw,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { useI18n } from '../../src/i18n/I18nContext';
import { LanguageSwitcher } from '../../src/components/ui/LanguageSwitcher';
import { apiFetch } from '../../src/api/client';
import { getStorageItem, setStorageItem, removeStorageItem } from '../../src/utils/storage';
import { Card, Button, FieldInput, Badge } from '../../src/components/ui/Primitives';
import { notify } from '../../src/utils/feedback';

const REMEMBER_EMAIL_KEY = 'crm_remember_email';

function BrandEmblem({ size = 56 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" fill="none">
      <Rect width={1024} height={1024} rx={224} fill="#FAF7F0" />
      <Rect x={224} y={224} width={272} height={576} fill="#18181B" />
      <Path d="M520 224 A288 288 0 0 1 808 512 H520 Z" fill="#DC2626" />
      <Circle cx={664} cy={656} r={144} fill="#1D4ED8" />
    </Svg>
  );
}

type AuthStep = 'login' | 'otp' | 'forgot';

export default function LoginScreen() {
  const router = useRouter();
  const { login, user } = useAuth();
  const { colors } = useTheme();
  const { t } = useI18n();

  const passwordInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const otpInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const [step, setStep] = useState<AuthStep>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberEmail, setRememberEmail] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Forgot Password
  const [forgotEmail, setForgotEmail] = useState('');

  // 2FA OTP State
  const [tempToken, setTempToken] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpMessage, setOtpMessage] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (user) {
      router.replace('/');
    }
  }, [user, router]);

  useEffect(() => {
    getStorageItem(REMEMBER_EMAIL_KEY).then((saved) => {
      if (saved) {
        setEmail(saved);
        setRememberEmail(true);
      }
    });
  }, []);

  useEffect(() => {
    if (step !== 'otp' || resendTimer <= 0) return;
    const id = setInterval(() => {
      setResendTimer((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [step, resendTimer]);

  useEffect(() => {
    if (step === 'otp') {
      setTimeout(() => otpInputRef.current?.focus(), 120);
    }
  }, [step]);

  const handleLogin = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError(t('Please enter both email and password.'));
      return;
    }
    setError('');
    setInfoMsg('');
    setLoading(true);

    try {
      if (rememberEmail) {
        await setStorageItem(REMEMBER_EMAIL_KEY, cleanEmail);
      } else {
        await removeStorageItem(REMEMBER_EMAIL_KEY);
      }

      const res = await apiFetch('/auth', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, password }),
      });

      if (res.success && res.requires_2fa) {
        setTempToken(res.temp_token);
        setMaskedEmail(res.email_masked || cleanEmail);
        setOtpMessage(res.message || t('Enter the 6-digit verification code sent to your email.'));
        setOtpCode(res.dev_otp_hint || '');
        setResendTimer(60);
        setStep('otp');
      } else if (res.success && res.token) {
        await login(res.token, res.session_id || null);
        router.replace('/');
      } else {
        setError(t(res.error || 'Invalid credentials.'));
      }
    } catch (err: any) {
      setError(err?.message || t('Unable to connect to the server. Please check your internet connection.'));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async () => {
    const clean = forgotEmail.trim();
    if (!clean) {
      setError(t('Please enter your email address.'));
      return;
    }
    setError('');
    setInfoMsg('');
    setLoading(true);

    try {
      const res = await apiFetch('/reset-password', {
        method: 'POST',
        body: JSON.stringify({ action: 'request_reset', email: clean }),
      });
      if (res.success) {
        setInfoMsg(res.message || t('Password reset link sent to your email.'));
      } else {
        setError(res.error || t('Failed to request password reset.'));
      }
    } catch (err: any) {
      setError(err?.message || t('Unable to connect to the server.'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleaned = otpCode.replace(/[^0-9]/g, '').trim();
    if (cleaned.length < 6) {
      setError(t('Please enter the 6-digit OTP code.'));
      return;
    }
    setError('');
    setLoading(true);

    try {
      const res = await apiFetch('/auth', {
        method: 'POST',
        body: JSON.stringify({
          action: 'verify_otp',
          temp_token: tempToken,
          otp_code: cleaned,
        }),
      });

      if (res.success && res.token) {
        await login(res.token, res.session_id || null);
        router.replace('/');
      } else {
        setError(res.error || t('Invalid or expired OTP.'));
      }
    } catch (err: any) {
      setError(err?.message || t('Verification failed.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendTimer > 0 || resending) return;
    setResending(true);
    setError('');
    try {
      const res = await apiFetch('/auth', {
        method: 'POST',
        body: JSON.stringify({
          action: 'resend_otp',
          temp_token: tempToken,
        }),
      });
      if (res.success) {
        setResendTimer(60);
        notify('OTP Sent', res.message || 'A new verification code was sent to your email.');
      } else {
        setError(res.error || t('Could not resend OTP.'));
      }
    } catch {
      setError(t('Failed to resend OTP.'));
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            paddingHorizontal: 20,
            paddingVertical: 16,
            gap: 16,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Security Pill + Language Switcher */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 999,
                backgroundColor: colors.cardMuted,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <ShieldCheck size={13} color={colors.success} />
              <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}>
                {t('Enterprise Access')}
              </Text>
            </View>
            <LanguageSwitcher variant="pill" />
          </View>

          {/* Compact Executive Brand Hero */}
          <View style={{ alignItems: 'center', gap: 10, paddingTop: 4 }}>
            <BrandEmblem size={60} />
            <View style={{ alignItems: 'center', gap: 4 }}>
              <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: -0.6 }}>
                {t('Dhurandhar ERP')}
              </Text>
              <Text style={{ fontSize: 12.5, color: colors.textMuted, textAlign: 'center', maxWidth: 300 }}>
                {t('Unified Mobile Suite • CRM, HRMS, Inventory & Accounting')}
              </Text>
            </View>

            {/* Subtle Suite Module Chips */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
              {['CRM', 'HRMS', 'Inventory', 'Live GPS'].map((mod) => (
                <View
                  key={mod}
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 6,
                    backgroundColor: colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '600', color: colors.textSubtle }}>
                    {t(mod)}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Main Authentication Card */}
          <Card style={{ gap: 14, padding: 18 }}>
            {/* Card Step Header */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {step === 'otp' ? (
                  <ShieldCheck size={17} color={colors.success} />
                ) : step === 'forgot' ? (
                  <KeyRound size={17} color={colors.info} />
                ) : (
                  <Lock size={16} color={colors.accent} />
                )}
                <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
                  {step === 'otp'
                    ? t('2-Step Email Verification')
                    : step === 'forgot'
                    ? t('Reset Workspace Access')
                    : t('Sign In')}
                </Text>
              </View>
              <Badge label={step === 'otp' ? 'Step 2 of 2' : 'Multi-Tenant'} tone={step === 'otp' ? 'success' : 'info'} />
            </View>

            {error ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  padding: 10,
                  borderRadius: 10,
                  backgroundColor: colors.dangerBg,
                  borderWidth: 1,
                  borderColor: colors.dangerBorder,
                }}
              >
                <AlertCircle size={15} color={colors.danger} />
                <Text style={{ flex: 1, fontSize: 12, color: colors.danger, fontWeight: '600' }}>
                  {error}
                </Text>
              </View>
            ) : null}

            {infoMsg ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  padding: 10,
                  borderRadius: 10,
                  backgroundColor: colors.successBg,
                  borderWidth: 1,
                  borderColor: colors.successBorder,
                }}
              >
                <CheckCircle2 size={15} color={colors.success} />
                <Text style={{ flex: 1, fontSize: 12, color: colors.success, fontWeight: '600' }}>
                  {infoMsg}
                </Text>
              </View>
            ) : null}

            {step === 'login' ? (
              <>
                <FieldInput
                  label="Email Address"
                  value={email}
                  onChangeText={(txt) => {
                    setEmail(txt);
                    if (error) setError('');
                  }}
                  placeholder="name@company.com"
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  keyboardType="email-address"
                  returnKeyType="next"
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
                  rightSlot={<Mail size={16} color={colors.textSubtle} />}
                />

                <View style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>
                      {t('Password')}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setForgotEmail(email.trim());
                        setError('');
                        setInfoMsg('');
                        setStep('forgot');
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>
                        {t('Forgot Password?')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <FieldInput
                    ref={passwordInputRef}
                    value={password}
                    onChangeText={(txt) => {
                      setPassword(txt);
                      if (error) setError('');
                    }}
                    placeholder="Enter your password"
                    secureTextEntry={!showPassword}
                    autoComplete="password"
                    textContentType="password"
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
                    rightSlot={
                      <TouchableOpacity
                        onPress={() => setShowPassword((v) => !v)}
                        accessibilityLabel={showPassword ? t('Hide password') : t('Show password')}
                      >
                        {showPassword ? (
                          <EyeOff size={18} color={colors.textSubtle} />
                        ) : (
                          <Eye size={18} color={colors.textSubtle} />
                        )}
                      </TouchableOpacity>
                    }
                  />
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 12.5, color: colors.textMuted, fontWeight: '500' }}>
                    {t('Remember my work email')}
                  </Text>
                  <Switch value={rememberEmail} onValueChange={setRememberEmail} />
                </View>

                <Button
                  title="Sign In"
                  onPress={handleLogin}
                  loading={loading}
                  icon={<ArrowRight size={16} color={colors.primaryText} />}
                />
              </>
            ) : step === 'forgot' ? (
              <>
                <Text style={{ fontSize: 12, color: colors.textMuted, lineHeight: 18 }}>
                  {t('Enter your registered email and we will send a secure reset link.')}
                </Text>

                <FieldInput
                  label="Email Address"
                  value={forgotEmail}
                  onChangeText={(txt) => {
                    setForgotEmail(txt);
                    if (error) setError('');
                  }}
                  placeholder="name@company.com"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  keyboardType="email-address"
                  returnKeyType="done"
                  onSubmitEditing={handleForgotSubmit}
                  rightSlot={<Mail size={16} color={colors.textSubtle} />}
                />

                <Button
                  title="Send Reset Link"
                  onPress={handleForgotSubmit}
                  loading={loading}
                  icon={<KeyRound size={15} color={colors.primaryText} />}
                />

                <Button
                  title="Back to Sign In"
                  variant="outline"
                  onPress={() => {
                    setError('');
                    setInfoMsg('');
                    setStep('login');
                  }}
                  icon={<ArrowLeft size={14} color={colors.text} />}
                />
              </>
            ) : (
              <>
                <View
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    backgroundColor: colors.cardMuted,
                    borderWidth: 1,
                    borderColor: colors.border,
                    gap: 2,
                  }}
                >
                  <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>
                    {t('Verification sent to')}
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                    {maskedEmail || email}
                  </Text>
                  <Text style={{ fontSize: 11.5, color: colors.textSubtle, marginTop: 2 }}>
                    {otpMessage}
                  </Text>
                </View>

                <FieldInput
                  ref={otpInputRef}
                  label="6-Digit Verification Code"
                  value={otpCode}
                  onChangeText={(txt) => {
                    setOtpCode(txt.replace(/[^0-9]/g, '').slice(0, 6));
                    if (error) setError('');
                  }}
                  placeholder="••••••"
                  keyboardType="number-pad"
                  autoComplete="sms-otp"
                  textContentType="oneTimeCode"
                  returnKeyType="done"
                  onSubmitEditing={handleVerifyOtp}
                  maxLength={6}
                  style={{ letterSpacing: 8, fontWeight: '800', fontSize: 20, textAlign: 'center' }}
                />

                <Button
                  title="Verify & Continue"
                  onPress={handleVerifyOtp}
                  loading={loading}
                  icon={<CheckCircle2 size={16} color={colors.primaryText} />}
                />

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    title="Back"
                    variant="outline"
                    style={{ flex: 1 }}
                    onPress={() => {
                      setStep('login');
                      setOtpCode('');
                      setError('');
                    }}
                    icon={<ArrowLeft size={14} color={colors.text} />}
                  />
                  <Button
                    title={
                      resending
                        ? t('Sending...')
                        : resendTimer > 0
                        ? `${t('Resend')} (${resendTimer}s)`
                        : t('Resend OTP')
                    }
                    variant="outline"
                    style={{ flex: 1.3 }}
                    onPress={handleResendOtp}
                    disabled={resending || resendTimer > 0}
                    icon={<RefreshCw size={14} color={colors.text} />}
                  />
                </View>
              </>
            )}
          </Card>

          <Text style={{ fontSize: 11, color: colors.textSubtle, textAlign: 'center', marginTop: 4 }}>
            {t('Powered by SAR Cryptographic Engine')}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
