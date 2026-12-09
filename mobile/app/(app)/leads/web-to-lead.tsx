import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Switch,
  Linking,
} from 'react-native';
import {
  Code2,
  Plus,
  Edit2,
  Trash2,
  History,
  ExternalLink,
  Copy,
  RefreshCw,
  X,
  FileCode,
} from 'lucide-react-native';
import { apiFetch, getDefaultApiBaseUrl } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import { confirmAction, notify, shareTextOrCopy } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

const THEME_COLORS = ['#2563eb', '#059669', '#7c3aed', '#d97706', '#dc2626', '#0f172a', '#0891b2'];

const DEFAULT_FIELDS_CONFIG = [
  { key: 'name', label: 'Full Name', enabled: true, required: true },
  { key: 'email', label: 'Email Address', enabled: true, required: true },
  { key: 'contact_number', label: 'Phone Number', enabled: true, required: false },
  { key: 'company_name', label: 'Company / Organization', enabled: true, required: false },
  { key: 'value', label: 'Estimated Budget / Value', enabled: false, required: false },
  { key: 'remarks', label: 'Project Requirements', enabled: true, required: false },
];

export default function WebToLeadScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const baseUrl = getDefaultApiBaseUrl();

  const [forms, setForms] = useState<any[]>([]);
  const [stats, setStats] = useState({ total_forms: 0, total_submissions: 0 });
  const [territories, setTerritories] = useState<string[]>([]);
  const [agents, setAgents] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Builder Modal
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingForm, setEditingForm] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [formState, setFormState] = useState({
    name: '',
    lead_source: 'Website Form',
    default_territory: '',
    assigned_agent: 'Unassigned',
    submit_button_text: 'Submit Inquiry',
    theme_color: '#2563eb',
    success_message: 'Thank you! Your inquiry has been received.',
    redirect_url: '',
    is_active: true,
    fields_config: DEFAULT_FIELDS_CONFIG,
  });

  // Embed Code Modal
  const [embedForm, setEmbedForm] = useState<any>(null);
  const [embedTab, setEmbedTab] = useState<'iframe' | 'html' | 'link'>('iframe');

  // Submissions Modal
  const [subModalForm, setSubModalForm] = useState<any>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [fRes, tRes, uRes] = await Promise.all([
        apiFetch('/web-to-lead').catch(() => ({ success: false })),
        apiFetch('/territories').catch(() => ({ success: false })),
        apiFetch('/users').catch(() => ({ success: false })),
      ]);
      if (fRes?.success) {
        if (Array.isArray(fRes.data)) setForms(fRes.data);
        if (fRes.stats) setStats(fRes.stats);
      }
      if (tRes?.success && Array.isArray(tRes.data)) {
        setTerritories(tRes.data.map((t: any) => t.name));
      }
      if (uRes?.success && Array.isArray(uRes.data)) {
        setAgents(
          uRes.data
            .filter((u: any) => ['Sales Associate', 'Manager', 'Admin'].includes(u.role))
            .map((u: any) => `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email)
        );
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openBuilder = (f: any = null) => {
    setEditingForm(f);
    if (f) {
      const mergedFields = DEFAULT_FIELDS_CONFIG.map((df) => {
        const found = Array.isArray(f.fields_config)
          ? f.fields_config.find((x: any) => (x.key || x.name) === df.key)
          : null;
        return found ? { ...df, ...found } : df;
      });
      setFormState({
        name: f.name || '',
        lead_source: f.lead_source || 'Website Form',
        default_territory: f.default_territory || '',
        assigned_agent: f.assigned_agent || 'Unassigned',
        submit_button_text: f.submit_button_text || 'Submit Inquiry',
        theme_color: f.theme_color || '#2563eb',
        success_message: f.success_message || 'Thank you! Your inquiry has been received.',
        redirect_url: f.redirect_url || '',
        is_active: Number(f.is_active ?? 1) === 1,
        fields_config: mergedFields,
      });
    } else {
      setFormState({
        name: '',
        lead_source: 'Website Form',
        default_territory: '',
        assigned_agent: 'Unassigned',
        submit_button_text: 'Submit Inquiry',
        theme_color: '#2563eb',
        success_message: 'Thank you! Your inquiry has been received.',
        redirect_url: '',
        is_active: true,
        fields_config: DEFAULT_FIELDS_CONFIG.map((d) => ({ ...d })),
      });
    }
    setBuilderOpen(true);
  };

  const handleSaveForm = async () => {
    if (!formState.name.trim()) {
      notify(_t("Validation"), _t("Form Title / Name is required."));
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/web-to-lead?action=save', {
        method: 'POST',
        body: JSON.stringify({
          ...(editingForm ? { id: editingForm.id } : {}),
          ...formState,
          name: formState.name.trim(),
          is_active: formState.is_active ? 1 : 0,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Web-to-Lead form saved.');
        setBuilderOpen(false);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Could not save web form.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteForm = async (f: any) => {
    const ok = await confirmAction(_t("Delete Web Form"), `Delete "${f.name}"? Existing captured leads will remain intact.`, 'Delete', true);
    if (!ok) return;
    try {
      const res = await apiFetch(`/web-to-lead?id=${f.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), _t("Form deleted."));
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Delete failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const openSubmissions = async (f: any) => {
    setSubModalForm(f);
    setLoadingSubs(true);
    try {
      const res = await apiFetch(`/web-to-lead?action=submissions&form_id=${f.id}`);
      if (res.success && Array.isArray(res.data)) setSubmissions(res.data);
      else setSubmissions([]);
    } catch {
      setSubmissions([]);
    } finally {
      setLoadingSubs(false);
    }
  };

  const getEmbedCode = (f: any): string => {
    if (!f) return '';
    const hostedUrl = `${baseUrl}/web-to-lead?action=render&key=${f.form_key}`;
    if (embedTab === 'link') return hostedUrl;
    if (embedTab === 'iframe') {
      return `<iframe src="${hostedUrl}" width="100%" height="560" frameborder="0" style="border:none;border-radius:12px;"></iframe>`;
    }
    const enabledFields = (Array.isArray(f.fields_config) ? f.fields_config : DEFAULT_FIELDS_CONFIG).filter(
      (fc: any) => fc.enabled !== false
    );
    const inputs = enabledFields
      .map(
        (fc: any) =>
          `  <label>${fc.label}</label>\n  <input name="${fc.key}" ${fc.required ? 'required ' : ''}/>`
      )
      .join('\n');
    return `<form action="${baseUrl}/web-to-lead" method="POST">\n  <input type="hidden" name="form_key" value="${f.form_key}" />\n  <input type="text" name="hp_check" style="display:none" />\n${inputs}\n  <button type="submit">${f.submit_button_text || 'Submit'}</button>\n</form>`;
  };

  const filtered = forms.filter((f) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (f.name || '').toLowerCase().includes(q) ||
      (f.lead_source || '').toLowerCase().includes(q) ||
      (f.form_key || '').toLowerCase().includes(q)
    );
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
      >
        {/* 3 KPIs */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard label={_t("Active Forms")} value={stats.total_forms} icon={<Code2 size={16} color={colors.accent} />} />
          <KpiCard label={_t("Submissions")} value={stats.total_submissions} icon={<History size={16} color={colors.success} />} />
        </View>

        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <FieldInput value={search} onChangeText={setSearch} placeholder={_t("Search web capture forms...")} />
          </View>
          <TouchableOpacity
            onPress={loadData}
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
          <TouchableOpacity
            onPress={() => openBuilder(null)}
            style={{
              height: 44,
              paddingHorizontal: 14,
              borderRadius: 10,
              backgroundColor: colors.primary,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Plus size={16} color={colors.primaryText} />
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primaryText }}>{_t("New")}</Text>
          </TouchableOpacity>
        </View>

        {filtered.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? 'Loading web capture forms...' : 'No web-to-lead forms configured.'}
            </Text>
          </Card>
        ) : (
          filtered.map((f) => {
            const hostedUrl = `${baseUrl}/web-to-lead?action=render&key=${f.form_key}`;
            return (
              <Card key={f.id} style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <View
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 5,
                        backgroundColor: f.theme_color || '#2563eb',
                      }}
                    />
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, flex: 1 }}>{f.name}</Text>
                  </View>
                  <Badge
                    label={Number(f.is_active) === 1 ? 'Active' : 'Inactive'}
                    tone={Number(f.is_active) === 1 ? 'success' : 'neutral'}
                  />
                </View>

                <Text style={{ fontSize: 11, fontFamily: 'monospace', color: colors.textSubtle }}>
                  {_t("Key:")} {f.form_key}
                </Text>

                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {_t("Source:")} {f.lead_source || 'Website Form'} {_t("• Rep:")} {f.assigned_agent || 'Unassigned'} {_t("• Submissions:")}{' '}
                  <Text style={{ fontWeight: '700', color: colors.text }}>{f.submissions_count ?? 0}</Text>
                </Text>

                {f.default_territory ? (
                  <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Region:")} {f.default_territory}</Text>
                ) : null}

                <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 2 }}>
                  <Button
                    title={_t("Embed")}
                    variant="outline"
                    style={{ height: 32, paddingHorizontal: 10 }}
                    icon={<FileCode size={13} color={colors.accent} />}
                    onPress={() => {
                      setEmbedTab('iframe');
                      setEmbedForm(f);
                    }}
                  />
                  <Button
                    title={_t("Submissions")}
                    variant="outline"
                    style={{ height: 32, paddingHorizontal: 10 }}
                    icon={<History size={13} color={colors.text} />}
                    onPress={() => openSubmissions(f)}
                  />
                  <Button
                    title={_t("Open Live")}
                    variant="outline"
                    style={{ height: 32, paddingHorizontal: 10 }}
                    icon={<ExternalLink size={13} color={colors.info} />}
                    onPress={() => Linking.openURL(hostedUrl).catch(() => {})}
                  />
                  <Button
                    title={_t("Edit")}
                    variant="outline"
                    style={{ height: 32, paddingHorizontal: 10 }}
                    icon={<Edit2 size={13} color={colors.text} />}
                    onPress={() => openBuilder(f)}
                  />
                  <Button
                    title={_t("Delete")}
                    variant="outline"
                    style={{ height: 32, paddingHorizontal: 10 }}
                    icon={<Trash2 size={13} color={colors.danger} />}
                    onPress={() => handleDeleteForm(f)}
                  />
                </ScrollView>
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* FORM BUILDER MODAL */}
      <KeyboardModal visible={builderOpen} onRequestClose={() => setBuilderOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {editingForm ? `Edit Form: ${editingForm.name}` : _t("Create Web-to-Lead Form")}
              </Text>
              <TouchableOpacity onPress={() => setBuilderOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 20 }}>
              <FieldInput
                label={_t("Form Title / Name *")}
                value={formState.name}
                onChangeText={(v) => setFormState((p) => ({ ...p, name: v }))}
                placeholder={_t("e.g. Website Demo Request")}
              />
              <FieldInput
                label={_t("Lead Source Attribution")}
                value={formState.lead_source}
                onChangeText={(v) => setFormState((p) => ({ ...p, lead_source: v }))}
              />

              {territories.length > 0 ? (
                <>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Default Territory")}</Text>
                  <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    <Button
                      title={_t("Auto")}
                      variant={formState.default_territory === '' ? 'primary' : 'outline'}
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => setFormState((p) => ({ ...p, default_territory: '' }))}
                    />
                    {territories.map((t) => (
                      <Button
                        key={t}
                        title={t}
                        variant={formState.default_territory === t ? 'primary' : 'outline'}
                        style={{ height: 30, paddingHorizontal: 10 }}
                        onPress={() => setFormState((p) => ({ ...p, default_territory: t }))}
                      />
                    ))}
                  </ScrollView>
                </>
              ) : null}

              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Assigned Sales Rep")}</Text>
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {['Unassigned', ...agents].map((ag) => (
                  <Button
                    key={ag}
                    title={ag}
                    variant={formState.assigned_agent === ag ? 'primary' : 'outline'}
                    style={{ height: 30, paddingHorizontal: 10 }}
                    onPress={() => setFormState((p) => ({ ...p, assigned_agent: ag }))}
                  />
                ))}
              </ScrollView>

              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Form Fields & Validation")}</Text>
              {formState.fields_config.map((fc, idx) => (
                <Card key={fc.key} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text, flex: 1 }}>{fc.label}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <TouchableOpacity
                      onPress={() =>
                        setFormState((p) => ({
                          ...p,
                          fields_config: p.fields_config.map((row, i) =>
                            i === idx ? { ...row, required: !row.required } : row
                          ),
                        }))
                      }
                    >
                      <Badge label={fc.required ? _t("Required") : _t("Optional")} tone={fc.required ? 'warning' : 'neutral'} />
                    </TouchableOpacity>
                    <Switch
                      value={fc.enabled}
                      onValueChange={(v) =>
                        setFormState((p) => ({
                          ...p,
                          fields_config: p.fields_config.map((row, i) =>
                            i === idx ? { ...row, enabled: v } : row
                          ),
                        }))
                      }
                    />
                  </View>
                </Card>
              ))}

              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Theme Color")}</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {THEME_COLORS.map((hex) => (
                  <TouchableOpacity
                    key={hex}
                    onPress={() => setFormState((p) => ({ ...p, theme_color: hex }))}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: hex,
                      borderWidth: formState.theme_color === hex ? 3 : 0,
                      borderColor: colors.text,
                    }}
                  />
                ))}
              </View>

              <FieldInput
                label={_t("Submit Button Label")}
                value={formState.submit_button_text}
                onChangeText={(v) => setFormState((p) => ({ ...p, submit_button_text: v }))}
              />
              <FieldInput
                label={_t("Success Message")}
                value={formState.success_message}
                onChangeText={(v) => setFormState((p) => ({ ...p, success_message: v }))}
                multiline
              />
              <FieldInput
                label={_t("Redirect URL on Submit (Optional)")}
                value={formState.redirect_url}
                onChangeText={(v) => setFormState((p) => ({ ...p, redirect_url: v }))}
                autoCapitalize="none"
              />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{_t("Form Active")}</Text>
                <Switch value={formState.is_active} onValueChange={(v) => setFormState((p) => ({ ...p, is_active: v }))} />
              </View>

              <Button title={_t("Save Form Configuration")} loading={saving} onPress={handleSaveForm} />
            </ScrollView>
          </Card>
      </KeyboardModal>

      {/* EMBED CODE MODAL */}
      <KeyboardModal visible={Boolean(embedForm)} onRequestClose={() => setEmbedForm(null)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, gap: 12, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("Embed & Share:")} {embedForm?.name}</Text>
              <TouchableOpacity onPress={() => setEmbedForm(null)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Button title={_t("iframe")} variant={embedTab === 'iframe' ? 'primary' : 'outline'} style={{ flex: 1, height: 32 }} onPress={() => setEmbedTab('iframe')} />
              <Button title={_t("Raw HTML")} variant={embedTab === 'html' ? 'primary' : 'outline'} style={{ flex: 1, height: 32 }} onPress={() => setEmbedTab('html')} />
              <Button title={_t("Direct URL")} variant={embedTab === 'link' ? 'primary' : 'outline'} style={{ flex: 1, height: 32 }} onPress={() => setEmbedTab('link')} />
            </View>

            <Card style={{ backgroundColor: colors.cardMuted }}>
              <Text style={{ fontSize: 11, fontFamily: 'monospace', color: colors.text }} selectable>
                {getEmbedCode(embedForm)}
              </Text>
            </Card>

            <Button
              title={_t("Copy / Share Snippet")}
              icon={<Copy size={14} color={colors.primaryText} />}
              onPress={() => shareTextOrCopy(embedForm?.name || 'Embed Code', getEmbedCode(embedForm))}
            />
          </Card>
      </KeyboardModal>

      {/* SUBMISSIONS LOG MODAL */}
      <KeyboardModal visible={Boolean(subModalForm)} onRequestClose={() => setSubModalForm(null)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {_t("Submissions:")} {subModalForm?.name}
              </Text>
              <TouchableOpacity onPress={() => setSubModalForm(null)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingBottom: 16 }}>
              {loadingSubs ? (
                <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>{_t("Loading submissions...")}</Text>
              ) : submissions.length === 0 ? (
                <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>{_t("No submissions captured yet.")}</Text>
              ) : (
                submissions.map((s) => (
                  <Card key={s.id} style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                        {s.lead_name || s.submitted_data?.name || 'Visitor'}
                      </Text>
                      <Badge label={s.lead_status || s.status || 'New'} tone="info" />
                    </View>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {s.submitted_data?.email || ''} {s.submitted_data?.contact_number ? `• ${s.submitted_data.contact_number}` : ''}
                    </Text>
                    <Text style={{ fontSize: 10, color: colors.textSubtle }}>
                      {_t("Rep:")} {s.lead_agent || 'Unassigned'} {_t("• IP:")} {s.ip_address || '—'} • {s.created_at}
                    </Text>
                  </Card>
                ))
              )}
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
