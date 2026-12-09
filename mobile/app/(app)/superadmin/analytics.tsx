import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {
  Building2,
  Users,
  TrendingUp,
  IndianRupee,
  Activity,
  Settings,
  UserCheck,
  ArrowUpDown,
  RefreshCw,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { getStorageItem, setStorageItem } from '../../../src/utils/storage';
import { Card, KpiCard, Badge, Button, FieldInput } from '../../../src/components/ui/Primitives';
import { TenantConfigModal } from '../../../src/components/superadmin/TenantConfigModal';
import { notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type SortKey = 'name' | 'id' | 'users' | 'leads' | 'revenue';

export default function SuperadminAnalyticsScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { fetchUser } = useAuth();
  const { colors } = useTheme();

  const [analytics, setAnalytics] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [loading, setLoading] = useState(true);

  const [configTenant, setConfigTenant] = useState<any>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/superadmin/analytics');
      if (res.success && Array.isArray(res.data)) {
        setAnalytics(res.data);
      } else if (res.success && Array.isArray(res.data?.tenants)) {
        setAnalytics(res.data.tenants);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleSortPress = (key: SortKey) => {
    if (sortBy === key) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortOrder('asc');
    }
  };

  const handleImpersonate = async (tenant: any) => {
    if (!tenant.admin) return;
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
        notify(_t("Impersonation Failed"), res.error || 'Unable to impersonate.');
      }
    } catch {
      notify(_t("Error"), _t("Network error while impersonating."));
    }
  };

  const totalTenants = analytics.length;
  const totalUsers = useMemo(
    () => analytics.reduce((sum, t) => sum + Number(t.users?.total ?? t.user_count ?? 0), 0),
    [analytics]
  );
  const totalLeads = useMemo(
    () => analytics.reduce((sum, t) => sum + Number(t.leads?.total ?? t.lead_count ?? 0), 0),
    [analytics]
  );
  const totalRevenue = useMemo(
    () => analytics.reduce((sum, t) => sum + Number(t.leads?.revenue ?? t.revenue ?? 0), 0),
    [analytics]
  );

  const filteredAndSorted = useMemo(() => {
    const q = search.toLowerCase();
    return analytics
      .filter((t) => !q || (t.name || '').toLowerCase().includes(q) || String(t.id).includes(q))
      .sort((a, b) => {
        let valA: any;
        let valB: any;
        switch (sortBy) {
          case 'id':
            valA = Number(a.id || 0);
            valB = Number(b.id || 0);
            break;
          case 'users':
            valA = Number(a.users?.total ?? 0);
            valB = Number(b.users?.total ?? 0);
            break;
          case 'leads':
            valA = Number(a.leads?.total ?? 0);
            valB = Number(b.leads?.total ?? 0);
            break;
          case 'revenue':
            valA = Number(a.leads?.revenue ?? 0);
            valB = Number(b.leads?.revenue ?? 0);
            break;
          case 'name':
          default:
            valA = (a.name || '').toLowerCase();
            valB = (b.name || '').toLowerCase();
            break;
        }
        if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
        if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
  }, [analytics, search, sortBy, sortOrder]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAnalytics} />}
      >
        {/* 4 Global KPI Cards matching Web TenantReports */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Total Orgs")}
            value={totalTenants}
            subtitle={_t("Active tenant spaces")}
            tone="accent"
            icon={<Building2 size={16} color={colors.accent} />}
          />
          <KpiCard
            label={_t("Registered Users")}
            value={totalUsers}
            subtitle={_t("Across all roles")}
            tone="info"
            icon={<Users size={16} color={colors.info} />}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("CRM Leads")}
            value={totalLeads}
            subtitle={_t("Total captured")}
            tone="success"
            icon={<TrendingUp size={16} color={colors.success} />}
          />
          <KpiCard
            label={_t("Closed Sales")}
            value={`₹${Math.round(totalRevenue).toLocaleString()}`}
            subtitle={_t("Aggregate won revenue")}
            tone="warning"
            icon={<IndianRupee size={16} color={colors.warning} />}
          />
        </View>

        {/* Search + Refresh */}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <FieldInput
              value={search}
              onChangeText={setSearch}
              placeholder={_t("Search tenant organizations...")}
            />
          </View>
          <TouchableOpacity
            onPress={loadAnalytics}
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
        </View>

        {/* Sort Controls */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {(['name', 'id', 'users', 'leads', 'revenue'] as SortKey[]).map((key) => {
            const active = sortBy === key;
            return (
              <Button
                key={key}
                title={`${key.toUpperCase()}${active ? (sortOrder === 'asc' ? ' ↑' : ' ↓') : ''}`}
                variant={active ? 'primary' : 'outline'}
                style={{ height: 32, paddingHorizontal: 10 }}
                icon={!active ? <ArrowUpDown size={11} color={colors.textMuted} /> : undefined}
                onPress={() => handleSortPress(key)}
              />
            );
          })}
        </ScrollView>

        <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>
          {_t("Showing")} {filteredAndSorted.length} {_t("of")} {totalTenants} {_t("organizations")}
        </Text>

        {/* Tenant Ledger Cards */}
        {filteredAndSorted.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? 'Loading tenant analytical reports...' : 'No organizations found matching your search.'}
            </Text>
          </Card>
        ) : (
          filteredAndSorted.map((tenant) => {
            const rev = Number(tenant.leads?.revenue ?? 0);
            const sym = tenant.currency_symbol || '₹';
            const adminName = tenant.admin
              ? `${tenant.admin.first_name || ''} ${tenant.admin.last_name || ''}`.trim()
              : null;

            return (
              <Card key={tenant.id} style={{ gap: 12 }}>
                {/* Header & Quick Actions */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{tenant.name}</Text>
                    <Text style={{ fontSize: 12, color: colors.textSubtle }}>{_t("ID: #")}{tenant.id}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Button
                      title={_t("Config")}
                      variant="outline"
                      style={{ height: 32, paddingHorizontal: 10 }}
                      icon={<Settings size={13} color={colors.text} />}
                      onPress={() => setConfigTenant(tenant)}
                    />
                    {tenant.admin ? (
                      <Button
                        title={_t("Impersonate")}
                        style={{ height: 32, paddingHorizontal: 10 }}
                        icon={<UserCheck size={13} color={colors.primaryText} />}
                        onPress={() => handleImpersonate(tenant)}
                      />
                    ) : null}
                  </View>
                </View>

                {/* Primary Admin Card */}
                <View style={{ padding: 10, borderRadius: 10, backgroundColor: colors.cardMuted }}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textSubtle, textTransform: 'uppercase' }}>
                    {_t("Primary Admin")}
                  </Text>
                  {tenant.admin ? (
                    <>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text, marginTop: 2 }}>{adminName}</Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>{tenant.admin.email}</Text>
                    </>
                  ) : (
                    <Text style={{ fontSize: 12, color: colors.danger, fontWeight: '600', marginTop: 2 }}>
                      {_t("No Administrator")}
                    </Text>
                  )}
                </View>

                {/* 2x2 Metrics Grid */}
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Users")}</Text>
                    <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text }}>
                      {tenant.users?.total ?? 0}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Leads")}</Text>
                    <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text }}>
                      {tenant.leads?.total ?? 0}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Revenue")}</Text>
                    <Text style={{ fontSize: 17, fontWeight: '700', color: rev > 0 ? colors.success : colors.text }}>
                      {sym}{Math.round(rev).toLocaleString()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Activity size={11} color={colors.textSubtle} />
                      <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Activity")}</Text>
                    </View>
                    <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text }}>
                      {tenant.activities_count ?? 0}
                    </Text>
                  </View>
                </View>

                {/* Provisioned Apps */}
                {Array.isArray(tenant.apps) && tenant.apps.length > 0 ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
                    {tenant.apps.map((a: any, idx: number) => {
                      const appId = typeof a === 'string' ? a : a.app_id;
                      return <Badge key={`${appId}-${idx}`} label={String(appId).toUpperCase()} tone="info" />;
                    })}
                  </View>
                ) : null}
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* 2-Tab Tenant Config Modal (Organization + SMTP) */}
      <TenantConfigModal
        visible={Boolean(configTenant)}
        tenant={configTenant}
        enableAppsAndSecurity={false}
        onClose={() => setConfigTenant(null)}
        onSaved={loadAnalytics}
      />
    </View>
  );
}
