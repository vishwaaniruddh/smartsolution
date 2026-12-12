import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  TextInput,
  Switch,
} from 'react-native';
import {
  Clock,
  Plus,
  Edit3,
  Trash2,
  X,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import {
  Card,
  Badge,
  Button,
  FieldInput,
  KeyboardModal,
  SpeechMicButton,
} from '../../../src/components/ui/Primitives';
import { formatMoney, subscribeLeadSaved } from '../../../src/constants/leads';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type ApprovalTab = 'Pending' | 'Approved' | 'Rejected' | 'Rules' | 'All';

export default function ApprovalsScreen() {
  const { t: _t, isRTL } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';
  const canReview = ['Superadmin', 'Admin', 'Manager'].includes(user?.role || '');

  const [requests, setRequests] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);
  const [kpis, setKpis] = useState({
    pending_count: 0,
    approved_count: 0,
    rejected_count: 0,
    pending_value: 0,
  });
  const [tab, setTab] = useState<ApprovalTab>('Pending');
  const [loading, setLoading] = useState(true);

  // Per-card inline review commentary + action loading
  const [notesById, setNotesById] = useState<Record<number, string>>({});
  const [submittingKey, setSubmittingKey] = useState<string | null>(null);
  const noteInputRefs = useRef<Record<number, React.ComponentRef<typeof TextInput> | null>>({});

  // Rule Setup Modal
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<any>(null);
  const [savingRule, setSavingRule] = useState(false);
  const [ruleForm, setRuleForm] = useState({
    name: '',
    trigger_type: 'deal_value',
    threshold_value: '100000',
    required_role: 'Manager',
    description: '',
    is_active: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [reqRes, ruleRes] = await Promise.all([
        apiFetch('/approvals').catch(() => ({ success: false })),
        apiFetch('/approvals?action=rules').catch(() => ({ success: false })),
      ]);
      if (reqRes?.success) {
        if (Array.isArray(reqRes.data)) setRequests(reqRes.data);
        if (reqRes.kpis) setKpis(reqRes.kpis);
      }
      if (ruleRes?.success && Array.isArray(ruleRes.data)) setRules(ruleRes.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => subscribeLeadSaved(loadData), [loadData]);

  const avgSlaHours = useMemo(() => {
    const durations: number[] = [];
    requests.forEach((r) => {
      if (!r?.reviewed_at || !r?.created_at) return;
      const start = new Date(String(r.created_at).replace(' ', 'T')).getTime();
      const end = new Date(String(r.reviewed_at).replace(' ', 'T')).getTime();
      if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
        durations.push((end - start) / 3600000);
      }
    });
    if (durations.length === 0) return null;
    const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
    return avg < 1 ? Math.max(1, Math.round(avg * 60)) + 'm' : `${Math.round(avg)}h`;
  }, [requests]);

  const discountRuleThreshold = useMemo(() => {
    const rule = rules.find((r) => r?.trigger_type === 'discount_percent' && Number(r?.is_active ?? 1) === 1);
    return rule ? Number(rule.threshold_value) : null;
  }, [rules]);

  const handleInlineReview = async (req: any, decision: 'approve' | 'reject') => {
    const note = (notesById[req.id] || '').trim();
    if (decision === 'reject' && !note) {
      noteInputRefs.current[req.id]?.focus();
      notify(_t("Validation"), _t("Please provide notes explaining the rejection."));
      return;
    }

    const actionKey = `${req.id}-${decision}`;
    setSubmittingKey(actionKey);
    try {
      const res = await apiFetch('/approvals?action=review', {
        method: 'POST',
        body: JSON.stringify({
          request_id: req.id,
          decision,
          notes: note,
        }),
      });
      if (res.success) {
        notify(_t("Updated"), res.message || `Request ${decision}d.`);
        setNotesById((prev) => {
          const next = { ...prev };
          delete next[req.id];
          return next;
        });
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Review action failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSubmittingKey(null);
    }
  };

  const openRuleModal = (rule: any = null) => {
    setEditingRule(rule);
    if (rule) {
      setRuleForm({
        name: rule.name || '',
        trigger_type: rule.trigger_type || 'deal_value',
        threshold_value: String(rule.threshold_value ?? 0),
        required_role: rule.required_role || 'Manager',
        description: rule.description || '',
        is_active: Number(rule.is_active ?? 1) === 1,
      });
    } else {
      setRuleForm({
        name: '',
        trigger_type: 'deal_value',
        threshold_value: '100000',
        required_role: 'Manager',
        description: '',
        is_active: true,
      });
    }
    setRuleModalOpen(true);
  };

  const handleSaveRule = async () => {
    if (!ruleForm.name.trim()) {
      notify(_t("Validation"), _t("Rule Name is required."));
      return;
    }
    setSavingRule(true);
    try {
      const res = await apiFetch('/approvals?action=rules', {
        method: 'POST',
        body: JSON.stringify({
          ...(editingRule ? { id: editingRule.id } : {}),
          name: ruleForm.name.trim(),
          trigger_type: ruleForm.trigger_type,
          threshold_value: parseFloat(ruleForm.threshold_value) || 0,
          required_role: ruleForm.required_role,
          description: ruleForm.description.trim(),
          is_active: ruleForm.is_active ? 1 : 0,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Governance rule saved.');
        setRuleModalOpen(false);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Failed to save rule.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSavingRule(false);
    }
  };

  const handleDeleteRule = async (r: any) => {
    const ok = await confirmAction(_t("Delete Rule"), `Delete approval rule "${r.name}"?`, 'Delete', true);
    if (!ok) return;
    try {
      const res = await apiFetch(`/approvals?action=rules&id=${r.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), _t("Rule removed."));
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Delete failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const visibleRequests = useMemo(() => {
    if (tab === 'All') return requests;
    if (tab === 'Rules') return [];
    return requests.filter((r) => r.status === tab);
  }, [requests, tab]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 88 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
      >
        {/* Stitch 11 Top 2-Up Summary Bento Cards */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Card style={{ flex: 1, padding: 14, borderRadius: 16, gap: 8 }}>
            <Text style={{ fontSize: 10.5, fontWeight: '700', letterSpacing: 0.7, color: colors.textSubtle, textTransform: 'uppercase' }}>
              {_t("AWAITING APPROVAL")}
            </Text>
            <Text style={{ fontSize: 23, fontWeight: '800', color: colors.text, letterSpacing: -0.5 }}>
              {`${kpis.pending_count} ${_t("Deals")}`}
            </Text>
            <View
              style={{
                alignSelf: 'flex-start',
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 999,
                backgroundColor: colors.cardMuted,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }} numberOfLines={1}>
                {`${formatMoney(kpis.pending_value, currency)} ${_t("total value")}`}
              </Text>
            </View>
          </Card>

          <Card style={{ flex: 1, padding: 14, borderRadius: 16, gap: 8 }}>
            <Text style={{ fontSize: 10.5, fontWeight: '700', letterSpacing: 0.7, color: colors.textSubtle, textTransform: 'uppercase' }}>
              {avgSlaHours ? _t("APPROVAL SLA") : _t("DECISIONS")}
            </Text>
            <Text style={{ fontSize: 23, fontWeight: '800', color: colors.text, letterSpacing: -0.5 }}>
              {avgSlaHours ? `${avgSlaHours} ${_t("avg")}` : `${kpis.approved_count} ${_t("Approved")}`}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Clock size={12.5} color={colors.accent} />
              <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.accent }} numberOfLines={1}>
                {avgSlaHours
                  ? `${kpis.approved_count} ${_t("Approved")} • ${kpis.rejected_count} ${_t("Rejected")}`
                  : `${kpis.rejected_count} ${_t("Rejected")}`}
              </Text>
            </View>
          </Card>
        </View>

        {/* Stitch 11 Capsule Filter Tabs */}
        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(
            [
              { key: 'Pending', label: `${_t('Pending')} (${kpis.pending_count})` },
              { key: 'Approved', label: _t('Approved') },
              { key: 'Rejected', label: _t('Rejected') },
              { key: 'Rules', label: `${_t('Policy Rules')} (${rules.length})` },
              { key: 'All', label: _t('All') },
            ] as { key: ApprovalTab; label: string }[]
          ).map((item) => {
            const active = tab === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                onPress={() => setTab(item.key)}
                activeOpacity={0.82}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: active ? colors.primary : colors.border,
                  backgroundColor: active ? colors.primary : colors.card,
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? colors.primaryText : colors.text }}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* POLICY RULES TAB */}
        {tab === 'Rules' ? (
          <View style={{ gap: 10 }}>
            {canReview ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: colors.textSubtle, textTransform: 'uppercase' }}>
                  {_t("ACTIVE GOVERNANCE RULES")}
                </Text>
                <TouchableOpacity
                  onPress={() => openRuleModal(null)}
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
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}>{_t("Add Rule")}</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {rules.length === 0 ? (
              <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
                <Text style={{ fontSize: 13, color: colors.textMuted }}>{_t("No governance approval rules defined.")}</Text>
              </Card>
            ) : (
              rules.map((r) => (
                <Card key={r.id} accentColor={Number(r.is_active) === 1 ? colors.accent : undefined} style={{ gap: 8, borderRadius: 14 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text, flex: 1 }}>{r.name}</Text>
                    <Badge label={Number(r.is_active) === 1 ? 'Active' : 'Paused'} tone={Number(r.is_active) === 1 ? 'success' : 'neutral'} />
                  </View>
                  <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
                    {_t("Trigger:")} {r.trigger_type} ≥ {r.threshold_value} {_t("• Required Role:")} {r.required_role}
                  </Text>
                  {r.description ? <Text style={{ fontSize: 11.5, color: colors.textSubtle }}>{r.description}</Text> : null}
                  {canReview ? (
                    <View style={{ flexDirection: 'row', gap: 8, paddingTop: 4 }}>
                      <Button
                        title="Edit Rule"
                        variant="outline"
                        style={{ flex: 1, height: 34 }}
                        icon={<Edit3 size={13} color={colors.text} />}
                        onPress={() => openRuleModal(r)}
                      />
                      <Button
                        title="Delete"
                        variant="outline"
                        style={{ height: 34, paddingHorizontal: 12, borderColor: colors.dangerBorder }}
                        icon={<Trash2 size={13} color={colors.danger} />}
                        onPress={() => handleDeleteRule(r)}
                      />
                    </View>
                  ) : null}
                </Card>
              ))
            )}
          </View>
        ) : visibleRequests.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? _t('Loading approval queue...') : `${_t('No')} ${tab.toLowerCase()} ${_t('approval requests found.')}`}
            </Text>
          </Card>
        ) : (
          visibleRequests.map((req) => {
            const discountPct = Number(req.discount_percent ?? 0);
            const dealVal = Number(req.deal_value ?? 0);
            const discountImpact = (dealVal * discountPct) / 100;
            const isDiscountReq = discountPct > 0;
            const stripeColor =
              req.status === 'Approved'
                ? colors.success
                : req.status === 'Rejected' || isDiscountReq
                ? colors.danger
                : colors.accent;
            const noteVal = notesById[req.id] || '';
            const badgeText = isDiscountReq
              ? `${discountPct}% ${_t('Discount Request')}`
              : req.rule_name || `${req.credit_terms || _t('Commercial')} ${_t('Approval')}`;
            const approving = submittingKey === `${req.id}-approve`;
            const rejecting = submittingKey === `${req.id}-reject`;

            return (
              <Card key={req.id} accentColor={stripeColor} style={{ gap: 12, padding: 15, borderRadius: 16 }}>
                {/* Top Pill Badge + Bold Deal Value */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingHorizontal: 10,
                      paddingVertical: 4.5,
                      borderRadius: 999,
                      backgroundColor: isDiscountReq ? colors.dangerBg : colors.accentBg,
                      maxWidth: '68%',
                    }}
                  >
                    <View
                      style={{
                        width: 6.5,
                        height: 6.5,
                        borderRadius: 3.5,
                        backgroundColor: isDiscountReq ? colors.danger : colors.accent,
                      }}
                    />
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '700',
                        color: isDiscountReq ? colors.danger : colors.accent,
                      }}
                      numberOfLines={1}
                    >
                      {badgeText}
                    </Text>
                  </View>

                  <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, letterSpacing: -0.3 }}>
                    {formatMoney(dealVal, currency)}
                  </Text>
                </View>

                {/* Lead Title + Subline */}
                <View style={{ gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <Text style={{ flex: 1, fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.25 }} numberOfLines={2}>
                      {req.lead_name || `${_t('Lead')} #${req.lead_id}`}
                    </Text>
                    {req.status !== 'Pending' ? (
                      <Badge
                        label={req.status}
                        tone={req.status === 'Approved' ? 'success' : 'danger'}
                      />
                    ) : null}
                  </View>
                  <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
                    {`${_t('Requested by')} ${req.requested_by || 'Rep'} • ${req.lead_status || 'New'} • ${req.credit_terms || 'Standard'}`}
                  </Text>
                </View>

                {/* Stitch 11 Compact Hairline 2-Column Comparison Box */}
                <View
                  style={{
                    flexDirection: 'row',
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.borderSubtle,
                    backgroundColor: colors.cardMuted,
                    paddingVertical: 11,
                    paddingHorizontal: 12,
                  }}
                >
                  <View style={{ flex: 1, paddingRight: 10, gap: 3 }}>
                    <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 0.6, color: colors.textSubtle, textTransform: 'uppercase' }}>
                      {isDiscountReq ? _t("STANDARD MARGIN") : _t("CREDIT TERMS")}
                    </Text>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.text }} numberOfLines={1}>
                      {isDiscountReq
                        ? discountRuleThreshold != null
                          ? `${discountRuleThreshold}% ${_t('max')}`
                          : req.rule_name || _t('Policy Limit')
                        : req.credit_terms || _t('Standard (Net 30)')}
                    </Text>
                  </View>

                  <View style={{ width: 1, backgroundColor: colors.borderSubtle }} />

                  <View style={{ flex: 1, paddingLeft: 12, gap: 3 }}>
                    <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 0.6, color: colors.textSubtle, textTransform: 'uppercase' }}>
                      {isDiscountReq ? `${_t('REQUESTED:')} ${discountPct}%` : _t("APPROVAL RULE")}
                    </Text>
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: '800',
                        color: isDiscountReq ? colors.danger : colors.accent,
                      }}
                      numberOfLines={1}
                    >
                      {isDiscountReq
                        ? `${_t('Impact')} -${formatMoney(discountImpact, currency)}`
                        : req.rule_name || req.lead_status || _t('Manager Sign-off')}
                    </Text>
                  </View>
                </View>

                {req.reason && req.reason !== req.rule_name ? (
                  <Text style={{ fontSize: 12, color: colors.textMuted }} numberOfLines={2}>
                    {req.reason}
                  </Text>
                ) : null}

                {/* Reviewed Audit Summary */}
                {req.status !== 'Pending' && req.approver_name ? (
                  <Text style={{ fontSize: 11.5, color: colors.textSubtle }}>
                    {_t("Reviewed by")} {req.approver_name}
                    {req.approver_notes ? `: "${req.approver_notes}"` : ''}
                  </Text>
                ) : null}

                {/* Inline Reviewer Note Input + Speech Mic + Split Action Buttons */}
                {canReview && req.status === 'Pending' ? (
                  <View style={{ gap: 10 }}>
                    <View
                      style={{
                        height: 44,
                        borderRadius: 11,
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: colors.card,
                        paddingHorizontal: 12,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <TextInput
                        ref={(el) => {
                          noteInputRefs.current[req.id] = el;
                        }}
                        value={noteVal}
                        onChangeText={(txt) => setNotesById((prev) => ({ ...prev, [req.id]: txt }))}
                        placeholder={_t("Reviewer Note...")}
                        placeholderTextColor={colors.textSubtle}
                        style={{
                          flex: 1,
                          fontSize: 13.5,
                          color: colors.text,
                          height: '100%',
                          textAlign: isRTL ? 'right' : 'left',
                        }}
                      />
                      <SpeechMicButton
                        fieldId={`approval-note-${req.id}`}
                        value={noteVal}
                        onChangeText={(txt) => setNotesById((prev) => ({ ...prev, [req.id]: txt }))}
                        onFocusInput={() => noteInputRefs.current[req.id]?.focus()}
                        size={16}
                      />
                    </View>

                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity
                        onPress={() => void handleInlineReview(req, 'reject')}
                        disabled={Boolean(submittingKey)}
                        activeOpacity={0.8}
                        style={{
                          flex: 1,
                          height: 42,
                          borderRadius: 11,
                          borderWidth: 1,
                          borderColor: colors.dangerBorder,
                          backgroundColor: colors.card,
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: submittingKey && !rejecting ? 0.55 : 1,
                        }}
                      >
                        <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.danger }}>
                          {rejecting ? _t('Rejecting...') : _t('Reject')}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => void handleInlineReview(req, 'approve')}
                        disabled={Boolean(submittingKey)}
                        activeOpacity={0.84}
                        style={{
                          flex: 1,
                          height: 42,
                          borderRadius: 11,
                          backgroundColor: colors.primary,
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: submittingKey && !approving ? 0.55 : 1,
                        }}
                      >
                        <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.primaryText }}>
                          {approving ? _t('Approving...') : _t('Approve Deal')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* Governance Rule Modal */}
      <KeyboardModal visible={ruleModalOpen} onRequestClose={() => setRuleModalOpen(false)}>
        <Card style={{ width: '100%', borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
              {editingRule ? _t("Edit Governance Rule") : _t("Add Approval Rule")}
            </Text>
            <TouchableOpacity onPress={() => setRuleModalOpen(false)}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
            <FieldInput label={_t("Rule Name *")} value={ruleForm.name} onChangeText={(v) => setRuleForm((p) => ({ ...p, name: v }))} />

            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Trigger Metric")}</Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {['deal_value', 'discount_percent', 'credit_terms'].map((tt) => (
                <Button
                  key={tt}
                  title={tt}
                  variant={ruleForm.trigger_type === tt ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => setRuleForm((p) => ({ ...p, trigger_type: tt }))}
                />
              ))}
            </View>

            <FieldInput
              label={_t("Threshold Value")}
              value={ruleForm.threshold_value}
              onChangeText={(v) => setRuleForm((p) => ({ ...p, threshold_value: v }))}
              keyboardType="decimal-pad"
            />

            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Required Approver Role")}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {['Manager', 'Admin', 'Superadmin'].map((rl) => (
                <Button
                  key={rl}
                  title={rl}
                  variant={ruleForm.required_role === rl ? 'primary' : 'outline'}
                  style={{ flex: 1, height: 32 }}
                  onPress={() => setRuleForm((p) => ({ ...p, required_role: rl }))}
                />
              ))}
            </View>

            <FieldInput
              label={_t("Description")}
              value={ruleForm.description}
              onChangeText={(v) => setRuleForm((p) => ({ ...p, description: v }))}
              multiline
            />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{_t("Rule Active")}</Text>
              <Switch
                value={ruleForm.is_active}
                onValueChange={(v) => setRuleForm((p) => ({ ...p, is_active: v }))}
              />
            </View>

            <Button title="Save Governance Rule" loading={savingRule} onPress={handleSaveRule} />
          </ScrollView>
        </Card>
      </KeyboardModal>
    </View>
  );
}
