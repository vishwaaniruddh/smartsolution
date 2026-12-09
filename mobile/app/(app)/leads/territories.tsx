import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Switch,
} from 'react-native';
import {
  Globe,
  IndianRupee,
  TrendingUp,
  Plus,
  Edit3,
  Trash2,
  RefreshCw,
  X,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import { formatMoney } from '../../../src/constants/leads';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function TerritoriesScreen() {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';
  const isAdminOrManager = ['Superadmin', 'Admin', 'Manager'].includes(user?.role || '');

  const [tab, setTab] = useState<'report' | 'rules'>('report');
  const [territories, setTerritories] = useState<any[]>([]);
  const [report, setReport] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [agents, setAgents] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    code: '',
    assigned_agent: '',
    country_codes: '',
    state_or_city_keywords: '',
    description: '',
    is_active: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, rRes, uRes] = await Promise.all([
        apiFetch('/territories').catch(() => ({ success: false })),
        apiFetch('/territories?action=report').catch(() => ({ success: false })),
        apiFetch('/users').catch(() => ({ success: false })),
      ]);
      if (tRes?.success && Array.isArray(tRes.data)) setTerritories(tRes.data);
      if (rRes?.success) {
        if (rRes.summary) setSummary(rRes.summary);
        if (Array.isArray(rRes.report)) setReport(rRes.report);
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

  const openModal = (t: any = null) => {
    setEditing(t);
    if (t) {
      setForm({
        name: t.name || '',
        code: t.code || '',
        assigned_agent: t.assigned_agent || '',
        country_codes: t.country_codes || '',
        state_or_city_keywords: t.state_or_city_keywords || '',
        description: t.description || '',
        is_active: Boolean(t.is_active ?? true),
      });
    } else {
      setForm({
        name: '',
        code: '',
        assigned_agent: '',
        country_codes: '',
        state_or_city_keywords: '',
        description: '',
        is_active: true,
      });
    }
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      notify(_t("Validation"), _t("Territory Name is required."));
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/territories', {
        method: 'POST',
        body: JSON.stringify({
          ...(editing ? { id: editing.id } : {}),
          ...form,
          name: form.name.trim(),
          is_active: form.is_active ? 1 : 0,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Territory saved.');
        setModalOpen(false);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Could not save territory.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: any) => {
    const ok = await confirmAction(_t("Delete Territory"), `Remove territory "${t.name}"?`, 'Delete', true);
    if (!ok) return;
    try {
      const res = await apiFetch(`/territories?id=${t.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), _t("Territory removed."));
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Delete failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const activeRegions = territories.filter((t) => Boolean(t.is_active)).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
      >
        {/* 4 KPIs */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard label={_t("Total Regions")} value={territories.length} icon={<Globe size={16} color={colors.accent} />} />
          <KpiCard label={_t("Won Revenue")} value={formatMoney(summary?.total_revenue, currency)} icon={<IndianRupee size={16} color={colors.success} />} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard label={_t("Win Rate")} value={`${summary?.overall_win_rate ?? 0}%`} icon={<TrendingUp size={16} color={colors.info} />} />
          <KpiCard label={_t("Auto-Routing")} value={activeRegions} subtitle={_t("Active Rules")} />
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8, flex: 1 }}>
            <Button
              title={_t("Performance")}
              variant={tab === 'report' ? 'primary' : 'outline'}
              style={{ flex: 1, height: 34 }}
              onPress={() => setTab('report')}
            />
            <Button
              title={`Rules (${territories.length})`}
              variant={tab === 'rules' ? 'primary' : 'outline'}
              style={{ flex: 1, height: 34 }}
              onPress={() => setTab('rules')}
            />
          </View>
          <TouchableOpacity
            onPress={loadData}
            style={{
              height: 34,
              width: 34,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.card,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RefreshCw size={14} color={colors.text} />
          </TouchableOpacity>
          {isAdminOrManager ? (
            <Button
              title={_t("Add")}
              style={{ height: 34, paddingHorizontal: 12 }}
              icon={<Plus size={14} color={colors.primaryText} />}
              onPress={() => openModal(null)}
            />
          ) : null}
        </View>

        {tab === 'report' ? (
          report.length === 0 ? (
            <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
              <Text style={{ fontSize: 13, color: colors.textMuted }}>{_t("No territory performance data yet.")}</Text>
            </Card>
          ) : (
            report.map((r, i) => (
              <Card key={i} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{r.territory_name}</Text>
                  {r.code ? <Badge label={r.code} tone="info" /> : null}
                </View>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {_t("Rep:")} {r.assigned_agent} {_t("• Total Leads:")} {r.total_leads}
                </Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    {_t("Open:")} {formatMoney(r.open_pipeline_value, currency)}
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.success }}>
                    {_t("Won:")} {formatMoney(r.won_revenue, currency)} ({r.win_rate}%)
                  </Text>
                </View>
                <View style={{ height: 6, borderRadius: 4, backgroundColor: colors.cardMuted, overflow: 'hidden' }}>
                  <View style={{ width: `${Math.min(100, r.win_rate || 0)}%`, height: '100%', backgroundColor: colors.success }} />
                </View>
              </Card>
            ))
          )
        ) : territories.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>{_t("No routing rules configured.")}</Text>
          </Card>
        ) : (
          territories.map((t) => (
            <Card key={t.id} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{t.name}</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {t.code ? <Badge label={t.code} tone="info" /> : null}
                  <Badge label={t.is_active ? 'Active' : 'Paused'} tone={t.is_active ? 'success' : 'neutral'} />
                </View>
              </View>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {_t("Auto-Rep:")} {t.assigned_agent || 'Unassigned'} • {t.total_leads} {_t("leads")}
              </Text>
              {t.country_codes ? (
                <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Country Codes:")} {t.country_codes}</Text>
              ) : null}
              {t.state_or_city_keywords ? (
                <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Keywords:")} {t.state_or_city_keywords}</Text>
              ) : null}
              {t.description ? <Text style={{ fontSize: 12, color: colors.text }}>{t.description}</Text> : null}
              {isAdminOrManager ? (
                <View style={{ flexDirection: 'row', gap: 8, paddingTop: 4 }}>
                  <Button
                    title={_t("Edit Territory")}
                    variant="outline"
                    style={{ flex: 1, height: 32 }}
                    icon={<Edit3 size={13} color={colors.text} />}
                    onPress={() => openModal(t)}
                  />
                  <Button
                    title={_t("Delete")}
                    variant="outline"
                    style={{ height: 32, paddingHorizontal: 12 }}
                    icon={<Trash2 size={13} color={colors.danger} />}
                    onPress={() => handleDelete(t)}
                  />
                </View>
              ) : null}
            </Card>
          ))
        )}
      </ScrollView>

      <KeyboardModal visible={modalOpen} onRequestClose={() => setModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '90%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {editing ? _t("Edit Territory") : _t("Create Territory")}
              </Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 2 }}>
                  <FieldInput
                    label={_t("Territory Name *")}
                    value={form.name}
                    onChangeText={(v) => setForm((p) => ({ ...p, name: v }))}
                    placeholder={_t("e.g. West India / APAC")}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Code")}
                    value={form.code}
                    onChangeText={(v) => setForm((p) => ({ ...p, code: v }))}
                    placeholder={_t("WEST")}
                  />
                </View>
              </View>

              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Auto-Assigned Rep")}</Text>
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                <Button
                  title={_t("Unassigned")}
                  variant={!form.assigned_agent ? 'primary' : 'outline'}
                  style={{ height: 30, paddingHorizontal: 10 }}
                  onPress={() => setForm((p) => ({ ...p, assigned_agent: '' }))}
                />
                {agents.map((ag) => (
                  <Button
                    key={ag}
                    title={ag}
                    variant={form.assigned_agent === ag ? 'primary' : 'outline'}
                    style={{ height: 30, paddingHorizontal: 10 }}
                    onPress={() => setForm((p) => ({ ...p, assigned_agent: ag }))}
                  />
                ))}
              </ScrollView>

              <FieldInput
                label={_t("Phone Country Codes (comma-separated)")}
                value={form.country_codes}
                onChangeText={(v) => setForm((p) => ({ ...p, country_codes: v }))}
                placeholder="+91, +971"
              />
              <FieldInput
                label={_t("Location / Domain Keywords")}
                value={form.state_or_city_keywords}
                onChangeText={(v) => setForm((p) => ({ ...p, state_or_city_keywords: v }))}
                placeholder={_t("mumbai, pune, .ae")}
              />
              <FieldInput
                label={_t("Description")}
                value={form.description}
                onChangeText={(v) => setForm((p) => ({ ...p, description: v }))}
                multiline
              />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{_t("Active Routing Rule")}</Text>
                <Switch value={form.is_active} onValueChange={(v) => setForm((p) => ({ ...p, is_active: v }))} />
              </View>
              <Button title={editing ? _t("Save Changes") : _t("Create Territory")} loading={saving} onPress={handleSave} />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
