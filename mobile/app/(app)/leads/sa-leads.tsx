import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ScrollView,
  Linking,
} from 'react-native';
import {
  Plus,
  Users,
  Clock,
  TrendingUp,
  CheckCircle2,
  Check,
  X,
  Phone,
  Mail,
  MessageSquare,
  Edit3,
  Sparkles,
  FileText,
  ArrowRightLeft,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard } from '../../../src/components/ui/Primitives';
import { LeadFormModal } from '../../../src/components/leads/LeadFormModal';
import { LeadDetailSheetModal } from '../../../src/components/leads/LeadDetailSheetModal';
import {
  AIInsightsModal,
  ProposalBuilderModal,
  LeadConvertModal,
  StageTransitionModal,
} from '../../../src/components/leads/LeadToolsModals';
import {
  PIPELINE_STAGES,
  normalizeStage,
  getStageTone,
  getAllowedNextStages,
  getLeadPhone,
  getLeadValue,
  getScoreTier,
  getDaysSinceUpdate,
  parseTagsList,
  formatMoney,
} from '../../../src/constants/leads';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

const DELEGATION_FILTERS = ['All', 'Pending', 'Accepted', 'Rejected'] as const;

export default function SALeadsScreen() {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';
  const fullName = `${user?.first_name || ''} ${user?.last_name || ''}`.trim();

  const [leads, setLeads] = useState<any[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const [territories, setTerritories] = useState<any[]>([]);
  const [tagsList, setTagsList] = useState<any[]>([]);
  const [agents, setAgents] = useState<string[]>([]);
  const [customFields, setCustomFields] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [delegationFilter, setDelegationFilter] = useState<(typeof DELEGATION_FILTERS)[number]>('All');

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<any>(null);
  const [detailLead, setDetailLead] = useState<any>(null);
  const [aiLead, setAiLead] = useState<any>(null);
  const [proposalLead, setProposalLead] = useState<any>(null);
  const [convertLead, setConvertLead] = useState<any>(null);
  const [transitionState, setTransitionState] = useState<{ lead: any; stage: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, sRes, tRes, tgRes, uRes, cfRes] = await Promise.all([
        apiFetch('/leads').catch(() => ({ success: false })),
        apiFetch('/lead-sources').catch(() => ({ success: false })),
        apiFetch('/territories').catch(() => ({ success: false })),
        apiFetch('/tags').catch(() => ({ success: false })),
        apiFetch('/users').catch(() => ({ success: false })),
        apiFetch('/custom-fields').catch(() => ({ success: false })),
      ]);

      if (lRes?.success && Array.isArray(lRes.data)) {
        const all = lRes.data;
        const mine =
          user?.role === 'Sales Associate' || !fullName
            ? all
            : all.filter((l: any) => (l.agent || '').toLowerCase() === fullName.toLowerCase());
        setLeads(mine.length > 0 || user?.role === 'Sales Associate' ? mine : all);
      }
      if (sRes?.success && Array.isArray(sRes.data)) setSources(sRes.data.map((s: any) => s.name));
      if (tRes?.success && Array.isArray(tRes.data)) setTerritories(tRes.data);
      if (tgRes?.success && Array.isArray(tgRes.data)) setTagsList(tgRes.data);
      if (uRes?.success && Array.isArray(uRes.data)) {
        setAgents(
          uRes.data
            .filter((u: any) => ['Sales Associate', 'Manager', 'Admin'].includes(u.role))
            .map((u: any) => `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email)
        );
      }
      if (cfRes?.success && Array.isArray(cfRes.data)) setCustomFields(cfRes.data);
    } finally {
      setLoading(false);
    }
  }, [fullName, user?.role]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleDelegation = async (leadId: number, status: 'Accepted' | 'Rejected') => {
    try {
      const res = await apiFetch('/leads', {
        method: 'PUT',
        body: JSON.stringify({ id: leadId, delegation_status: status }),
      });
      if (res.success) {
        notify(_t("Delegation Updated"), `Lead ${status.toLowerCase()}.`);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Could not update delegation.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const handleRecycleLead = async (lead: any) => {
    const ok = await confirmAction(_t("Recycle Lead"), `Move ${lead.name} back to active New pool?`, 'Recycle');
    if (!ok) return;
    try {
      const res = await apiFetch('/leads?action=recycle_lead', {
        method: 'POST',
        body: JSON.stringify({ lead_id: lead.id }),
      });
      if (res.success) {
        notify(_t("Recycled"), res.message || 'Lead recycled.');
        setDetailLead(null);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Recycle failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const metrics = useMemo(() => {
    const pendingCount = leads.filter((l) => l.delegation_status === 'Pending').length;
    const activeCount = leads.filter((l) => {
      const s = normalizeStage(l.status);
      return (l.delegation_status === 'Accepted' || !l.delegation_status) && s !== 'Closed' && s !== 'Lost';
    }).length;
    const convertedCount = leads.filter((l) => normalizeStage(l.status) === 'Closed').length;
    const totalVolume = leads.reduce((sum, l) => sum + getLeadValue(l), 0);
    return { pendingCount, activeCount, convertedCount, totalVolume };
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      const phone = getLeadPhone(l).toLowerCase();
      const matchesSearch =
        !q ||
        (l.name || '').toLowerCase().includes(q) ||
        (l.email || '').toLowerCase().includes(q) ||
        phone.includes(q) ||
        (l.company_name || l.account_name || '').toLowerCase().includes(q) ||
        (l.source || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All' || normalizeStage(l.status) === statusFilter;
      const dStatus = l.delegation_status || 'Accepted';
      const matchesDelegation = delegationFilter === 'All' || dStatus === delegationFilter;
      return matchesSearch && matchesStatus && matchesDelegation;
    });
  }, [leads, search, statusFilter, delegationFilter]);

  const getDelegationTone = (d?: string) => {
    if (d === 'Accepted') return 'success';
    if (d === 'Pending') return 'warning';
    if (d === 'Rejected') return 'danger';
    return 'neutral';
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={filteredLeads}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAll} />}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {/* Header Row */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("My Assigned Leads")}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {_t("Accept delegated leads, log interactions & convert deals")}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setEditingLead(null);
                  setFormOpen(true);
                }}
                style={{
                  height: 38,
                  paddingHorizontal: 14,
                  borderRadius: 10,
                  backgroundColor: colors.primary,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Plus size={16} color={colors.primaryText} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primaryText }}>{_t("Add Lead")}</Text>
              </TouchableOpacity>
            </View>

            {/* 4 KPI Cards */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("Total Assigned")}
                value={leads.length}
                subtitle={_t("Your lead book")}
                icon={<Users size={16} color={colors.info} />}
              />
              <KpiCard
                label={_t("Pending Acceptance")}
                value={metrics.pendingCount}
                subtitle={_t("Needs your decision")}
                icon={<Clock size={16} color={colors.warning} />}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("Active In Pipeline")}
                value={metrics.activeCount}
                subtitle={_t("Accepted & active")}
                icon={<TrendingUp size={16} color={colors.primary} />}
              />
              <KpiCard
                label={_t("Converted (Won)")}
                value={metrics.convertedCount}
                subtitle={`${formatMoney(metrics.totalVolume, currency)} volume`}
                icon={<CheckCircle2 size={16} color={colors.success} />}
              />
            </View>

            {/* Search */}
            <FieldInput
              value={search}
              onChangeText={setSearch}
              placeholder={_t("Search name, email, phone, company, source...")}
            />

            {/* Delegation Status Filter */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {DELEGATION_FILTERS.map((df) => {
                const active = delegationFilter === df;
                const count = df === 'Pending' ? metrics.pendingCount : undefined;
                return (
                  <TouchableOpacity
                    key={df}
                    onPress={() => setDelegationFilter(df)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active ? colors.primary : colors.card,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: active ? colors.primaryText : colors.text }}>
                      {df === 'All' ? _t("All Delegations") : df}
                      {count !== undefined && count > 0 ? ` (${count})` : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Stage Filter */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {['All', ...PIPELINE_STAGES].map((st) => {
                const active = statusFilter === st;
                return (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setStatusFilter(st)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: active ? colors.info : colors.border,
                      backgroundColor: active ? `${colors.info}18` : colors.card,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: active ? colors.info : colors.textMuted }}>
                      {st === 'All' ? _t("All Stages") : st === 'Closed' ? 'Closed-Won' : st === 'Lost' ? 'Closed-Lost' : st}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          <Card>
            <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 20 }}>
              {_t("No assigned leads match the selected filters.")}
            </Text>
          </Card>
        }
        renderItem={({ item }) => {
          const stage = normalizeStage(item.status);
          const phone = getLeadPhone(item);
          const val = getLeadValue(item);
          const scoreTier = getScoreTier(Number(item.lead_score || 0));
          const daysIdle = getDaysSinceUpdate(item);
          const tags = parseTagsList(item.tags);
          const nextStages = getAllowedNextStages(stage);
          const isPending = item.delegation_status === 'Pending';

          return (
            <Card style={{ gap: 10 }}>
              <TouchableOpacity onPress={() => setDetailLead(item)} activeOpacity={0.85} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{item.name}</Text>
                    {item.company_name || item.account_name ? (
                      <Text style={{ fontSize: 12, color: colors.textMuted }}>
                        {item.company_name || item.account_name}
                      </Text>
                    ) : null}
                  </View>
                  <Badge label={stage} tone={getStageTone(stage)} />
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <Badge
                    label={item.delegation_status || 'Direct'}
                    tone={getDelegationTone(item.delegation_status)}
                  />
                  <Badge label={`${scoreTier.label} (${item.lead_score || 0})`} tone={scoreTier.tone} />
                  {daysIdle > 7 && stage !== 'Closed' && stage !== 'Lost' ? (
                    <Badge label={`${daysIdle}d idle`} tone="danger" />
                  ) : null}
                  {item.source ? <Badge label={item.source} tone="neutral" /> : null}
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: colors.success }}>
                    {formatMoney(val, currency)}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                    {phone || item.email || 'No contact info'}
                  </Text>
                </View>

                {tags.length > 0 ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                    {tags.map((tg) => (
                      <View
                        key={tg}
                        style={{
                          paddingHorizontal: 7,
                          paddingVertical: 2,
                          borderRadius: 6,
                          backgroundColor: colors.cardMuted,
                        }}
                      >
                        <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '600' }}>#{tg}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </TouchableOpacity>

              {/* Inline Delegation Accept / Decline for Pending */}
              {isPending ? (
                <View style={{ flexDirection: 'row', gap: 8, paddingTop: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <Button
                    title={_t("Accept Lead")}
                    onPress={() => handleDelegation(item.id, 'Accepted')}
                    icon={<Check size={14} color={colors.primaryText} />}
                    style={{ flex: 1, height: 34 }}
                  />
                  <Button
                    title={_t("Decline")}
                    variant="danger"
                    onPress={() => handleDelegation(item.id, 'Rejected')}
                    icon={<X size={14} color="#ffffff" />}
                    style={{ flex: 1, height: 34 }}
                  />
                </View>
              ) : null}

              {/* Quick Row Actions */}
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: 6,
                  paddingTop: 6,
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                }}
              >
                <Button
                  title={_t("Log & Notes")}
                  variant="outline"
                  style={{ height: 32, paddingHorizontal: 10 }}
                  icon={<MessageSquare size={12} color={colors.text} />}
                  onPress={() => setDetailLead(item)}
                />
                {nextStages.length > 0 ? (
                  <Button
                    title={_t("Move Stage")}
                    variant="outline"
                    style={{ height: 32, paddingHorizontal: 10 }}
                    icon={<ArrowRightLeft size={12} color={colors.text} />}
                    onPress={() => setTransitionState({ lead: item, stage: nextStages[0] })}
                  />
                ) : null}
                {phone ? (
                  <Button
                    title={_t("Call")}
                    variant="outline"
                    style={{ height: 32, paddingHorizontal: 10 }}
                    icon={<Phone size={12} color={colors.text} />}
                    onPress={() => Linking.openURL(`tel:${phone}`)}
                  />
                ) : null}
                {item.email ? (
                  <Button
                    title={_t("Mail")}
                    variant="outline"
                    style={{ height: 32, paddingHorizontal: 10 }}
                    icon={<Mail size={12} color={colors.text} />}
                    onPress={() => Linking.openURL(`mailto:${item.email}`)}
                  />
                ) : null}
                <Button
                  title={_t("AI")}
                  variant="outline"
                  style={{ height: 32, paddingHorizontal: 10 }}
                  icon={<Sparkles size={12} color={colors.primary} />}
                  onPress={() => setAiLead(item)}
                />
                <Button
                  title={_t("Quote")}
                  variant="outline"
                  style={{ height: 32, paddingHorizontal: 10 }}
                  icon={<FileText size={12} color={colors.text} />}
                  onPress={() => setProposalLead(item)}
                />
                <Button
                  title={_t("Edit")}
                  variant="outline"
                  style={{ height: 32, paddingHorizontal: 10 }}
                  icon={<Edit3 size={12} color={colors.text} />}
                  onPress={() => {
                    setEditingLead(item);
                    setFormOpen(true);
                  }}
                />
              </View>
            </Card>
          );
        }}
      />

      {/* Modals */}
      <LeadFormModal
        visible={formOpen}
        lead={editingLead}
        sources={sources}
        territories={territories}
        tagsList={tagsList}
        agents={agents}
        customFields={customFields}
        onClose={() => {
          setFormOpen(false);
          setEditingLead(null);
        }}
        onSaved={() => {
          setFormOpen(false);
          setEditingLead(null);
          loadAll();
        }}
      />

      <LeadDetailSheetModal
        visible={Boolean(detailLead)}
        lead={detailLead}
        onClose={() => setDetailLead(null)}
        onEdit={(l) => {
          setDetailLead(null);
          setEditingLead(l);
          setFormOpen(true);
        }}
        onOpenStageTransition={(l, st) => {
          setDetailLead(null);
          setTransitionState({ lead: l, stage: st });
        }}
        onOpenAi={(l) => {
          setDetailLead(null);
          setAiLead(l);
        }}
        onOpenProposal={(l) => {
          setDetailLead(null);
          setProposalLead(l);
        }}
        onOpenConvert={(l) => {
          setDetailLead(null);
          setConvertLead(l);
        }}
        onRecycleLead={handleRecycleLead}
        onRefreshLeadList={loadAll}
      />

      <AIInsightsModal visible={Boolean(aiLead)} lead={aiLead} onClose={() => setAiLead(null)} />
      <ProposalBuilderModal
        visible={Boolean(proposalLead)}
        lead={proposalLead}
        onClose={() => setProposalLead(null)}
      />
      <LeadConvertModal
        visible={Boolean(convertLead)}
        lead={convertLead}
        onClose={() => setConvertLead(null)}
        onConverted={loadAll}
      />
      <StageTransitionModal
        visible={Boolean(transitionState)}
        lead={transitionState?.lead || null}
        targetStage={transitionState?.stage || 'Qualified'}
        onClose={() => setTransitionState(null)}
        onCompleted={loadAll}
      />
    </View>
  );
}
