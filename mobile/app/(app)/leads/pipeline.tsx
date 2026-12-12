import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {
  Clock,
  Filter,
  Download,
  Wrench,
  CheckSquare,
  Square,
  ChevronDown,
  ChevronRight,
  Sparkles,
  FileText,
  ArrowRight,
  RotateCcw,
  Plus,
  X,
  Target,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, KeyboardModal, SearchBar } from '../../../src/components/ui/Primitives';
import {
  PIPELINE_STAGES,
  STAGE_WIN_PROBABILITY,
  STAGE_LABELS,
  DEFAULT_LEAD_FILTERS,
  LeadFilterState,
  PipelineStage,
  normalizeStage,
  getStageTone,
  getAllowedNextStages,
  getLeadValue,
  getDaysSinceUpdate,
  parseTagsList,
  uniqueCleanNames,
  extractAgentNames,
  formatMoney,
  applyLeadFilters,
  buildLeadsCsv,
  subscribeLeadSaved,
} from '../../../src/constants/leads';
import { LeadFormModal } from '../../../src/components/leads/LeadFormModal';
import { LeadDetailSheetModal } from '../../../src/components/leads/LeadDetailSheetModal';
import {
  AIInsightsModal,
  ProposalBuilderModal,
  LeadConvertModal,
  StageTransitionModal,
} from '../../../src/components/leads/LeadToolsModals';
import { AdvancedFilterModal } from '../../../src/components/leads/AdvancedFilterModal';
import { LeadImportModal, AuditLogViewerModal } from '../../../src/components/leads/LeadBulkAndImportModals';
import { QuotaWidget } from '../../../src/components/leads/QuotaWidget';
import { confirmAction, exportCsvContent, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type ViewMode = 'kanban' | 'list' | 'reps';
type StageChipKey = 'All' | PipelineStage;

function getQuarterMeta() {
  const now = new Date();
  const q = Math.ceil((now.getMonth() + 1) / 3);
  const periodLabel = `${now.getFullYear()}-Q${q}`;
  const quarterEnd = new Date(now.getFullYear(), q * 3, 0, 23, 59, 59);
  const daysLeft = Math.max(0, Math.ceil((quarterEnd.getTime() - now.getTime()) / 86400000));
  return { q, periodLabel, daysLeft };
}

export function PipelineScreen({ mineOnly = false }: { mineOnly?: boolean }) {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isSA = user?.role === 'Sales Associate' || user?.role === 'Employee' || mineOnly;
  const currency = user?.currency_symbol || '₹';
  const quarterMeta = useMemo(() => getQuarterMeta(), []);

  const [leads, setLeads] = useState<any[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const [territories, setTerritories] = useState<any[]>([]);
  const [tagsList, setTagsList] = useState<any[]>([]);
  const [agents, setAgents] = useState<string[]>([]);
  const [customFields, setCustomFields] = useState<any[]>([]);
  const [quotaSummary, setQuotaSummary] = useState<any>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('kanban');
  const [activeStage, setActiveStage] = useState<StageChipKey>('New');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<LeadFilterState>(DEFAULT_LEAD_FILTERS);
  const [showQuota, setShowQuota] = useState(false);
  const [expandedReps, setExpandedReps] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [toolsOpen, setToolsOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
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
      const [lRes, sRes, tRes, tgRes, uRes, cfRes, qRes] = await Promise.all([
        apiFetch('/leads').catch(() => ({ success: false })),
        apiFetch('/lead-sources').catch(() => ({ success: false })),
        apiFetch('/territories').catch(() => ({ success: false })),
        apiFetch('/tags').catch(() => ({ success: false })),
        apiFetch('/users').catch(() => ({ success: false })),
        apiFetch('/custom-fields').catch(() => ({ success: false })),
        apiFetch(`/quotas?period_type=quarterly&period_label=${quarterMeta.periodLabel}`).catch(() => ({ success: false })),
      ]);

      if (lRes?.success && Array.isArray(lRes.data)) {
        const raw = isSA
          ? lRes.data.filter((l: any) => !l.delegation_status || l.delegation_status === 'Accepted' || l.delegation_status === 'None')
          : lRes.data;
        setLeads(raw);
      }
      if (sRes?.success && Array.isArray(sRes.data)) {
        setSources(uniqueCleanNames(sRes.data.map((s: any) => s?.name), ['All']));
      }
      if (tRes?.success && Array.isArray(tRes.data)) setTerritories(tRes.data);
      if (tgRes?.success && Array.isArray(tgRes.data)) setTagsList(tgRes.data);
      if (uRes?.success && Array.isArray(uRes.data)) {
        setAgents(extractAgentNames(uRes.data));
      }
      if (cfRes?.success && Array.isArray(cfRes.data)) setCustomFields(cfRes.data);
      if (qRes?.success && qRes.summary) setQuotaSummary(qRes.summary);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [isSA, quarterMeta.periodLabel]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => subscribeLeadSaved(loadAll), [loadAll]);

  const filteredLeads = useMemo(() => applyLeadFilters(leads, filters, search), [leads, filters, search]);

  const activeFiltersCount = useMemo(() => {
    let cnt = 0;
    if (filters.status !== 'All') cnt++;
    if (filters.conversion !== 'all') cnt++;
    if (filters.agent !== 'All') cnt++;
    if (filters.source !== 'All') cnt++;
    if (filters.territory !== 'All') cnt++;
    if (filters.datePreset !== 'all') cnt++;
    if (filters.minVal || filters.maxVal) cnt++;
    if (filters.scoreTier !== 'all') cnt++;
    if (filters.staleOnly) cnt++;
    if (Array.isArray(filters.tags) && filters.tags.length > 0) cnt++;
    return cnt;
  }, [filters]);

  const kpis = useMemo(() => {
    let totalPipe = 0;
    let weighted = 0;
    let won = 0;
    let inFlight = 0;

    filteredLeads.forEach((l) => {
      const v = getLeadValue(l);
      const st = normalizeStage(l.status);
      totalPipe += v;
      if (st === 'Closed') {
        won += v;
        weighted += v;
      } else if (st !== 'Lost') {
        inFlight++;
        weighted += v * ((STAGE_WIN_PROBABILITY[st] || 10) / 100);
      }
    });

    return { totalPipe, weighted, won, inFlight };
  }, [filteredLeads]);

  const quotaActual = Number(quotaSummary?.total_actual_amount ?? kpis.won);
  const quotaTarget = Number(quotaSummary?.total_target_amount ?? 0);
  const effectiveDenominator = quotaTarget > 0 ? quotaTarget : Math.max(kpis.totalPipe, 1);
  const quotaPct = Math.min(
    100,
    Math.max(0, Math.round(quotaTarget > 0 ? (quotaActual / effectiveDenominator) * 100 : (kpis.weighted / effectiveDenominator) * 100))
  );

  const stageGroups = useMemo(() => {
    const res: Record<StageChipKey, any[]> = { All: [], New: [], Contacted: [], Qualified: [], Closed: [], Lost: [] };
    filteredLeads.forEach((l) => {
      res.All.push(l);
      res[normalizeStage(l.status)].push(l);
    });
    return res;
  }, [filteredLeads]);

  const repGroups = useMemo(() => {
    const map = new Map<string, any[]>();
    filteredLeads.forEach((l) => {
      const rep = String(l.agent || '').trim() || 'Unassigned';
      const arr = map.get(rep) || [];
      arr.push(l);
      map.set(rep, arr);
    });
    return Array.from(map.entries()).sort((a, b) => {
      const valA = a[1].reduce((s, d) => s + getLeadValue(d), 0);
      const valB = b[1].reduce((s, d) => s + getLeadValue(d), 0);
      return valB - valA;
    });
  }, [filteredLeads]);

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / pageSize));
  const paginatedLeads = useMemo(
    () => filteredLeads.slice((page - 1) * pageSize, page * pageSize),
    [filteredLeads, page]
  );

  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [page, totalPages]);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkMove = async (stage: string) => {
    const ok = await confirmAction(_t("Bulk Move"), `Move ${selectedIds.length} deal(s) to ${stage}?`, 'Move');
    if (!ok) return;
    try {
      const res = await apiFetch('/leads?action=bulk_status', {
        method: 'POST',
        body: JSON.stringify({ lead_ids: selectedIds, status: stage }),
      });
      if (res.success) {
        notify(_t("Moved"), res.message || `Moved ${selectedIds.length} deal(s).`);
        setSelectedIds([]);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Bulk move failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const handleRecycle = async (lead: any) => {
    try {
      const res = await apiFetch('/leads?action=recycle_lead', {
        method: 'POST',
        body: JSON.stringify({ id: lead.id }),
      });
      if (res.success) {
        notify(_t("Recycled"), res.message || 'Lead recycled to New.');
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Could not recycle lead.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const renderDealCard = (deal: any) => {
    const st = normalizeStage(deal.status);
    const allowedNext = getAllowedNextStages(st);
    const forwardStage = allowedNext.find((s) => s !== 'Lost') || allowedNext[0];
    const days = getDaysSinceUpdate(deal);
    const isStale = days >= 7 && st !== 'Closed' && st !== 'Lost';
    const tags = parseTagsList(deal.tags);
    const selected = selectedIds.includes(deal.id);
    const winProb = Math.max(
      STAGE_WIN_PROBABILITY[st] ?? 10,
      Math.min(95, Number(deal.lead_score ?? deal.score ?? STAGE_WIN_PROBABILITY[st] ?? 10))
    );
    const probTone = st === 'Closed' ? 'success' : st === 'Lost' ? 'neutral' : 'info';

    return (
      <Card
        key={deal.id}
        style={{
          gap: 10,
          padding: 15,
          borderRadius: 15,
          borderColor: selected ? colors.accent : colors.border,
        }}
      >
        {/* Top Row: Selection + Title/Subline + Win Prob Pill */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <TouchableOpacity
            onPress={() => toggleSelect(deal.id)}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            style={{ paddingTop: 2 }}
          >
            {selected ? <CheckSquare size={18} color={colors.accent} /> : <Square size={18} color={colors.textSubtle} />}
          </TouchableOpacity>

          <TouchableOpacity onPress={() => setDetailLead(deal)} activeOpacity={0.75} style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ flex: 1, fontSize: 16, fontWeight: '800', color: colors.text, letterSpacing: -0.2 }} numberOfLines={2}>
                {deal.company_name || deal.name}
              </Text>
              <Badge label={`${st === 'Closed' ? 100 : st === 'Lost' ? 0 : winProb}% ${_t("Win Prob")}`} tone={probTone} />
            </View>

            {/* Second Row: Deal Value + Time in stage + Owner */}
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                {formatMoney(getLeadValue(deal), currency)}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textSubtle }}>•</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Clock size={12} color={isStale ? colors.danger : colors.textMuted} />
                <Text style={{ fontSize: 12.5, fontWeight: isStale ? '700' : '500', color: isStale ? colors.danger : colors.textMuted }}>
                  {days}d {_t("in stage")}
                </Text>
              </View>
              {deal.agent ? (
                <>
                  <Text style={{ fontSize: 12, color: colors.textSubtle }}>•</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }} numberOfLines={1}>
                    {deal.agent}
                  </Text>
                </>
              ) : null}
            </View>
          </TouchableOpacity>
        </View>

        {/* Tags & Stage Status Pills */}
        {(tags.length > 0 || deal.approval_status && deal.approval_status !== 'None' || deal.is_converted || viewMode !== 'kanban') ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {viewMode !== 'kanban' || activeStage === 'All' ? (
              <Badge label={STAGE_LABELS[st]} tone={getStageTone(st)} />
            ) : null}
            {tags.slice(0, 3).map((tg, i) => (
              <View
                key={`${deal.id}-tag-${i}-${tg}`}
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 3.5,
                  borderRadius: 999,
                  backgroundColor: tg.toLowerCase().includes('urgent') || tg.toLowerCase().includes('priority') ? colors.dangerBg : colors.cardMuted,
                  borderWidth: 1,
                  borderColor: tg.toLowerCase().includes('urgent') || tg.toLowerCase().includes('priority') ? colors.dangerBorder : colors.borderSubtle,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '600',
                    color: tg.toLowerCase().includes('urgent') || tg.toLowerCase().includes('priority') ? colors.danger : colors.textMuted,
                  }}
                >
                  {tg}
                </Text>
              </View>
            ))}
            {deal.approval_status && deal.approval_status !== 'None' ? (
              <Badge
                label={`${_t("Approval:")} ${deal.approval_status}`}
                tone={deal.approval_status === 'Approved' ? 'success' : 'warning'}
              />
            ) : null}
          </View>
        ) : null}

        {/* Thin Hairline Divider */}
        <View style={{ height: 1, backgroundColor: colors.borderSubtle }} />

        {/* Stitch 07 Clean 3-Button Action Footer */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TouchableOpacity
            onPress={() => setProposalLead(deal)}
            activeOpacity={0.78}
            style={{
              height: 36,
              paddingHorizontal: 11,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.card,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
            }}
          >
            <FileText size={13} color={colors.textMuted} />
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>{_t("Proposal")}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setAiLead(deal)}
            activeOpacity={0.78}
            style={{
              height: 36,
              paddingHorizontal: 11,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.card,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
            }}
          >
            <Sparkles size={13} color={colors.accent} />
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>{_t("AI Brief")}</Text>
          </TouchableOpacity>

          {st === 'Lost' ? (
            <TouchableOpacity
              onPress={() => handleRecycle(deal)}
              activeOpacity={0.82}
              style={{
                flex: 1,
                height: 36,
                paddingHorizontal: 12,
                borderRadius: 10,
                backgroundColor: colors.primary,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <RotateCcw size={13} color={colors.primaryText} />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.primaryText }} numberOfLines={1}>
                {_t("Recycle")}
              </Text>
            </TouchableOpacity>
          ) : st === 'Closed' && !deal.is_converted ? (
            <TouchableOpacity
              onPress={() => setConvertLead(deal)}
              activeOpacity={0.82}
              style={{
                flex: 1,
                height: 36,
                paddingHorizontal: 12,
                borderRadius: 10,
                backgroundColor: colors.success,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' }} numberOfLines={1}>
                {_t("Convert Deal")}
              </Text>
              <ArrowRight size={13} color="#FFFFFF" />
            </TouchableOpacity>
          ) : forwardStage ? (
            <TouchableOpacity
              onPress={() => setTransitionState({ lead: deal, stage: forwardStage })}
              activeOpacity={0.82}
              style={{
                flex: 1,
                height: 36,
                paddingHorizontal: 12,
                borderRadius: 10,
                backgroundColor: colors.accent,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
              }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' }} numberOfLines={1}>
                {forwardStage === 'Closed'
                  ? _t("Advance to Won")
                  : `${_t("Move to")} ${_t(forwardStage)}`}
              </Text>
              <ArrowRight size={13} color="#FFFFFF" />
            </TouchableOpacity>
          ) : null}
        </View>
      </Card>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 88 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAll} />}
      >
        {/* Stitch 07 Hero Quota Pacing & Mode Switcher Card */}
        <Card style={{ gap: 12, padding: 15, borderRadius: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.7, textTransform: 'uppercase', color: colors.textSubtle }}>
                {`Q${quarterMeta.q} ${_t("QUOTA PACING")}`}
              </Text>
              <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                {quotaTarget > 0
                  ? `${formatMoney(quotaActual, currency)} / ${formatMoney(quotaTarget, currency)}`
                  : `${formatMoney(kpis.won, currency)} / ${formatMoney(kpis.totalPipe, currency)}`}
              </Text>
            </View>
            <View
              style={{
                paddingHorizontal: 9,
                paddingVertical: 3.5,
                borderRadius: 999,
                backgroundColor: colors.accentBg,
              }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.accent }}>
                {quotaPct}%
              </Text>
            </View>
          </View>

          {/* Royal Blue Progress Track */}
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.cardMuted, overflow: 'hidden' }}>
            <View
              style={{
                width: `${quotaPct}%`,
                height: '100%',
                backgroundColor: colors.accent,
                borderRadius: 4,
              }}
            />
          </View>

          {/* Footer: Quarter Countdown + Segmented Mode Switcher (Kanban | List | Reps) */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <TouchableOpacity
              onPress={() => setShowQuota((v) => !v)}
              activeOpacity={0.75}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
            >
              <Target size={13} color={showQuota ? colors.accent : colors.textMuted} />
              <Text style={{ fontSize: 12, fontWeight: '600', color: showQuota ? colors.accent : colors.textMuted }}>
                {`${quarterMeta.daysLeft}d ${_t("left in")} Q${quarterMeta.q}`}
              </Text>
            </TouchableOpacity>

            <View
              style={{
                flexDirection: 'row',
                backgroundColor: colors.cardMuted,
                padding: 3,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: colors.borderSubtle,
              }}
            >
              {(
                [
                  { k: 'kanban', label: 'Kanban' },
                  { k: 'list', label: 'List' },
                  { k: 'reps', label: 'Reps' },
                ] as { k: ViewMode; label: string }[]
              ).map((vm) => {
                const active = viewMode === vm.k;
                return (
                  <TouchableOpacity
                    key={vm.k}
                    onPress={() => setViewMode(vm.k)}
                    activeOpacity={0.8}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 7.5,
                      backgroundColor: active ? colors.card : 'transparent',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: active ? '700' : '600',
                        color: active ? colors.text : colors.textMuted,
                      }}
                    >
                      {_t(vm.label)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </Card>

        {showQuota ? <QuotaWidget /> : null}

        {/* Voice Search Bar */}
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder={_t("Search pipeline deals...")}
          speechFieldId="crm-pipeline-search"
        />

        {/* Quick Utility Pill Strip */}
        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <TouchableOpacity
            onPress={() => {
              setEditingLead(null);
              setFormOpen(true);
            }}
            activeOpacity={0.82}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 999,
              backgroundColor: colors.accent,
            }}
          >
            <Plus size={14} color="#FFFFFF" />
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' }}>{_t("New Deal")}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setFilterOpen(true)}
            activeOpacity={0.8}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 999,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: activeFiltersCount > 0 ? colors.accent : colors.border,
            }}
          >
            <Filter size={13} color={activeFiltersCount > 0 ? colors.accent : colors.text} />
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>{_t("Filters")}</Text>
            {activeFiltersCount > 0 ? (
              <View
                style={{
                  minWidth: 17,
                  height: 17,
                  borderRadius: 8.5,
                  paddingHorizontal: 4,
                  backgroundColor: colors.danger,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF' }}>{activeFiltersCount}</Text>
              </View>
            ) : null}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => exportCsvContent('pipeline-deals.csv', buildLeadsCsv(filteredLeads))}
            activeOpacity={0.8}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 999,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Download size={13} color={colors.text} />
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>{_t("Export")}</Text>
          </TouchableOpacity>

          {!isSA ? (
            <TouchableOpacity
              onPress={() => setToolsOpen(true)}
              activeOpacity={0.8}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 999,
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Wrench size={13} color={colors.text} />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>{_t("Tools")}</Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>

        {/* Bulk Move Bar */}
        {selectedIds.length > 0 ? (
          <Card style={{ gap: 8, borderColor: colors.accent, backgroundColor: colors.infoBg }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                {_t("Bulk Move")} {selectedIds.length} {_t("Selected")}
              </Text>
              <TouchableOpacity onPress={() => setSelectedIds([])}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>{_t("Clear")}</Text>
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {['Contacted', 'Qualified', 'Closed', 'Lost'].map((st) => (
                <Button
                  key={st}
                  title={`→ ${st}`}
                  variant="outline"
                  style={{ height: 30, paddingHorizontal: 10 }}
                  onPress={() => handleBulkMove(st)}
                />
              ))}
            </ScrollView>
          </Card>
        ) : null}

        {/* VIEW 1: KANBAN STAGE PILLS + DEAL CARDS */}
        {viewMode === 'kanban' ? (
          <>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {(['All', ...PIPELINE_STAGES] as StageChipKey[]).map((st) => {
                const list = stageGroups[st];
                const sum = list.reduce((s, d) => s + getLeadValue(d), 0);
                const active = activeStage === st;
                const labelText = st === 'All' ? _t('All') : st === 'Closed' ? 'Won' : _t(st);
                return (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setActiveStage(st)}
                    activeOpacity={0.82}
                    style={{
                      paddingHorizontal: 13,
                      paddingVertical: 8,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active ? colors.primary : colors.card,
                    }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? colors.primaryText : colors.text }}>
                      {`${labelText} (${list.length} • ${formatMoney(sum, currency)})`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {stageGroups[activeStage].length === 0 ? (
              <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
                <Text style={{ fontSize: 13, color: colors.textMuted }}>
                  {activeStage === 'All'
                    ? _t("No deals match the current filters.")
                    : `${_t('No deals in stage')} "${STAGE_LABELS[activeStage]}".`}
                </Text>
              </Card>
            ) : (
              stageGroups[activeStage].map(renderDealCard)
            )}
          </>
        ) : null}

        {/* VIEW 2: PAGINATED LIST */}
        {viewMode === 'list' ? (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {_t("Page")} {page} {_t("of")} {totalPages} ({filteredLeads.length} {_t("deals)")}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Button title="Prev" variant="outline" style={{ height: 30, paddingHorizontal: 10 }} disabled={page <= 1} onPress={() => setPage((p) => p - 1)} />
                <Button title="Next" variant="outline" style={{ height: 30, paddingHorizontal: 10 }} disabled={page >= totalPages} onPress={() => setPage((p) => p + 1)} />
              </View>
            </View>
            {paginatedLeads.length === 0 ? (
              <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
                <Text style={{ fontSize: 13, color: colors.textMuted }}>{_t("No deals match the current filters.")}</Text>
              </Card>
            ) : (
              paginatedLeads.map(renderDealCard)
            )}
          </>
        ) : null}

        {/* VIEW 3: REPS ACCORDIONS */}
        {viewMode === 'reps' ? (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title="Expand All"
                variant="outline"
                style={{ flex: 1, height: 32 }}
                onPress={() => {
                  const next: Record<string, boolean> = {};
                  repGroups.forEach(([rep]) => {
                    next[rep] = true;
                  });
                  setExpandedReps(next);
                }}
              />
              <Button
                title="Collapse All"
                variant="outline"
                style={{ flex: 1, height: 32 }}
                onPress={() => setExpandedReps({})}
              />
            </View>

            {repGroups.length === 0 ? (
              <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
                <Text style={{ fontSize: 13, color: colors.textMuted }}>{_t("No deals match the current filters.")}</Text>
              </Card>
            ) : (
              repGroups.map(([rep, list], idx) => {
                const isOpen = expandedReps[rep] ?? idx < 2;
                const total = list.reduce((s, d) => s + getLeadValue(d), 0);
                return (
                  <View key={`rep-${idx}-${rep}`} style={{ gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => setExpandedReps((p) => ({ ...p, [rep]: !isOpen }))}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: 13,
                        borderRadius: 12,
                        backgroundColor: colors.card,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                        {isOpen ? <ChevronDown size={16} color={colors.text} /> : <ChevronRight size={16} color={colors.text} />}
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                          {rep} ({list.length})
                        </Text>
                      </View>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: colors.accent }}>
                        {formatMoney(total, currency)}
                      </Text>
                    </TouchableOpacity>
                    {isOpen ? list.map(renderDealCard) : null}
                  </View>
                );
              })
            )}
          </View>
        ) : null}
      </ScrollView>

      {/* Pipeline Tools Menu Modal */}
      <KeyboardModal visible={toolsOpen} onRequestClose={() => setToolsOpen(false)}>
        <Card style={{ width: '100%', borderBottomLeftRadius: 0, borderBottomRightRadius: 0, gap: 10, paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("Pipeline & CRM Tools")}</Text>
            <TouchableOpacity onPress={() => setToolsOpen(false)}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          <Button title="Audit Log Trail History" variant="outline" onPress={() => { setToolsOpen(false); setAuditOpen(true); }} />
          <Button title="Import CSV / History" variant="outline" onPress={() => { setToolsOpen(false); setImportOpen(true); }} />
          <Button title="Workflow Automations" variant="outline" onPress={() => { setToolsOpen(false); router.push('/(app)/leads/workflows'); }} />
          <Button title="Lead Deduplication" variant="outline" onPress={() => { setToolsOpen(false); router.push('/(app)/leads/deduplicate'); }} />
          <Button title="Custom Fields" variant="outline" onPress={() => { setToolsOpen(false); router.push('/(app)/leads/custom-fields'); }} />
          <Button title="Tags Directory" variant="outline" onPress={() => { setToolsOpen(false); router.push('/(app)/leads/tags'); }} />
        </Card>
      </KeyboardModal>

      <LeadFormModal
        visible={formOpen}
        lead={editingLead}
        sources={sources.length > 0 ? sources : undefined}
        territories={territories}
        tagsList={tagsList}
        agents={agents}
        customFields={customFields}
        onClose={() => setFormOpen(false)}
        onSaved={loadAll}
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
        onOpenStageTransition={(l, stage) => setTransitionState({ lead: l, stage })}
        onOpenAi={(l) => setAiLead(l)}
        onOpenProposal={(l) => setProposalLead(l)}
        onOpenConvert={(l) => setConvertLead(l)}
        onRecycleLead={handleRecycle}
        onRefreshLeadList={loadAll}
      />

      <AIInsightsModal visible={Boolean(aiLead)} lead={aiLead} onClose={() => setAiLead(null)} />
      <ProposalBuilderModal visible={Boolean(proposalLead)} lead={proposalLead} onClose={() => setProposalLead(null)} />
      <LeadConvertModal visible={Boolean(convertLead)} lead={convertLead} onClose={() => setConvertLead(null)} onConverted={loadAll} />
      <StageTransitionModal
        visible={Boolean(transitionState)}
        lead={transitionState?.lead || null}
        targetStage={transitionState?.stage || null}
        onClose={() => setTransitionState(null)}
        onCompleted={() => {
          setDetailLead(null);
          loadAll();
        }}
      />

      <AdvancedFilterModal
        visible={filterOpen}
        filters={filters}
        agents={agents}
        sources={sources}
        territories={uniqueCleanNames(territories.map((t) => t?.name ?? t?.territory_name), ['All'])}
        tags={uniqueCleanNames(tagsList.map((t) => t?.name ?? t?.tag_name), ['All'])}
        onApply={setFilters}
        onClose={() => setFilterOpen(false)}
      />

      <LeadImportModal visible={importOpen} agents={agents} onClose={() => setImportOpen(false)} onImported={loadAll} />
      <AuditLogViewerModal visible={auditOpen} onClose={() => setAuditOpen(false)} />
    </View>
  );
}

export default function AdminPipelineScreen() {
  return <PipelineScreen mineOnly={false} />;
}
