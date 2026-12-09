import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  Switch,
  TouchableOpacity,
} from 'react-native';
import {
  Bot,
  Users,
  Check,
  Save,
  Zap,
  RefreshCw,
  ArrowRight,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard } from '../../../src/components/ui/Primitives';
import { notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

const ALGORITHMS = [
  { key: 'round_robin', label: 'Round Robin', desc: 'Rotate leads sequentially across eligible sales reps.' },
  { key: 'load_balanced', label: 'Load Balanced (Capacity)', desc: 'Route to rep with fewest active open deals.' },
  { key: 'territory_based', label: 'Territory & Region Based', desc: 'Match phone prefix & region keywords first.' },
  { key: 'performance_weighted', label: 'Performance Weighted', desc: 'Prioritize top-converting reps automatically.' },
] as const;

export default function AutoDelegationScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { colors } = useTheme();

  const [isEnabled, setIsEnabled] = useState(true);
  const [algorithm, setAlgorithm] = useState<string>('round_robin');
  const [autoDelegateLeads, setAutoDelegateLeads] = useState(true);
  const [autoDelegateSales, setAutoDelegateSales] = useState(true);
  const [autoAccept, setAutoAccept] = useState(true);
  const [maxActiveCap, setMaxActiveCap] = useState('0');
  const [eligibleIds, setEligibleIds] = useState<number[]>([]);

  const [allReps, setAllReps] = useState<any[]>([]);
  const [stats, setStats] = useState({ unassigned_leads: 0, total_active_leads: 0, rep_distribution: [] as any[] });
  const [batchSummary, setBatchSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [runningBatch, setRunningBatch] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/auto-delegation-settings');
      if (res.success) {
        const s = res.settings || {};
        setIsEnabled(Boolean(Number(s.is_enabled ?? 1)));
        setAlgorithm(s.algorithm || 'round_robin');
        setAutoDelegateLeads(Boolean(Number(s.auto_delegate_leads ?? 1)));
        setAutoDelegateSales(Boolean(Number(s.auto_delegate_sales ?? 1)));
        setAutoAccept(Boolean(Number(s.auto_accept ?? 1)));
        setMaxActiveCap(String(s.max_active_cap ?? 0));

        let ids: number[] = [];
        if (Array.isArray(s.eligible_agents)) ids = s.eligible_agents.map(Number);
        else if (typeof s.eligible_agents === 'string' && s.eligible_agents) {
          try {
            ids = JSON.parse(s.eligible_agents).map(Number);
          } catch {
            ids = [];
          }
        }
        setEligibleIds(ids);

        if (Array.isArray(res.all_reps)) setAllReps(res.all_reps);
        if (res.stats) setStats(res.stats);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const toggleRep = (id: number) => {
    setEligibleIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await apiFetch('/auto-delegation-settings', {
        method: 'POST',
        body: JSON.stringify({
          is_enabled: isEnabled ? 1 : 0,
          algorithm,
          auto_delegate_leads: autoDelegateLeads ? 1 : 0,
          auto_delegate_sales: autoDelegateSales ? 1 : 0,
          auto_accept: autoAccept ? 1 : 0,
          max_active_cap: parseInt(maxActiveCap, 10) || 0,
          eligible_agents: eligibleIds,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Auto-delegation settings saved.');
        loadSettings();
      } else {
        notify(_t("Error"), res.error || 'Could not save settings.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSaving(false);
    }
  };

  const handleBatchDelegate = async () => {
    setRunningBatch(true);
    try {
      const res = await apiFetch('/auto-delegation-settings?action=batch_delegate', {
        method: 'POST',
        body: JSON.stringify({ entity_type: 'lead' }),
      });
      if (res.success) {
        setBatchSummary(res.data || res);
        notify(_t("Batch Complete"), res.message || 'Unassigned leads delegated.');
        loadSettings();
      } else {
        notify(_t("Failed"), res.error || 'Batch delegation failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setRunningBatch(false);
    }
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadSettings} />}
    >
      {/* Quick Nav + Refresh */}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button
          title={_t("View Leads Table")}
          variant="outline"
          style={{ flex: 1, height: 36 }}
          icon={<ArrowRight size={14} color={colors.accent} />}
          onPress={() => router.push('/(app)/leads/leads')}
        />
        <TouchableOpacity
          onPress={loadSettings}
          style={{
            height: 36,
            width: 36,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.card,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <RefreshCw size={15} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Master Toggle Banner */}
      <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
          <Bot size={20} color={isEnabled ? colors.success : colors.textSubtle} />
          <View>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{_t("Auto-Delegation Engine")}</Text>
            <Badge label={isEnabled ? _t("Engine Active") : _t("Engine Inactive")} tone={isEnabled ? 'success' : 'neutral'} />
          </View>
        </View>
        <Switch value={isEnabled} onValueChange={setIsEnabled} />
      </Card>

      {/* 3 Workload KPIs */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <KpiCard label={_t("Unassigned")} value={stats.unassigned_leads} />
        <KpiCard label={_t("Active Pipeline")} value={stats.total_active_leads} />
        <KpiCard label={_t("Sales Pool")} value={allReps.length} />
      </View>

      {/* Batch Trigger */}
      <Button
        title={`Auto-Delegate All ${stats.unassigned_leads} Waiting Leads`}
        loading={runningBatch}
        icon={<Zap size={15} color={colors.primaryText} />}
        onPress={handleBatchDelegate}
      />

      {batchSummary ? (
        <Card style={{ backgroundColor: colors.successBg, borderColor: colors.success, gap: 4 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.success }}>{_t("Batch Delegation Finished")}</Text>
          <Text style={{ fontSize: 12, color: colors.text }}>
            {_t("Delegated:")} {batchSummary.delegated_count ?? batchSummary.count ?? 'Processed'}
          </Text>
        </Card>
      ) : null}

      {/* Section 1: Algorithm Selector */}
      <Card style={{ gap: 10 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("1. Distribution Algorithm")}</Text>
        {ALGORITHMS.map((alg) => {
          const active = algorithm === alg.key;
          return (
            <TouchableOpacity
              key={alg.key}
              onPress={() => setAlgorithm(alg.key)}
              style={{
                padding: 12,
                borderRadius: 10,
                borderWidth: 1.5,
                borderColor: active ? colors.accent : colors.border,
                backgroundColor: active ? colors.infoBg : colors.cardMuted,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{alg.label}</Text>
              <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{alg.desc}</Text>
            </TouchableOpacity>
          );
        })}
      </Card>

      {/* Section 2: Scope & Capacity Cap */}
      <Card style={{ gap: 12 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("2. Scope & Routing Rules")}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 13, color: colors.text }}>{_t("Delegate New Inbound Leads")}</Text>
          <Switch value={autoDelegateLeads} onValueChange={setAutoDelegateLeads} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 13, color: colors.text }}>{_t("Delegate Converted Deals")}</Text>
          <Switch value={autoDelegateSales} onValueChange={setAutoDelegateSales} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 13, color: colors.text }}>{_t("Direct Auto-Acceptance")}</Text>
          <Switch value={autoAccept} onValueChange={setAutoAccept} />
        </View>
        <FieldInput
          label={_t("Max Active Lead Capacity Cap per Rep (0 = Unlimited)")}
          value={maxActiveCap}
          onChangeText={setMaxActiveCap}
          keyboardType="number-pad"
        />
      </Card>

      {/* Section 3: Eligible Reps Pool */}
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Users size={15} color={colors.accent} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("3. Eligible Sales Pool")}</Text>
          </View>
          <Button
            title={_t("Include All")}
            variant="outline"
            style={{ height: 28, paddingHorizontal: 10 }}
            onPress={() => setEligibleIds(allReps.map((r) => r.id))}
          />
        </View>

        {allReps.map((rep) => {
          const selected = eligibleIds.length === 0 || eligibleIds.includes(rep.id);
          const statRow = stats.rep_distribution?.find((d: any) => Number(d.id) === Number(rep.id));
          return (
            <TouchableOpacity
              key={rep.id}
              onPress={() => toggleRep(rep.id)}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: 10,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: selected ? colors.accent : colors.border,
                backgroundColor: selected ? colors.infoBg : colors.cardMuted,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{rep.full_name}</Text>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>
                  {rep.role} • {statRow?.active_leads ?? 0} {_t("active deals")}
                </Text>
              </View>
              {selected ? <Check size={16} color={colors.success} /> : null}
            </TouchableOpacity>
          );
        })}

        <Button
          title={_t("Save Algorithm Settings")}
          loading={saving}
          icon={<Save size={15} color={colors.primaryText} />}
          onPress={handleSave}
        />
      </Card>
    </ScrollView>
  );
}
