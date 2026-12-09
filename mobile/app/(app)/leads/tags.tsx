import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Tag, Plus, Edit2, Trash2, Sparkles, RefreshCw, X } from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../../../src/components/ui/Primitives';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

const COLOR_PALETTE = [
  { color: '#dc2626', bg: '#fef2f2' },
  { color: '#7c3aed', bg: '#f5f3ff' },
  { color: '#ea580c', bg: '#fff7ed' },
  { color: '#2563eb', bg: '#eff6ff' },
  { color: '#059669', bg: '#ecfdf5' },
  { color: '#0891b2', bg: '#ecfeff' },
  { color: '#4f46e5', bg: '#eef2ff' },
  { color: '#d97706', bg: '#fffbeb' },
];

export default function TagsScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [tags, setTags] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingPresets, setLoadingPresets] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    color: '#2563eb',
    bg_color: '#eff6ff',
    description: '',
  });

  const loadTags = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/tags');
      if (res.success && Array.isArray(res.data)) setTags(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTags();
  }, [loadTags]);

  const handleLoadPresets = async () => {
    setLoadingPresets(true);
    try {
      const res = await apiFetch('/tags?action=load_presets', { method: 'POST' });
      if (res.success) {
        notify(_t("Presets Loaded"), res.message || 'Standard tags added.');
        loadTags();
      } else {
        notify(_t("Error"), res.error || 'Could not load presets.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setLoadingPresets(false);
    }
  };

  const openModal = (t: any = null) => {
    setEditing(t);
    if (t) {
      setForm({
        name: t.name || '',
        color: t.color || '#2563eb',
        bg_color: t.bg_color || '#eff6ff',
        description: t.description || '',
      });
    } else {
      setForm({ name: '', color: '#2563eb', bg_color: '#eff6ff', description: '' });
    }
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      notify(_t("Validation"), _t("Tag Name is required."));
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/tags', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({
          ...(editing ? { id: editing.id } : {}),
          name: form.name.trim(),
          color: form.color.trim() || '#2563eb',
          bg_color: form.bg_color.trim() || '#eff6ff',
          description: form.description.trim(),
        }),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Tag saved.');
        setModalOpen(false);
        loadTags();
      } else {
        notify(_t("Error"), res.error || 'Failed to save tag.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: any) => {
    const ok = await confirmAction(_t("Delete Tag"), `Remove label "${t.name}"?`, 'Delete', true);
    if (!ok) return;
    try {
      const res = await apiFetch(`/tags?id=${t.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), _t("Tag deleted."));
        loadTags();
      } else {
        notify(_t("Error"), res.error || 'Delete failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const filtered = tags.filter((t) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (t.name || '').toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q);
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={filtered}
        keyExtractor={(t) => String(t.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadTags} />}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 28 }}
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Badge label={`${tags.length} Active Labels`} tone="info" />
              <Button
                title={_t("Load Standard Tags")}
                variant="outline"
                style={{ height: 32, paddingHorizontal: 10 }}
                loading={loadingPresets}
                icon={<Sparkles size={13} color={colors.warning} />}
                onPress={handleLoadPresets}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <FieldInput value={search} onChangeText={setSearch} placeholder={_t("Search tags & labels...")} />
              </View>
              <TouchableOpacity
                onPress={loadTags}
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

            <Text style={{ fontSize: 11, color: colors.textMuted }}>
              {_t("Showing")} {filtered.length} {_t("of")} {tags.length} {_t("tags")}
            </Text>
          </View>
        }
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? _t("Loading tags...") : _t("No tags found.")}
            </Text>
          </Card>
        }
        renderItem={({ item: t }) => (
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 14,
                  backgroundColor: t.bg_color || '#eff6ff',
                  borderWidth: 1,
                  borderColor: t.color || '#2563eb',
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: t.color || '#2563eb' }}>{t.name}</Text>
              </View>
              <Badge label={`${t.lead_count ?? 0} deals`} tone="neutral" />
            </View>

            {t.description ? <Text style={{ fontSize: 12, color: colors.textMuted }}>{t.description}</Text> : null}

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title={_t("Edit")}
                variant="outline"
                style={{ flex: 1, height: 32 }}
                icon={<Edit2 size={13} color={colors.text} />}
                onPress={() => openModal(t)}
              />
              <Button
                title={_t("Delete")}
                variant="outline"
                style={{ flex: 1, height: 32 }}
                icon={<Trash2 size={13} color={colors.danger} />}
                onPress={() => handleDelete(t)}
              />
            </View>
          </Card>
        )}
      />

      <KeyboardModal visible={modalOpen} onRequestClose={() => setModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Tag size={17} color={colors.accent} />
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                  {editing ? _t("Edit Tag") : _t("Create Tag")}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
              {/* Live Preview */}
              <View style={{ alignItems: 'center', paddingVertical: 8 }}>
                <View
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 6,
                    borderRadius: 16,
                    backgroundColor: form.bg_color || '#eff6ff',
                    borderWidth: 1.5,
                    borderColor: form.color || '#2563eb',
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: form.color || '#2563eb' }}>
                    {form.name || 'Badge Preview'}
                  </Text>
                </View>
              </View>

              <FieldInput
                label={_t("Tag Name *")}
                value={form.name}
                onChangeText={(v) => setForm((p) => ({ ...p, name: v }))}
                placeholder={_t("e.g. VIP, Enterprise")}
              />

              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Color Theme")}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {COLOR_PALETTE.map((c) => (
                  <TouchableOpacity
                    key={c.color}
                    onPress={() => setForm((p) => ({ ...p, color: c.color, bg_color: c.bg }))}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 15,
                      backgroundColor: c.color,
                      borderWidth: form.color === c.color ? 3 : 0,
                      borderColor: colors.text,
                    }}
                  />
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Text Hex")}
                    value={form.color}
                    onChangeText={(v) => setForm((p) => ({ ...p, color: v }))}
                    autoCapitalize="none"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Bg Tint Hex")}
                    value={form.bg_color}
                    onChangeText={(v) => setForm((p) => ({ ...p, bg_color: v }))}
                    autoCapitalize="none"
                  />
                </View>
              </View>

              <FieldInput
                label={_t("Description (Optional)")}
                value={form.description}
                onChangeText={(v) => setForm((p) => ({ ...p, description: v }))}
                multiline
              />

              <Button title={editing ? _t("Update Tag") : _t("Create Tag")} loading={saving} onPress={handleSave} />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
