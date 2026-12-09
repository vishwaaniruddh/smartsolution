import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Linking,
} from 'react-native';
import {
  GitBranch,
  IndianRupee,
  TrendingUp,
  Target,
  Filter,
  Download,
  Wrench,
  RefreshCw,
  CheckSquare,
  Square,
  ChevronDown,
  ChevronRight,
  Phone,
  Mail,
  MessageSquare,
  Sparkles,
  FileText,
  ArrowRightLeft,
  RotateCcw,
  Plus,
  X,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, KpiCard, FieldInput, KeyboardModal } from '../../../src/components/ui/Primitives';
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
  getLeadPhone,
  getLeadValue,
  getScoreTier,
  getDaysSinceUpdate,
  parseTagsList,
  formatMoney,
  applyLeadFilters,
  buildLeadsCsv,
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

type ViewMode = 'kanban' | 'list' | 'grouped';

export function PipelineScreen({ mineOnly = false }: { mineOnly?: boolean }) {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isSA = user?.role === 'Sales Associate' || mineOnly;
  const currency = user?.currency_symbol || '₹';

  const [leads, setLeads] = useState<any[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const [territories, setTerritories] = useState<any[]>([]);
  const [tagsList, setTagsList] = useState<any[]>([]);
  const [agents, setAgents] = useState<string[]>([]);
  const [customFields, setCustomFields] = useState<any[]>([]);

  const [viewMode, setViewMode] = useState<ViewMode>('kanban');
  const [activeStage, setActiveStage] = useState<PipelineStage>('New');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<LeadFilterState>(DEFAULT_LEAD_FILTERS);
  const [showQuota, setShowQuota] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    New: true,
    Contacted: true,
    Qualified: true,
    Closed: false,
    Lost: false,
  });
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
      const [lRes, sRes, tRes, tgRes, uRes, cfRes] = await Promise.all([
        apiFetch('/leads').catch(() => ({ success: false })),
        apiFetch('/lead-sources').catch(() => ({ success: false })),
        apiFetch('/territories').catch(() => ({ success: false })),
        apiFetch('/tags').catch(() => ({ success: false })),
        apiFetch('/users').catch(() => ({ success: false })),
        apiFetch('/custom-fields').catch(() => ({ success: false })),
      ]);

      if (lRes?.success && Array.isArray(lRes.data)) {
        const raw = isSA
          ? lRes.data.filter((l: any) => !l.delegation_status || l.delegation_status === 'Accepted' || l.delegation_status === 'None')
          : lRes.data;
        setLeads(raw);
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
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [isSA]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredLeads = useMemo(() => applyLeadFilters(leads, filters, search), [leads, filters, search]);

  const kpis = useMemo(() => {
    let totalPipe = 0;
    let weighted = 0;
    let won = 0;
    let wonCount = 0;
    let lostCount = 0;
    let inFlight = 0;

    filteredLeads.forEach((l) => {
      const v = getLeadValue(l);
      const st = normalizeStage(l.status);
      totalPipe += v;
      if (st === 'Closed') {
        won += v;
        wonCount++;
        weighted += v;
      } else if (st === 'Lost') {
        lostCount++;
      } else {
        inFlight++;
        weighted += v * ((STAGE_WIN_PROBABILITY[st] || 10) / 100);
      }
    });

    const winRate = wonCount + lostCount > 0 ? Math.round((wonCount / (wonCount + lostCount)) * 100) : 0;
    return { totalPipe, weighted, won, winRate, inFlight };
  }, [filteredLeads]);

  const stageGroups = useMemo(() => {
    const res: Record<PipelineStage, any[]> = { New: [], Contacted: [], Qualified: [], Closed: [], Lost: [] };
    filteredLeads.forEach((l) => {
      res[normalizeStage(l.status)].push(l);
    });
    return res;
  }, [filteredLeads]);

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / pageSize));
  const paginatedLeads = useMemo(
    () => filteredLeads.slice((page - 1) * pageSize, page * pageSize),
    [filteredLeads, page]
  );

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
    const phone = getLeadPhone(deal);
    const scoreTier = getScoreTier(deal.lead_score ?? deal.score);
    const days = getDaysSinceUpdate(deal);
    const isStale = days >= 7 && st !== 'Closed' && st !== 'Lost';
    const tags = parseTagsList(deal.tags);
    const selected = selectedIds.includes(deal.id);

    return (
      <Card key={deal.id} style={{ gap: 8, borderColor: selected ? colors.accent : colors.border }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <TouchableOpacity onPress={() => toggleSelect(deal.id)} style={{ paddingTop: 2 }}>
            {selected ? <CheckSquare size={18} color={colors.accent} /> : <Square size={18} color={colors.textSubtle} />}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setDetailLead(deal)} style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{deal.name}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {deal.agent || 'Unassigned'} • {deal.source || 'Direct'}
            </Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 14, fontWeight: '800', color: colors.success }}>
            {formatMoney(getLeadValue(deal), currency)}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Badge label={STAGE_LABELS[st]} tone={getStageTone(st)} />
          <Badge label={`${scoreTier.label} (${deal.lead_score ?? 0})`} tone={scoreTier.tone} />
          {isStale ? <Badge label={`Stale (${days}d)`} tone="danger" /> : null}
          {deal.approval_status && deal.approval_status !== 'None' ? (
            <Badge label={`Approval: ${deal.approval_status}`} tone={deal.approval_status === 'Approved' ? 'success' : 'warning'} />
          ) : null}
          {tags.slice(0, 2).map((tg) => (
            <Badge key={tg} label={tg} tone="neutral" />
          ))}
        </View>

        {/* Allowed Valid Stage Transition Buttons */}
        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {allowedNext.map((next) => (
            <Button
              key={next}
              title={`→ ${next === 'Closed' ? 'Close-Won' : next}`}
              variant={next === 'Closed' ? 'primary' : 'outline'}
              style={{ height: 30, paddingHorizontal: 10 }}
              onPress={() => setTransitionState({ lead: deal, stage: next })}
            />
          ))}
          <Button
            title={_t("AI")}
            variant="outline"
            style={{ height: 30, paddingHorizontal: 8 }}
            icon={<Sparkles size={12} color={colors.warning} />}
            onPress={() => setAiLead(deal)}
          />
          <Button
            title={_t("Quote")}
            variant="outline"
            style={{ height: 30, paddingHorizontal: 8 }}
            icon={<FileText size={12} color={colors.info} />}
            onPress={() => setProposalLead(deal)}
          />
          {!deal.is_converted ? (
            <Button
              title={_t("Convert")}
              variant="outline"
              style={{ height: 30, paddingHorizontal: 8 }}
              icon={<ArrowRightLeft size={12} color={colors.accent} />}
              onPress={() => setConvertLead(deal)}
            />
          ) : null}
          {st === 'Lost' ? (
            <Button
              title={_t("Recycle")}
              variant="outline"
              style={{ height: 30, paddingHorizontal: 8 }}
              icon={<RotateCcw size={12} color={colors.warning} />}
              onPress={() => handleRecycle(deal)}
            />
          ) : null}
          {phone ? (
            <Button
              title={_t("Call")}
              variant="outline"
              style={{ height: 30, paddingHorizontal: 8 }}
              icon={<Phone size={12} color={colors.success} />}
              onPress={() => Linking.openURL(`tel:${phone}`).catch(() => {})}
            />
          ) : null}
          {phone ? (
            <Button
              title={_t("WA")}
              variant="outline"
              style={{ height: 30, paddingHorizontal: 8 }}
              icon={<MessageSquare size={12} color={colors.success} />}
              onPress={() => Linking.openURL(`https://wa.me/${phone.replace(/\D/g, '')}`).catch(() => {})}
            />
          ) : null}
          {deal.email ? (
            <Button
              title={_t("Mail")}
              variant="outline"
              style={{ height: 30, paddingHorizontal: 8 }}
              icon={<Mail size={12} color={colors.accent} />}
              onPress={() => Linking.openURL(`mailto:${deal.email}`).catch(() => {})}
            />
          ) : null}
        </ScrollView>
      </Card>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAll} />}
      >
        {/* 4 Pipeline KPI Cards */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard label={_t("Total Pipeline")} value={formatMoney(kpis.totalPipe, currency)} icon={<GitBranch size={16} color={colors.accent} />} />
          <KpiCard label={_t("Weighted Fcst")} value={formatMoney(kpis.weighted, currency)} icon={<TrendingUp size={16} color={colors.warning} />} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard label={_t("Closed-Won")} value={formatMoney(kpis.won, currency)} subtitle={`${kpis.winRate}% Win Rate`} icon={<IndianRupee size={16} color={colors.success} />} />
          <KpiCard label={_t("In-Flight Deals")} value={kpis.inFlight} />
        </View>

        {/* Controls Bar */}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <FieldInput value={search} onChangeText={setSearch} placeholder={_t("Search pipeline deals...")} />
          </View>
          <TouchableOpacity
            onPress={loadAll}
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

        {/* Action Toolbar */}
        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <Button
            title={_t("New Deal")}
            style={{ height: 34, paddingHorizontal: 10 }}
            icon={<Plus size={14} color={colors.primaryText} />}
            onPress={() => {
              setEditingLead(null);
              setFormOpen(true);
            }}
          />
          <Button
            title={_t("Quota Pacing")}
            variant={showQuota ? 'primary' : 'outline'}
            style={{ height: 34, paddingHorizontal: 10 }}
            icon={<Target size={13} color={showQuota ? colors.primaryText : colors.accent} />}
            onPress={() => setShowQuota((v) => !v)}
          />
          <Button
            title={_t("Filters")}
            variant="outline"
            style={{ height: 34, paddingHorizontal: 10 }}
            icon={<Filter size={13} color={colors.text} />}
            onPress={() => setFilterOpen(true)}
          />
          <Button
            title={_t("Export")}
            variant="outline"
            style={{ height: 34, paddingHorizontal: 10 }}
            icon={<Download size={13} color={colors.text} />}
            onPress={() => exportCsvContent('pipeline-deals.csv', buildLeadsCsv(filteredLeads))}
          />
          {!isSA ? (
            <Button
              title={_t("Tools")}
              variant="outline"
              style={{ height: 34, paddingHorizontal: 10 }}
              icon={<Wrench size={13} color={colors.text} />}
              onPress={() => setToolsOpen(true)}
            />
          ) : null}
        </ScrollView>

        {showQuota ? <QuotaWidget /> : null}

        {/* 3 View Modes Switch */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(
            [
              { k: 'kanban', l: 'Kanban Stages' },
              { k: 'list', l: 'Paginated List' },
              { k: 'grouped', l: 'Grouped Accordions' },
            ] as { k: ViewMode; l: string }[]
          ).map((vm) => (
            <Button
              key={vm.k}
              title={vm.l}
              variant={viewMode === vm.k ? 'primary' : 'outline'}
              style={{ flex: 1, height: 34, paddingHorizontal: 6 }}
              onPress={() => setViewMode(vm.k)}
            />
          ))}
        </View>

        {/* Bulk Move Bar */}
        {selectedIds.length > 0 ? (
          <Card style={{ gap: 8, borderColor: colors.accent, backgroundColor: colors.infoBg }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                {_t("Bulk Move")} {selectedIds.length} {_t("Selected")}
              </Text>
              <TouchableOpacity onPress={() => setSelectedIds([])}>
                <Text style={{ fontSize: 12, color: colors.accent }}>{_t("Clear")}</Text>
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

        {/* VIEW 1: KANBAN STAGES */}
        {viewMode === 'kanban' ? (
          <>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {PIPELINE_STAGES.map((st) => {
                const list = stageGroups[st];
                const sum = list.reduce((s, d) => s + getLeadValue(d), 0);
                const active = activeStage === st;
                return (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setActiveStage(st)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active ? colors.primary : colors.card,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: active ? colors.primaryText : colors.text }}>
                      {STAGE_LABELS[st]} ({list.length})
                    </Text>
                    <Text style={{ fontSize: 10, color: active ? colors.primaryText : colors.textSubtle }}>
                      {formatMoney(sum, currency)} • {STAGE_WIN_PROBABILITY[st]}%
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {stageGroups[activeStage].length === 0 ? (
              <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
                <Text style={{ fontSize: 13, color: colors.textMuted }}>
                  {_t("No deals in stage \"")}{STAGE_LABELS[activeStage]}&quot;.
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
                <Button title={_t("Prev")} variant="outline" style={{ height: 30, paddingHorizontal: 10 }} disabled={page <= 1} onPress={() => setPage((p) => p - 1)} />
                <Button title={_t("Next")} variant="outline" style={{ height: 30, paddingHorizontal: 10 }} disabled={page >= totalPages} onPress={() => setPage((p) => p + 1)} />
              </View>
            </View>
            {paginatedLeads.map(renderDealCard)}
          </>
        ) : null}

        {/* VIEW 3: GROUPED ACCORDIONS */}
        {viewMode === 'grouped' ? (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title={_t("Expand All")}
                variant="outline"
                style={{ flex: 1, height: 32 }}
                onPress={() =>
                  setExpandedGroups({ New: true, Contacted: true, Qualified: true, Closed: true, Lost: true })
                }
              />
              <Button
                title={_t("Collapse All")}
                variant="outline"
                style={{ flex: 1, height: 32 }}
                onPress={() =>
                  setExpandedGroups({ New: false, Contacted: false, Qualified: false, Closed: false, Lost: false })
                }
              />
            </View>

            {PIPELINE_STAGES.map((st) => {
              const list = stageGroups[st];
              const isOpen = Boolean(expandedGroups[st]);
              return (
                <View key={st} style={{ gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => setExpandedGroups((p) => ({ ...p, [st]: !p[st] }))}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: 12,
                      borderRadius: 10,
                      backgroundColor: colors.card,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {isOpen ? <ChevronDown size={16} color={colors.text} /> : <ChevronRight size={16} color={colors.text} />}
                      <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                        {STAGE_LABELS[st]} ({list.length})
                      </Text>
                    </View>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>
                      {formatMoney(list.reduce((s, d) => s + getLeadValue(d), 0), currency)}
                    </Text>
                  </TouchableOpacity>
                  {isOpen ? list.map(renderDealCard) : null}
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>

      {/* Pipeline Tools Menu Modal */}
      <KeyboardModal visible={toolsOpen} onRequestClose={() => setToolsOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, gap: 10, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("Pipeline & CRM Tools")}</Text>
              <TouchableOpacity onPress={() => setToolsOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <Button title={_t("Audit Log Trail History")} variant="outline" onPress={() => { setToolsOpen(false); setAuditOpen(true); }} />
            <Button title={_t("Import CSV / History")} variant="outline" onPress={() => { setToolsOpen(false); setImportOpen(true); }} />
            <Button title={_t("Workflow Automations")} variant="outline" onPress={() => { setToolsOpen(false); router.push('/(app)/leads/workflows'); }} />
            <Button title={_t("Lead Deduplication")} variant="outline" onPress={() => { setToolsOpen(false); router.push('/(app)/leads/deduplicate'); }} />
            <Button title={_t("Custom Fields")} variant="outline" onPress={() => { setToolsOpen(false); router.push('/(app)/leads/custom-fields'); }} />
            <Button title={_t("Tags Directory")} variant="outline" onPress={() => { setToolsOpen(false); router.push('/(app)/leads/tags'); }} />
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
        territories={territories.map((t) => t.name)}
        tags={tagsList.map((t) => t.name)}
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
