import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {
  Target,
  Award,
  ListTodo,
  CheckCircle2,
  Flame,
  Clock,
  ChevronRight,
  MessageSquare,
  Phone,
  Mail,
  RefreshCw,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, KpiCard } from '../../../src/components/ui/Primitives';
import { QuotaWidget } from '../../../src/components/leads/QuotaWidget';
import { LeadDetailSheetModal } from '../../../src/components/leads/LeadDetailSheetModal';
import { LeadFormModal } from '../../../src/components/leads/LeadFormModal';
import {
  AIInsightsModal,
  ProposalBuilderModal,
  LeadConvertModal,
  StageTransitionModal,
} from '../../../src/components/leads/LeadToolsModals';
import {
  normalizeStage,
  getLeadValue,
  getDaysSinceUpdate,
  formatMoney,
} from '../../../src/constants/leads';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function SADashboardScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';
  const fullName = `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || 'Sales Associate';

  const [leads, setLeads] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [staleSummary, setStaleSummary] = useState<any>(null);
  const [sources, setSources] = useState<string[]>([]);
  const [territories, setTerritories] = useState<any[]>([]);
  const [tagsList, setTagsList] = useState<any[]>([]);
  const [agents, setAgents] = useState<string[]>([]);
  const [customFields, setCustomFields] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals for interactive Follow Up from Stale Leads / Interactions
  const [detailLead, setDetailLead] = useState<any>(null);
  const [editingLead, setEditingLead] = useState<any>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [aiLead, setAiLead] = useState<any>(null);
  const [proposalLead, setProposalLead] = useState<any>(null);
  const [convertLead, setConvertLead] = useState<any>(null);
  const [transitionState, setTransitionState] = useState<{ lead: any; stage: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, tRes, aRes, stRes, sRes, trRes, tgRes, uRes, cfRes] = await Promise.all([
        apiFetch('/leads').catch(() => ({ success: false })),
        apiFetch('/tasks').catch(() => ({ success: false })),
        apiFetch('/activities').catch(() => ({ success: false })),
        apiFetch('/leads?action=stale_summary').catch(() => ({ success: false })),
        apiFetch('/lead-sources').catch(() => ({ success: false })),
        apiFetch('/territories').catch(() => ({ success: false })),
        apiFetch('/tags').catch(() => ({ success: false })),
        apiFetch('/users').catch(() => ({ success: false })),
        apiFetch('/custom-fields').catch(() => ({ success: false })),
      ]);

      if (lRes?.success && Array.isArray(lRes.data)) {
        // Backend RBAC automatically scopes Sales Associate; if Manager/Admin previews, scope if matching leads exist
        const allLeads = lRes.data;
        const mine =
          user?.role === 'Sales Associate'
            ? allLeads
            : allLeads.filter((l: any) => (l.agent || '').toLowerCase() === fullName.toLowerCase());
        setLeads(mine.length > 0 || user?.role === 'Sales Associate' ? mine : allLeads);
      }
      if (tRes?.success && Array.isArray(tRes.data)) setTasks(tRes.data);
      if (aRes?.success && Array.isArray(aRes.data)) setActivities(aRes.data);
      if (stRes?.success && stRes.data) setStaleSummary(stRes.data);
      if (sRes?.success && Array.isArray(sRes.data)) setSources(sRes.data.map((s: any) => s.name));
      if (trRes?.success && Array.isArray(trRes.data)) setTerritories(trRes.data);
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

  const metrics = useMemo(() => {
    const active = leads.filter((l) => {
      const s = normalizeStage(l.status);
      return s !== 'Closed' && s !== 'Lost';
    });
    const won = leads.filter((l) => normalizeStage(l.status) === 'Closed');
    const lost = leads.filter((l) => normalizeStage(l.status) === 'Lost');
    const closedRevenue = won.reduce((acc, l) => acc + getLeadValue(l), 0);
    const totalDecided = won.length + lost.length;
    const winRate = totalDecided > 0 ? Math.round((won.length / totalDecided) * 100) : 0;

    const salesDone = won.filter((l) => l.sales_status === 'Sales Done');
    const salesDoneRev = salesDone.reduce((acc, l) => acc + getLeadValue(l), 0);
    const pendingTasks = tasks.filter((t) => t.status !== 'Completed');

    return {
      activeCount: active.length,
      closedRevenue,
      wonCount: won.length,
      winRate,
      pendingTasks,
      salesDoneCount: salesDone.length,
      salesDoneRev,
    };
  }, [leads, tasks]);

  const agingStats = useMemo(() => {
    if (staleSummary && typeof staleSummary.total_open === 'number') {
      return {
        totalOpen: staleSummary.total_open || 0,
        fresh: staleSummary.fresh_count || 0,
        warning: staleSummary.warning_count || 0,
        stale: staleSummary.stale_count || 0,
        staleValue: Number(staleSummary.stale_pipeline_value || 0),
        topStale: Array.isArray(staleSummary.top_stale_leads) ? staleSummary.top_stale_leads : [],
      };
    }

    const open = leads.filter((l) => {
      const s = normalizeStage(l.status);
      return s !== 'Closed' && s !== 'Lost';
    });
    let fresh = 0;
    let warning = 0;
    let stale = 0;
    let staleValue = 0;
    const staleList: any[] = [];

    open.forEach((l) => {
      const days = getDaysSinceUpdate(l);
      const val = getLeadValue(l);
      if (days < 3) fresh++;
      else if (days <= 7) warning++;
      else {
        stale++;
        staleValue += val;
        staleList.push({
          ...l,
          days_since_last_activity: days,
        });
      }
    });
    staleList.sort((a, b) => (b.days_since_last_activity || 0) - (a.days_since_last_activity || 0));

    return {
      totalOpen: open.length,
      fresh,
      warning,
      stale,
      staleValue,
      topStale: staleList.slice(0, 5),
    };
  }, [staleSummary, leads]);

  const handleToggleTaskDone = async (task: any) => {
    const nextStatus = task.status === 'Completed' ? 'Pending' : 'Completed';
    try {
      const res = await apiFetch('/tasks', {
        method: 'PUT',
        body: JSON.stringify({ id: task.id, status: nextStatus }),
      });
      if (res.success) {
        notify(_t("Updated"), `Task marked ${nextStatus}.`);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Could not update task.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const handleRecycleLead = async (lead: any) => {
    const ok = await confirmAction(_t("Recycle Lead"), `Reassign or return ${lead.name} to New stage?`, 'Recycle');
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
        notify(_t("Error"), res.error || 'Failed to recycle lead.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const openLeadFollowUp = (item: any) => {
    const full = leads.find((l) => Number(l.id) === Number(item.id)) || item;
    setDetailLead(full);
  };

  const totalOpenForBar = Math.max(agingStats.fresh + agingStats.warning + agingStats.stale, 1);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 36 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAll} />}
      >
        {/* Welcome Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 19, fontWeight: '800', color: colors.text }}>
              {_t("Welcome back,")} {fullName}!
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
              {_t("Your personal pipeline performance, stale queue & daily checklist.")}
            </Text>
          </View>
          <TouchableOpacity
            onPress={loadAll}
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.card,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RefreshCw size={15} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Quick Navigation Pills */}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Button
            title={_t("My Leads")}
            style={{ height: 34, paddingHorizontal: 12 }}
            variant="outline"
            onPress={() => router.push('/(app)/leads/sa-leads' as any)}
          />
          <Button
            title={_t("My Pipeline")}
            style={{ height: 34, paddingHorizontal: 12 }}
            variant="outline"
            onPress={() => router.push('/(app)/leads/sa-pipeline' as any)}
          />
          <Button
            title={_t("Follow-up Tasks")}
            style={{ height: 34, paddingHorizontal: 12 }}
            variant="outline"
            onPress={() => router.push('/(app)/leads/tasks' as any)}
          />
          <Button
            title={_t("My Closed Sales")}
            style={{ height: 34, paddingHorizontal: 12 }}
            variant="outline"
            onPress={() => router.push('/(app)/leads/sa-sales' as any)}
          />
        </View>

        {/* 4 KPI Cards */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Active Opportunities")}
            value={metrics.activeCount}
            subtitle={_t("Nurturing pipeline")}
            icon={<Target size={16} color={colors.info} />}
          />
          <KpiCard
            label={_t("Closed-Won Revenue")}
            value={formatMoney(metrics.closedRevenue, currency)}
            subtitle={`${metrics.wonCount} won • ${metrics.winRate}% win rate`}
            icon={<Award size={16} color={colors.success} />}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Tasks Pending")}
            value={metrics.pendingTasks.length}
            subtitle={_t("Requires follow-up")}
            icon={<ListTodo size={16} color={colors.warning} />}
          />
          <KpiCard
            label={_t("Sales Done")}
            value={formatMoney(metrics.salesDoneRev, currency)}
            subtitle={`${metrics.salesDoneCount} deals finalized`}
            icon={<CheckCircle2 size={16} color={colors.primary} />}
          />
        </View>

        {/* Sales Quota & Forecast Pacing */}
        <QuotaWidget />

        {/* Personal Lead Conversion Mini Funnel */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Personal Lead Conversion")}</Text>
            <Badge label={`${metrics.winRate}% Win Rate`} tone={metrics.winRate >= 30 ? 'success' : 'info'} />
          </View>

          <View style={{ gap: 8 }}>
            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Assigned Leads")}</Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>{leads.length}</Text>
              </View>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.cardMuted, overflow: 'hidden' }}>
                <View style={{ width: '100%', height: '100%', backgroundColor: colors.info, borderRadius: 5 }} />
              </View>
            </View>

            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Active Working Deals")}</Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>{metrics.activeCount}</Text>
              </View>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.cardMuted, overflow: 'hidden' }}>
                <View
                  style={{
                    width: `${leads.length > 0 ? Math.max(4, Math.round((metrics.activeCount / leads.length) * 100)) : 0}%`,
                    height: '100%',
                    backgroundColor: colors.warning,
                    borderRadius: 5,
                  }}
                />
              </View>
            </View>

            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Converted (Won Deals)")}</Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>{metrics.wonCount}</Text>
              </View>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.cardMuted, overflow: 'hidden' }}>
                <View
                  style={{
                    width: `${leads.length > 0 ? Math.max(4, Math.round((metrics.wonCount / leads.length) * 100)) : 0}%`,
                    height: '100%',
                    backgroundColor: colors.success,
                    borderRadius: 5,
                  }}
                />
              </View>
            </View>
          </View>
        </Card>

        {/* Tasks & Reminders */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Tasks & Reminders")}</Text>
            <TouchableOpacity
              onPress={() => router.push('/(app)/leads/tasks' as any)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>{_t("All Tasks")}</Text>
              <ChevronRight size={14} color={colors.primary} />
            </TouchableOpacity>
          </View>

          {metrics.pendingTasks.length === 0 ? (
            <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', paddingVertical: 14 }}>
              {_t("No pending tasks. You are all caught up!")}
            </Text>
          ) : (
            <View style={{ gap: 8 }}>
              {metrics.pendingTasks.slice(0, 4).map((t) => (
                <View
                  key={String(t.id)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    padding: 10,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.cardMuted,
                  }}
                >
                  <TouchableOpacity onPress={() => handleToggleTaskDone(t)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <CheckCircle2 size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                      {t.title}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {_t("Lead:")} {t.lead_name || 'General'} {_t("• Due:")} {t.due_date || '—'}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* Pipeline Aging & Stale Leads Widget */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Flame size={16} color={colors.danger} />
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Pipeline Aging & Stale Queue")}</Text>
            </View>
            <Badge
              label={`${formatMoney(agingStats.staleValue, currency)} at risk`}
              tone={agingStats.stale > 0 ? 'danger' : 'success'}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1, padding: 8, borderRadius: 8, backgroundColor: `${colors.success}15`, alignItems: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.success }}>{agingStats.fresh}</Text>
              <Text style={{ fontSize: 10, color: colors.textMuted }}>{_t("Fresh (<3d)")}</Text>
            </View>
            <View style={{ flex: 1, padding: 8, borderRadius: 8, backgroundColor: `${colors.warning}15`, alignItems: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.warning }}>{agingStats.warning}</Text>
              <Text style={{ fontSize: 10, color: colors.textMuted }}>{_t("Warning (3–7d)")}</Text>
            </View>
            <View style={{ flex: 1, padding: 8, borderRadius: 8, backgroundColor: `${colors.danger}15`, alignItems: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.danger }}>{agingStats.stale}</Text>
              <Text style={{ fontSize: 10, color: colors.textMuted }}>{_t("Stale (7d+)")}</Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.cardMuted }}>
            {agingStats.fresh > 0 ? (
              <View style={{ flex: agingStats.fresh / totalOpenForBar, backgroundColor: colors.success }} />
            ) : null}
            {agingStats.warning > 0 ? (
              <View style={{ flex: agingStats.warning / totalOpenForBar, backgroundColor: colors.warning }} />
            ) : null}
            {agingStats.stale > 0 ? (
              <View style={{ flex: agingStats.stale / totalOpenForBar, backgroundColor: colors.danger }} />
            ) : null}
          </View>

          {agingStats.topStale.length === 0 ? (
            <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', paddingVertical: 8 }}>
              {_t("Great momentum — no stale leads!")}
            </Text>
          ) : (
            <View style={{ gap: 8 }}>
              {agingStats.topStale.map((st: any) => (
                <View
                  key={String(st.id)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: 10,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                      {st.name}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }} numberOfLines={1}>
                      {st.account_name ? `${st.account_name} • ` : ''}
                      {st.status} • {formatMoney(getLeadValue(st), currency)}
                    </Text>
                  </View>
                  <Badge label={`${st.days_since_last_activity}d idle`} tone="danger" />
                  <Button
                    title={_t("Follow Up")}
                    style={{ height: 32, paddingHorizontal: 10 }}
                    onPress={() => openLeadFollowUp(st)}
                  />
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* Recent Logged Interactions */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Clock size={15} color={colors.primary} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Your Recent Logged Interactions")}</Text>
          </View>

          {activities.length === 0 ? (
            <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', paddingVertical: 12 }}>
              {_t("No interaction activities logged yet.")}
            </Text>
          ) : (
            <View style={{ gap: 10 }}>
              {activities.slice(0, 6).map((act, idx) => {
                const icon =
                  act.activity_type === 'Call' ? (
                    <Phone size={12} color={colors.info} />
                  ) : act.activity_type === 'Email' ? (
                    <Mail size={12} color={colors.warning} />
                  ) : (
                    <MessageSquare size={12} color={colors.success} />
                  );
                return (
                  <View
                    key={String(act.id || idx)}
                    style={{
                      flexDirection: 'row',
                      gap: 10,
                      paddingBottom: idx < Math.min(activities.length, 6) - 1 ? 10 : 0,
                      borderBottomWidth: idx < Math.min(activities.length, 6) - 1 ? 1 : 0,
                      borderBottomColor: colors.border,
                    }}
                  >
                    <View
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 13,
                        backgroundColor: colors.cardMuted,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {icon}
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                          {act.activity_type || 'Note'} {act.lead_name ? `• ${act.lead_name}` : ''}
                        </Text>
                        <Text style={{ fontSize: 10, color: colors.textSubtle }}>
                          {String(act.logged_at || act.created_at || '').slice(0, 16)}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>{act.details}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </Card>
      </ScrollView>

      {/* Modals for interactive stale lead follow-up */}
      <LeadDetailSheetModal
        visible={Boolean(detailLead)}
        lead={detailLead}
        onClose={() => setDetailLead(null)}
        onEdit={(l) => {
          setDetailLead(null);
          setEditingLead(l);
          setFormOpen(true);
        }}
        onOpenStageTransition={(l, stage) => {
          setDetailLead(null);
          setTransitionState({ lead: l, stage });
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
