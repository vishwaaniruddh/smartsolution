import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import {
  X,
  Sparkles,
  FileText,
  ArrowRightLeft,
  ShieldAlert,
  Plus,
  Trash2,
  Share2,
  CheckCircle2,
  AlertTriangle,
  Send,
} from 'lucide-react-native';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../ui/Primitives';
import { formatMoney, getLeadPhone, getLeadValue, normalizeStage } from '../../constants/leads';
import { notify, shareTextOrCopy } from '../../utils/feedback';
import { useI18n } from '../../i18n/I18nContext';

/* ================================================================ */
/* 1. AI INSIGHTS MODAL                                             */
/* ================================================================ */
export const AIInsightsModal: React.FC<{
  visible: boolean;
  lead: any | null;
  onClose: () => void;
}> = ({ visible, lead, onClose }) => {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible || !lead?.id) return;
    setLoading(true);
    setData(null);
    apiFetch(`/leads?action=ai_insights&id=${lead.id}`)
      .then((res) => {
        if (res.success) setData(res);
        else notify(_t("Error"), res.error || 'Could not load AI insights.');
      })
      .catch(() => notify(_t("Error"), _t("Network error.")))
      .finally(() => setLoading(false));
  }, [visible, lead?.id]);

  if (!lead) return null;

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color={colors.warning} />
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("AI Deal Intelligence")}</Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
            {loading || !data ? (
              <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center', paddingVertical: 24 }}>
                {_t("Analyzing engagement signals & deal velocity...")}
              </Text>
            ) : (
              <>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <KpiCard
                    label={_t("Win Probability")}
                    value={`${data.predictive_win_probability ?? 0}%`}
                    icon={<Sparkles size={16} color={colors.accent} />}
                  />
                  <KpiCard
                    label={_t("Engagement")}
                    value={`${data.engagement_count ?? 0} Logs`}
                    subtitle={`${data.days_since_last_activity ?? 0}d idle`}
                  />
                </View>

                <Card style={{ backgroundColor: colors.infoBg, borderColor: colors.info, gap: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.info, textTransform: 'uppercase' }}>
                    {_t("Best Next Action")}
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{data.best_next_action}</Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>
                    {_t("Optimal Window:")} {data.recommended_contact_window}
                  </Text>
                </Card>

                {Array.isArray(data.positive_signals) && data.positive_signals.length > 0 ? (
                  <Card style={{ gap: 6 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>{_t("Positive Signals")}</Text>
                    {data.positive_signals.map((s: string, i: number) => (
                      <View key={i} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                        <CheckCircle2 size={14} color={colors.success} />
                        <Text style={{ fontSize: 12, color: colors.text, flex: 1 }}>{s}</Text>
                      </View>
                    ))}
                  </Card>
                ) : null}

                {Array.isArray(data.risk_factors) && data.risk_factors.length > 0 ? (
                  <Card style={{ gap: 6 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.danger }}>{_t("Risk Factors")}</Text>
                    {data.risk_factors.map((r: string, i: number) => (
                      <View key={i} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                        <AlertTriangle size={14} color={colors.danger} />
                        <Text style={{ fontSize: 12, color: colors.text, flex: 1 }}>{r}</Text>
                      </View>
                    ))}
                  </Card>
                ) : null}

                {Array.isArray(data.similar_converted_deals) && data.similar_converted_deals.length > 0 ? (
                  <Card style={{ gap: 6 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>{_t("Similar Won Deals")}</Text>
                    {data.similar_converted_deals.map((d: any) => (
                      <View key={d.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 12, color: colors.text }}>{d.name}</Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>
                          {formatMoney(d.value, currency)}
                        </Text>
                      </View>
                    ))}
                  </Card>
                ) : null}
              </>
            )}
          </ScrollView>
        </Card>
    </KeyboardModal>
  );
};

/* ================================================================ */
/* 2. PROPOSAL BUILDER MODAL                                        */
/* ================================================================ */
export const ProposalBuilderModal: React.FC<{
  visible: boolean;
  lead: any | null;
  onClose: () => void;
}> = ({ visible, lead, onClose }) => {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';

  const [proposals, setProposals] = useState<any[]>([]);
  const [title, setTitle] = useState('Official Commercial Proposal');
  const [discountPct, setDiscountPct] = useState('0');
  const [taxPct, setTaxPct] = useState('18');
  const [terms, setTerms] = useState('Payment due within 15 days of invoice. Deliverables commence upon signing.');
  const [items, setItems] = useState<{ name: string; qty: string; price: string }[]>([
    { name: 'Core Platform License & Onboarding', qty: '1', price: '25000' },
  ]);
  const [saving, setSaving] = useState(false);

  const loadProposals = async (leadId: number) => {
    try {
      const res = await apiFetch(`/proposals?lead_id=${leadId}`);
      if (res.success && Array.isArray(res.data)) setProposals(res.data);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!visible || !lead?.id) return;
    setTitle(`Proposal for ${lead.name}`);
    const base = getLeadValue(lead);
    if (base > 0) {
      setItems([{ name: `${lead.name} Package`, qty: '1', price: String(base) }]);
    }
    loadProposals(lead.id);
  }, [visible, lead]);

  if (!lead) return null;

  const subtotal = items.reduce(
    (s, it) => s + (parseFloat(it.qty) || 0) * (parseFloat(it.price) || 0),
    0
  );
  const discAmt = subtotal * ((parseFloat(discountPct) || 0) / 100);
  const taxable = Math.max(0, subtotal - discAmt);
  const taxAmt = taxable * ((parseFloat(taxPct) || 0) / 100);
  const grandTotal = taxable + taxAmt;

  const handleSaveProposal = async () => {
    const cleanItems = items
      .filter((i) => i.name.trim())
      .map((i) => ({
        name: i.name.trim(),
        qty: parseFloat(i.qty) || 1,
        unit_price: parseFloat(i.price) || 0,
      }));
    if (cleanItems.length === 0) {
      notify(_t("Validation"), _t("Add at least one proposal item."));
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/proposals', {
        method: 'POST',
        body: JSON.stringify({
          lead_id: lead.id,
          title: title.trim() || 'Commercial Proposal',
          items: cleanItems,
          subtotal,
          discount: discAmt,
          tax: taxAmt,
          total_amount: grandTotal,
          currency,
          terms,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), `Proposal created successfully.`);
        loadProposals(lead.id);
      } else {
        notify(_t("Error"), res.error || 'Could not save proposal.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <FileText size={18} color={colors.accent} />
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("Proposal & Quote Builder")}</Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 20 }}>
            <FieldInput label={_t("Proposal Title")} value={title} onChangeText={setTitle} />

            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>{_t("Line Items")}</Text>
            {items.map((it, idx) => (
              <Card key={idx} style={{ gap: 8, backgroundColor: colors.cardMuted }}>
                <FieldInput
                  label={`Item #${idx + 1} Description`}
                  value={it.name}
                  onChangeText={(v) =>
                    setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, name: v } : row)))
                  }
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <FieldInput
                      label={_t("Qty")}
                      value={it.qty}
                      keyboardType="decimal-pad"
                      onChangeText={(v) =>
                        setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, qty: v } : row)))
                      }
                    />
                  </View>
                  <View style={{ flex: 2 }}>
                    <FieldInput
                      label={`Unit Price (${currency})`}
                      value={it.price}
                      keyboardType="decimal-pad"
                      onChangeText={(v) =>
                        setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, price: v } : row)))
                      }
                    />
                  </View>
                  {items.length > 1 ? (
                    <TouchableOpacity
                      onPress={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      style={{ justifyContent: 'flex-end', paddingBottom: 10 }}
                    >
                      <Trash2 size={18} color={colors.danger} />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </Card>
            ))}

            <Button
              title={_t("Add Item")}
              variant="outline"
              style={{ height: 34 }}
              icon={<Plus size={14} color={colors.text} />}
              onPress={() => setItems((prev) => [...prev, { name: '', qty: '1', price: '0' }])}
            />

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <FieldInput label={_t("Discount (%)")} value={discountPct} onChangeText={setDiscountPct} keyboardType="decimal-pad" />
              </View>
              <View style={{ flex: 1 }}>
                <FieldInput label={_t("Tax / GST (%)")} value={taxPct} onChangeText={setTaxPct} keyboardType="decimal-pad" />
              </View>
            </View>

            <FieldInput label={_t("Terms & Conditions")} value={terms} onChangeText={setTerms} multiline />

            <Card style={{ gap: 4, backgroundColor: colors.infoBg, borderColor: colors.info }}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {_t("Subtotal:")} {formatMoney(subtotal, currency)} {_t("• Discount: -")}{formatMoney(discAmt, currency)} {_t("• Tax:")} {formatMoney(taxAmt, currency)}
              </Text>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {_t("Total Quote:")} {formatMoney(grandTotal, currency)}
              </Text>
            </Card>

            <Button title={_t("Generate & Save Proposal")} loading={saving} onPress={handleSaveProposal} />

            {proposals.length > 0 ? (
              <View style={{ gap: 8, paddingTop: 6 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{_t("Saved Proposals (")}{proposals.length})</Text>
                {proposals.map((p) => (
                  <Card key={p.id} style={{ gap: 6 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{p.proposal_number}</Text>
                      <Badge label={p.status || 'Draft'} tone="info" />
                    </View>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>{p.title}</Text>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: colors.success }}>
                        {formatMoney(p.total_amount, p.currency || currency)}
                      </Text>
                      <Button
                        title={_t("Share")}
                        variant="outline"
                        style={{ height: 30, paddingHorizontal: 10 }}
                        icon={<Share2 size={12} color={colors.text} />}
                        onPress={() =>
                          shareTextOrCopy(
                            p.proposal_number,
                            `${p.proposal_number}: ${p.title}\nTotal: ${formatMoney(p.total_amount, p.currency || currency)}\nTerms: ${p.terms}`
                          )
                        }
                      />
                    </View>
                  </Card>
                ))}
              </View>
            ) : null}
          </ScrollView>
        </Card>
    </KeyboardModal>
  );
};

