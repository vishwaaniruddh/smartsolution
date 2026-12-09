import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { Plus, Edit2, Trash2, Calendar, RefreshCw, X } from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../../../src/components/ui/Primitives';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function LeadSourcesScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [sources, setSources] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const loadSources = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/lead-sources');
      if (res.success && Array.isArray(res.data)) setSources(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  const openModal = (src: any = null) => {
    setEditing(src);
    setName(src?.name || '');
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      notify(_t("Validation"), _t("Lead Source name is required."));
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/lead-sources', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(editing ? { id: editing.id, name: name.trim() } : { name: name.trim() }),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Lead source saved.');
        setModalOpen(false);
        loadSources();
      } else {
        notify(_t("Error"), res.error || 'Could not save lead source.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (src: any) => {
    const ok = await confirmAction(_t("Delete Source"), `Remove "${src.name}"?`, 'Delete', true);
    if (!ok) return;
    try {
      const res = await apiFetch(`/lead-sources?id=${src.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), _t("Lead source deleted."));
        loadSources();
      } else {
        notify(_t("Error"), res.error || 'Delete failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const filtered = sources.filter((s) =>
    !search.trim() || (s.name || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ padding: 16, paddingBottom: 8, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <FieldInput value={search} onChangeText={setSearch} placeholder={_t("Search lead sources...")} />
        </View>
        <TouchableOpacity
          onPress={loadSources}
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

      <FlatList
        data={filtered}
        keyExtractor={(s) => String(s.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadSources} />}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 28 }}
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? _t("Loading lead sources...") : _t("No lead sources configured.")}
            </Text>
          </Card>
        }
        renderItem={({ item, index }) => (
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <Badge label={`#${index + 1}`} tone="neutral" />
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{item.name}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Calendar size={12} color={colors.textSubtle} />
                <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                  {item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title={_t("Edit")}
                variant="outline"
                style={{ flex: 1, height: 32 }}
                icon={<Edit2 size={13} color={colors.text} />}
                onPress={() => openModal(item)}
              />
              <Button
                title={_t("Delete")}
                variant="outline"
                style={{ flex: 1, height: 32 }}
                icon={<Trash2 size={13} color={colors.danger} />}
                onPress={() => handleDelete(item)}
              />
            </View>
          </Card>
        )}
      />

      <KeyboardModal visible={modalOpen} onRequestClose={() => setModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', gap: 14, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {editing ? _t("Edit Lead Source") : _t("Add Lead Source")}
              </Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14 }}>
              <FieldInput
                label={_t("Source Name *")}
                value={name}
                onChangeText={setName}
                placeholder={_t("e.g. LinkedIn Ads, Referral")}
              />
              <Button title={editing ? _t("Update Source") : _t("Create Source")} loading={saving} onPress={handleSave} />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
