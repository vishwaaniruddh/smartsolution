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
  Filter,
  Upload,
  RefreshCw,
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
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../../../src/components/ui/Primitives';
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
import { LeadImportModal, BulkEmailModal } from '../../../src/components/leads/LeadBulkAndImportModals';
import { confirmAction, exportCsvContent, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export function LeadsDirectoryScreen({ mineOnly = false }: { mineOnly?: boolean }) {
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

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<LeadFilterState>(DEFAULT_LEAD_FILTERS);
  const [loading, setLoading] = useState(true);

  // Selection for Bulk Actions
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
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
        setSources(sRes.data.map((s: any) => s.name));
      }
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
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filtered = useMemo(() => applyLeadFilters(leads, filters, search), [leads, filters, search]);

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
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            {/* Search & Primary Actions */}
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <FieldInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder={_t("Search name, email, phone, tags...")}
                />
              </View>
              <Button
                title={activeFiltersCount > 0 ? `Filters (${activeFiltersCount})` : _t("Filters")}
                variant={activeFiltersCount > 0 ? 'primary' : 'outline'}
                style={{ height: 44, paddingHorizontal: 10 }}
                icon={<Filter size={14} color={activeFiltersCount > 0 ? colors.primaryText : colors.text} />}
                onPress={() => setFilterOpen(true)}
              />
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

            {/* Quick Action Strip */}
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              <Button
                title={_t("Add Lead")}
                style={{ height: 34, paddingHorizontal: 12 }}
                icon={<Plus size={14} color={colors.primaryText} />}
                onPress={() => {
                  setEditingLead(null);
                  setFormOpen(true);
                }}
              />
              {!isSA ? (
                <>
                  <Button
                    title={_t("Import CSV")}
                    variant="outline"
                    style={{ height: 34, paddingHorizontal: 10 }}
                    icon={<Upload size={13} color={colors.text} />}
                    onPress={() => setImportOpen(true)}
                  />
                  <Button
                    title={_t("Workflows")}
                    variant="outline"
                    style={{ height: 34, paddingHorizontal: 10 }}
                    onPress={() => router.push('/(app)/leads/workflows')}
                  />
                  <Button
                    title={_t("Auto-Delegate")}
                    variant="outline"
                    style={{ height: 34, paddingHorizontal: 10 }}
                    onPress={() => router.push('/(app)/leads/auto-delegation')}
                  />
                  <Button
                    title={_t("Deduplicate")}
                    variant="outline"
                    style={{ height: 34, paddingHorizontal: 10 }}
                    onPress={() => router.push('/(app)/leads/deduplicate')}
                  />
                  <Button
                    title={_t("Custom Fields")}
                    variant="outline"
                    style={{ height: 34, paddingHorizontal: 10 }}
                    onPress={() => router.push('/(app)/leads/custom-fields')}
                  />
                  <Button
                    title={_t("Tags")}
                    variant="outline"
                    style={{ height: 34, paddingHorizontal: 10 }}
                    onPress={() => router.push('/(app)/leads/tags')}
                  />
                </>
              ) : null}
            </ScrollView>

            {/* Stage Chips */}
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {['All', ...PIPELINE_STAGES].map((st) => (
                <Button
                  key={st}
                  title={st}
                  variant={filters.status === st ? 'primary' : 'outline'}
                  style={{ height: 30, paddingHorizontal: 10 }}
                  onPress={() => setFilters((p) => ({ ...p, status: st }))}
                />
              ))}
            </ScrollView>

            {/* Bulk Selection Toolbar */}
            {selectedIds.length > 0 ? (
              <Card style={{ gap: 8, borderColor: colors.accent, backgroundColor: colors.infoBg }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                    {selectedIds.length} {_t("Selected")}
                  </Text>
                  <TouchableOpacity onPress={() => setSelectedIds([])}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.accent }}>{_t("Clear Selection")}</Text>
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
        renderItem={({ item: l }) => {
          const isSelected = selectedIds.includes(l.id);
          const stage = normalizeStage(l.status);
          const phone = getLeadPhone(l);
          const scoreTier = getScoreTier(l.lead_score ?? l.score);
          const daysOld = getDaysSinceUpdate(l);
          const isStale = daysOld >= 7 && stage !== 'Closed' && stage !== 'Lost';
          const tags = parseTagsList(l.tags);

          return (
            <Card style={{ gap: 8, borderColor: isSelected ? colors.accent : colors.border }}>
              {/* Top Row */}
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                <TouchableOpacity onPress={() => toggleSelect(l.id)} style={{ paddingTop: 2 }}>
                  {isSelected ? (
                    <CheckSquare size={18} color={colors.accent} />
                  ) : (
                    <Square size={18} color={colors.textSubtle} />
                  )}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setDetailLead(l)} style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{l.name}</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 1 }}>
                    {phone || l.email || 'No contact'} • {l.source || 'Direct'}
                  </Text>
                </TouchableOpacity>
                <Text style={{ fontSize: 14, fontWeight: '800', color: colors.success }}>
                  {formatMoney(getLeadValue(l), currency)}
                </Text>
              </View>

              {/* Badges Row */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <Badge label={stage} tone={getStageTone(stage)} />
                <Badge label={`${scoreTier.label} (${l.lead_score ?? 0})`} tone={scoreTier.tone} />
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
                {l.territory ? <Badge label={l.territory} tone="neutral" /> : null}
                {tags.slice(0, 3).map((tg) => (
                  <Badge key={tg} label={tg} tone="neutral" />
                ))}
              </View>

              <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                {_t("Rep:")} {l.agent || 'Unassigned'}
                {l.remarks ? ` • ${l.remarks}` : ''}
              </Text>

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

              {/* Row Actions */}
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 2 }}>
                <Button
                  title={_t("Timeline")}
                  variant="outline"
                  style={{ height: 30, paddingHorizontal: 10 }}
                  onPress={() => setDetailLead(l)}
                />
                <Button
                  title={_t("Edit")}
                  variant="outline"
                  style={{ height: 30, paddingHorizontal: 10 }}
                  icon={<Edit3 size={12} color={colors.text} />}
                  onPress={() => {
                    setEditingLead(l);
                    setFormOpen(true);
                  }}
                />
                <Button
                  title={_t("AI")}
                  variant="outline"
                  style={{ height: 30, paddingHorizontal: 10 }}
                  icon={<Sparkles size={12} color={colors.warning} />}
                  onPress={() => setAiLead(l)}
                />
                <Button
                  title={_t("Quote")}
                  variant="outline"
                  style={{ height: 30, paddingHorizontal: 10 }}
                  icon={<FileText size={12} color={colors.info} />}
                  onPress={() => setProposalLead(l)}
                />
                {!l.is_converted ? (
                  <Button
                    title={_t("Convert")}
                    variant="outline"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    icon={<ArrowRightLeft size={12} color={colors.accent} />}
                    onPress={() => setConvertLead(l)}
                  />
                ) : null}
                {stage === 'Lost' ? (
                  <Button
                    title={_t("Recycle")}
                    variant="outline"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    icon={<RotateCcw size={12} color={colors.warning} />}
                    onPress={() => handleRecycle(l)}
                  />
                ) : null}
                {phone ? (
                  <Button
                    title={_t("Call")}
                    variant="outline"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    icon={<Phone size={12} color={colors.success} />}
                    onPress={() => Linking.openURL(`tel:${phone}`).catch(() => {})}
                  />
                ) : null}
                {l.email ? (
                  <Button
                    title={_t("Email")}
                    variant="outline"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    icon={<Mail size={12} color={colors.accent} />}
                    onPress={() => Linking.openURL(`mailto:${l.email}`).catch(() => {})}
                  />
                ) : null}
                {!isSA ? (
                  <Button
                    title={_t("Delete")}
                    variant="outline"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    icon={<Trash2 size={12} color={colors.danger} />}
                    onPress={() => handleDeleteSingle(l)}
                  />
                ) : null}
              </ScrollView>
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
              {['Unassigned', ...agents].map((ag) => (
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
        territories={territories.map((t) => t.name)}
        tags={tagsList.map((t) => t.name)}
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
