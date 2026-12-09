import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Target, Settings, X, Save } from 'lucide-react-native';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../ui/Primitives';
import { formatMoney } from '../../constants/leads';
import { notify } from '../../utils/feedback';
import { useI18n } from '../../i18n/I18nContext';

export const QuotaWidget: React.FC = () => {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isManager = ['Superadmin', 'Admin', 'Manager'].includes(user?.role || '');
  const currency = user?.currency_symbol || '₹';

  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const defaultQuarter = `${now.getFullYear()}-Q${Math.ceil((now.getMonth() + 1) / 3)}`;

  const [periodType, setPeriodType] = useState<'monthly' | 'quarterly'>('monthly');
  const [periodLabel, setPeriodLabel] = useState(defaultMonth);
  const [summary, setSummary] = useState<any>(null);
  const [agents, setAgents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Manager Quota Edit Modal
  const [managerOpen, setManagerOpen] = useState(false);
  const [draftTargets, setDraftTargets] = useState<Record<string, { amount: string; deals: string }>>({});
  const [savingQuotas, setSavingQuotas] = useState(false);

  const loadQuotas = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/quotas?period_type=${periodType}&period_label=${periodLabel}`);
      if (res.success) {
        setSummary(res.summary || null);
        setAgents(Array.isArray(res.agents) ? res.agents : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [periodType, periodLabel]);

  useEffect(() => {
    loadQuotas();
  }, [loadQuotas]);

  const openManager = () => {
    const map: Record<string, { amount: string; deals: string }> = {};
    agents.forEach((a) => {
      map[a.agent_name] = {
        amount: String(a.target_amount ?? 0),
        deals: String(a.target_deals_count ?? 0),
      };
    });
    setDraftTargets(map);
    setManagerOpen(true);
  };

  const handleSaveQuotas = async () => {
    setSavingQuotas(true);
    try {
      const quotasPayload = Object.entries(draftTargets).map(([agent_name, cfg]) => ({
        agent_name,
        target_amount: parseFloat(cfg.amount) || 0,
        target_deals_count: parseInt(cfg.deals, 10) || 0,
      }));
      const res = await apiFetch('/quotas', {
        method: 'POST',
        body: JSON.stringify({
          period_type: periodType,
          period_label: periodLabel,
          quotas: quotasPayload,
        }),
      });
      if (res.success) {
        notify(_t("Updated"), res.message || 'Quotas saved successfully.');
        setManagerOpen(false);
        loadQuotas();
      } else {
        notify(_t("Error"), res.error || 'Failed to save quotas.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSavingQuotas(false);
    }
  };

  const pct = Math.min(100, Math.max(0, Number(summary?.team_attainment_percentage ?? 0)));
  // Semi-circular radial arc geometry
  const radius = 56;
  const cx = 75;
  const cy = 70;
  const arcLen = Math.PI * radius;
  const dashOffset = arcLen - (pct / 100) * arcLen;

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Target size={17} color={colors.accent} />
          <View>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Quota Pacing (")}{periodLabel})</Text>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>
              {loading ? _t("Refreshing...") : `${summary?.agents_on_track ?? 0}/${summary?.total_agents ?? 0} reps on track`}
            </Text>
          </View>
        </View>
        {isManager ? (
          <Button
            title={_t("Set Quotas")}
            variant="outline"
            style={{ height: 30, paddingHorizontal: 10 }}
            icon={<Settings size={12} color={colors.text} />}
            onPress={openManager}
          />
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button
          title={_t("Monthly")}
          variant={periodType === 'monthly' ? 'primary' : 'outline'}
          style={{ flex: 1, height: 32 }}
          onPress={() => {
            setPeriodType('monthly');
            setPeriodLabel(defaultMonth);
          }}
        />
        <Button
          title={_t("Quarterly")}
          variant={periodType === 'quarterly' ? 'primary' : 'outline'}
          style={{ flex: 1, height: 32 }}
          onPress={() => {
            setPeriodType('quarterly');
            setPeriodLabel(defaultQuarter);
          }}
        />
      </View>

      {/* Radial Gauge + Summary */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={150} height={85} viewBox="0 0 150 85">
            <Path
              d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
              fill="none"
              stroke={colors.cardMuted}
              strokeWidth={12}
              strokeLinecap="round"
            />
            <Path
              d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
              fill="none"
              stroke={pct >= 80 ? colors.success : pct >= 40 ? colors.warning : colors.accent}
              strokeWidth={12}
              strokeDasharray={`${arcLen}`}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
            />
          </Svg>
          <Text style={{ position: 'absolute', bottom: 8, fontSize: 18, fontWeight: '800', color: colors.text }}>
            {pct}%
          </Text>
        </View>

        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontSize: 12, color: colors.textMuted }}>
            {_t("Won:")} <Text style={{ fontWeight: '700', color: colors.success }}>{formatMoney(summary?.team_won, currency)}</Text>
          </Text>
          <Text style={{ fontSize: 12, color: colors.textMuted }}>
            {_t("Target:")} <Text style={{ fontWeight: '700', color: colors.text }}>{formatMoney(summary?.team_target, currency)}</Text>
          </Text>
          <Text style={{ fontSize: 12, color: colors.textMuted }}>
            {_t("Projected:")} <Text style={{ fontWeight: '700', color: colors.info }}>{summary?.team_projected_percentage ?? 0}%</Text>
          </Text>
        </View>
      </View>

      {/* Per Rep Progress Bars */}
      {agents.slice(0, 6).map((a) => {
        const repPct = Math.min(100, Math.max(0, Number(a.attainment_percentage ?? 0)));
        return (
          <View key={a.agent_name} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>{a.agent_name}</Text>
              <Text style={{ fontSize: 11, color: colors.textMuted }}>
                {formatMoney(a.actual_won_amount, currency)} / {formatMoney(a.target_amount, currency)} ({repPct}%)
              </Text>
            </View>
            <View style={{ height: 7, borderRadius: 4, backgroundColor: colors.cardMuted, overflow: 'hidden' }}>
              <View
                style={{
                  width: `${repPct}%`,
                  height: '100%',
                  backgroundColor: repPct >= 100 ? colors.success : colors.accent,
                  borderRadius: 4,
                }}
              />
            </View>
          </View>
        );
      })}

      {/* Manager Set Quotas Modal */}
      <KeyboardModal visible={managerOpen} onRequestClose={() => setManagerOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {_t("Quota Manager (")}{periodLabel})
              </Text>
              <TouchableOpacity onPress={() => setManagerOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
              {agents.map((a) => {
                const draft = draftTargets[a.agent_name] || { amount: '0', deals: '0' };
                return (
                  <Card key={a.agent_name} style={{ gap: 8, backgroundColor: colors.cardMuted }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{a.agent_name}</Text>
                      <Badge label={`Current: ${a.attainment_percentage}%`} tone="info" />
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ flex: 2 }}>
                        <FieldInput
                          label={`Target Revenue (${currency})`}
                          value={draft.amount}
                          keyboardType="decimal-pad"
                          onChangeText={(v) =>
                            setDraftTargets((p) => ({
                              ...p,
                              [a.agent_name]: { ...draft, amount: v },
                            }))
                          }
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <FieldInput
                          label={_t("Deals Goal")}
                          value={draft.deals}
                          keyboardType="number-pad"
                          onChangeText={(v) =>
                            setDraftTargets((p) => ({
                              ...p,
                              [a.agent_name]: { ...draft, deals: v },
                            }))
                          }
                        />
                      </View>
                    </View>
                  </Card>
                );
              })}
              <Button
                title={_t("Save Rep Quotas")}
                loading={savingQuotas}
                icon={<Save size={14} color={colors.primaryText} />}
                onPress={handleSaveQuotas}
              />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </Card>
  );
};