/* ================================================================ */
/* 3. LEAD CONVERT WIZARD MODAL                                     */
/* ================================================================ */
export const LeadConvertModal: React.FC<{
  visible: boolean;
  lead: any | null;
  onClose: () => void;
  onConverted: () => void;
}> = ({ visible, lead, onClose, onConverted }) => {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [accounts, setAccounts] = useState<any[]>([]);
  const [accountId, setAccountId] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('Technology');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('Decision Maker');
  const [converting, setConverting] = useState(false);

  useEffect(() => {
    if (!visible || !lead) return;
    const parts = String(lead.name || '').trim().split(/\s+/);
    setFirstName(parts[0] || '');
    setLastName(parts.slice(1).join(' '));
    setContactEmail(lead.email || '');
    setContactPhone(getLeadPhone(lead));
    setCompanyName(lead.company_name || `${lead.name || ''} Corp`.trim());
    setAccountId(lead.account_id ? String(lead.account_id) : '');

    apiFetch('/accounts')
      .then((res) => {
        if (res.success && Array.isArray(res.data)) setAccounts(res.data);
      })
      .catch(() => {});
  }, [visible, lead]);

  if (!lead) return null;

  const handleConvert = async () => {
    if (!accountId && !companyName.trim()) {
      notify(_t("Validation"), _t("Select an existing Company or provide a new Company Name."));
      return;
    }
    setConverting(true);
    try {
      const res = await apiFetch('/leads?action=convert', {
        method: 'POST',
        body: JSON.stringify({
          lead_id: lead.id,
          account_id: accountId ? parseInt(accountId, 10) : null,
          company_name: accountId ? undefined : companyName.trim(),
          industry,
          contact_first_name: firstName.trim(),
          contact_last_name: lastName.trim(),
          contact_email: contactEmail.trim(),
          contact_phone: contactPhone.trim(),
          job_title: jobTitle.trim(),
        }),
      });
      if (res.success) {
        notify(_t("Converted"), res.message || 'Lead converted to Account & Contact!');
        onConverted();
        onClose();
      } else {
        notify(_t("Conversion Failed"), res.error || 'Could not convert lead.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setConverting(false);
    }
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '90%', paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ArrowRightLeft size={18} color={colors.accent} />
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("Convert Lead Wizard")}</Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>{_t("1. Account / Company")}</Text>
            {accounts.length > 0 ? (
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                <Button
                  title={_t("+ Create New Company")}
                  variant={accountId === '' ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => setAccountId('')}
                />
                {accounts.map((a) => (
                  <Button
                    key={a.id}
                    title={a.name}
                    variant={accountId === String(a.id) ? 'primary' : 'outline'}
                    style={{ height: 32, paddingHorizontal: 10 }}
                    onPress={() => setAccountId(String(a.id))}
                  />
                ))}
              </ScrollView>
            ) : null}

            {!accountId ? (
              <>
                <FieldInput label={_t("New Company Name *")} value={companyName} onChangeText={setCompanyName} />
                <FieldInput label={_t("Industry")} value={industry} onChangeText={setIndustry} />
              </>
            ) : null}

            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent, marginTop: 4 }}>{_t("2. Contact Stakeholder")}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <FieldInput label={_t("First Name")} value={firstName} onChangeText={setFirstName} />
              </View>
              <View style={{ flex: 1 }}>
                <FieldInput label={_t("Last Name")} value={lastName} onChangeText={setLastName} />
              </View>
            </View>
            <FieldInput label={_t("Contact Email")} value={contactEmail} onChangeText={setContactEmail} autoCapitalize="none" />
            <FieldInput label={_t("Contact Phone")} value={contactPhone} onChangeText={setContactPhone} />
            <FieldInput label={_t("Job Title")} value={jobTitle} onChangeText={setJobTitle} />

            <Button title={_t("Convert into Account & Contact")} loading={converting} onPress={handleConvert} />
          </ScrollView>
        </Card>
    </KeyboardModal>
  );
};

