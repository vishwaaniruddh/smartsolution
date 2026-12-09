import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {
  LayoutGrid,
  ShieldCheck,
  Users,
  Wallet,
  Package,
  Headphones,
  Sparkles,
  CircleDollarSign,
  Plus,
  Trash2,
  Save,
  X,
  CreditCard,
  RefreshCw,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

const APP_VISUALS: Record<string, { icon: any; color: string; statusLabel: string }> = {
  crm: { icon: Sparkles, color: '#06b6d4', statusLabel: 'Active Module' },
  hrms: { icon: Users, color: '#3b82f6', statusLabel: 'Active Module' },
  accounting: { icon: Wallet, color: '#8b5cf6', statusLabel: 'Available' },
  inventory: { icon: Package, color: '#f97316', statusLabel: 'Available' },
  servicedesk: { icon: Headphones, color: '#a78bfa', statusLabel: 'Active Module' },
};

interface PricingPlanDraft {
  id: string | number;
  app_id: string;
  plan_name: string;
  base_fee: string;
  included_users: string;
  additional_user_fee: string;
  billing_cycle: 'Monthly' | 'Yearly';
  isNew?: boolean;
}

export default function SuperadminAppsScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [apps, setApps] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | 'Active' | 'Available'>('All');
  const [loading, setLoading] = useState(true);

  // Pricing Modal State
  const [pricingApp, setPricingApp] = useState<any>(null);
  const [plans, setPlans] = useState<PricingPlanDraft[]>([]);
  const [plansLoading, setPlansLoading] = useState(false);

  const loadApps = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/apps');
      if (res.success && Array.isArray(res.data)) {
        setApps(res.data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApps();
  }, [loadApps]);

  const fetchPlansForApp = async (app: any) => {
    setPricingApp(app);
    setPlansLoading(true);
    try {
      const res = await apiFetch(`/subscriptions/plans?app_id=${app.id}`);
      if (res.success && Array.isArray(res.data)) {
        setPlans(
          res.data.map((p: any) => ({
            id: p.id,
            app_id: p.app_id,
            plan_name: p.plan_name || '',
            base_fee: String(p.base_fee ?? 0),
            included_users: String(p.included_users ?? 1),
            additional_user_fee: String(p.additional_user_fee ?? 0),
            billing_cycle: p.billing_cycle === 'Yearly' ? 'Yearly' : 'Monthly',
            isNew: false,
          }))
        );
      } else {
        setPlans([]);
      }
    } catch {
      notify(_t("Error"), _t("Failed to fetch pricing plans."));
    } finally {
      setPlansLoading(false);
    }
  };

  const handleAddDraftPlan = () => {
    if (!pricingApp) return;
    setPlans((prev) => [
      ...prev,
      {
        id: 'new_' + Date.now(),
        app_id: pricingApp.id,
        plan_name: '',
        base_fee: '0',
        included_users: '1',
        additional_user_fee: '0',
        billing_cycle: 'Monthly',
        isNew: true,
      },
    ]);
  };

  const updatePlanField = (id: string | number, field: keyof PricingPlanDraft, value: string) => {
    setPlans((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
  };

  const handleSavePlan = async (plan: PricingPlanDraft) => {
    if (!plan.plan_name.trim()) {
      notify(_t("Validation"), _t("Plan Name is required."));
      return;
    }
    try {
      const method = plan.isNew ? 'POST' : 'PUT';
      const res = await apiFetch('/subscriptions/plans', {
        method,
        body: JSON.stringify({
          ...(plan.isNew ? {} : { id: plan.id }),
          app_id: plan.app_id,
          plan_name: plan.plan_name.trim(),
          billing_cycle: plan.billing_cycle,
          base_fee: parseFloat(plan.base_fee) || 0,
          included_users: parseInt(plan.included_users, 10) || 1,
          additional_user_fee: parseFloat(plan.additional_user_fee) || 0,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Pricing plan saved.');
        if (pricingApp) fetchPlansForApp(pricingApp);
      } else {
        notify(_t("Error"), res.error || 'Failed to save pricing plan.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const handleDeletePlan = async (plan: PricingPlanDraft) => {
    if (plan.isNew) {
      setPlans((prev) => prev.filter((p) => p.id !== plan.id));
      return;
    }
    const ok = await confirmAction(_t("Delete Plan"), `Remove pricing plan '${plan.plan_name}'?`, 'Remove', true);
    if (!ok) return;

    try {
      const res = await apiFetch(`/subscriptions/plans?id=${plan.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Removed"), _t("Pricing plan removed."));
        if (pricingApp) fetchPlansForApp(pricingApp);
      } else {
        notify(_t("Error"), res.error || 'Failed to delete plan.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const activeCount = apps.filter((a) => Boolean(a.is_active)).length;

  const filtered = useMemo(() => {
    return apps.filter((a) => {
      const isActive = Boolean(a.is_active);
      if (category === 'Active' && !isActive) return false;
      if (category === 'Available' && isActive) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (a.name || '').toLowerCase().includes(q) || (a.description || '').toLowerCase().includes(q);
    });
  }, [apps, category, search]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadApps} />}
      >
        {/* Summary KPI Widgets */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Cataloged Modules")}
            value={apps.length}
            icon={<LayoutGrid size={18} color={colors.accent} />}
          />
          <KpiCard
            label={_t("Active Licenses")}
            value={activeCount}
            icon={<ShieldCheck size={18} color={colors.success} />}
          />
        </View>

        {/* Search + Refresh */}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <FieldInput
              value={search}
              onChangeText={setSearch}
              placeholder={_t("Search application modules...")}
            />
          </View>
          <TouchableOpacity
            onPress={loadApps}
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

        {/* Category Tabs */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['All', 'Active', 'Available'] as const).map((cat) => (
            <Button
              key={cat}
              title={`${cat} Modules`}
              variant={category === cat ? 'primary' : 'outline'}
              style={{ flex: 1, height: 34, paddingHorizontal: 8 }}
              onPress={() => setCategory(cat)}
            />
          ))}
        </View>

        {/* App Cards */}
        {filtered.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? 'Loading application modules...' : 'No modules found matching filters.'}
            </Text>
          </Card>
        ) : (
          filtered.map((app) => {
            const vis = APP_VISUALS[app.id] || {
              icon: LayoutGrid,
              color: colors.accent,
              statusLabel: app.is_active ? 'Active Module' : 'Available',
            };
            const IconComp = vis.icon;
            const isActive = Boolean(app.is_active);

            return (
              <Card key={app.id} style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 10,
                      backgroundColor: `${vis.color}20`,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <IconComp size={22} color={vis.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{app.name}</Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {_t("Category:")} {app.category || 'Enterprise'}
                    </Text>
                  </View>
                  <Badge
                    label={isActive ? 'Active Module' : 'Available'}
                    tone={isActive ? 'success' : 'warning'}
                  />
                </View>

                <Text style={{ fontSize: 13, color: colors.textMuted, lineHeight: 19 }}>{app.description}</Text>

                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: 6,
                    borderTopWidth: 1,
                    borderTopColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Developer: SAR Solutions")}</Text>
                  <Button
                    title={_t("Configure Pricing")}
                    variant="outline"
                    style={{ height: 34, paddingHorizontal: 12 }}
                    icon={<CircleDollarSign size={14} color={colors.accent} />}
                    onPress={() => fetchPlansForApp(app)}
                  />
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* Configure Pricing Modal */}
      <KeyboardModal
        visible={Boolean(pricingApp)}
        onRequestClose={() => setPricingApp(null)}
      >
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <CreditCard size={18} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                    {pricingApp?.name} {_t("— Pricing")}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                    {_t("Define subscription tiers and billing models")}
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setPricingApp(null)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
              {plansLoading ? (
                <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center', paddingVertical: 20 }}>
                  {_t("Loading pricing plans...")}
                </Text>
              ) : plans.length === 0 ? (
                <Card style={{ alignItems: 'center', paddingVertical: 24, backgroundColor: colors.cardMuted }}>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    {_t("No pricing plans configured for this module.")}
                  </Text>
                </Card>
              ) : (
                plans.map((plan) => (
                  <Card key={String(plan.id)} style={{ gap: 10, backgroundColor: colors.cardMuted }}>
                    <FieldInput
                      label={_t("Plan Name *")}
                      value={plan.plan_name}
                      onChangeText={(v) => updatePlanField(plan.id, 'plan_name', v)}
                      placeholder={_t("e.g. Starter, Pro, Enterprise")}
                    />

                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Billing Cycle")}</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {(['Monthly', 'Yearly'] as const).map((cycle) => (
                        <Button
                          key={cycle}
                          title={cycle}
                          variant={plan.billing_cycle === cycle ? 'primary' : 'outline'}
                          style={{ flex: 1, height: 34 }}
                          onPress={() => updatePlanField(plan.id, 'billing_cycle', cycle)}
                        />
                      ))}
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <FieldInput
                          label={_t("Base Fee ($)")}
                          value={plan.base_fee}
                          onChangeText={(v) => updatePlanField(plan.id, 'base_fee', v)}
                          keyboardType="decimal-pad"
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <FieldInput
                          label={_t("Included Users")}
                          value={plan.included_users}
                          onChangeText={(v) => updatePlanField(plan.id, 'included_users', v)}
                          keyboardType="number-pad"
                        />
                      </View>
                    </View>

                    <FieldInput
                      label={_t("Extra User Fee ($)")}
                      value={plan.additional_user_fee}
                      onChangeText={(v) => updatePlanField(plan.id, 'additional_user_fee', v)}
                      keyboardType="decimal-pad"
                    />

                    <View style={{ flexDirection: 'row', gap: 8, paddingTop: 4 }}>
                      <Button
                        title={_t("Remove")}
                        variant="outline"
                        style={{ flex: 1, height: 36 }}
                        icon={<Trash2 size={14} color={colors.danger} />}
                        onPress={() => handleDeletePlan(plan)}
                      />
                      <Button
                        title={plan.isNew ? 'Create Plan' : 'Update Plan'}
                        style={{ flex: 1, height: 36 }}
                        icon={<Save size={14} color={colors.primaryText} />}
                        onPress={() => handleSavePlan(plan)}
                      />
                    </View>
                  </Card>
                ))
              )}

              <Button
                title={_t("Add New Pricing Plan")}
                variant="outline"
                onPress={handleAddDraftPlan}
                icon={<Plus size={15} color={colors.text} />}
              />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
