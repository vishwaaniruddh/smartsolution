import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { Sliders, Plus, Edit2, Trash2, Sparkles, RefreshCw, X } from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../../../src/components/ui/Primitives';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

const FIELD_TYPES = ['text', 'number', 'date', 'select', 'multiselect', 'textarea', 'checkbox'] as const;

function slugifyKey(label: string): string {
  return (
    label
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || ''
  );
}

export default function CustomFieldsScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [fields, setFields] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingPreset, setLoadingPreset] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    field_label: '',
    field_key: '',
    field_type: 'text',
    options: '',
    placeholder: '',
    is_required: false,
  });

  const loadFields = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/custom-fields');
      if (res.success && Array.isArray(res.data)) setFields(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFields();
  }, [loadFields]);

  const handleLoadPreset = async (preset: 'real_estate' | 'automobile' | 'saas', label: string) => {
    const ok = await confirmAction(_t("Load Attribute Pack"), `Install standard ${label} fields into this workspace?`, 'Install Pack');
    if (!ok) return;
    setLoadingPreset(preset);
    try {
      const res = await apiFetch('/custom-fields?action=load_preset', {
        method: 'POST',
        body: JSON.stringify({ preset }),
      });
      if (res.success) {
        notify(_t("Pack Loaded"), res.message || `${label} fields added.`);
        loadFields();
      } else {
        notify(_t("Error"), res.error || 'Could not load preset pack.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setLoadingPreset(null);
    }
  };

  const openModal = (f: any = null) => {
    setEditing(f);
    if (f) {
      setForm({
        field_label: f.field_label || '',
        field_key: f.field_key || '',
        field_type: f.field_type || 'text',
        options: Array.isArray(f.options) ? f.options.join(', ') : '',
        placeholder: f.placeholder || '',
        is_required: Boolean(f.is_required),
      });
    } else {
      setForm({
        field_label: '',
        field_key: '',
        field_type: 'text',
        options: '',
        placeholder: '',
        is_required: false,
      });
    }
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.field_label.trim()) {
      notify(_t("Validation"), _t("Field Label is required."));
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/custom-fields', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({
          ...(editing ? { id: editing.id } : {}),
          field_label: form.field_label.trim(),
          field_key: form.field_key.trim() || slugifyKey(form.field_label),
          field_type: form.field_type,
          options: form.options,
          placeholder: form.placeholder.trim(),
          is_required: form.is_required ? 1 : 0,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Custom field saved.');
        setModalOpen(false);
        loadFields();
      } else {
        notify(_t("Error"), res.error || 'Failed to save custom field.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (f: any) => {
    const ok = await confirmAction(_t("Delete Custom Field"), `Remove "${f.field_label}"?`, 'Delete', true);
    if (!ok) return;
    try {
      const res = await apiFetch(`/custom-fields?id=${f.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), _t("Custom field removed."));
        loadFields();
      } else {
        notify(_t("Error"), res.error || 'Delete failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const filtered = fields.filter((f) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (f.field_label || '').toLowerCase().includes(q) ||
      (f.field_key || '').toLowerCase().includes(q) ||
      (f.field_type || '').toLowerCase().includes(q)
    );
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadFields} />}
      >
        {/* Industry Pack Quick Install */}
        <Card style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Sparkles size={15} color={colors.warning} />
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{_t("Quick Industry Attribute Packs")}</Text>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            <Button
              title={_t("Real Estate Pack")}
              variant="outline"
              style={{ height: 32, paddingHorizontal: 10 }}
              loading={loadingPreset === 'real_estate'}
              onPress={() => handleLoadPreset('real_estate', 'Real Estate')}
            />
            <Button
              title={_t("Automobile Pack")}
              variant="outline"
              style={{ height: 32, paddingHorizontal: 10 }}
              loading={loadingPreset === 'automobile'}
              onPress={() => handleLoadPreset('automobile', 'Automobile')}
            />
            <Button
              title={_t("SaaS / B2B Pack")}
              variant="outline"
              style={{ height: 32, paddingHorizontal: 10 }}
              loading={loadingPreset === 'saas'}
              onPress={() => handleLoadPreset('saas', 'SaaS / B2B')}
            />
          </ScrollView>
        </Card>

        {/* Search + Refresh + Add */}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <FieldInput value={search} onChangeText={setSearch} placeholder={_t("Search custom attributes...")} />
          </View>
          <TouchableOpacity
            onPress={loadFields}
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
            onPress={() => openModal(null)}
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
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primaryText }}>{_t("Add")}</Text>
          </TouchableOpacity>
        </View>

        {filtered.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28, gap: 10 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? 'Loading custom fields...' : 'No custom fields defined yet.'}
            </Text>
            {!loading ? (
              <Button title={_t("Create First Field")} onPress={() => openModal(null)} />
            ) : null}
          </Card>
        ) : (
          filtered.map((f, idx) => (
            <Card key={f.id} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                    #{idx + 1} {f.field_label}
                  </Text>
                  <Text style={{ fontSize: 11, fontFamily: 'monospace', color: colors.textSubtle }}>
                    {_t("Key:")} {f.field_key}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Badge label={String(f.field_type).toUpperCase()} tone="info" />
                  <Badge label={f.is_required ? 'Required' : 'Optional'} tone={f.is_required ? 'warning' : 'neutral'} />
                </View>
              </View>

              {f.placeholder ? (
                <Text style={{ fontSize: 11, color: colors.textMuted }}>{_t("Placeholder:")} {f.placeholder}</Text>
              ) : null}

              {Array.isArray(f.options) && f.options.length > 0 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {f.options.map((opt: string) => (
                    <Badge key={opt} label={opt} tone="neutral" />
                  ))}
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 8, paddingTop: 2 }}>
                <Button
                  title={_t("Edit")}
                  variant="outline"
                  style={{ flex: 1, height: 32 }}
                  icon={<Edit2 size={13} color={colors.text} />}
                  onPress={() => openModal(f)}
                />
                <Button
                  title={_t("Delete")}
                  variant="outline"
                  style={{ flex: 1, height: 32 }}
                  icon={<Trash2 size={13} color={colors.danger} />}
                  onPress={() => handleDelete(f)}
                />
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      <KeyboardModal visible={modalOpen} onRequestClose={() => setModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '90%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Sliders size={17} color={colors.accent} />
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                  {editing ? _t("Edit Custom Field") : _t("Add Custom Field")}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
              <FieldInput
                label={_t("Field Label *")}
                value={form.field_label}
                onChangeText={(v) =>
                  setForm((p) => ({
                    ...p,
                    field_label: v,
                    field_key: editing ? p.field_key : slugifyKey(v),
                  }))
                }
                placeholder={_t("e.g. Budget Range")}
              />
              <FieldInput
                label={_t("Database Attribute Key")}
                value={form.field_key}
                onChangeText={(v) => setForm((p) => ({ ...p, field_key: v }))}
                editable={!editing}
                autoCapitalize="none"
              />

              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Data Type")}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {FIELD_TYPES.map((ft) => (
                  <Button
                    key={ft}
                    title={ft}
                    variant={form.field_type === ft ? 'primary' : 'outline'}
                    style={{ height: 30, paddingHorizontal: 10 }}
                    onPress={() => setForm((p) => ({ ...p, field_type: ft }))}
                  />
                ))}
              </View>

              {form.field_type === 'select' || form.field_type === 'multiselect' ? (
                <FieldInput
                  label={_t("Dropdown Choice Options (comma-separated)")}
                  value={form.options}
                  onChangeText={(v) => setForm((p) => ({ ...p, options: v }))}
                  placeholder={_t("Option A, Option B, Option C")}
                />
              ) : null}

              <FieldInput
                label={_t("Placeholder / Helper Text")}
                value={form.placeholder}
                onChangeText={(v) => setForm((p) => ({ ...p, placeholder: v }))}
              />

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{_t("Mandatory Field")}</Text>
                <Switch
                  value={form.is_required}
                  onValueChange={(v) => setForm((p) => ({ ...p, is_required: v }))}
                />
              </View>

              <Button title={editing ? _t("Update Field") : _t("Create Field")} loading={saving} onPress={handleSave} />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
