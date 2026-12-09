import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Switch,
} from 'react-native';
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Clock,
  IndianRupee,
  RefreshCw,
  Plus,
  Edit3,
  Trash2,
  X,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import { formatMoney } from '../../../src/constants/leads';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type ApprovalTab = 'Pending' | 'Approved' | 'Rejected' | 'All' | 'Rules';

export default function ApprovalsScreen() {
  const { t: _t } = useI18n();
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

  // Review Modal
  const [reviewReq, setReviewReq] = useState<{ item: any; decision: 'approve' | 'reject' } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewing, setReviewing] = useState(false);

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

  const handleConfirmReview = async () => {
    if (!reviewReq) return;
    if (reviewReq.decision === 'reject' && !reviewNotes.trim()) {
      notify(_t("Validation"), _t("Please provide notes explaining the rejection."));
      return;
    }
    setReviewing(true);
    try {
      const res = await apiFetch('/approvals?action=review', {
        method: 'POST',
        body: JSON.stringify({
          request_id: reviewReq.item.id,
          decision: reviewReq.decision,
          notes: reviewNotes.trim(),
        }),
      });
      if (res.success) {
        notify(_t("Updated"), res.message || `Request ${reviewReq.decision}d.`);
        setReviewReq(null);
        setReviewNotes('');
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Review action failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setReviewing(false);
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
      <ScrollView keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
      >
        {/* 4 KPI Cards */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard label={_t("Pending Sign-Off")} value={kpis.pending_count} icon={<Clock size={17} color={colors.warning} />} />
          <KpiCard
            label={_t("Pending Value")}
            value={formatMoney(kpis.pending_value, currency)}
            icon={<IndianRupee size={17} color={colors.accent} />}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard label={_t("Approved Deals")} value={kpis.approved_count} icon={<CheckCircle2 size={17} color={colors.success} />} />
          <KpiCard label={_t("Rejected")} value={kpis.rejected_count} icon={<XCircle size={17} color={colors.danger} />} />
        </View>

        {/* Actions Strip */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Badge label={`${kpis.pending_count} Action Required`} tone={kpis.pending_count > 0 ? 'warning' : 'success'} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              title={_t("Refresh")}
              variant="outline"
              style={{ height: 34, paddingHorizontal: 10 }}
              icon={<RefreshCw size={13} color={colors.text} />}
              onPress={loadData}
            />
            {canReview ? (
              <Button
                title={_t("Add Rule")}
                style={{ height: 34, paddingHorizontal: 10 }}
                icon={<Plus size={14} color={colors.primaryText} />}
                onPress={() => openRuleModal(null)}
              />
            ) : null}
          </View>
        </View>

        {/* 5 Tabs */}
        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {(
            [
              { key: 'Pending', label: `Pending (${kpis.pending_count})` },
              { key: 'Approved', label: 'Approved' },
              { key: 'Rejected', label: 'Rejected' },
              { key: 'All', label: 'All Requests' },
              { key: 'Rules', label: `Rules (${rules.length})` },
            ] as { key: ApprovalTab; label: string }[]
          ).map((t) => (
            <Button
              key={t.key}
              title={t.label}
              variant={tab === t.key ? 'primary' : 'outline'}
              style={{ height: 32, paddingHorizontal: 10 }}
              onPress={() => setTab(t.key)}
            />
          ))}
        </ScrollView>

        {/* RULES TAB */}
        {tab === 'Rules' ? (
          rules.length === 0 ? (
            <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
              <Text style={{ fontSize: 13, color: colors.textMuted }}>{_t("No governance approval rules defined.")}</Text>
            </Card>
          ) : (
            rules.map((r) => (
              <Card key={r.id} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, flex: 1 }}>{r.name}</Text>
                  <Badge label={Number(r.is_active) === 1 ? 'Active' : 'Paused'} tone={Number(r.is_active) === 1 ? 'success' : 'neutral'} />
                </View>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {_t("Trigger:")} {r.trigger_type} ≥ {r.threshold_value} {_t("• Required Role:")} {r.required_role}
                </Text>
                {r.description ? <Text style={{ fontSize: 11, color: colors.textSubtle }}>{r.description}</Text> : null}
                {canReview ? (
                  <View style={{ flexDirection: 'row', gap: 8, paddingTop: 4 }}>
                    <Button
                      title={_t("Edit Rule")}
                      variant="outline"
                      style={{ flex: 1, height: 32 }}
                      icon={<Edit3 size={13} color={colors.text} />}
                      onPress={() => openRuleModal(r)}
                    />
                    <Button
                      title={_t("Delete")}
                      variant="outline"
                      style={{ height: 32, paddingHorizontal: 12 }}
                      icon={<Trash2 size={13} color={colors.danger} />}
                      onPress={() => handleDeleteRule(r)}
                    />
                  </View>
                ) : null}
              </Card>
            ))
          )
        ) : visibleRequests.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? 'Loading approval queue...' : `No ${tab.toLowerCase()} approval requests found.`}
            </Text>
          </Card>
        ) : (
          visibleRequests.map((req) => (
            <Card key={req.id} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, flex: 1 }}>
                  {req.lead_name || `Lead #${req.lead_id}`}
                </Text>
                <Badge
                  label={req.status}
                  tone={req.status === 'Approved' ? 'success' : req.status === 'Rejected' ? 'danger' : 'warning'}
                />
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {req.rule_name ? <Badge label={req.rule_name} tone="info" /> : null}
                <Badge label={`Stage: ${req.lead_status || 'New'}`} tone="neutral" />
              </View>

              {/* Financial Callout */}
              <View style={{ flexDirection: 'row', gap: 10, padding: 10, borderRadius: 8, backgroundColor: colors.cardMuted }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 10, color: colors.textSubtle }}>{_t("Deal Value")}</Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                    {formatMoney(req.deal_value, currency)}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 10, color: colors.textSubtle }}>{_t("Discount")}</Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.warning }}>
                    {req.discount_percent ?? 0}%
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 10, color: colors.textSubtle }}>{_t("Credit Terms")}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>{req.credit_terms || 'Standard'}</Text>
                </View>
              </View>

              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {_t("Requested by")} {req.requested_by} • {req.created_at}
              </Text>
              {req.reason ? <Text style={{ fontSize: 12, color: colors.text }}>{req.reason}</Text> : null}

              {req.status !== 'Pending' && req.approver_name ? (
                <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                  {_t("Reviewed by")} {req.approver_name}
                  {req.approver_notes ? `: "${req.approver_notes}"` : ''}
                </Text>
              ) : null}

              {canReview && req.status === 'Pending' ? (
                <View style={{ flexDirection: 'row', gap: 8, paddingTop: 4 }}>
                  <Button
                    title={_t("Approve Deal")}
                    style={{ flex: 1, height: 34 }}
                    icon={<CheckCircle2 size={14} color={colors.primaryText} />}
                    onPress={() => {
                      setReviewNotes('');
                      setReviewReq({ item: req, decision: 'approve' });
                    }}
                  />
                  <Button
                    title={_t("Reject")}
                    variant="danger"
                    style={{ flex: 1, height: 34 }}
                    icon={<XCircle size={14} color="#ffffff" />}
                    onPress={() => {
                      setReviewNotes('');
                      setReviewReq({ item: req, decision: 'reject' });
                    }}
                  />
                </View>
              ) : null}
            </Card>
          ))
        )}
      </ScrollView>

      {/* Review Decision Modal */}
      <KeyboardModal visible={Boolean(reviewReq)} onRequestClose={() => setReviewReq(null)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', gap: 14, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {reviewReq?.decision === 'approve' ? _t("Approve Deal Terms") : _t("Reject Deal Terms")}
              </Text>
              <TouchableOpacity onPress={() => setReviewReq(null)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14 }}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {reviewReq?.item?.lead_name} ({formatMoney(reviewReq?.item?.deal_value, currency)})
              </Text>
              <FieldInput
                label={reviewReq?.decision === 'reject' ? _t("Rejection Reason / Notes *") : _t("Approval Notes (Optional)")}
                value={reviewNotes}
                onChangeText={setReviewNotes}
                placeholder={_t("Enter review commentary...")}
                multiline
              />
              <Button
                title={reviewReq?.decision === 'approve' ? _t("Confirm Approval") : _t("Confirm Rejection")}
                variant={reviewReq?.decision === 'reject' ? 'danger' : 'primary'}
                loading={reviewing}
                onPress={handleConfirmReview}
              />
            </ScrollView>
          </Card>
      </KeyboardModal>

      {/* Governance Rule Modal */}
      <KeyboardModal visible={ruleModalOpen} onRequestClose={() => setRuleModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {editingRule ? _t("Edit Governance Rule") : _t("Add Approval Rule")}
              </Text>
              <TouchableOpacity onPress={() => setRuleModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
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

              <Button title={_t("Save Governance Rule")} loading={savingRule} onPress={handleSaveRule} />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
