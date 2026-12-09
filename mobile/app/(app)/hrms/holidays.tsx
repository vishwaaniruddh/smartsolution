import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { ChevronLeft, ChevronRight, Plus, Edit2, Trash2, Calendar, X } from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../../../src/components/ui/Primitives';
import { MONTH_NAMES, getLocalDateString } from '../../../src/constants/hrms';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function HRMSHolidaysScreen() {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isAdmin = ['Admin', 'Manager', 'Superadmin'].includes(user?.role || '');

  const [year, setYear] = useState(new Date().getFullYear());
  const [holidays, setHolidays] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<any>(null);
  const [name, setName] = useState('');
  const [date, setDate] = useState(`${new Date().getFullYear()}-01-01`);
  const [saving, setSaving] = useState(false);

  const loadHolidays = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/hrms/holidays?year=${year}`);
      if (res.success && Array.isArray(res.data)) setHolidays(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    loadHolidays();
  }, [loadHolidays]);

  const groupedByMonth = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? holidays.filter((h) => `${h.name || ''} ${h.date || ''}`.toLowerCase().includes(q))
      : holidays;

    const groups: Record<number, any[]> = {};
    list.forEach((h) => {
      const dStr = String(h.date || '');
      const monthIdx = Math.max(0, Math.min(11, parseInt(dStr.slice(5, 7) || '1', 10) - 1));
      if (!groups[monthIdx]) groups[monthIdx] = [];
      groups[monthIdx].push(h);
    });
    return Object.entries(groups)
      .map(([m, items]) => ({ monthIdx: Number(m), items }))
      .sort((a, b) => a.monthIdx - b.monthIdx);
  }, [holidays, search]);

  const openCreateModal = () => {
    setEditingHoliday(null);
    setName('');
    setDate(`${year}-01-01`);
    setModalOpen(true);
  };

  const openEditModal = (h: any) => {
    setEditingHoliday(h);
    setName(h.name || '');
    setDate(h.date || `${year}-01-01`);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      notify(_t("Validation"), _t("Holiday name is required."));
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      notify(_t("Validation"), _t("Date must be YYYY-MM-DD."));
      return;
    }
    setSaving(true);
    try {
      const isEdit = Boolean(editingHoliday?.id);
      const res = await apiFetch('/hrms/holidays', {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify({
          ...(isEdit ? { id: editingHoliday.id } : {}),
          name: name.trim(),
          date: date.trim(),
        }),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Holiday saved.');
        setModalOpen(false);
        loadHolidays();
      } else {
        notify(_t("Error"), res.error || 'Could not save holiday.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (h: any) => {
    const ok = await confirmAction(_t("Delete Holiday"), `Remove "${h.name}" (${h.date})?`, 'Delete', true);
    if (!ok) return;
    const res = await apiFetch(`/hrms/holidays?id=${h.id}`, { method: 'DELETE' });
    if (res.success) {
      notify(_t("Deleted"), _t("Holiday removed."));
      loadHolidays();
    } else {
      notify(_t("Error"), res.error || 'Could not delete.');
    }
  };

  const todayStr = getLocalDateString();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadHolidays} />}
      >
        {/* Header & Year Switcher */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("Holiday Calendar")}</Text>
            <Badge label={`${holidays.length} holidays`} tone="info" />
          </View>
          {isAdmin ? (
            <Button
              title={_t("Add Holiday")}
              style={{ height: 36, paddingHorizontal: 12 }}
              icon={<Plus size={14} color={colors.primaryText} />}
              onPress={openCreateModal}
            />
          ) : null}
        </View>

        <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10 }}>
          <Button
            title=""
            variant="outline"
            style={{ width: 38, height: 34, paddingHorizontal: 0 }}
            icon={<ChevronLeft size={16} color={colors.text} />}
            onPress={() => setYear((y) => y - 1)}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Calendar size={15} color={colors.accent} />
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{year}</Text>
          </View>
          <Button
            title=""
            variant="outline"
            style={{ width: 38, height: 34, paddingHorizontal: 0 }}
            icon={<ChevronRight size={16} color={colors.text} />}
            onPress={() => setYear((y) => y + 1)}
          />
        </Card>

        <FieldInput value={search} onChangeText={setSearch} placeholder={_t("Search holiday by name or date...")} />

        {groupedByMonth.length === 0 ? (
          <Card>
            <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 20 }}>
              {_t("No holidays configured for")} {year}.
            </Text>
          </Card>
        ) : (
          groupedByMonth.map(({ monthIdx, items }) => (
            <Card key={monthIdx} style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>{MONTH_NAMES[monthIdx]}</Text>
                <Badge label={`${items.length} day${items.length > 1 ? 's' : ''}`} tone="neutral" />
              </View>

              {items.map((h, idx) => {
                const parsed = new Date(`${h.date}T00:00:00`);
                const dayNum = String(h.date || '').slice(8, 10);
                const weekday = !isNaN(parsed.getTime())
                  ? parsed.toLocaleDateString('en-US', { weekday: 'long' })
                  : '';
                const isPast = String(h.date || '') < todayStr;

                return (
                  <View
                    key={String(h.id)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      paddingTop: idx > 0 ? 8 : 0,
                      borderTopWidth: idx > 0 ? 1 : 0,
                      borderTopColor: colors.border,
                      opacity: isPast ? 0.58 : 1,
                    }}
                  >
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 10,
                        backgroundColor: colors.cardMuted,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{dayNum}</Text>
                      <Text style={{ fontSize: 9, fontWeight: '700', color: colors.textSubtle }}>
                        {MONTH_NAMES[monthIdx].slice(0, 3).toUpperCase()}
                      </Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{h.name}</Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {weekday} • {h.date}
                      </Text>
                    </View>

                    {isAdmin ? (
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        <TouchableOpacity onPress={() => openEditModal(h)} style={{ padding: 6 }}>
                          <Edit2 size={15} color={colors.accent} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleDelete(h)} style={{ padding: 6 }}>
                          <Trash2 size={15} color={colors.danger} />
                        </TouchableOpacity>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </Card>
          ))
        )}
      </ScrollView>

      {/* Add / Edit Holiday Modal */}
      <KeyboardModal visible={modalOpen} onRequestClose={() => setModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', gap: 12, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                {editingHoliday ? _t("Edit Holiday") : _t("Add Company Holiday")}
              </Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <FieldInput label={_t("Holiday Name *")} value={name} onChangeText={setName} placeholder={_t("Diwali / New Year")} />
              <FieldInput label={_t("Date (YYYY-MM-DD) *")} value={date} onChangeText={setDate} placeholder={`${year}-10-20`} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button title={_t("Cancel")} variant="outline" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
                <Button title={_t("Save Holiday")} onPress={handleSave} loading={saving} style={{ flex: 1 }} />
              </View>
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
