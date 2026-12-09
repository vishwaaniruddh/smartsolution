import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { X, Filter, Bookmark, Trash2, RotateCcw } from 'lucide-react-native';
import { apiFetch } from '../../api/client';
import { useTheme } from '../../context/ThemeContext';
import { Card, Button, FieldInput, KeyboardModal } from '../ui/Primitives';
import {
  LeadFilterState,
  DEFAULT_LEAD_FILTERS,
  PIPELINE_STAGES,
} from '../../constants/leads';
import { notify } from '../../utils/feedback';
import { useI18n } from '../../i18n/I18nContext';

interface Props {
  visible: boolean;
  filters: LeadFilterState;
  agents: string[];
  sources: string[];
  territories: string[];
  tags: string[];
  onApply: (next: LeadFilterState) => void;
  onClose: () => void;
}

export const AdvancedFilterModal: React.FC<Props> = ({
  visible,
  filters,
  agents,
  sources,
  territories,
  tags,
  onApply,
  onClose,
}) => {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [draft, setDraft] = useState<LeadFilterState>(filters);
  const [presets, setPresets] = useState<any[]>([]);
  const [presetName, setPresetName] = useState('');
  const [savingPreset, setSavingPreset] = useState(false);

  const loadPresets = async () => {
    try {
      const res = await apiFetch('/saved-filters?module=leads');
      if (res.success && Array.isArray(res.data)) setPresets(res.data);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!visible) return;
    setDraft(filters);
    loadPresets();
  }, [visible, filters]);

  const handleSavePreset = async () => {
    if (!presetName.trim()) {
      notify(_t("Validation"), _t("Enter a preset name to save."));
      return;
    }
    setSavingPreset(true);
    try {
      const res = await apiFetch('/saved-filters', {
        method: 'POST',
        body: JSON.stringify({
          module: 'leads',
          name: presetName.trim(),
          filter_criteria: draft,
        }),
      });
      if (res.success) {
        setPresetName('');
        loadPresets();
        notify(_t("Saved"), _t("Filter preset saved."));
      } else {
        notify(_t("Error"), res.error || 'Could not save preset.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSavingPreset(false);
    }
  };

  const handleDeletePreset = async (id: number) => {
    try {
      await apiFetch(`/saved-filters?id=${id}`, { method: 'DELETE' });
      loadPresets();
    } catch {
      // ignore
    }
  };

  const applyPreset = (preset: any) => {
    let cfg = preset.filter_criteria ?? preset.filter_config;
    if (typeof cfg === 'string') {
      try {
        cfg = JSON.parse(cfg);
      } catch {
        cfg = {};
      }
    }
    setDraft({ ...DEFAULT_LEAD_FILTERS, ...(cfg || {}) });
  };

  const toggleTag = (tg: string) => {
    setDraft((p) => ({
      ...p,
      tags: p.tags.includes(tg) ? p.tags.filter((x) => x !== tg) : [...p.tags, tg],
    }));
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Filter size={17} color={colors.accent} />
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("Advanced CRM Filters")}</Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 20 }}>
            {/* Saved Filter Presets */}
            {presets.length > 0 ? (
              <Card style={{ gap: 8, backgroundColor: colors.cardMuted }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                  {_t("Saved Filter Presets")}
                </Text>
                <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {presets.map((p) => (
                    <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Button
                        title={p.name || p.filter_name}
                        variant="outline"
                        style={{ height: 30, paddingHorizontal: 10 }}
                        icon={<Bookmark size={12} color={colors.accent} />}
                        onPress={() => applyPreset(p)}
                      />
                      <TouchableOpacity onPress={() => handleDeletePreset(p.id)} style={{ padding: 4 }}>
                        <Trash2 size={13} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              </Card>
            ) : null}

            {/* Stage */}
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Pipeline Stage")}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {['All', ...PIPELINE_STAGES].map((st) => (
                <Button
                  key={st}
                  title={st}
                  variant={draft.status === st ? 'primary' : 'outline'}
                  style={{ height: 30, paddingHorizontal: 10 }}
                  onPress={() => setDraft((p) => ({ ...p, status: st }))}
                />
              ))}
            </View>

            {/* Score Tier */}
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("AI Score Tier")}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(['all', 'Hot', 'Warm', 'Cold'] as const).map((tier) => (
                <Button
                  key={tier}
                  title={tier === 'all' ? _t("All Scores") : tier}
                  variant={draft.scoreTier === tier ? 'primary' : 'outline'}
                  style={{ flex: 1, height: 30 }}
                  onPress={() => setDraft((p) => ({ ...p, scoreTier: tier }))}
                />
              ))}
            </View>

            {/* Conversion State */}
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Conversion State")}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(
                [
                  { key: 'all', label: 'All' },
                  { key: 'only_converted', label: 'Converted' },
                  { key: 'only_unconverted', label: 'Unconverted' },
                ] as const
              ).map((c) => (
                <Button
                  key={c.key}
                  title={c.label}
                  variant={draft.conversion === c.key ? 'primary' : 'outline'}
                  style={{ flex: 1, height: 30 }}
                  onPress={() => setDraft((p) => ({ ...p, conversion: c.key }))}
                />
              ))}
            </View>

            {/* Date Presets */}
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Created Date")}</Text>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {(
                [
                  { key: 'all', label: 'All Time' },
                  { key: 'today', label: 'Today' },
                  { key: '7d', label: 'Last 7d' },
                  { key: '30d', label: 'Last 30d' },
                  { key: 'month', label: 'This Month' },
                ] as const
              ).map((dp) => (
                <Button
                  key={dp.key}
                  title={dp.label}
                  variant={draft.datePreset === dp.key ? 'primary' : 'outline'}
                  style={{ height: 30, paddingHorizontal: 10 }}
                  onPress={() => setDraft((p) => ({ ...p, datePreset: dp.key }))}
                />
              ))}
            </ScrollView>

            {/* Value Range */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <FieldInput
                  label={_t("Min Deal Value")}
                  value={draft.minVal}
                  onChangeText={(v) => setDraft((p) => ({ ...p, minVal: v }))}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={{ flex: 1 }}>
                <FieldInput
                  label={_t("Max Deal Value")}
                  value={draft.maxVal}
                  onChangeText={(v) => setDraft((p) => ({ ...p, maxVal: v }))}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{_t("Stale Deals Only (7d+ Idle)")}</Text>
              <Switch
                value={draft.staleOnly}
                onValueChange={(v) => setDraft((p) => ({ ...p, staleOnly: v }))}
              />
            </View>

            {/* Agent / Source / Territory */}
            {agents.length > 0 ? (
              <>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Sales Representative")}</Text>
                <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {['All', ...agents].map((ag) => (
                    <Button
                      key={ag}
                      title={ag}
                      variant={draft.agent === ag ? 'primary' : 'outline'}
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => setDraft((p) => ({ ...p, agent: ag }))}
                    />
                  ))}
                </ScrollView>
              </>
            ) : null}

            {sources.length > 0 ? (
              <>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Lead Source")}</Text>
                <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {['All', ...sources].map((s) => (
                    <Button
                      key={s}
                      title={s}
                      variant={draft.source === s ? 'primary' : 'outline'}
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => setDraft((p) => ({ ...p, source: s }))}
                    />
                  ))}
                </ScrollView>
              </>
            ) : null}

            {territories.length > 0 ? (
              <>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Territory")}</Text>
                <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {['All', ...territories].map((t) => (
                    <Button
                      key={t}
                      title={t}
                      variant={draft.territory === t ? 'primary' : 'outline'}
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => setDraft((p) => ({ ...p, territory: t }))}
                    />
                  ))}
                </ScrollView>
              </>
            ) : null}

            {tags.length > 0 ? (
              <>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Tags")}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {tags.map((tg) => (
                    <Button
                      key={tg}
                      title={tg}
                      variant={draft.tags.includes(tg) ? 'primary' : 'outline'}
                      style={{ height: 28, paddingHorizontal: 10 }}
                      onPress={() => toggleTag(tg)}
                    />
                  ))}
                </View>
              </>
            ) : null}

            {/* Save New Preset */}
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <FieldInput
                  label={_t("Save Current View as Preset")}
                  value={presetName}
                  onChangeText={setPresetName}
                  placeholder={_t("e.g. High Value Hot Leads")}
                />
              </View>
              <Button
                title={_t("Save")}
                variant="outline"
                style={{ height: 44 }}
                loading={savingPreset}
                onPress={handleSavePreset}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 8, paddingTop: 4 }}>
              <Button
                title={_t("Reset")}
                variant="outline"
                style={{ flex: 1 }}
                icon={<RotateCcw size={14} color={colors.text} />}
                onPress={() => {
                  setDraft(DEFAULT_LEAD_FILTERS);
                  onApply(DEFAULT_LEAD_FILTERS);
                  onClose();
                }}
              />
              <Button
                title={_t("Apply Filters")}
                style={{ flex: 2 }}
                onPress={() => {
                  onApply(draft);
                  onClose();
                }}
              />
            </View>
          </ScrollView>
        </Card>
    </KeyboardModal>
  );
};