/* ================================================================ */
/* 4. PIPELINE STAGE TRANSITION & GOVERNANCE MODAL                  */
/* ================================================================ */
export const StageTransitionModal: React.FC<{
  visible: boolean;
  lead: any | null;
  targetStage: string | null;
  onClose: () => void;
  onCompleted: () => void;
}> = ({ visible, lead, targetStage, onClose, onCompleted }) => {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';

  const [wonAmount, setWonAmount] = useState('');
  const [lostReason, setLostReason] = useState('Budget / Price');
  const [competitor, setCompetitor] = useState('');
  const [remarks, setRemarks] = useState('');
  const [notifyClient, setNotifyClient] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible || !lead) return;
    setWonAmount(String(getLeadValue(lead)));
    setLostReason('Budget / Price');
    setCompetitor(lead.competitor || '');
    setRemarks('');
    setNotifyClient(false);
  }, [visible, lead]);

  if (!lead || !targetStage) return null;

  const currentStage = normalizeStage(lead.status);
  const isApprovalBlocked =
    targetStage === 'Closed' &&
    (lead.approval_status === 'Pending' || lead.approval_status === 'Rejected');

  const handleConfirmMove = async () => {
    if (isApprovalBlocked) {
      notify(_t("Approval Required"), _t("Resolve the Deal Approval request before closing this deal."));
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, any> = {
        id: lead.id,
        status: targetStage,
      };
      if (targetStage === 'Closed') {
        payload.value = parseFloat(wonAmount) || getLeadValue(lead);
      }
      if (targetStage === 'Lost') {
        payload.lost_reason = lostReason;
        if (competitor.trim()) payload.competitor = competitor.trim();
      }
      if (remarks.trim()) {
        payload.remarks = remarks.trim();
      }

      const res = await apiFetch('/leads', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (!res.success) {
        notify(_t("Transition Blocked"), res.error || 'Could not move stage.');
        return;
      }

      const logDetails =
        targetStage === 'Lost'
          ? `Stage moved ${currentStage} → Lost (${lostReason}). ${remarks.trim()}`
          : targetStage === 'Closed'
          ? `Deal Closed-Won at ${formatMoney(payload.value, currency)}. ${remarks.trim()}`
          : `Stage moved ${currentStage} → ${targetStage}. ${remarks.trim()}`;

      await apiFetch('/lead-activities', {
        method: 'POST',
        body: JSON.stringify({
          lead_id: lead.id,
          activity_type: 'Status Change',
          details: logDetails.trim(),
        }),
      }).catch(() => {});

      if (notifyClient && lead.email) {
        await apiFetch('/send-lead-email', {
          method: 'POST',
          body: JSON.stringify({
            action: 'send_to_lead',
            lead_id: lead.id,
            template_key: 'lead_status_changed',
            old_status: currentStage,
            new_status: targetStage,
            remarks: remarks.trim() || logDetails,
            currency_symbol: currency,
          }),
        }).catch(() => {});
      }

      notify(_t("Stage Updated"), `${lead.name} moved to ${targetStage}.`);
      onCompleted();
      onClose();
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '90%', gap: 14, paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {_t("Move")} {currentStage} → {targetStage}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>{lead.name}</Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
            {isApprovalBlocked ? (
              <Card style={{ flexDirection: 'row', gap: 8, backgroundColor: colors.dangerBg, borderColor: colors.danger }}>
                <ShieldAlert size={18} color={colors.danger} />
                <Text style={{ fontSize: 12, color: colors.danger, flex: 1, fontWeight: '600' }}>
                  {_t("Governance Lock: Approval status is currently \"")}{lead.approval_status}{_t("\". Deal must be approved before Closing.")}
                </Text>
              </Card>
            ) : null}

            {targetStage === 'Closed' ? (
              <FieldInput
                label={`Final Won Deal Value (${currency})`}
                value={wonAmount}
                onChangeText={setWonAmount}
                keyboardType="decimal-pad"
              />
            ) : null}

            {targetStage === 'Lost' ? (
              <>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Loss Reason")}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {['Budget / Price', 'Chosen Competitor', 'No Response', 'Timeline Delayed'].map((r) => (
                    <Button
                      key={r}
                      title={r}
                      variant={lostReason === r ? 'primary' : 'outline'}
                      style={{ height: 32, paddingHorizontal: 10 }}
                      onPress={() => setLostReason(r)}
                    />
                  ))}
                </View>
                <FieldInput label={_t("Competitor Won (Optional)")} value={competitor} onChangeText={setCompetitor} />
              </>
            ) : null}

            <FieldInput
              label={_t("Transition Remarks")}
              value={remarks}
              onChangeText={setRemarks}
              placeholder={_t("Summarize outcome or context...")}
              multiline
            />

            {lead.email ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 12, color: colors.textMuted, flex: 1 }}>
                  {_t("Notify Client by Email (")}{lead.email})
                </Text>
                <Switch value={notifyClient} onValueChange={setNotifyClient} />
              </View>
            ) : null}

            <Button
              title={`Confirm Move → ${targetStage}`}
              variant={targetStage === 'Lost' ? 'danger' : 'primary'}
              disabled={isApprovalBlocked}
              loading={saving}
              icon={<Send size={14} color={colors.primaryText} />}
              onPress={handleConfirmMove}
            />
          </ScrollView>
        </Card>
    </KeyboardModal>
  );
};
