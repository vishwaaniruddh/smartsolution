import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {
  Building2,
  ShieldCheck,
  ShieldAlert,
  UserCheck,
  Plus,
  Settings,
  LogIn,
  Trash2,
  Ban,
  CheckCircle2,
  Mail,
  Phone,
  Calendar,
  RefreshCw,
  X,
  Check,
  Eye,
  EyeOff,
  Sparkles,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { getStorageItem, setStorageItem } from '../../../src/utils/storage';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import {
  AVAILABLE_APPS_LIST,
  TenantAppSelection,
  normalizeTenantApps,
} from '../../../src/constants/superadmin';
import { TenantConfigModal, ConfigTabKey } from '../../../src/components/superadmin/TenantConfigModal';
import { confirmAction, notify, generateStrongPassword } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function SuperadminTenantsScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { fetchUser } = useAuth();
  const { colors } = useTheme();

  const [tenants, setTenants] = useState<any[]>([]);
  const [appPlans, setAppPlans] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Configure Modal state
  const [configTenant, setConfigTenant] = useState<any>(null);
  const [configTab, setConfigTab] = useState<ConfigTabKey>('Organization');

  // Add Tenant Modal state
  const [addOpen, setAddOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showAddPass, setShowAddPass] = useState(false);
  const [addForm, setAddForm] = useState({
    tenant_name: '',
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    contact: '',
    gender: 'Male',
    address: '',
    apps: [{ app_id: 'crm', plan_id: null }] as TenantAppSelection[],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, pRes] = await Promise.all([
        apiFetch('/tenants'),
        apiFetch('/subscriptions/plans'),
      ]);
      if (tRes.success && Array.isArray(tRes.data)) setTenants(tRes.data);
      if (pRes.success && Array.isArray(pRes.data)) setAppPlans(pRes.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenAdd = () => {
    setAddForm({
      tenant_name: '',
      first_name: '',
      last_name: '',
      email: '',
      password: '',
      contact: '',
      gender: 'Male',
      address: '',
      apps: [{ app_id: 'crm', plan_id: null }],
    });
    setShowAddPass(false);
    setAddOpen(true);
  };

  const toggleAddApp = (appId: string) => {
    const exists = addForm.apps.some((a) => a.app_id === appId);
    if (exists) {
      setAddForm((prev) => ({ ...prev, apps: prev.apps.filter((a) => a.app_id !== appId) }));
    } else {
      const plans = appPlans.filter((p) => p.app_id === appId);
      setAddForm((prev) => ({
        ...prev,
        apps: [...prev.apps, { app_id: appId, plan_id: plans.length > 0 ? Number(plans[0].id) : null }],
      }));
    }
  };

  const setAddAppPlan = (appId: string, planId: number | null) => {
    setAddForm((prev) => ({
      ...prev,
      apps: prev.apps.map((a) => (a.app_id === appId ? { ...a, plan_id: planId } : a)),
    }));
  };

  const handleCreateTenant = async () => {
    if (!addForm.tenant_name.trim() || !addForm.first_name.trim() || !addForm.last_name.trim() || !addForm.email.trim()) {
      notify(_t("Validation"), _t("Organization Name, Admin First/Last Name, and Email are required."));
      return;
    }
    if (addForm.password.length < 6) {
      notify(_t("Validation"), _t("Initial admin password must be at least 6 characters."));
      return;
    }

    setCreating(true);
    try {
      const res = await apiFetch('/tenants', {
        method: 'POST',
        body: JSON.stringify(addForm),
      });
      if (res.success) {
        notify(_t("Created"), _t("Organization & primary administrator created successfully."));
        setAddOpen(false);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Failed to create tenant.');
      }
    } catch {
      notify(_t("Error"), _t("Network error while creating tenant."));
    } finally {
      setCreating(false);
    }
  };

  const handleImpersonate = async (tenant: any) => {
    try {
      const currentToken = await getStorageItem('crm_token');
      const res = await apiFetch('/tenants', {
        method: 'POST',
        body: JSON.stringify({ action: 'impersonate', tenant_id: tenant.id }),
      });
      if (res.success && res.token) {
        if (currentToken) await setStorageItem('crm_superadmin_token', currentToken);
        await setStorageItem('crm_token', res.token);
        await fetchUser(res.token);
        router.replace('/');
      } else {
        notify(_t("Impersonation Failed"), res.error || 'Unable to impersonate tenant.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const handleToggleSuspend = async (tenant: any) => {
    const isSuspended = Number(tenant.is_deleted) === 1;
    const nextDeleted = isSuspended ? 0 : 1;
    const actionLabel = nextDeleted === 1 ? 'Suspend' : 'Activate';

    const ok = await confirmAction(
      `Confirm ${actionLabel}`,
      nextDeleted === 1
        ? `Suspend '${tenant.name}'? Users within this tenant will be blocked from logging in.`
        : `Restore active access for '${tenant.name}'?`,
      actionLabel,
      nextDeleted === 1
    );
    if (!ok) return;

    try {
      const res = await apiFetch('/tenants', {
        method: 'PUT',
        headers: { 'X-Tenant-ID': String(tenant.id) },
        body: JSON.stringify({
          name: tenant.name,
          currency_name: tenant.currency_name || 'Indian Rupee',
          currency_symbol: tenant.currency_symbol || '₹',
          apps: normalizeTenantApps(tenant.apps),
          is_deleted: nextDeleted,
        }),
      });
      if (res.success) {
        notify(_t("Updated"), `Organization ${nextDeleted === 1 ? 'suspended' : 'activated'} successfully.`);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Failed to update status.');
      }
    } catch {
      notify(_t("Error"), _t("Network error while updating tenant status."));
    }
  };

  const handleDeleteTenant = async (tenant: any) => {
    const ok = await confirmAction(
      _t("Permanent Deletion"),
      `CRITICAL WARNING: Permanently delete '${tenant.name}' and ALL associated data? This cannot be undone.`,
      'Delete Permanently',
      true
    );
    if (!ok) return;

    try {
      const res = await apiFetch(`/tenants?id=${tenant.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), _t("Organization deleted permanently."));
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Failed to delete organization.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const activeCount = tenants.filter((t) => Number(t.is_deleted) !== 1).length;
  const suspendedCount = tenants.filter((t) => Number(t.is_deleted) === 1).length;
  const withAdminsCount = tenants.filter((t) => Boolean(t.admin)).length;

  const filtered = tenants.filter((t) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const adminName = t.admin ? `${t.admin.first_name || ''} ${t.admin.last_name || ''}`.toLowerCase() : '';
    const adminEmail = t.admin?.email?.toLowerCase() || '';
    return (
      (t.name || '').toLowerCase().includes(q) ||
      String(t.id) === q ||
      adminName.includes(q) ||
      adminEmail.includes(q)
    );
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
      >
        {/* 4 KPI Metrics */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Total Orgs")}
            value={tenants.length}
            subtitle={_t("Provisioned tenants")}
            tone="accent"
            icon={<Building2 size={16} color={colors.accent} />}
          />
          <KpiCard
            label={_t("Active")}
            value={activeCount}
            badge={tenants.length > 0 ? `${Math.round((activeCount / tenants.length) * 100)}%` : '0%'}
            progress={tenants.length > 0 ? Math.round((activeCount / tenants.length) * 100) : 0}
            subtitle={_t("Operational")}
            tone="success"
            icon={<ShieldCheck size={16} color={colors.success} />}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Suspended")}
            value={suspendedCount}
            subtitle={suspendedCount > 0 ? _t("Requires review") : _t("All healthy")}
            tone={suspendedCount > 0 ? 'danger' : 'neutral'}
            icon={<ShieldAlert size={16} color={colors.danger} />}
          />
          <KpiCard
            label={_t("With Admins")}
            value={withAdminsCount}
            progress={tenants.length > 0 ? Math.round((withAdminsCount / tenants.length) * 100) : 0}
            subtitle={_t("Configured admins")}
            tone="info"
            icon={<UserCheck size={16} color={colors.info} />}
          />
        </View>

        {/* Search + Add + Refresh Toolbar */}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <FieldInput value={search} onChangeText={setSearch} placeholder={_t("Search tenant name, admin, or email...")} />
          </View>
          <TouchableOpacity
            onPress={loadData}
            style={{
              height: 44,
              width: 44,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.card,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RefreshCw size={16} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleOpenAdd}
            style={{
              height: 44,
              paddingHorizontal: 14,
              borderRadius: 10,
              backgroundColor: colors.primary,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Plus size={16} color={colors.primaryText} />
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primaryText }}>{_t("Add")}</Text>
          </TouchableOpacity>
        </View>

        {/* Directory List */}
        {filtered.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? 'Loading organizations...' : 'No organizations found matching your search.'}
            </Text>
          </Card>
        ) : (
          filtered.map((t) => {
            const isSuspended = Number(t.is_deleted) === 1;
            const apps = normalizeTenantApps(t.apps);
            const adminName = t.admin ? `${t.admin.first_name || ''} ${t.admin.last_name || ''}`.trim() : '';

            return (
              <Card key={t.id} style={{ gap: 10, opacity: isSuspended ? 0.85 : 1 }}>
                {/* Header */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                      {t.name} <Text style={{ color: colors.textSubtle, fontSize: 12 }}>#{t.id}</Text>
                    </Text>
                    <Text style={{ fontSize: 12, color: t.admin ? colors.textMuted : colors.danger, marginTop: 2 }}>
                      {adminName || 'No Primary Administrator'}
                    </Text>
                  </View>
                  <Badge label={isSuspended ? 'Suspended' : 'Active'} tone={isSuspended ? 'danger' : 'success'} />
                </View>

                {/* Metadata rows */}
                <View style={{ gap: 4 }}>
                  {t.admin?.email ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Mail size={12} color={colors.textSubtle} />
                      <Text style={{ fontSize: 12, color: colors.textMuted }}>{t.admin.email}</Text>
                    </View>
                  ) : null}
                  {t.admin?.contact ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Phone size={12} color={colors.textSubtle} />
                      <Text style={{ fontSize: 12, color: colors.textMuted }}>{t.admin.contact}</Text>
                    </View>
                  ) : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                      {t.currency_symbol || '₹'} {t.currency_name || 'Indian Rupee'}
                    </Text>
                    {t.created_at ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Calendar size={11} color={colors.textSubtle} />
                        <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                          {new Date(t.created_at).toLocaleDateString()}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                {/* Allocated Apps */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {apps.length > 0 ? (
                    apps.map((a) => (
                      <Badge key={a.app_id} label={a.app_id.toUpperCase()} tone="info" />
                    ))
                  ) : (
                    <Text style={{ fontSize: 11, color: colors.textSubtle, fontStyle: 'italic' }}>{_t("No apps allocated")}</Text>
                  )}
                </View>

                {/* Row Actions */}
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', paddingTop: 2 }}>
                  <Button
                    title={_t("Configure")}
                    variant="outline"
                    style={{ flex: 1, minWidth: 100, height: 36 }}
                    icon={<Settings size={13} color={colors.text} />}
                    onPress={() => {
                      setConfigTab('Organization');
                      setConfigTenant(t);
                    }}
                  />
                  {t.admin && !isSuspended ? (
                    <Button
                      title={_t("Impersonate")}
                      style={{ flex: 1, minWidth: 100, height: 36 }}
                      icon={<LogIn size={13} color={colors.primaryText} />}
                      onPress={() => handleImpersonate(t)}
                    />
                  ) : null}
                </View>

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    title={isSuspended ? 'Activate Tenant' : 'Suspend Tenant'}
                    variant="outline"
                    style={{ flex: 1, height: 34 }}
                    icon={
                      isSuspended ? (
                        <CheckCircle2 size={13} color={colors.success} />
                      ) : (
                        <Ban size={13} color={colors.danger} />
                      )
                    }
                    onPress={() => handleToggleSuspend(t)}
                  />
                  {isSuspended ? (
                    <Button
                      title={_t("Delete Permanently")}
                      variant="danger"
                      style={{ flex: 1, height: 34 }}
                      icon={<Trash2 size={13} color="#ffffff" />}
                      onPress={() => handleDeleteTenant(t)}
                    />
                  ) : null}
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* Configure 4-Tab Tenant Modal */}
      <TenantConfigModal
        visible={Boolean(configTenant)}
        tenant={configTenant}
        appPlans={appPlans}
        enableAppsAndSecurity
        initialTab={configTab}
        onClose={() => setConfigTenant(null)}
        onSaved={loadData}
      />

      {/* Add Tenant + Admin Provisioning Modal */}
      <KeyboardModal visible={addOpen} onRequestClose={() => setAddOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {_t("Create Tenant Organization")}
              </Text>
              <TouchableOpacity onPress={() => setAddOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSubtle, textTransform: 'uppercase' }}>
                {_t("Organization Profile")}
              </Text>
              <FieldInput
                label={_t("Organization Name *")}
                value={addForm.tenant_name}
                onChangeText={(v) => setAddForm((p) => ({ ...p, tenant_name: v }))}
                placeholder={_t("e.g. Stark Industries")}
              />

              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSubtle, textTransform: 'uppercase', marginTop: 4 }}>
                {_t("Primary Administrator Credentials")}
              </Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("First Name *")}
                    value={addForm.first_name}
                    onChangeText={(v) => setAddForm((p) => ({ ...p, first_name: v }))}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Last Name *")}
                    value={addForm.last_name}
                    onChangeText={(v) => setAddForm((p) => ({ ...p, last_name: v }))}
                  />
                </View>
              </View>

              <FieldInput
                label={_t("Admin Email *")}
                value={addForm.email}
                onChangeText={(v) => setAddForm((p) => ({ ...p, email: v }))}
                autoCapitalize="none"
                keyboardType="email-address"
              />

              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Login Password *")}</Text>
                  <TouchableOpacity
                    onPress={() => {
                      setAddForm((p) => ({ ...p, password: generateStrongPassword() }));
                      setShowAddPass(true);
                    }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                  >
                    <Sparkles size={12} color={colors.warning} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.accent }}>{_t("Generate Strong")}</Text>
                  </TouchableOpacity>
                </View>
                <FieldInput
                  value={addForm.password}
                  onChangeText={(v) => setAddForm((p) => ({ ...p, password: v }))}
                  placeholder={_t("Minimum 6 characters")}
                  enableSpeech={false} secureTextEntry={!showAddPass}
                  rightSlot={
                    <TouchableOpacity onPress={() => setShowAddPass((v) => !v)} style={{ paddingHorizontal: 8 }}>
                      {showAddPass ? <EyeOff size={16} color={colors.textMuted} /> : <Eye size={16} color={colors.textMuted} />}
                    </TouchableOpacity>
                  }
                />
              </View>

              <FieldInput
                label={_t("Contact Number")}
                value={addForm.contact}
                onChangeText={(v) => setAddForm((p) => ({ ...p, contact: v }))}
                keyboardType="phone-pad"
              />

              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Gender")}</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                {['Male', 'Female', 'Other', 'Prefer not to say'].map((g) => (
                  <Button
                    key={g}
                    title={g}
                    variant={addForm.gender === g ? 'primary' : 'outline'}
                    style={{ height: 32, paddingHorizontal: 10 }}
                    onPress={() => setAddForm((p) => ({ ...p, gender: g }))}
                  />
                ))}
              </View>

              <FieldInput
                label={_t("Office / Street Address")}
                value={addForm.address}
                onChangeText={(v) => setAddForm((p) => ({ ...p, address: v }))}
                multiline
              />

              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSubtle, textTransform: 'uppercase', marginTop: 4 }}>
                {_t("Provision Application Modules")}
              </Text>
              {AVAILABLE_APPS_LIST.map((app) => {
                const selected = addForm.apps.find((a) => a.app_id === app.id);
                const plans = appPlans.filter((p) => p.app_id === app.id);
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
                      onPress={() => toggleAddApp(app.id)}
                      style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, flex: 1 }}>{app.name}</Text>
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          borderWidth: 1.5,
                          borderColor: selected ? colors.accent : colors.border,
                          backgroundColor: selected ? colors.accent : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {selected ? <Check size={13} color="#ffffff" /> : null}
                      </View>
                    </TouchableOpacity>
                    {selected && plans.length > 0 ? (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        <Button
                          title={_t("No Plan")}
                          variant={!selected.plan_id ? 'primary' : 'outline'}
                          style={{ height: 28, paddingHorizontal: 8 }}
                          onPress={() => setAddAppPlan(app.id, null)}
                        />
                        {plans.map((p) => (
                          <Button
                            key={p.id}
                            title={`${p.plan_name} ($${p.base_fee}/${p.billing_cycle === 'Monthly' ? 'mo' : 'yr'})`}
                            variant={Number(selected.plan_id) === Number(p.id) ? 'primary' : 'outline'}
                            style={{ height: 28, paddingHorizontal: 8 }}
                            onPress={() => setAddAppPlan(app.id, Number(p.id))}
                          />
                        ))}
                      </View>
                    ) : null}
                  </Card>
                );
              })}

              <Button
                title={_t("Provision Organization & Admin")}
                onPress={handleCreateTenant}
                loading={creating}
                style={{ marginTop: 6 }}
              />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
