import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import {
  X,
  AlertTriangle,
  GitMerge,
  ShieldAlert,
  Check,
  Save,
} from 'lucide-react-native';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../ui/Primitives';
import {
  INITIAL_LEAD_STAGES,
  normalizeStage,
  getAllowedNextStages,
  getLeadPhone,
  parseTagsList,
} from '../../constants/leads';
import { notify } from '../../utils/feedback';
import { useI18n } from '../../i18n/I18nContext';

const CREDIT_TERMS_OPTIONS = ['Standard (Net 30)', '100% Upfront', 'Net 15', 'Net 45', 'Net 60', 'Milestone Based'];

interface Props {
  visible: boolean;
  lead?: any | null;
  sources?: string[];
  territories?: any[];
  tagsList?: any[];
  agents?: string[];
  customFields?: any[];
  onClose: () => void;
  onSaved: () => void;
}

export const LeadFormModal: React.FC<Props> = ({
  visible,
  lead = null,
  sources: sourcesProp,
  territories: territoriesProp,
  tagsList: tagsProp,
  agents: agentsProp,
  customFields: customFieldsProp,
  onClose,
  onSaved,
}) => {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isSA = user?.role === 'Sales Associate';
  const currency = user?.currency_symbol || '₹';

  const [sources, setSources] = useState<string[]>(sourcesProp || ['Website', 'Referral', 'Cold Call', 'Direct']);
  const [territories, setTerritories] = useState<any[]>(territoriesProp || []);
  const [availableTags, setAvailableTags] = useState<any[]>(tagsProp || []);
  const [agents, setAgents] = useState<string[]>(agentsProp || []);
  const [customFields, setCustomFields] = useState<any[]>(customFieldsProp || []);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [source, setSource] = useState('Website');
  const [status, setStatus] = useState('New');
  const [value, setValue] = useState('');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [creditTerms, setCreditTerms] = useState('Standard (Net 30)');
  const [territory, setTerritory] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [agent, setAgent] = useState('Unassigned');
  const [delegationStatus, setDelegationStatus] = useState('None');
  const [competitor, setCompetitor] = useState('');
  const [remarks, setRemarks] = useState('');
  const [customValues, setCustomValues] = useState<Record<string, any>>({});

  // Tenant 2 specific fields
  const [companySize, setCompanySize] = useState('');
  const [industrySector, setIndustrySector] = useState('');

  const [duplicateMatch, setDuplicateMatch] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const dupTimer = useRef<any>(null);

  useEffect(() => {
    if (!visible) return;

    const loadMissingMetadata = async () => {
      try {
        const requests: Promise<any>[] = [];
        if (!sourcesProp) requests.push(apiFetch('/lead-sources').catch(() => null));
        else requests.push(Promise.resolve(null));

        if (!territoriesProp) requests.push(apiFetch('/territories').catch(() => null));
        else requests.push(Promise.resolve(null));

        if (!tagsProp) requests.push(apiFetch('/tags').catch(() => null));
        else requests.push(Promise.resolve(null));

        if (!agentsProp) requests.push(apiFetch('/users').catch(() => null));
        else requests.push(Promise.resolve(null));

        if (!customFieldsProp) requests.push(apiFetch('/custom-fields').catch(() => null));
        else requests.push(Promise.resolve(null));

        const [sRes, tRes, tgRes, uRes, cfRes] = await Promise.all(requests);
        if (sRes?.success && Array.isArray(sRes.data) && sRes.data.length > 0) {
          const names = sRes.data.map((s: any) => s.name);
          setSources(names);
          if (!lead) setSource(names[0]);
        }
        if (tRes?.success && Array.isArray(tRes.data)) setTerritories(tRes.data);
        if (tgRes?.success && Array.isArray(tgRes.data)) setAvailableTags(tgRes.data);
        if (uRes?.success && Array.isArray(uRes.data)) {
          setAgents(
            uRes.data
              .filter((u: any) => ['Sales Associate', 'Manager', 'Admin'].includes(u.role))
              .map((u: any) => `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email)
          );
        }
        if (cfRes?.success && Array.isArray(cfRes.data)) setCustomFields(cfRes.data);
      } catch {
        // ignore metadata errors
      }
    };
    loadMissingMetadata();
  }, [visible, lead, sourcesProp, territoriesProp, tagsProp, agentsProp, customFieldsProp]);

  useEffect(() => {
    if (!visible) return;
    setDuplicateMatch(null);
    if (lead) {
      setName(lead.name || '');
      setEmail(lead.email || '');
      setPhone(getLeadPhone(lead));
      setSource(lead.source || sources[0] || 'Website');
      setStatus(normalizeStage(lead.status));
      setValue(String(lead.value ?? lead.deal_value ?? ''));
      setDiscountPercent(String(lead.discount_percent ?? '0'));
      setCreditTerms(lead.credit_terms || 'Standard (Net 30)');
      setTerritory(lead.territory || '');
      setSelectedTags(parseTagsList(lead.tags));
      setAgent(lead.agent || 'Unassigned');
      setDelegationStatus(lead.delegation_status || 'None');
      setCompetitor(lead.competitor || '');
      setRemarks(lead.remarks || '');

      let parsedCf: Record<string, any> = {};
      if (lead.custom_fields && typeof lead.custom_fields === 'string') {
        try {
          parsedCf = JSON.parse(lead.custom_fields) || {};
        } catch {
          parsedCf = {};
        }
      } else if (lead.custom_fields && typeof lead.custom_fields === 'object') {
        parsedCf = lead.custom_fields;
      }
      setCustomValues(parsedCf);
      setCompanySize(String(parsedCf.company_size || ''));
      setIndustrySector(String(parsedCf.industry_sector || ''));
    } else {
      setName('');
      setEmail('');
      setPhone('');
      setSource(sources[0] || 'Website');
      setStatus('New');
      setValue('');
      setDiscountPercent('0');
      setCreditTerms('Standard (Net 30)');
      setTerritory('');
      setSelectedTags([]);
      setAgent(isSA ? `${user?.first_name || ''} ${user?.last_name || ''}`.trim() : 'Unassigned');
      setDelegationStatus(isSA ? 'Accepted' : 'None');
      setCompetitor('');
      setRemarks('');
      setCustomValues({});
      setCompanySize('');
      setIndustrySector('');
    }
  }, [visible, lead, isSA, user?.first_name, user?.last_name]);

  // Debounced live duplicate scanner
  useEffect(() => {
    if (!visible) return;
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    if (!cleanEmail && cleanPhone.length < 7) {
      setDuplicateMatch(null);
      return;
    }
    if (dupTimer.current) clearTimeout(dupTimer.current);
    dupTimer.current = setTimeout(async () => {
      try {
        const res = await apiFetch('/leads?action=check_duplicate', {
          method: 'POST',
          body: JSON.stringify({
            email: cleanEmail || null,
            contact_number: cleanPhone || null,
            exclude_id: lead?.id || 0,
          }),
        });
        if (res.success && res.is_duplicate && res.existing_lead) {
          setDuplicateMatch(res.existing_lead);
        } else {
          setDuplicateMatch(null);
        }
      } catch {
        // ignore
      }
    }, 450);

    return () => {
      if (dupTimer.current) clearTimeout(dupTimer.current);
    };
  }, [email, phone, visible, lead?.id]);

  const toggleTag = (tagName: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagName) ? prev.filter((t) => t !== tagName) : [...prev, tagName]
    );
  };

  const handleMergeWithExisting = async () => {
    if (!duplicateMatch) return;
    setSaving(true);
    try {
      const res = await apiFetch('/leads', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim() || duplicateMatch.name,
          source: source || 'Website',
          value: parseFloat(value) || 0,
          remarks: remarks.trim(),
          merge_with_existing: true,
          existing_lead_id: duplicateMatch.id,
        }),
      });
      if (res.success) {
        notify(_t("Merged"), res.message || `Merged into lead #${duplicateMatch.id}.`);
        onSaved();
        onClose();
      } else {
        notify(_t("Error"), res.error || 'Could not merge lead.');
      }
    } catch {
      notify(_t("Error"), _t("Network error while merging."));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      notify(_t("Validation"), _t("Lead Name is required."));
      return;
    }
    if (!source.trim()) {
      notify(_t("Validation"), _t("Lead Source is required."));
      return;
    }

    // Validate required custom fields
    for (const cf of customFields) {
      if (cf.is_required) {
        const val = customValues[cf.field_key];
        if (val === undefined || val === null || String(val).trim() === '') {
          notify(_t("Validation"), `Custom field "${cf.field_label}" is required.`);
          return;
        }
      }
    }

    const finalCustom = { ...customValues };
    if (Number(user?.tenant_id) === 2) {
      if (companySize) finalCustom.company_size = companySize;
      if (industrySector) finalCustom.industry_sector = industrySector;
    }

    setSaving(true);
    try {
      const payload: Record<string, any> = {
        ...(lead?.id ? { id: lead.id } : {}),
        name: name.trim(),
        email: email.trim(),
        contact_number: phone.trim(),
        source: source.trim(),
        status,
        value: parseFloat(value) || 0,
        discount_percent: parseFloat(discountPercent) || 0,
        credit_terms: creditTerms,
        territory: territory.trim() || null,
        tags: selectedTags.join(', '),
        competitor: competitor.trim(),
        remarks: remarks.trim(),
        custom_fields: finalCustom,
      };

      if (!isSA) {
        payload.agent = agent || 'Unassigned';
        payload.delegation_status =
          agent === 'Unassigned' ? 'None' : delegationStatus === 'None' ? 'Pending' : delegationStatus;
      }

      const res = await apiFetch('/leads', {
        method: lead?.id ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });

      if (res.success) {
        notify(_t("Saved"), res.message || (lead?.id ? 'Lead updated.' : 'Lead created.'));
        onSaved();
        onClose();
      } else {
        notify(_t("Error"), res.error || 'Failed to save lead.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error while saving lead.');
    } finally {
      setSaving(false);
    }
  };

  const numVal = parseFloat(value) || 0;
  const numDisc = parseFloat(discountPercent) || 0;
  const needsGovernance = numVal > 100000 || numDisc > 15 || !creditTerms.includes('Net 30');

  const stageOptions = lead?.id
    ? Array.from(new Set([normalizeStage(lead.status), ...getAllowedNextStages(lead.status)]))
    : INITIAL_LEAD_STAGES;

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
              {lead?.id ? `Edit Lead: ${lead.name}` : _t("Create New Lead")}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
            {/* Live Duplicate Warning Banner */}
            {duplicateMatch ? (
              <Card style={{ gap: 8, borderColor: colors.warning, backgroundColor: colors.warningBg }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <AlertTriangle size={15} color={colors.warning} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.warning }}>
                    {_t("Possible Duplicate Found (#")}{duplicateMatch.id})
                  </Text>
                </View>
                <Text style={{ fontSize: 12, color: colors.text }}>
                  {duplicateMatch.name} • {duplicateMatch.email || duplicateMatch.contact_number} ({duplicateMatch.status})
                </Text>
                {!lead?.id ? (
                  <Button
                    title={_t("Merge into Existing Lead")}
                    variant="outline"
                    style={{ height: 34 }}
                    loading={saving}
                    icon={<GitMerge size={13} color={colors.text} />}
                    onPress={handleMergeWithExisting}
                  />
                ) : null}
              </Card>
            ) : null}

            <FieldInput label={_t("Lead / Client Name *")} value={name} onChangeText={setName} placeholder={_t("Full Name")} />

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <FieldInput
                  label={_t("Email")}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>
              <View style={{ flex: 1 }}>
                <FieldInput
                  label={_t("Phone / Contact")}
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                />
              </View>
            </View>

            {/* Lead Source */}
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Lead Source *")}</Text>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {sources.map((src) => (
                <Button
                  key={src}
                  title={src}
                  variant={source === src ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => setSource(src)}
                />
              ))}
            </ScrollView>

            {/* Pipeline Stage */}
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Pipeline Stage")}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {stageOptions.map((st) => (
                <Button
                  key={st}
                  title={st}
                  variant={status === st ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => setStatus(st)}
                />
              ))}
            </View>

            {/* Deal Financials */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <FieldInput
                  label={`Deal Value (${currency})`}
                  value={value}
                  onChangeText={setValue}
                  keyboardType="decimal-pad"
                  placeholder="0"
                />
              </View>
              <View style={{ flex: 1 }}>
                <FieldInput
                  label={_t("Discount (%)")}
                  value={discountPercent}
                  onChangeText={setDiscountPercent}
                  keyboardType="decimal-pad"
                  placeholder="0"
                />
              </View>
            </View>

            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Payment Credit Terms")}</Text>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {CREDIT_TERMS_OPTIONS.map((ct) => (
                <Button
                  key={ct}
                  title={ct}
                  variant={creditTerms === ct ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => setCreditTerms(ct)}
                />
              ))}
            </ScrollView>

            {needsGovernance ? (
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.infoBg, borderColor: colors.info, padding: 10 }}>
                <ShieldAlert size={16} color={colors.info} />
                <Text style={{ fontSize: 11, color: colors.text, flex: 1 }}>
                  {_t("Deal exceeds standard approval thresholds (Value > 100k, Discount > 15%, or Custom Credit Terms). Manager sign-off may apply.")}
                </Text>
              </Card>
            ) : null}

            {/* Territory */}
            {territories.length > 0 ? (
              <>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Territory / Region")}</Text>
                <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  <Button
                    title={_t("Auto Detect")}
                    variant={territory === '' ? 'primary' : 'outline'}
                    style={{ height: 32, paddingHorizontal: 10 }}
                    onPress={() => setTerritory('')}
                  />
                  {territories.map((t) => (
                    <Button
                      key={t.id || t.name}
                      title={t.name}
                      variant={territory === t.name ? 'primary' : 'outline'}
                      style={{ height: 32, paddingHorizontal: 10 }}
                      onPress={() => setTerritory(t.name)}
                    />
                  ))}
                </ScrollView>
              </>
            ) : null}

            {/* Tags */}
            {availableTags.length > 0 ? (
              <>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Tags & Labels")}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {availableTags.map((tg) => {
                    const active = selectedTags.includes(tg.name);
                    return (
                      <TouchableOpacity
                        key={tg.id || tg.name}
                        onPress={() => toggleTag(tg.name)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 14,
                          borderWidth: 1,
                          borderColor: active ? colors.primary : colors.border,
                          backgroundColor: active ? colors.primary : colors.cardMuted,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        {active ? <Check size={11} color={colors.primaryText} /> : null}
                        <Text style={{ fontSize: 11, fontWeight: '600', color: active ? colors.primaryText : colors.text }}>
                          {tg.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : null}

            {/* Agent Delegation (Non-SA) */}
            {!isSA ? (
              <>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Assign Sales Rep")}</Text>
                <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  <Button
                    title={_t("Unassigned")}
                    variant={agent === 'Unassigned' ? 'primary' : 'outline'}
                    style={{ height: 32, paddingHorizontal: 10 }}
                    onPress={() => {
                      setAgent('Unassigned');
                      setDelegationStatus('None');
                    }}
                  />
                  {agents.map((ag) => (
                    <Button
                      key={ag}
                      title={ag}
                      variant={agent === ag ? 'primary' : 'outline'}
                      style={{ height: 32, paddingHorizontal: 10 }}
                      onPress={() => {
                        setAgent(ag);
                        if (delegationStatus === 'None') setDelegationStatus('Pending');
                      }}
                    />
                  ))}
                </ScrollView>
              </>
            ) : null}

            {/* Tenant #2 Override Fields */}
            {Number(user?.tenant_id) === 2 ? (
              <Card style={{ gap: 10, backgroundColor: colors.cardMuted }}>
                <Badge label={_t("Globex Enterprise Custom Fields")} tone="info" />
                <FieldInput label={_t("Company Size")} value={companySize} onChangeText={setCompanySize} placeholder="e.g. 500-1000" />
                <FieldInput label={_t("Industry Sector")} value={industrySector} onChangeText={setIndustrySector} placeholder={_t("e.g. FinTech")} />
              </Card>
            ) : null}

            {/* Dynamic Tenant Custom Attributes */}
            {customFields.length > 0 ? (
              <Card style={{ gap: 10, backgroundColor: colors.cardMuted }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>{_t("Custom Attributes")}</Text>
                {customFields.map((cf) => {
                  const val = customValues[cf.field_key];
                  const label = `${cf.field_label}${cf.is_required ? ' *' : ''}`;
                  if (cf.field_type === 'checkbox') {
                    return (
                      <View key={cf.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>{label}</Text>
                        <Switch
                          value={Boolean(val)}
                          onValueChange={(v) => setCustomValues((p) => ({ ...p, [cf.field_key]: v }))}
                        />
                      </View>
                    );
                  }
                  if (cf.field_type === 'select' && Array.isArray(cf.options)) {
                    return (
                      <View key={cf.id} style={{ gap: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{label}</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          {cf.options.map((opt: string) => (
                            <Button
                              key={opt}
                              title={opt}
                              variant={val === opt ? 'primary' : 'outline'}
                              style={{ height: 30, paddingHorizontal: 10 }}
                              onPress={() => setCustomValues((p) => ({ ...p, [cf.field_key]: opt }))}
                            />
                          ))}
                        </View>
                      </View>
                    );
                  }
                  return (
                    <FieldInput
                      key={cf.id}
                      label={label}
                      value={val !== undefined && val !== null ? String(val) : ''}
                      onChangeText={(v) => setCustomValues((p) => ({ ...p, [cf.field_key]: v }))}
                      placeholder={cf.placeholder || ''}
                      keyboardType={cf.field_type === 'number' ? 'decimal-pad' : 'default'}
                      multiline={cf.field_type === 'textarea'}
                    />
                  );
                })}
              </Card>
            ) : null}

            <FieldInput label={_t("Identified Competitor")} value={competitor} onChangeText={setCompetitor} placeholder={_t("Optional competitor name")} />
            <FieldInput label={_t("Remarks / Context")} value={remarks} onChangeText={setRemarks} multiline placeholder={_t("Call notes, client goals...")} />

            <Button
              title={lead?.id ? _t("Save Changes") : _t("Create Lead")}
              loading={saving}
              onPress={handleSubmit}
              icon={<Save size={15} color={colors.primaryText} />}
            />
          </ScrollView>
        </Card>
    </KeyboardModal>
  );
};
