import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import {
  Building2,
  Mail,
  Layers,
  ShieldCheck,
  Save,
  Send,
  Zap,
  X,
  Check,
} from 'lucide-react-native';
import { apiFetch } from '../../api/client';
import { useTheme } from '../../context/ThemeContext';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../ui/Primitives';
import {
  CURRENCIES_LIST,
  AVAILABLE_APPS_LIST,
  TenantAppSelection,
  normalizeTenantApps,
} from '../../constants/superadmin';
import { notify } from '../../utils/feedback';
import { useI18n } from '../../i18n/I18nContext';

export type ConfigTabKey = 'Organization' | 'SMTP' | 'Apps' | 'Security';

interface Props {
  visible: boolean;
  tenant: any | null;
  appPlans?: any[];
  enableAppsAndSecurity?: boolean;
  initialTab?: ConfigTabKey;
  onClose: () => void;
  onSaved: () => void;
}

export const TenantConfigModal: React.FC<Props> = ({
  visible,
  tenant,
  appPlans = [],
  enableAppsAndSecurity = true,
  initialTab = 'Organization',
  onClose,
  onSaved,
}) => {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [configTab, setConfigTab] = useState<ConfigTabKey>(initialTab);

  // Organization & Apps
  const [orgName, setOrgName] = useState('');
  const [currencyName, setCurrencyName] = useState('Indian Rupee');
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [selectedApps, setSelectedApps] = useState<TenantAppSelection[]>([]);
  const [savingOrg, setSavingOrg] = useState(false);

  // SMTP State
  const [smtp, setSmtp] = useState({
    host: '',
    port: '465',
    encryption: 'ssl',
    username: '',
    password: '',
    from_name: '',
    from_email: '',
  });
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [showTestEmailBox, setShowTestEmailBox] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  // Security Policy State
  const [secLoading, setSecLoading] = useState(false);
  const [secSaving, setSecSaving] = useState(false);
  const [enforce2fa, setEnforce2fa] = useState(false);
  const [newDeviceAlert, setNewDeviceAlert] = useState(true);
  const [singleSessionOnly, setSingleSessionOnly] = useState(true);

  useEffect(() => {
    if (!visible || !tenant) return;

    setConfigTab(initialTab);
    setOrgName(tenant.name || '');
    setCurrencyName(tenant.currency_name || 'Indian Rupee');
    setCurrencySymbol(tenant.currency_symbol || '₹');
    setSelectedApps(normalizeTenantApps(tenant.apps));
    setShowTestEmailBox(false);
    setTestEmailTo('');
    setSmtp({
      host: '',
      port: '465',
      encryption: 'ssl',
      username: '',
      password: '',
      from_name: '',
      from_email: '',
    });

    apiFetch(`/smtp-config?tenant_id=${tenant.id}`)
      .then((res) => {
        if (res.success && res.data) {
          setSmtp({
            host: res.data.host || '',
            port: String(res.data.port || '465'),
            encryption: res.data.encryption || 'ssl',
            username: res.data.username || '',
            password: res.data.password || '',
            from_name: res.data.from_name || '',
            from_email: res.data.from_email || '',
          });
        }
      })
      .catch(() => {});

    if (enableAppsAndSecurity) {
      setSecLoading(true);
      apiFetch(`/security-policies?tenant_id=${tenant.id}`)
        .then((res) => {
          if (res.success && res.data) {
            setEnforce2fa(Boolean(res.data.enforce_2fa));
            setNewDeviceAlert(Boolean(res.data.new_device_alert));
            setSingleSessionOnly(Boolean(res.data.single_session_only));
          }
        })
        .catch(() => {})
        .finally(() => setSecLoading(false));
    }
  }, [visible, tenant, enableAppsAndSecurity, initialTab]);

  if (!tenant) return null;

  const tabs: { key: ConfigTabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'Organization', label: 'General', icon: <Building2 size={13} color={configTab === 'Organization' ? colors.primaryText : colors.textMuted} /> },
    { key: 'SMTP', label: 'SMTP', icon: <Mail size={13} color={configTab === 'SMTP' ? colors.primaryText : colors.textMuted} /> },
  ];
  if (enableAppsAndSecurity) {
    tabs.push({ key: 'Apps', label: 'Apps', icon: <Layers size={13} color={configTab === 'Apps' ? colors.primaryText : colors.textMuted} /> });
    tabs.push({ key: 'Security', label: '2FA', icon: <ShieldCheck size={13} color={configTab === 'Security' ? colors.primaryText : colors.textMuted} /> });
  }

  const handleSaveOrganization = async () => {
    if (!orgName.trim()) {
      notify(_t("Validation"), _t("Organization name is required."));
      return;
    }
    setSavingOrg(true);
    try {
      const payload: Record<string, any> = {
        name: orgName.trim(),
        currency_name: currencyName,
        currency_symbol: currencySymbol || '₹',
        is_deleted: tenant.is_deleted ?? 0,
      };
      if (enableAppsAndSecurity) {
        payload.apps = selectedApps;
      }
      const res = await apiFetch('/tenants', {
        method: 'PUT',
        headers: { 'X-Tenant-ID': String(tenant.id) },
        body: JSON.stringify(payload),
      });
      if (res.success) {
        notify(_t("Saved"), _t("Organization settings updated successfully."));
        onSaved();
        onClose();
      } else {
        notify(_t("Error"), res.error || 'Failed to update organization settings.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSavingOrg(false);
    }
  };

  const handleSaveSmtp = async () => {
    if (!smtp.host || !smtp.username || !smtp.password || !smtp.from_name || !smtp.from_email) {
      notify(_t("Validation"), _t("Please fill in all SMTP fields."));
      return;
    }
    setSavingSmtp(true);
    try {
      const res = await apiFetch('/smtp-config', {
        method: 'POST',
        headers: { 'X-Tenant-ID': String(tenant.id) },
        body: JSON.stringify({
          action: 'save',
          ...smtp,
          port: parseInt(smtp.port, 10) || 465,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), _t("SMTP configurations saved successfully."));
        onClose();
      } else {
        notify(_t("Error"), res.error || 'Failed to save SMTP settings.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSavingSmtp(false);
    }
  };

  const handleTestConnection = async () => {
    if (!smtp.host || !smtp.username || !smtp.password) {
      notify(_t("Validation"), _t("Please fill host, username, and password first."));
      return;
    }
    setTestingSmtp(true);
    try {
      const res = await apiFetch('/smtp-config', {
        method: 'POST',
        headers: { 'X-Tenant-ID': String(tenant.id) },
        body: JSON.stringify({
          action: 'test_connection',
          ...smtp,
          port: parseInt(smtp.port, 10) || 465,
        }),
      });
      if (res.success) {
        notify(_t("Connection OK"), res.message || 'SMTP connection successful.');
      } else {
        notify(_t("Connection Failed"), res.error || 'SMTP connection failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setTestingSmtp(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmailTo.trim()) {
      notify(_t("Validation"), _t("Recipient email is required."));
      return;
    }
    setSendingTestEmail(true);
    try {
      const res = await apiFetch('/smtp-config', {
        method: 'POST',
        headers: { 'X-Tenant-ID': String(tenant.id) },
        body: JSON.stringify({
          action: 'send_test',
          to_email: testEmailTo.trim(),
        }),
      });
      if (res.success) {
        notify(_t("Sent"), res.message || 'Test email sent successfully.');
        setShowTestEmailBox(false);
        setTestEmailTo('');
      } else {
        notify(_t("Failed"), res.error || 'Failed to send test email.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleSaveSecurity = async () => {
    setSecSaving(true);
    try {
      const res = await apiFetch(`/security-policies?tenant_id=${tenant.id}`, {
        method: 'POST',
        body: JSON.stringify({
          tenant_id: tenant.id,
          enforce_2fa: enforce2fa,
          new_device_alert: newDeviceAlert,
          single_session_only: singleSessionOnly,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), `Security & 2FA settings updated for ${tenant.name}.`);
        onClose();
      } else {
        notify(_t("Error"), res.error || 'Failed to update tenant security policy.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSecSaving(false);
    }
  };

  const toggleApp = (appId: string) => {
    const exists = selectedApps.some((a) => a.app_id === appId);
    if (exists) {
      setSelectedApps((prev) => prev.filter((a) => a.app_id !== appId));
    } else {
      const plansForApp = appPlans.filter((p) => p.app_id === appId);
      setSelectedApps((prev) => [
        ...prev,
        { app_id: appId, plan_id: plansForApp.length > 0 ? Number(plansForApp[0].id) : null },
      ]);
    }
  };

  const setAppPlan = (appId: string, planId: number | null) => {
    setSelectedApps((prev) =>
      prev.map((a) => (a.app_id === appId ? { ...a, plan_id: planId } : a))
    );
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '90%', paddingBottom: 24 }}>
          {/* Header */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                {_t("Configure")} {tenant.name}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                {_t("Tenant #")}{tenant.id} {_t("• Settings, SMTP & Access")}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Segmented Tab Strip */}
          <View
            style={{
              flexDirection: 'row',
              gap: 6,
              padding: 4,
              borderRadius: 10,
              backgroundColor: colors.cardMuted,
              marginBottom: 14,
            }}
          >
            {tabs.map((tab) => {
              const active = configTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  onPress={() => setConfigTab(tab.key)}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    paddingVertical: 8,
                    borderRadius: 8,
                    backgroundColor: active ? colors.primary : 'transparent',
                  }}
                >
                  {tab.icon}
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: active ? colors.primaryText : colors.textMuted,
                    }}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
            {/* TAB 1: ORGANIZATION */}
            {configTab === 'Organization' ? (
              <View style={{ gap: 12 }}>
                <FieldInput label={_t("Organization Name *")} value={orgName} onChangeText={setOrgName} />
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Base Currency")}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {CURRENCIES_LIST.map((cur) => {
                    const active = currencyName === cur.name;
                    return (
                      <TouchableOpacity
                        key={cur.name}
                        onPress={() => {
                          setCurrencyName(cur.name);
                          setCurrencySymbol(cur.symbol);
                        }}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: active ? colors.primary : colors.border,
                          backgroundColor: active ? colors.primary : colors.card,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '600', color: active ? colors.primaryText : colors.text }}>
                          {cur.name} ({cur.symbol})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <FieldInput label={_t("Currency Symbol")} value={currencySymbol} onChangeText={setCurrencySymbol} />
                <Button
                  title={_t("Save Organization")}
                  onPress={handleSaveOrganization}
                  loading={savingOrg}
                  icon={<Save size={15} color={colors.primaryText} />}
                />
              </View>
            ) : null}

            {/* TAB 2: SMTP MAILER */}
            {configTab === 'SMTP' ? (
              <View style={{ gap: 12 }}>
                <FieldInput
                  label={_t("SMTP Host *")}
                  value={smtp.host}
                  onChangeText={(v) => setSmtp((p) => ({ ...p, host: v }))}
                  placeholder={_t("smtp.hostinger.com")}
                  autoCapitalize="none"
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <FieldInput
                      label={_t("Port *")}
                      value={smtp.port}
                      onChangeText={(v) => setSmtp((p) => ({ ...p, port: v }))}
                      keyboardType="number-pad"
                    />
                  </View>
                  <View style={{ flex: 2 }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted, marginBottom: 6 }}>
                      {_t("Encryption")}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {['ssl', 'tls', 'none'].map((enc) => (
                        <Button
                          key={enc}
                          title={enc.toUpperCase()}
                          variant={smtp.encryption === enc ? 'primary' : 'outline'}
                          style={{ flex: 1, height: 42 }}
                          onPress={() => setSmtp((p) => ({ ...p, encryption: enc }))}
                        />
                      ))}
                    </View>
                  </View>
                </View>
                <FieldInput
                  label={_t("SMTP Username *")}
                  value={smtp.username}
                  onChangeText={(v) => setSmtp((p) => ({ ...p, username: v }))}
                  autoCapitalize="none"
                />
                <FieldInput
                  label={_t("SMTP Password *")}
                  value={smtp.password}
                  onChangeText={(v) => setSmtp((p) => ({ ...p, password: v }))}
                  secureTextEntry
                />
                <FieldInput
                  label={_t("From Name *")}
                  value={smtp.from_name}
                  onChangeText={(v) => setSmtp((p) => ({ ...p, from_name: v }))}
                />
                <FieldInput
                  label={_t("From Email *")}
                  value={smtp.from_email}
                  onChangeText={(v) => setSmtp((p) => ({ ...p, from_email: v }))}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    title={_t("Test Connection")}
                    variant="outline"
                    style={{ flex: 1, height: 40 }}
                    loading={testingSmtp}
                    onPress={handleTestConnection}
                    icon={<Zap size={14} color={colors.text} />}
                  />
                  <Button
                    title={_t("Send Test Email")}
                    variant="outline"
                    style={{ flex: 1, height: 40 }}
                    onPress={() => setShowTestEmailBox((v) => !v)}
                    icon={<Send size={14} color={colors.text} />}
                  />
                </View>

                {showTestEmailBox ? (
                  <Card style={{ gap: 10, backgroundColor: colors.cardMuted }}>
                    <FieldInput
                      label={_t("Recipient Email *")}
                      value={testEmailTo}
                      onChangeText={setTestEmailTo}
                      placeholder={_t("recipient@domain.com")}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                    <Button
                      title={_t("Dispatch Test Email")}
                      loading={sendingTestEmail}
                      onPress={handleSendTestEmail}
                      icon={<Send size={14} color={colors.primaryText} />}
                    />
                  </Card>
                ) : null}

                <Button
                  title={_t("Save SMTP Settings")}
                  loading={savingSmtp}
                  onPress={handleSaveSmtp}
                  icon={<Save size={15} color={colors.primaryText} />}
                />
              </View>
            ) : null}

            {/* TAB 3: APP ACCESS & PLANS */}
            {configTab === 'Apps' && enableAppsAndSecurity ? (
              <View style={{ gap: 10 }}>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {_t("Select licensed applications and optional billing plans for")} {tenant.name}.
                </Text>
                {AVAILABLE_APPS_LIST.map((app) => {
                  const selected = selectedApps.find((a) => a.app_id === app.id);
                  const plansForApp = appPlans.filter((p) => p.app_id === app.id);
                  return (
                    <Card
                      key={app.id}
                      style={{
                        gap: 8,
                        borderColor: selected ? colors.accent : colors.border,
                        backgroundColor: selected ? colors.infoBg : colors.card,
                      }}
                    >
                      <TouchableOpacity
                        onPress={() => toggleApp(app.id)}
                        style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{app.name}</Text>
                          <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{app.desc}</Text>
                        </View>
                        <View
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 6,
                            borderWidth: 1.5,
                            borderColor: selected ? colors.accent : colors.border,
                            backgroundColor: selected ? colors.accent : 'transparent',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {selected ? <Check size={14} color="#ffffff" /> : null}
                        </View>
                      </TouchableOpacity>

                      {selected && plansForApp.length > 0 ? (
                        <View style={{ gap: 6, paddingTop: 4 }}>
                          <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}>
                            {_t("Pricing Plan:")}
                          </Text>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                            <TouchableOpacity
                              onPress={() => setAppPlan(app.id, null)}
                              style={{
                                paddingHorizontal: 8,
                                paddingVertical: 5,
                                borderRadius: 6,
                                borderWidth: 1,
                                borderColor: !selected.plan_id ? colors.primary : colors.border,
                                backgroundColor: !selected.plan_id ? colors.primary : colors.card,
                              }}
                            >
                              <Text style={{ fontSize: 11, color: !selected.plan_id ? colors.primaryText : colors.text }}>
                                {_t("No Plan")}
                              </Text>
                            </TouchableOpacity>
                            {plansForApp.map((p) => {
                              const isPlanActive = Number(selected.plan_id) === Number(p.id);
                              return (
                                <TouchableOpacity
                                  key={p.id}
                                  onPress={() => setAppPlan(app.id, Number(p.id))}
                                  style={{
                                    paddingHorizontal: 8,
                                    paddingVertical: 5,
                                    borderRadius: 6,
                                    borderWidth: 1,
                                    borderColor: isPlanActive ? colors.primary : colors.border,
                                    backgroundColor: isPlanActive ? colors.primary : colors.card,
                                  }}
                                >
                                  <Text
                                    style={{
                                      fontSize: 11,
                                      fontWeight: '600',
                                      color: isPlanActive ? colors.primaryText : colors.text,
                                    }}
                                  >
                                    {p.plan_name} (${p.base_fee}/{p.billing_cycle === 'Monthly' ? 'mo' : 'yr'})
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      ) : null}
                    </Card>
                  );
                })}

                <Button
                  title={_t("Save Application Access")}
                  loading={savingOrg}
                  onPress={handleSaveOrganization}
                  icon={<Save size={15} color={colors.primaryText} />}
                />
              </View>
            ) : null}

            {/* TAB 4: SECURITY & 2FA */}
            {configTab === 'Security' && enableAppsAndSecurity ? (
              <View style={{ gap: 14 }}>
                {secLoading ? (
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Loading security policy...")}</Text>
                ) : (
                  <>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                          {_t("Require Email OTP Verification (2FA)")}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>
                          {_t("Applies only to this tenant's users.")}
                        </Text>
                      </View>
                      <Switch value={enforce2fa} onValueChange={setEnforce2fa} />
                    </View>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                          {_t("Sign-in Security Alerts")}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>
                          {_t("Notify this tenant's users when signing in from a new device.")}
                        </Text>
                      </View>
                      <Switch value={newDeviceAlert} onValueChange={setNewDeviceAlert} />
                    </View>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                          {_t("Strict Single Session Only")}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>
                          {_t("Terminate previous active sessions on new login.")}
                        </Text>
                      </View>
                      <Switch value={singleSessionOnly} onValueChange={setSingleSessionOnly} />
                    </View>

                    <Button
                      title={_t("Save Security Settings")}
                      loading={secSaving}
                      onPress={handleSaveSecurity}
                      icon={<Save size={15} color={colors.primaryText} />}
                    />
                  </>
                )}
              </View>
            ) : null}
          </ScrollView>
        </Card>
    </KeyboardModal>
  );
};
