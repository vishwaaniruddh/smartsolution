import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Switch,
  TouchableOpacity,
  Image,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import {
  User,
  Key,
  ShieldCheck,
  Activity,
  Monitor,
  Moon,
  Save,
  Lock,
  LogOut,
  RefreshCw,
  Globe,
  Clock,
  Image as ImageIcon,
  MapPin,
  Download,
} from 'lucide-react-native';
import { apiFetch, getDefaultApiBaseUrl } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { useI18n } from '../../../src/i18n/I18nContext';
import { useLocationTracking } from '../../../src/context/LocationTrackingContext';
import { useAppUpdate } from '../../../src/context/AppUpdateContext';
import { getStorageItem, setStorageItem } from '../../../src/utils/storage';
import { Card, Button, Badge, FieldInput } from '../../../src/components/ui/Primitives';
import { LanguageSwitcher } from '../../../src/components/ui/LanguageSwitcher';
import { confirmAction, notify } from '../../../src/utils/feedback';

type SettingsTab = 'profile' | 'security' | 'activity' | 'branding';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, fetchUser } = useAuth();
  const { colors, mode, setMode } = useTheme();
  const { t: tr } = useI18n();
  const {
    servicesEnabled,
    fgPermission,
    bgPermission,
    config: locConfig,
    lastSyncAt,
    offlineQueueCount,
    capturing,
    syncing,
    captureNow,
    syncNow,
  } = useLocationTracking();
  const {
    installedVersionCode,
    installedVersionName,
    canSelfUpdate,
    latestRelease,
    updateAvailable,
    checking: checkingUpdate,
    lastCheckedAt,
    checkForUpdates,
    openUpdateModal,
  } = useAppUpdate();

  const role = user?.role || '';
  const isSuperadmin = role === 'Superadmin';
  const isAdmin = ['Admin', 'Manager', 'Superadmin'].includes(role);

  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  // 1. Profile State
  const [profile, setProfile] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    contact: user?.contact || '',
    gender: user?.gender || 'Other',
    address: user?.address || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // 2. Password & Security Policies State
  const [pwForm, setPwForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [savingPw, setSavingPw] = useState(false);

  const [enforce2fa, setEnforce2fa] = useState(false);
  const [newDeviceAlert, setNewDeviceAlert] = useState(true);
  const [singleSession, setSingleSession] = useState(true);
  const [maxFailedAttempts, setMaxFailedAttempts] = useState('5');
  const [lockoutMins, setLockoutMins] = useState('15');
  const [savingSec, setSavingSec] = useState(false);

  // 3. Login Activity State
  const [activities, setActivities] = useState<any[]>([]);
  const [currentSession, setCurrentSession] = useState<any>(null);
  const [totalActive, setTotalActive] = useState(1);
  const [loadingActivity, setLoadingActivity] = useState(false);

  // 4. Site Branding State
  const [branding, setBranding] = useState({
    software_name: '',
    title: '',
    description: '',
  });
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [pickedAsset, setPickedAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [savingBranding, setSavingBranding] = useState(false);

  useEffect(() => {
    if (user) {
      setProfile({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
        contact: user.contact || '',
        gender: user.gender || 'Other',
        address: user.address || '',
      });
    }
  }, [user]);

  useEffect(() => {
    if (isAdmin) {
      apiFetch('/security-policies')
        .then((res) => {
          if (res.success && res.data) {
            setEnforce2fa(Boolean(res.data.enforce_2fa));
            setNewDeviceAlert(Boolean(res.data.new_device_alert));
            setSingleSession(Boolean(res.data.single_session_only));
            setMaxFailedAttempts(String(res.data.max_failed_attempts ?? 5));
            setLockoutMins(String(res.data.lockout_duration_mins ?? 15));
          }
        })
        .catch(() => {});
    }
  }, [isAdmin]);

  const loadActivities = useCallback(async () => {
    setLoadingActivity(true);
    try {
      const sid = (await getStorageItem('crm_session_id')) || '';
      const res = await apiFetch(`/login-activity?session_id=${encodeURIComponent(sid)}`);
      if (res.success) {
        setActivities(Array.isArray(res.activities) ? res.activities : []);
        setCurrentSession(res.current_session || null);
        setTotalActive(Number(res.total_active ?? 1));
        if (res.current_session_id && !sid) {
          await setStorageItem('crm_session_id', String(res.current_session_id));
        }
      }
    } catch {
      // ignore
    } finally {
      setLoadingActivity(false);
    }
  }, []);

  const loadBranding = useCallback(async () => {
    try {
      const type = isSuperadmin ? 'superadmin' : 'tenant';
      const res = await apiFetch(`/settings?type=${type}`);
      if (res.success && res.data) {
        setBranding({
          software_name: res.data.software_name || '',
          title: res.data.title || '',
          description: res.data.description || '',
        });
        if (res.data.logo_url) {
          const cleanPath = String(res.data.logo_url).replace(/^\/?api\//, '');
          setLogoPreview(`${getDefaultApiBaseUrl()}/${cleanPath}`);
        }
      }
    } catch {
      // ignore
    }
  }, [isSuperadmin]);

  useEffect(() => {
    if (activeTab === 'activity') loadActivities();
    if (activeTab === 'branding' && isAdmin) loadBranding();
  }, [activeTab, isAdmin, loadActivities, loadBranding]);

  const handleSaveProfile = async () => {
    if (!profile.first_name.trim() || !profile.last_name.trim() || !profile.email.trim()) {
      notify(tr("Validation"), tr("First Name, Last Name, and Email are required."));
      return;
    }
    setSavingProfile(true);
    try {
      const res = await apiFetch('/users', {
        method: 'PUT',
        body: JSON.stringify({
          id: user?.id,
          ...profile,
        }),
      });
      if (res.success) {
        notify(tr("Saved"), tr("Profile details updated successfully."));
        await fetchUser();
      } else {
        notify(tr("Error"), res.error || 'Failed to update profile.');
      }
    } catch {
      notify(tr("Error"), tr("Network error saving profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async () => {
    if (pwForm.new_password !== pwForm.confirm_password) {
      notify(tr("Validation"), tr("New password and confirm password do not match."));
      return;
    }
    if (pwForm.new_password.length < 6) {
      notify(tr("Validation"), tr("Password must be at least 6 characters."));
      return;
    }
    setSavingPw(true);
    try {
      const res = await apiFetch('/change-password', {
        method: 'POST',
        body: JSON.stringify({
          user_id: user?.id,
          current_password: pwForm.current_password,
          new_password: pwForm.new_password,
        }),
      });
      if (res.success) {
        notify(tr("Updated"), tr("Password changed successfully."));
        setPwForm({ current_password: '', new_password: '', confirm_password: '' });
      } else {
        notify(tr("Error"), res.error || 'Failed to update password.');
      }
    } catch {
      notify(tr("Error"), tr("Network error updating password."));
    } finally {
      setSavingPw(false);
    }
  };

  const handleSaveSecurity = async () => {
    setSavingSec(true);
    try {
      const res = await apiFetch('/security-policies', {
        method: 'POST',
        body: JSON.stringify({
          enforce_2fa: enforce2fa,
          new_device_alert: newDeviceAlert,
          single_session_only: singleSession,
          max_failed_attempts: Math.min(15, Math.max(3, parseInt(maxFailedAttempts, 10) || 5)),
          lockout_duration_mins: Math.min(120, Math.max(5, parseInt(lockoutMins, 10) || 15)),
        }),
      });
      if (res.success) {
        notify(tr("Saved"), res.message || 'Login security policies saved.');
      } else {
        notify(tr("Error"), res.error || 'Could not update policies.');
      }
    } catch {
      notify(tr("Error"), tr("Network error."));
    } finally {
      setSavingSec(false);
    }
  };

  const handleRevokeSession = async (act: any) => {
    if (act.is_current) {
      notify(tr("Active Session"), tr("Use Log Out in the menu to end your current session."));
      return;
    }
    const ok = await confirmAction(tr("Revoke Session"), `Sign out ${act.browser} on ${act.os}?`, 'Sign Out', true);
    if (!ok) return;
    try {
      const res = await apiFetch('/login-activity', {
        method: 'POST',
        body: JSON.stringify({
          action: 'revoke',
          activity_id: act.id,
          session_id: act.session_id,
        }),
      });
      if (res.success) {
        notify(tr("Signed Out"), res.message || 'Device session signed out.');
        loadActivities();
      } else {
        notify(tr("Error"), res.error || 'Failed to revoke session.');
      }
    } catch {
      notify(tr("Error"), tr("Network error."));
    }
  };

  const handleRevokeAllOthers = async () => {
    const ok = await confirmAction(
      tr("Log Out Other Sessions"),
      tr("Immediately revoke all active logins except this device?"),
      'Revoke Others',
      true
    );
    if (!ok) return;
    try {
      const sid = (await getStorageItem('crm_session_id')) || '';
      const res = await apiFetch('/login-activity', {
        method: 'POST',
        body: JSON.stringify({ action: 'revoke_all_others', current_session_id: sid }),
      });
      if (res.success) {
        notify(tr("Signed Out"), res.message || 'All other sessions signed out.');
        loadActivities();
      } else {
        notify(tr("Error"), res.error || 'Failed to sign out other sessions.');
      }
    } catch {
      notify(tr("Error"), tr("Network error."));
    }
  };

  const handlePickLogo = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        notify(tr("Permission Required"), tr("Allow photo library access to choose a logo."));
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
      });
      if (!result.canceled && result.assets?.[0]) {
        setPickedAsset(result.assets[0]);
        setLogoPreview(result.assets[0].uri);
      }
    } catch {
      notify(tr("Error"), tr("Could not open image picker."));
    }
  };

  const handleSaveBranding = async () => {
    setSavingBranding(true);
    try {
      const type = isSuperadmin ? 'superadmin' : 'tenant';
      const fd = new FormData();
      fd.append('type', type);
      fd.append('software_name', branding.software_name);
      fd.append('title', branding.title);
      fd.append('description', branding.description);

      if (pickedAsset) {
        const filename = pickedAsset.fileName || `logo_${Date.now()}.png`;
        if (Platform.OS === 'web' && (pickedAsset as any).file) {
          fd.append('logo', (pickedAsset as any).file);
        } else if (Platform.OS === 'web') {
          const blob = await fetch(pickedAsset.uri).then((r) => r.blob());
          fd.append('logo', blob, filename);
        } else {
          fd.append('logo', {
            uri: pickedAsset.uri,
            name: filename,
            type: pickedAsset.mimeType || 'image/png',
          } as any);
        }
      }

      const res = await apiFetch('/settings', {
        method: 'POST',
        body: fd,
        skipJsonContentType: true,
      });
      if (res.success) {
        notify(tr("Saved"), res.message || 'Branding settings updated.');
        setPickedAsset(null);
      } else {
        notify(tr("Error"), res.error || 'Failed to save branding.');
      }
    } catch {
      notify(tr("Error"), tr("Network error saving branding."));
    } finally {
      setSavingBranding(false);
    }
  };

  const tabs: { key: SettingsTab; label: string; icon: any }[] = [
    { key: 'profile', label: 'Profile', icon: User },
    { key: 'security', label: 'Security & 2FA', icon: Key },
    { key: 'activity', label: 'Activity', icon: Activity },
  ];
  if (isAdmin) {
    tabs.push({ key: 'branding', label: 'Branding', icon: Monitor });
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
    >
      {/* Account Context Pill */}
      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
            {user?.first_name} {user?.last_name}
          </Text>
          <Badge label={role || 'User'} tone="info" />
        </View>
        <Text style={{ fontSize: 12, color: colors.textMuted }}>{user?.email}</Text>
        <Text style={{ fontSize: 11, color: colors.textSubtle }}>
          {tr('Workspace')}: {user?.tenant_name || tr('System / Superadmin')}
        </Text>
      </Card>

      {/* Settings Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {tabs.map((t) => {
          const IconComp = t.icon;
          const active = activeTab === t.key;
          return (
            <Button
              key={t.key}
              title={t.label}
              variant={active ? 'primary' : 'outline'}
              style={{ height: 36, paddingHorizontal: 12 }}
              icon={<IconComp size={14} color={active ? colors.primaryText : colors.text} />}
              onPress={() => setActiveTab(t.key)}
            />
          );
        })}
      </ScrollView>

      {/* TAB 1: PROFILE & APPEARANCE */}
      {activeTab === 'profile' ? (
        <View style={{ gap: 14 }}>
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Moon size={16} color={colors.text} />
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{tr('Appearance')}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['system', 'light', 'dark'] as const).map((m) => (
                <Button
                  key={m}
                  title={m === 'system' ? 'System' : m === 'light' ? 'Light' : 'Dark'}
                  variant={mode === m ? 'primary' : 'outline'}
                  onPress={() => setMode(m)}
                  style={{ flex: 1, height: 36 }}
                />
              ))}
            </View>
          </Card>

          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Globe size={16} color={colors.accent} />
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{tr('Language & Region')}</Text>
            </View>
            <LanguageSwitcher variant="card" />
          </Card>

          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <MapPin size={16} color={colors.success} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{tr('GPS Location Tracking')}</Text>
              </View>
              <Badge label={servicesEnabled && fgPermission === 'granted' ? 'Active' : 'Action Required'} tone={servicesEnabled && fgPermission === 'granted' ? 'success' : 'danger'} />
            </View>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {tr('Interval')}: {locConfig.tracking_interval_seconds >= 60 ? `${Math.round(locConfig.tracking_interval_seconds / 60)} min` : `${locConfig.tracking_interval_seconds} sec`} • {tr('Background')}: {bgPermission === 'granted' ? tr('Always') : tr(bgPermission)}
            </Text>
            {lastSyncAt ? (
              <Text style={{ fontSize: 11, color: colors.textSubtle }}>{tr('Last Synced')}: {lastSyncAt}</Text>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ fontSize: 11.5, color: offlineQueueCount > 0 ? colors.warning : colors.textSubtle, fontWeight: '600', flex: 1 }}>
                {offlineQueueCount > 0
                  ? `${tr('App DB Queue')}: ${offlineQueueCount} ${tr('pending offline fixes')}`
                  : tr('App DB Queue: All synced')}
              </Text>
              {offlineQueueCount > 0 ? (
                <Button title={tr('Sync Pending')} variant="outline" loading={syncing} style={{ height: 30, paddingHorizontal: 10 }} onPress={syncNow} />
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button title="Capture Now" variant="outline" loading={capturing} style={{ flex: 1, height: 36 }} onPress={() => captureNow('manual')} />
              <Button title="Open Live Map" style={{ flex: 1, height: 36 }} onPress={() => router.push('/(app)/shared/tracking-map' as any)} />
            </View>
          </Card>

          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Download size={16} color={colors.accent} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{tr('App Version & Updates')}</Text>
              </View>
              <Badge
                label={updateAvailable && latestRelease ? `Update v${latestRelease.version_name}` : `v${installedVersionName}`}
                tone={updateAvailable ? 'warning' : 'success'}
              />
            </View>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {tr('Installed Build')}: v{installedVersionName} (#{installedVersionCode})
              {lastCheckedAt ? ` • ${tr('Checked')}: ${lastCheckedAt}` : ''}
            </Text>
            <Button
              title={updateAvailable && canSelfUpdate ? tr('Install Available Update') : tr('Check for Updates')}
              variant={updateAvailable && canSelfUpdate ? 'primary' : 'outline'}
              loading={checkingUpdate}
              style={{ height: 36 }}
              onPress={openUpdateModal}
            />
          </Card>

          <Card style={{ gap: 12 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{tr('Profile Information')}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <FieldInput
                  label={tr("First Name *")}
                  value={profile.first_name}
                  onChangeText={(v) => setProfile((p) => ({ ...p, first_name: v }))}
                />
              </View>
              <View style={{ flex: 1 }}>
                <FieldInput
                  label={tr("Last Name *")}
                  value={profile.last_name}
                  onChangeText={(v) => setProfile((p) => ({ ...p, last_name: v }))}
                />
              </View>
            </View>
            <FieldInput
              label={tr("Email Address *")}
              value={profile.email}
              onChangeText={(v) => setProfile((p) => ({ ...p, email: v }))}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <FieldInput
              label={tr("Contact Number")}
              value={profile.contact}
              onChangeText={(v) => setProfile((p) => ({ ...p, contact: v }))}
              keyboardType="phone-pad"
            />
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{tr("Gender")}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {['Male', 'Female', 'Other'].map((g) => (
                <Button
                  key={g}
                  title={g}
                  variant={profile.gender === g ? 'primary' : 'outline'}
                  style={{ flex: 1, height: 34 }}
                  onPress={() => setProfile((p) => ({ ...p, gender: g }))}
                />
              ))}
            </View>
            <FieldInput
              label={tr("Address")}
              value={profile.address}
              onChangeText={(v) => setProfile((p) => ({ ...p, address: v }))}
              multiline
            />
            <Button
              title={tr("Save Profile")}
              onPress={handleSaveProfile}
              loading={savingProfile}
              icon={<Save size={15} color={colors.primaryText} />}
            />
          </Card>
        </View>
      ) : null}

      {/* TAB 2: PASSWORD & SECURITY POLICIES */}
      {activeTab === 'security' ? (
        <View style={{ gap: 14 }}>
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Lock size={16} color={colors.accent} />
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{tr("Change Password")}</Text>
            </View>
            <FieldInput
              label={tr("Current Password *")}
              value={pwForm.current_password}
              onChangeText={(v) => setPwForm((p) => ({ ...p, current_password: v }))}
              secureTextEntry
            />
            <FieldInput
              label={tr("New Password *")}
              value={pwForm.new_password}
              onChangeText={(v) => setPwForm((p) => ({ ...p, new_password: v }))}
              placeholder={tr("At least 6 characters")}
              secureTextEntry
            />
            <FieldInput
              label={tr("Confirm New Password *")}
              value={pwForm.confirm_password}
              onChangeText={(v) => setPwForm((p) => ({ ...p, confirm_password: v }))}
              secureTextEntry
            />
            <Button
              title={tr("Update Password")}
              onPress={handleSavePassword}
              loading={savingPw}
              icon={<Lock size={14} color={colors.primaryText} />}
            />
          </Card>

          {isAdmin ? (
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={17} color={colors.accent} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                  {isSuperadmin ? 'System & Superadmin 2FA Policy' : 'Organization Login Security'}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{tr("Require Email OTP (2FA)")}</Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>
                    {isSuperadmin
                      ? 'Applies only to Superadmin system accounts.'
                      : 'Require 6-digit email OTP for organization users.'}
                  </Text>
                </View>
                <Switch value={enforce2fa} onValueChange={setEnforce2fa} />
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{tr("Sign-in Email Alerts")}</Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>{tr("Notify on unrecognized browser/device login.")}</Text>
                </View>
                <Switch value={newDeviceAlert} onValueChange={setNewDeviceAlert} />
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{tr("Single Active Session")}</Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>{tr("Revoke older sessions upon new sign-in.")}</Text>
                </View>
                <Switch value={singleSession} onValueChange={setSingleSession} />
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={tr("Max Failed Attempts")}
                    value={maxFailedAttempts}
                    onChangeText={setMaxFailedAttempts}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={tr("Lockout (Mins)")}
                    value={lockoutMins}
                    onChangeText={setLockoutMins}
                    keyboardType="number-pad"
                  />
                </View>
              </View>

              <Button
                title={tr("Save Security Policy")}
                onPress={handleSaveSecurity}
                loading={savingSec}
                icon={<Save size={15} color={colors.primaryText} />}
              />
            </Card>
          ) : null}
        </View>
      ) : null}

      {/* TAB 3: LOGIN ACTIVITY & SESSIONS */}
      {activeTab === 'activity' ? (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <Button
              title={tr("Refresh")}
              variant="outline"
              style={{ height: 34, paddingHorizontal: 12 }}
              loading={loadingActivity}
              icon={<RefreshCw size={13} color={colors.text} />}
              onPress={loadActivities}
            />
            {totalActive > 1 ? (
              <Button
                title={tr("Log Out Other Sessions")}
                variant="danger"
                style={{ height: 34, paddingHorizontal: 12 }}
                icon={<LogOut size={13} color="#ffffff" />}
                onPress={handleRevokeAllOthers}
              />
            ) : null}
          </View>

          {currentSession ? (
            <Card style={{ gap: 6, borderColor: colors.success, backgroundColor: colors.successBg }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                  {currentSession.browser} {tr("on")} {currentSession.os}
                </Text>
                <Badge label={tr("This Device")} tone="success" />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Globe size={12} color={colors.textMuted} />
                <Text style={{ fontSize: 11, color: colors.textMuted }}>{currentSession.ip_address}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Clock size={12} color={colors.textMuted} />
                <Text style={{ fontSize: 11, color: colors.textMuted }}>{currentSession.login_time}</Text>
              </View>
            </Card>
          ) : null}

          {activities.length === 0 ? (
            <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
              <Text style={{ fontSize: 13, color: colors.textMuted }}>
                {loadingActivity ? 'Loading session history...' : 'No recorded login sessions found.'}
              </Text>
            </Card>
          ) : (
            activities.map((act, idx) => (
              <Card key={act.id || idx} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, flex: 1 }}>
                    {act.browser || 'Client'} • {act.os || act.device_type || 'Device'}
                  </Text>
                  <Badge
                    label={act.is_current ? 'Current' : act.status || 'Active'}
                    tone={act.is_current ? 'success' : 'neutral'}
                  />
                </View>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>
                  {tr("IP:")} {act.ip_address || '—'} {act.location ? `• ${act.location}` : ''}
                </Text>
                <Text style={{ fontSize: 11, color: colors.textSubtle }}>{tr("Login:")} {act.login_time || act.created_at}</Text>
                {!act.is_current && act.status !== 'Revoked' ? (
                  <Button
                    title={tr("Revoke Session")}
                    variant="outline"
                    style={{ height: 32, marginTop: 4 }}
                    icon={<LogOut size={13} color={colors.danger} />}
                    onPress={() => handleRevokeSession(act)}
                  />
                ) : null}
              </Card>
            ))
          )}
        </View>
      ) : null}

      {/* TAB 4: SITE BRANDING */}
      {activeTab === 'branding' && isAdmin ? (
        <Card style={{ gap: 14 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
            {isSuperadmin ? 'Global Site Branding' : 'Tenant Site Branding'}
          </Text>

          <View style={{ alignItems: 'center', gap: 10 }}>
            <View
              style={{
                width: 110,
                height: 110,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.cardMuted,
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              {logoPreview ? (
                <Image source={{ uri: logoPreview }} style={{ width: 110, height: 110 }} resizeMode="contain" />
              ) : (
                <ImageIcon size={30} color={colors.textSubtle} />
              )}
            </View>
            <Button
              title={tr("Choose Logo")}
              variant="outline"
              style={{ height: 36, paddingHorizontal: 14 }}
              onPress={handlePickLogo}
            />
          </View>

          <FieldInput
            label={tr("Software Name")}
            value={branding.software_name}
            onChangeText={(v) => setBranding((p) => ({ ...p, software_name: v }))}
            placeholder={isSuperadmin ? 'SAR Software Solutions' : 'Acme Corp Software'}
          />
          <FieldInput
            label={tr("Page Title")}
            value={branding.title}
            onChangeText={(v) => setBranding((p) => ({ ...p, title: v }))}
            placeholder={tr("Welcome to the Platform")}
          />
          <FieldInput
            label={tr("Site Description (SEO / Meta)")}
            value={branding.description}
            onChangeText={(v) => setBranding((p) => ({ ...p, description: v }))}
            multiline
          />
          <Button
            title={tr("Save Branding")}
            loading={savingBranding}
            onPress={handleSaveBranding}
            icon={<Save size={15} color={colors.primaryText} />}
          />
        </Card>
      ) : null}
    </ScrollView>
  );
}
