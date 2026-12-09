import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {
  GitMerge,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Check,
  X,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import { getLeadPhone, getLeadValue, formatMoney } from '../../../src/constants/leads';
import { notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type MatchBy = 'all' | 'email' | 'phone' | 'name';

export default function DeduplicateScreen() {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';

  const [matchBy, setMatchBy] = useState<MatchBy>('all');
  const [scanData, setScanData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Merge Wizard State
  const [activeCluster, setActiveCluster] = useState<any>(null);
  const [primaryId, setPrimaryId] = useState<number>(0);
  const [mergedName, setMergedName] = useState('');
  const [mergedEmail, setMergedEmail] = useState('');
  const [mergedPhone, setMergedPhone] = useState('');
  const [valueStrategy, setValueStrategy] = useState<'highest' | 'sum' | 'master'>('highest');
  const [mergedAgent, setMergedAgent] = useState('Unassigned');
  const [mergedTags, setMergedTags] = useState('');
  const [merging, setMerging] = useState(false);

  const runScan = useCallback(async (criteria: MatchBy = matchBy) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/leads?action=find_duplicates&match_by=${criteria}`);
      if (res.success) setScanData(res);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [matchBy]);

  useEffect(() => {
    runScan(matchBy);
  }, [matchBy, runScan]);

  const openMergeWizard = (cluster: any) => {
    const clusterLeads: any[] = cluster.leads || [];
    const master = clusterLeads[0] || {};
    const combinedTags = Array.from(
      new Set(
        clusterLeads
          .flatMap((l) => String(l.tags || '').split(','))
          .map((s) => s.trim())
          .filter(Boolean)
      )
    ).join(', ');

    setActiveCluster(cluster);
    setPrimaryId(Number(master.id || 0));
    setMergedName(master.name || '');
    setMergedEmail(master.email || clusterLeads.find((l) => l.email)?.email || '');
    setMergedPhone(getLeadPhone(master) || clusterLeads.map(getLeadPhone).find(Boolean) || '');
    setValueStrategy('highest');
    setMergedAgent(master.agent || 'Unassigned');
    setMergedTags(combinedTags);
  };

  const handleSelectMaster = (lead: any) => {
    setPrimaryId(Number(lead.id));
    setMergedName(lead.name || mergedName);
    if (lead.email) setMergedEmail(lead.email);
    if (getLeadPhone(lead)) setMergedPhone(getLeadPhone(lead));
    if (lead.agent) setMergedAgent(lead.agent);
  };

  const computeMergedValue = (): number => {
    if (!activeCluster?.leads) return 0;
    const vals = activeCluster.leads.map(getLeadValue);
    if (valueStrategy === 'sum') return vals.reduce((a: number, b: number) => a + b, 0);
    if (valueStrategy === 'master') {
      const m = activeCluster.leads.find((l: any) => Number(l.id) === Number(primaryId));
      return m ? getLeadValue(m) : 0;
    }
    return Math.max(0, ...vals);
  };

  const handleMerge = async () => {
    if (!activeCluster || !primaryId) return;
    const dupIds = (activeCluster.leads || [])
      .map((l: any) => Number(l.id))
      .filter((id: number) => id !== Number(primaryId));

    if (dupIds.length === 0) {
      notify(_t("Validation"), _t("Need at least one duplicate record to merge."));
      return;
    }

    setMerging(true);
    try {
      const res = await apiFetch('/leads?action=merge_leads', {
        method: 'POST',
        body: JSON.stringify({
          primary_lead_id: primaryId,
          duplicate_lead_ids: dupIds,
          merged_fields: {
            name: mergedName.trim(),
            email: mergedEmail.trim(),
            contact_number: mergedPhone.trim(),
            value: computeMergedValue(),
            agent: mergedAgent,
            tags: mergedTags.trim(),
          },
        }),
      });
      if (res.success) {
        notify(_t("Merged"), res.message || 'Duplicate records merged safely.');
        setActiveCluster(null);
        runScan(matchBy);
      } else {
        notify(_t("Merge Failed"), res.error || 'Could not merge leads.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setMerging(false);
    }
  };

  const clusters: any[] = scanData?.clusters || [];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => runScan(matchBy)} />}
      >
        {/* 4 KPIs */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard label={_t("Total Scanned")} value={scanData?.total_leads_scanned ?? 0} />
          <KpiCard label={_t("Clusters")} value={scanData?.total_clusters ?? 0} icon={<AlertTriangle size={16} color={colors.warning} />} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard label={_t("Redundant Leads")} value={scanData?.total_redundant_leads ?? 0} />
          <KpiCard
            label={_t("Health Score")}
            value={`${scanData?.workspace_health_score ?? 100}%`}
            icon={<ShieldCheck size={16} color={colors.success} />}
          />
        </View>

        {/* Criteria Filter + Rescan */}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {(
              [
                { k: 'all', l: 'All Criteria' },
                { k: 'email', l: 'Email' },
                { k: 'phone', l: 'Phone' },
                { k: 'name', l: 'Name' },
              ] as { k: MatchBy; l: string }[]
            ).map((c) => (
              <Button
                key={c.k}
                title={c.l}
                variant={matchBy === c.k ? 'primary' : 'outline'}
                style={{ height: 34, paddingHorizontal: 12 }}
                onPress={() => setMatchBy(c.k)}
              />
            ))}
          </ScrollView>
          <TouchableOpacity
            onPress={() => runScan(matchBy)}
            style={{
              height: 34,
              width: 34,
              borderRadius: 8,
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

        {clusters.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28, gap: 8 }}>
            <ShieldCheck size={28} color={colors.success} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
              {loading ? 'Scanning for duplicate clusters...' : 'Zero Duplicate Clusters Found'}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {_t("Your CRM directory is clean across")} {matchBy} {_t("matching rules.")}
            </Text>
          </Card>
        ) : (
          clusters.map((cluster, idx) => (
            <Card key={cluster.cluster_id || idx} style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, flex: 1 }}>
                  {_t("Cluster #")}{idx + 1}: {cluster.match_value}
                </Text>
                <Badge label={`${cluster.count} on ${String(cluster.match_field).toUpperCase()}`} tone="warning" />
              </View>

              {(cluster.leads || []).map((l: any) => (
                <View
                  key={l.id}
                  style={{
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: colors.cardMuted,
                    gap: 2,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                      #{l.id} {l.name}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>
                      {formatMoney(getLeadValue(l), currency)}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>
                    {l.email || '—'} • {getLeadPhone(l) || '—'}
                  </Text>
                  <Text style={{ fontSize: 10, color: colors.textSubtle }}>
                    {_t("Rep:")} {l.agent || 'Unassigned'} {_t("• Touchpoints:")} {l.activities_count ?? 0}
                  </Text>
                </View>
              ))}

              <Button
                title={_t("Open Merge Wizard")}
                icon={<GitMerge size={14} color={colors.primaryText} />}
                onPress={() => openMergeWizard(cluster)}
              />
            </Card>
          ))
        )}
      </ScrollView>

      {/* MERGE DUPLICATE LEADS WIZARD MODAL */}
      <KeyboardModal
        visible={Boolean(activeCluster)}
        onRequestClose={() => setActiveCluster(null)}
      >
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <GitMerge size={18} color={colors.accent} />
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("Merge Duplicate Leads")}</Text>
              </View>
              <TouchableOpacity onPress={() => setActiveCluster(null)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>{_t("1. Select Master Record")}</Text>
              {(activeCluster?.leads || []).map((l: any) => {
                const isMaster = Number(l.id) === Number(primaryId);
                return (
                  <TouchableOpacity
                    key={l.id}
                    onPress={() => handleSelectMaster(l)}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: 10,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: isMaster ? colors.accent : colors.border,
                      backgroundColor: isMaster ? colors.infoBg : colors.cardMuted,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                        {_t("Master #")}{l.id} — {l.name}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {formatMoney(getLeadValue(l), currency)} • {l.activities_count ?? 0} {_t("logs")}
                      </Text>
                    </View>
                    {isMaster ? <Check size={16} color={colors.accent} /> : null}
                  </TouchableOpacity>
                );
              })}

              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>{_t("2. Final Merged Values")}</Text>
              <FieldInput label={_t("Merged Name")} value={mergedName} onChangeText={setMergedName} />
              <FieldInput label={_t("Merged Email")} value={mergedEmail} onChangeText={setMergedEmail} autoCapitalize="none" />
              <FieldInput label={_t("Merged Phone")} value={mergedPhone} onChangeText={setMergedPhone} />

              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>
                {_t("Deal Value Strategy (")}{formatMoney(computeMergedValue(), currency)})
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {(
                  [
                    { k: 'highest', l: 'Highest' },
                    { k: 'sum', l: 'Sum All' },
                    { k: 'master', l: 'Keep Master' },
                  ] as const
                ).map((vs) => (
                  <Button
                    key={vs.k}
                    title={vs.l}
                    variant={valueStrategy === vs.k ? 'primary' : 'outline'}
                    style={{ flex: 1, height: 32 }}
                    onPress={() => setValueStrategy(vs.k)}
                  />
                ))}
              </View>

              <FieldInput label={_t("Merged Agent")} value={mergedAgent} onChangeText={setMergedAgent} />
              <FieldInput label={_t("Combined Tags")} value={mergedTags} onChangeText={setMergedTags} />

              <Card style={{ backgroundColor: colors.cardMuted }}>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>
                  {_t("All activities, payments, tasks, attachments, and proposals from merged duplicate leads will be preserved and consolidated under Master #")}{primaryId}.
                </Text>
              </Card>

              <Button
                title={`Merge into Master #${primaryId}`}
                loading={merging}
                onPress={handleMerge}
              />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
