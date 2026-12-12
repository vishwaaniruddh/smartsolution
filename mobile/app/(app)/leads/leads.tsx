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
  Filter,
  Upload,
  CheckSquare,
  Square,
  Sparkles,
  FileText,
  ArrowRightLeft,
  Trash2,
  Edit3,
  Phone,
  Mail,
  RotateCcw,
  Check,
  X,
  Users,
  Send,
  Wrench,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, KeyboardModal, SearchBar } from '../../../src/components/ui/Primitives';
import {
  PIPELINE_STAGES,
  DEFAULT_LEAD_FILTERS,
  LeadFilterState,
  normalizeStage,
  getStageTone,
  getLeadPhone,
  getLeadValue,
  getScoreTier,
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
import { LeadImportModal, BulkEmailModal } from '../../../src/components/leads/LeadBulkAndImportModals';
import { confirmAction, exportCsvContent, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

function getOwnerInitials(agent?: string | null): string {
  const clean = String(agent || 'U').trim();
  if (!clean) return 'U';
  return clean
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase() || 'U';
}

export function LeadsDirectoryScreen({ mineOnly = false }: { mineOnly?: boolean }) {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isSA = user?.role === 'Sales Associate' || user?.role === 'Employee' || mineOnly;
  const currency = user?.currency_symbol || '₹';

  const [leads, setLeads] = useState<any[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const [territories, setTerritories] = useState<any[]>([]);
  const [tagsList, setTagsList] = useState<any[]>([]);
  const [agents, setAgents] = useState<string[]>([]);
  const [customFields, setCustomFields] = useState<any[]>([]);

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<LeadFilterState>(DEFAULT_LEAD_FILTERS);
  const [loading, setLoading] = useState(true);

  // Selection & Toolbar State
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkMode, setBulkMode] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [bulkAssignOpen, setBulkAssignOpen] = useState(false);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<any>(null);
  const [detailLead, setDetailLead] = useState<any>(null);
  const [aiLead, setAiLead] = useState<any>(null);
  const [proposalLead, setProposalLead] = useState<any>(null);
  const [convertLead, setConvertLead] = useState<any>(null);
  const [transitionState, setTransitionState] = useState<{ lead: any; stage: string } | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [bulkEmailOpen, setBulkEmailOpen] = useState(false);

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
        setLeads(lRes.data);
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
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => subscribeLeadSaved(loadAll), [loadAll]);

  const filtered = useMemo(() => applyLeadFilters(leads, filters, search), [leads, filters, search]);

  const stageCounts = useMemo(() => {
    const map: Record<string, number> = { All: leads.length };
    PIPELINE_STAGES.forEach((st) => {
      map[st] = 0;
    });
    leads.forEach((l) => {
      const st = normalizeStage(l.status);
      map[st] = (map[st] || 0) + 1;
    });
    return map;
  }, [leads]);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkAssign = async (agentName: string) => {
    try {
      const res = await apiFetch('/leads?action=bulk_assign', {
        method: 'POST',
        body: JSON.stringify({ lead_ids: selectedIds, agent: agentName }),
      });
      if (res.success) {
        notify(_t("Assigned"), res.message || `Assigned ${selectedIds.length} leads to ${agentName}.`);
        setBulkAssignOpen(false);
        setSelectedIds([]);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Bulk assign failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const handleBulkStatus = async (stage: string) => {
    const ok = await confirmAction(_t("Bulk Move Stage"), `Move ${selectedIds.length} leads to ${stage}?`, 'Move All');
    if (!ok) return;
    try {
      const res = await apiFetch('/leads?action=bulk_status', {
        method: 'POST',
        body: JSON.stringify({ lead_ids: selectedIds, status: stage }),
      });
      if (res.success) {
        notify(_t("Updated"), res.message || `Moved ${selectedIds.length} leads.`);
        setSelectedIds([]);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Bulk status update failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const handleBulkDelete = async () => {
    const ok = await confirmAction(
      _t("Bulk Delete Leads"),
      `Delete ${selectedIds.length} selected lead(s)?`,
      'Delete',
      true
    );
    if (!ok) return;
    try {
      const res = await apiFetch('/leads?action=bulk_delete', {
        method: 'POST',
        body: JSON.stringify({ lead_ids: selectedIds }),
      });
      if (res.success) {
        notify(_t("Deleted"), res.message || 'Selected leads removed.');
        setSelectedIds([]);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Bulk delete failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const handleDeleteSingle = async (lead: any) => {
    const ok = await confirmAction(_t("Delete Lead"), `Remove "${lead.name}"?`, 'Delete', true);
    if (!ok) return;
    try {
      const res = await apiFetch(`/leads?id=${lead.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), _t("Lead removed."));
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Delete failed.');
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
        notify(_t("Recycled"), res.message || 'Lead recycled back to New.');
        setDetailLead(null);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Recycle failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const handleDelegationDecision = async (lead: any, decision: 'Accepted' | 'Rejected') => {
    try {
      const res = await apiFetch('/leads', {
        method: 'PUT',
        body: JSON.stringify({ id: lead.id, delegation_status: decision }),
      });
      if (res.success) {
        notify(_t("Updated"), `Delegation ${decision.toLowerCase()}.`);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Could not update delegation.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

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
    if (filters.tags.length > 0) cnt++;
    return cnt;
  }, [filters]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAll} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, gap: 12, paddingBottom: 88 }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {/* Row 1: Full-Width Stitch Voice Search Bar */}
            <SearchBar
              value={search}
              onChangeText={setSearch}
              placeholder={_t("Search leads, phone, source...")}
              speechFieldId="crm-directory-search"
            />

            {/* Row 2: Filters (badge) + Import + Tools pill + Clear link */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setFilterOpen(true)}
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
                        minWidth: 18,
                        height: 18,
                        borderRadius: 9,
                        paddingHorizontal: 5,
                        backgroundColor: colors.danger,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#FFFFFF' }}>{activeFiltersCount}</Text>
                    </View>
                  ) : null}
                </TouchableOpacity>

                {!isSA ? (
                  <>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setImportOpen(true)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 999,
                        backgroundColor: colors.card,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <Upload size={13} color={colors.text} />
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>{_t("Import")}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setToolsOpen((v) => !v)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 999,
                        backgroundColor: toolsOpen ? colors.primary : colors.card,
                        borderWidth: 1,
                        borderColor: toolsOpen ? colors.primary : colors.border,
                      }}
                    >
                      <Wrench size={12.5} color={toolsOpen ? colors.primaryText : colors.text} />
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: toolsOpen ? colors.primaryText : colors.text }}>
                        {_t("Tools")}
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : null}
              </ScrollView>

              {(search || activeFiltersCount > 0 || selectedIds.length > 0) ? (
                <TouchableOpacity
                  onPress={() => {
                    setSearch('');
                    setFilters(DEFAULT_LEAD_FILTERS);
                    setSelectedIds([]);
                    setBulkMode(false);
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.textMuted }}>{_t("Clear")}</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Expandable CRM Admin Automation Shortcuts */}
            {toolsOpen && !isSA ? (
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {[
                  { label: 'Workflows', route: '/(app)/leads/workflows' },
                  { label: 'Auto-Delegate', route: '/(app)/leads/auto-delegation' },
                  { label: 'Deduplicate', route: '/(app)/leads/deduplicate' },
                  { label: 'Custom Fields', route: '/(app)/leads/custom-fields' },
                  { label: 'Tags', route: '/(app)/leads/tags' },
                ].map((tool) => (
                  <Button
                    key={tool.route}
                    title={_t(tool.label)}
                    variant="outline"
                    style={{ height: 32, paddingHorizontal: 10 }}
                    onPress={() => router.push(tool.route as any)}
                  />
                ))}
              </ScrollView>
            ) : null}

            {/* Row 3: Stitch Floating Capsule Stage Pills with Counts */}
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {['All', ...PIPELINE_STAGES].map((st) => {
                const active = filters.status === st;
                return (
                  <TouchableOpacity
                    key={st}
                    activeOpacity={0.8}
                    onPress={() => setFilters((p) => ({ ...p, status: st }))}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 7,
                      borderRadius: 999,
                      backgroundColor: active ? colors.primary : colors.card,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.border,
                    }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? colors.primaryText : colors.textMuted }}>
                      {_t(st)} ({stageCounts[st] ?? 0})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Row 4: Section Count Meta + Select + + New Lead */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 2 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.7, textTransform: 'uppercase', color: colors.textMuted }}>
                {filtered.length} {_t("Results")}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <TouchableOpacity
                  onPress={() => {
                    if (bulkMode || selectedIds.length > 0) {
                      setBulkMode(false);
                      setSelectedIds([]);
                    } else {
                      setBulkMode(true);
                    }
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: bulkMode ? colors.accent : colors.textMuted }}>
                    {bulkMode || selectedIds.length > 0 ? _t("Done") : _t("Select")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setEditingLead(null);
                    setFormOpen(true);
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.accent }}>
                    {_t("+ New Lead")}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Bulk Selection Toolbar */}
            {selectedIds.length > 0 ? (
              <Card accentColor={colors.accent} style={{ gap: 8, borderColor: colors.accentBorder, backgroundColor: colors.accentBg }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                    {selectedIds.length} {_t("Selected")}
                  </Text>
                  <TouchableOpacity onPress={() => setSelectedIds([])}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>{_t("Clear Selection")}</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {!isSA ? (
                    <Button
                      title={_t("Bulk Assign")}
                      variant="outline"
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => setBulkAssignOpen(true)}
                    />
                  ) : null}
                  {['Contacted', 'Qualified', 'Closed', 'Lost'].map((st) => (
                    <Button
                      key={st}
                      title={`→ ${st}`}
                      variant="outline"
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => handleBulkStatus(st)}
                    />
                  ))}
                  <Button
                    title={_t("Bulk Email")}
                    variant="outline"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    icon={<Send size={12} color={colors.accent} />}
                    onPress={() => setBulkEmailOpen(true)}
                  />
                  <Button
                    title={_t("Export CSV")}
                    variant="outline"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    onPress={() =>
                      exportCsvContent(
                        'selected-leads.csv',
                        buildLeadsCsv(filtered.filter((l) => selectedIds.includes(l.id)))
                      )
                    }
                  />
                  {!isSA ? (
                    <Button
                      title={_t("Delete")}
                      variant="danger"
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={handleBulkDelete}
                    />
                  ) : null}
                </ScrollView>
              </Card>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', paddingVertical: 30 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? _t("Loading CRM leads...") : _t("No leads match your filter criteria.")}
            </Text>
          </Card>
        }
        renderItem={({ item: l, index }) => {
          const isSelected = selectedIds.includes(l.id);
          const stage = normalizeStage(l.status);
          const phone = getLeadPhone(l);
          const scoreTier = getScoreTier(l.lead_score ?? l.score);
          const daysOld = getDaysSinceUpdate(l);
          const isStale = daysOld >= 7 && stage !== 'Closed' && stage !== 'Lost';
          const tags = parseTagsList(l.tags);
          const updatedLabel = daysOld === 0 ? _t('Today') : `${daysOld}d ${_t('ago')}`;

          return (
            <Card
              accentColor={isSelected || index === 0 ? colors.accent : undefined}
              style={{
                gap: 10,
                padding: 15,
                borderRadius: 14,
                borderColor: isSelected ? colors.accent : colors.border,
              }}
            >
              {/* Top Header Row: Checkbox + Title + Value */}
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <TouchableOpacity onPress={() => toggleSelect(l.id)} style={{ paddingTop: 2 }} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                  {isSelected ? (
                    <CheckSquare size={18} color={colors.accent} />
                  ) : (
                    <Square size={18} color={colors.textSubtle} />
                  )}
                </TouchableOpacity>

                <TouchableOpacity onPress={() => setDetailLead(l)} activeOpacity={0.75} style={{ flex: 1, gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <Text style={{ fontSize: 15.5, fontWeight: '800', color: colors.text, letterSpacing: -0.2, flex: 1 }} numberOfLines={1}>
                      {l.name}
                    </Text>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] }}>
                      {formatMoney(getLeadValue(l), currency)}
                    </Text>
                  </View>

                  {/* Badges Row */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    <Badge label={stage} tone={getStageTone(stage)} />
                    <Badge label={`${scoreTier.label} ${l.lead_score ?? 0}`} tone={scoreTier.tone} />
                    {isStale ? <Badge label={`Stale (${daysOld}d)`} tone="danger" /> : null}
                    {l.is_converted ? <Badge label={_t("Converted")} tone="success" /> : null}
                    {l.approval_status && l.approval_status !== 'None' ? (
                      <Badge
                        label={`Approval: ${l.approval_status}`}
                        tone={
                          l.approval_status === 'Approved'
                            ? 'success'
                            : l.approval_status === 'Rejected'
                            ? 'danger'
                            : 'warning'
                        }
                      />
                    ) : null}
                    {l.delegation_status && l.delegation_status !== 'None' ? (
                      <Badge
                        label={`Delegation: ${l.delegation_status}`}
                        tone={l.delegation_status === 'Accepted' ? 'success' : 'warning'}
                      />
                    ) : null}
                    {tags.slice(0, 2).map((tg) => (
                      <Badge key={tg} label={tg} tone="neutral" />
                    ))}
                  </View>

                  <Text style={{ fontSize: 12, color: colors.textMuted }} numberOfLines={1}>
                    {phone || l.email || _t('No contact')} • {l.source || 'Direct'} • {l.territory || _t('General')}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* SA Pending Delegation Controls */}
              {l.delegation_status === 'Pending' ? (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    title={_t("Accept Lead")}
                    style={{ flex: 1, height: 32 }}
                    icon={<Check size={13} color={colors.primaryText} />}
                    onPress={() => handleDelegationDecision(l, 'Accepted')}
                  />
                  <Button
                    title={_t("Decline")}
                    variant="outline"
                    style={{ flex: 1, height: 32 }}
                    icon={<X size={13} color={colors.danger} />}
                    onPress={() => handleDelegationDecision(l, 'Rejected')}
                  />
                </View>
              ) : null}

              {/* Clean Hairline Card Footer: Owner Avatar + Timestamp + Crisp Quick Action Icons */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderTopColor: colors.borderSubtle,
                  gap: 8,
                }}
              >
                <TouchableOpacity
                  onPress={() => setDetailLead(l)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}
                >
                  <View
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 13,
                      backgroundColor: colors.cardMuted,
                      borderWidth: 1,
                      borderColor: colors.border,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '800', color: colors.textMuted }}>
                      {getOwnerInitials(l.agent)}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 11.5, color: colors.textMuted, flex: 1 }} numberOfLines={1}>
                    {l.agent || 'Unassigned'} • {updatedLabel}
                  </Text>
                </TouchableOpacity>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {phone ? (
                    <TouchableOpacity
                      onPress={() => Linking.openURL(`tel:${phone}`).catch(() => {})}
                      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                      style={{ padding: 4 }}
                    >
                      <Phone size={15} color={colors.text} />
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    onPress={() => setAiLead(l)}
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                    style={{ padding: 4 }}
                  >
                    <Sparkles size={15} color={colors.accent} />
                  </TouchableOpacity>
                  {l.email ? (
                    <TouchableOpacity
                      onPress={() => Linking.openURL(`mailto:${l.email}`).catch(() => {})}
                      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                      style={{ padding: 4 }}
                    >
                      <Mail size={15} color={colors.textMuted} />
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    onPress={() => setProposalLead(l)}
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                    style={{ padding: 4 }}
                  >
                    <FileText size={15} color={colors.textMuted} />
                  </TouchableOpacity>
                  {!l.is_converted ? (
                    <TouchableOpacity
                      onPress={() => setConvertLead(l)}
                      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                      style={{ padding: 4 }}
                    >
                      <ArrowRightLeft size={15} color={colors.text} />
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    onPress={() => {
                      setEditingLead(l);
                      setFormOpen(true);
                    }}
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                    style={{ padding: 4 }}
                  >
                    <Edit3 size={14} color={colors.textMuted} />
                  </TouchableOpacity>
                  {stage === 'Lost' ? (
                    <TouchableOpacity
                      onPress={() => handleRecycle(l)}
                      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                      style={{ padding: 4 }}
                    >
                      <RotateCcw size={14} color={colors.warning} />
                    </TouchableOpacity>
                  ) : null}
                  {!isSA ? (
                    <TouchableOpacity
                      onPress={() => handleDeleteSingle(l)}
                      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                      style={{ padding: 4 }}
                    >
                      <Trash2 size={14} color={colors.danger} />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            </Card>
          );
        }}
      />

      {/* Bulk Assign Agent Modal */}
      <KeyboardModal visible={bulkAssignOpen} onRequestClose={() => setBulkAssignOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, gap: 10, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {_t("Bulk Assign")} {selectedIds.length} {_t("Lead(s)")}
              </Text>
              <TouchableOpacity onPress={() => setBulkAssignOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 300 }} contentContainerStyle={{ gap: 8 }}>
              {['Unassigned', ...uniqueCleanNames(agents, ['Unassigned', 'All'])].map((ag) => (
                <Button
                  key={ag}
                  title={ag}
                  variant="outline"
                  icon={<Users size={14} color={colors.accent} />}
                  onPress={() => handleBulkAssign(ag)}
                />
              ))}
            </ScrollView>
          </Card>
      </KeyboardModal>

      {/* Shared CRM Modals */}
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

      <LeadImportModal
        visible={importOpen}
        agents={agents}
        onClose={() => setImportOpen(false)}
        onImported={loadAll}
      />

      <BulkEmailModal
        visible={bulkEmailOpen}
        leadIds={selectedIds}
        onClose={() => setBulkEmailOpen(false)}
        onSent={() => setSelectedIds([])}
      />
    </View>
  );
}

export default function AdminLeadsScreen() {
  return <LeadsDirectoryScreen mineOnly={false} />;
}
