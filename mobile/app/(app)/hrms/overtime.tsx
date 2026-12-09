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
  Timer,
  Wallet,
  Clock,
  CheckCircle2,
  Plus,
  Sparkles,
  Settings,
  SlidersHorizontal,
  Trash2,
  CheckSquare,
  Square,
  X,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { useAuth } from '../../../src/context/AuthContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import {
  OT_STATUSES,
  MONTH_NAMES,
  formatMoney,
  getLocalDateString,
  getLocalMonthYear,
  getStatusTone,
} from '../../../src/constants/hrms';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function HRMSOvertimeScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const currency = user?.currency_symbol || '₹';
  const isAdmin = ['Admin', 'Manager', 'Superadmin'].includes(user?.role || '');

  const nowMY = getLocalMonthYear();
  const [month, setMonth] = useState(nowMY.month);
  const [year, setYear] = useState(nowMY.year);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [search, setSearch] = useState('');

  const [records, setRecords] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Modals
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyForm, setApplyForm] = useState({
    employee_id: '',
    date: getLocalDateString(),
    overtime_hours: '2.0',
    clock_in: '',
    clock_out: '',
    reason: '',
    auto_approve: false,
  });

  const [adjustRecord, setAdjustRecord] = useState<any>(null);
  const [adjustForm, setAdjustForm] = useState({
    overtime_hours: '',
    ot_multiplier: '1.5',
    hourly_rate: '',
    reviewer_notes: '',
  });

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [otSettings, setOtSettings] = useState({
    overtime_threshold: '9.0',
    ot_min_minutes: '30',
    ot_standard_multiplier: '1.5',
    ot_weekend_holiday_multiplier: '2.0',
    ot_calculation_basis: 'basic',
    ot_auto_detect: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = `month=${month}&year=${year}${statusFilter !== 'All' ? `&status=${statusFilter}` : ''}`;
      const [recRes, sumRes, empRes, setRes] = await Promise.all([
        apiFetch(`/hrms/overtime?${qs}`).catch(() => ({ success: false })),
        apiFetch(`/hrms/overtime?action=summary&month=${month}&year=${year}`).catch(() => ({ success: false })),
        isAdmin ? apiFetch('/hrms/employees?status=Active').catch(() => ({ success: false })) : Promise.resolve({ success: false }),
        isAdmin ? apiFetch('/hrms/attendance/settings').catch(() => ({ success: false })) : Promise.resolve({ success: false }),
      ]);

      if (recRes?.success && Array.isArray(recRes.data)) setRecords(recRes.data);
      if (sumRes?.success && sumRes.data) setSummary(sumRes.data);
      if ((empRes as any)?.success && Array.isArray((empRes as any).data)) setEmployees((empRes as any).data);
      if ((setRes as any)?.success && (setRes as any).data) {
        const s = (setRes as any).data;
        setOtSettings({
          overtime_threshold: String(s.overtime_threshold ?? '9.0'),
          ot_min_minutes: String(s.ot_min_minutes ?? '30'),
          ot_standard_multiplier: String(s.ot_standard_multiplier ?? '1.5'),
          ot_weekend_holiday_multiplier: String(s.ot_weekend_holiday_multiplier ?? '2.0'),
          ot_calculation_basis: s.ot_calculation_basis || 'basic',
          ot_auto_detect: Boolean(s.ot_auto_detect ?? true),
        });
      }
    } finally {
      setLoading(false);
    }
  }, [month, year, statusFilter, isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) =>
      `${r.employee_name || ''} ${r.emp_code || ''} ${r.department_name || ''} ${r.reason || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [records, search]);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  // Correct API contract: PUT /hrms/overtime?action=approve | ?action=reject with { ids, reviewer_notes }
  const handleDecision = async (ids: number[], action: 'approve' | 'reject') => {
    if (ids.length === 0) return;
    if (action === 'reject') {
      const ok = await confirmAction(_t("Reject Overtime"), `Reject ${ids.length} overtime claim(s)?`, 'Reject', true);
      if (!ok) return;
    }
    const res = await apiFetch(`/hrms/overtime?action=${action}`, {
      method: 'PUT',
      body: JSON.stringify({
        ids,
        reviewer_notes: action === 'approve' ? 'Approved via mobile HRMS' : 'Rejected by HR Manager',
      }),
    });
    if (res.success) {
      notify(_t("Updated"), res.message || `Claim(s) ${action}d.`);
      setSelectedIds([]);
      loadData();
    } else {
      notify(_t("Error"), res.error || 'Could not update overtime.');
    }
  };

  const handleAutoDetect = async () => {
    setSaving(true);
    try {
      const res = await apiFetch('/hrms/overtime?action=auto_detect', {
        method: 'POST',
        body: JSON.stringify({ month, year }),
      });
      if (res.success) {
        notify(_t("Auto-Detect Complete"), res.message || 'Checked attendance logs for overtime.');
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Auto-detect failed.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleClaimSubmit = async () => {
    const hrs = parseFloat(applyForm.overtime_hours) || 0;
    if (hrs <= 0 && (!applyForm.clock_in || !applyForm.clock_out)) {
      notify(_t("Validation"), _t("Enter valid overtime hours or clock-in/out times."));
      return;
    }
    if (isAdmin && !applyForm.employee_id && employees[0]?.id) {
      notify(_t("Validation"), _t("Please select an employee."));
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/hrms/overtime', {
        method: 'POST',
        body: JSON.stringify({
          ...(isAdmin && applyForm.employee_id ? { employee_id: Number(applyForm.employee_id) } : {}),
          date: applyForm.date || getLocalDateString(),
          overtime_hours: hrs,
          clock_in: applyForm.clock_in.trim() || undefined,
          clock_out: applyForm.clock_out.trim() || undefined,
          reason: applyForm.reason.trim(),
          auto_approve: isAdmin && applyForm.auto_approve,
        }),
      });
      if (res.success) {
        notify(_t("Submitted"), res.message || 'Overtime claim recorded.');
        setApplyOpen(false);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Failed to log overtime.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustSubmit = async () => {
    if (!adjustRecord?.id) return;
    setSaving(true);
    try {
      const res = await apiFetch('/hrms/overtime?action=adjust', {
        method: 'PUT',
        body: JSON.stringify({
          id: adjustRecord.id,
          overtime_hours: parseFloat(adjustForm.overtime_hours) || 0,
          ot_multiplier: parseFloat(adjustForm.ot_multiplier) || 1.5,
          hourly_rate: parseFloat(adjustForm.hourly_rate) || 0,
          reviewer_notes: adjustForm.reviewer_notes.trim(),
        }),
      });
      if (res.success) {
        notify(_t("Adjusted"), res.message || 'Overtime payout updated.');
        setAdjustRecord(null);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Adjustment failed.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (r: any) => {
    const ok = await confirmAction(_t("Delete Claim"), `Delete OT claim on ${r.date}?`, 'Delete', true);
    if (!ok) return;
    const res = await apiFetch(`/hrms/overtime?id=${r.id}`, { method: 'DELETE' });
    if (res.success) {
      notify(_t("Deleted"), res.message || 'OT record removed.');
      loadData();
    } else {
      notify(_t("Error"), res.error || 'Could not delete claim.');
    }
  };

  const handleSaveRules = async () => {
    setSaving(true);
    try {
      const res = await apiFetch('/hrms/attendance/settings', {
        method: 'POST',
        body: JSON.stringify({
          overtime_threshold: parseFloat(otSettings.overtime_threshold) || 9.0,
          ot_min_minutes: Number(otSettings.ot_min_minutes) || 30,
          ot_standard_multiplier: parseFloat(otSettings.ot_standard_multiplier) || 1.5,
          ot_weekend_holiday_multiplier: parseFloat(otSettings.ot_weekend_holiday_multiplier) || 2.0,
          ot_calculation_basis: otSettings.ot_calculation_basis,
          ot_auto_detect: otSettings.ot_auto_detect ? 1 : 0,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), _t("OT rules updated."));
        setSettingsOpen(false);
      } else {
        notify(_t("Error"), res.error || 'Failed saving rules.');
      }
    } finally {
      setSaving(false);
    }
  };

  const totalHours = Number(summary.total_hours ?? records.reduce((a, r) => a + (parseFloat(r.overtime_hours) || 0), 0));
  const pendingCount = Number(summary.pending_count ?? records.filter((r) => r.status === 'Pending').length);
  const approvedPayout = Number(
    summary.approved_payout ??
      records.filter((r) => r.status === 'Approved').reduce((a, r) => a + (parseFloat(r.payout_amount) || 0), 0)
  );
  const paidPayout = Number(
    summary.paid_payout ??
      records.filter((r) => r.status === 'Paid').reduce((a, r) => a + (parseFloat(r.payout_amount) || 0), 0)
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
      >
        {/* Top Action Bar */}
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <Button
            title={_t("Claim / Log OT")}
            style={{ height: 34, paddingHorizontal: 12 }}
            icon={<Plus size={14} color={colors.primaryText} />}
            onPress={() => {
              setApplyForm({
                employee_id: employees[0]?.id ? String(employees[0].id) : '',
                date: getLocalDateString(),
                overtime_hours: '2.0',
                clock_in: '',
                clock_out: '',
                reason: '',
                auto_approve: false,
              });
              setApplyOpen(true);
            }}
          />
          {isAdmin ? (
            <>
              <Button
                title={_t("Auto-Detect")}
                variant="outline"
                style={{ height: 34, paddingHorizontal: 10 }}
                icon={<Sparkles size={13} color={colors.accent} />}
                onPress={handleAutoDetect}
              />
              <Button
                title={_t("OT Rules")}
                variant="outline"
                style={{ height: 34, paddingHorizontal: 10 }}
                icon={<Settings size={13} color={colors.text} />}
                onPress={() => setSettingsOpen(true)}
              />
            </>
          ) : null}
        </View>

        {/* 4 KPI Cards */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Total Logged OT")}
            value={`${totalHours.toFixed(1)} hrs`}
            subtitle={`${records.length} claims`}
            icon={<Timer size={15} color={colors.accent} />}
          />
          <KpiCard
            label={_t("Pending Claims")}
            value={pendingCount}
            subtitle={_t("Awaiting review")}
            icon={<Clock size={15} color={colors.warning} />}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Approved (Payroll)")}
            value={formatMoney(approvedPayout, currency)}
            subtitle={_t("Ready for payout")}
            icon={<CheckCircle2 size={15} color={colors.info} />}
          />
          <KpiCard
            label={_t("Disbursed / Paid")}
            value={formatMoney(paidPayout, currency)}
            subtitle={`${MONTH_NAMES[month - 1].slice(0, 3)} ${year}`}
            icon={<Wallet size={15} color={colors.success} />}
          />
        </View>

        {/* Month / Year Switcher & Status Tabs */}
        <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10 }}>
          <Button
            title={_t("Prev Month")}
            variant="outline"
            style={{ height: 30, paddingHorizontal: 10 }}
            onPress={() => {
              if (month === 1) {
                setMonth(12);
                setYear((y) => y - 1);
              } else setMonth((m) => m - 1);
            }}
          />
          <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
            {MONTH_NAMES[month - 1]} {year}
          </Text>
          <Button
            title={_t("Next Month")}
            variant="outline"
            style={{ height: 30, paddingHorizontal: 10 }}
            onPress={() => {
              if (month === 12) {
                setMonth(1);
                setYear((y) => y + 1);
              } else setMonth((m) => m + 1);
            }}
          />
        </Card>

        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {OT_STATUSES.map((st) => (
            <Button
              key={st}
              title={st}
              variant={statusFilter === st ? 'primary' : 'outline'}
              style={{ height: 30, paddingHorizontal: 12 }}
              onPress={() => setStatusFilter(st)}
            />
          ))}
        </ScrollView>

        <FieldInput value={search} onChangeText={setSearch} placeholder={_t("Search employee, code, reason...")} />

        {isAdmin && selectedIds.length > 0 ? (
          <Card style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.infoBg }}>
            <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: colors.text }}>
              {selectedIds.length} {_t("selected")}
            </Text>
            <Button
              title={_t("Approve All")}
              style={{ height: 32, paddingHorizontal: 10 }}
              onPress={() => handleDecision(selectedIds, 'approve')}
            />
            <Button
              title={_t("Reject All")}
              variant="danger"
              style={{ height: 32, paddingHorizontal: 10 }}
              onPress={() => handleDecision(selectedIds, 'reject')}
            />
          </Card>
        ) : null}

        {filteredRecords.length === 0 ? (
          <Card>
            <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 20 }}>
              {_t("No overtime claims found for")} {MONTH_NAMES[month - 1]} {year}.
            </Text>
          </Card>
        ) : (
          filteredRecords.map((r) => {
            const isSelected = selectedIds.includes(r.id);
            const canSelect = isAdmin && r.status === 'Pending';
            return (
              <Card key={String(r.id)} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                  {canSelect ? (
                    <TouchableOpacity onPress={() => toggleSelect(r.id)} style={{ paddingTop: 2 }}>
                      {isSelected ? <CheckSquare size={18} color={colors.primary} /> : <Square size={18} color={colors.textSubtle} />}
                    </TouchableOpacity>
                  ) : null}
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                      {r.employee_name || `Claim #${r.id}`}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {r.date} • {r.overtime_hours} {_t("hrs ×")} {r.ot_multiplier || 1.5}x • {formatMoney(r.payout_amount, currency)}
                    </Text>
                  </View>
                  <Badge label={r.status} tone={getStatusTone(r.status)} />
                </View>

                {r.reason ? <Text style={{ fontSize: 12, color: colors.textMuted }}>{r.reason}</Text> : null}
                {r.reviewer_notes ? (
                  <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Note:")} {r.reviewer_notes}</Text>
                ) : null}

                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  {isAdmin && r.status === 'Pending' ? (
                    <>
                      <Button
                        title={_t("Approve")}
                        style={{ height: 30, paddingHorizontal: 10 }}
                        onPress={() => handleDecision([r.id], 'approve')}
                      />
                      <Button
                        title={_t("Reject")}
                        variant="danger"
                        style={{ height: 30, paddingHorizontal: 10 }}
                        onPress={() => handleDecision([r.id], 'reject')}
                      />
                    </>
                  ) : null}
                  {isAdmin && r.status !== 'Paid' ? (
                    <Button
                      title={_t("Adjust")}
                      variant="outline"
                      style={{ height: 30, paddingHorizontal: 10 }}
                      icon={<SlidersHorizontal size={12} color={colors.text} />}
                      onPress={() => {
                        setAdjustRecord(r);
                        setAdjustForm({
                          overtime_hours: String(r.overtime_hours || 0),
                          ot_multiplier: String(r.ot_multiplier || 1.5),
                          hourly_rate: String(r.hourly_rate || 0),
                          reviewer_notes: r.reviewer_notes || '',
                        });
                      }}
                    />
                  ) : null}
                  {r.status !== 'Paid' ? (
                    <TouchableOpacity onPress={() => handleDelete(r)} style={{ padding: 6 }}>
                      <Trash2 size={15} color={colors.danger} />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* Claim / Log OT Modal */}
      <KeyboardModal visible={applyOpen} onRequestClose={() => setApplyOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Claim / Log Overtime")}</Text>
              <TouchableOpacity onPress={() => setApplyOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingBottom: 16 }}>
              {isAdmin && employees.length > 0 ? (
                <>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>{_t("EMPLOYEE *")}</Text>
                  <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {employees.map((e) => (
                      <Button
                        key={e.id}
                        title={`${e.first_name} ${e.last_name}`}
                        variant={applyForm.employee_id === String(e.id) ? 'primary' : 'outline'}
                        style={{ height: 30, paddingHorizontal: 10 }}
                        onPress={() => setApplyForm((p) => ({ ...p, employee_id: String(e.id) }))}
                      />
                    ))}
                  </ScrollView>
                </>
              ) : null}

              <FieldInput
                label={_t("Date (YYYY-MM-DD) *")}
                value={applyForm.date}
                onChangeText={(v) => setApplyForm((p) => ({ ...p, date: v }))}
              />
              <FieldInput
                label={_t("Overtime Hours *")}
                value={applyForm.overtime_hours}
                onChangeText={(v) => setApplyForm((p) => ({ ...p, overtime_hours: v }))}
                keyboardType="decimal-pad"
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Clock In (optional)")}
                    value={applyForm.clock_in}
                    onChangeText={(v) => setApplyForm((p) => ({ ...p, clock_in: v }))}
                    placeholder="18:30:00"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Clock Out (optional)")}
                    value={applyForm.clock_out}
                    onChangeText={(v) => setApplyForm((p) => ({ ...p, clock_out: v }))}
                    placeholder="21:00:00"
                  />
                </View>
              </View>
              <FieldInput
                label={_t("Reason / Project Context")}
                value={applyForm.reason}
                onChangeText={(v) => setApplyForm((p) => ({ ...p, reason: v }))}
                multiline
              />
              {isAdmin ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{_t("Auto-Approve Claim")}</Text>
                  <Switch
                    value={applyForm.auto_approve}
                    onValueChange={(v) => setApplyForm((p) => ({ ...p, auto_approve: v }))}
                  />
                </View>
              ) : null}
              <Button title={_t("Submit OT Claim")} loading={saving} onPress={handleClaimSubmit} />
            </ScrollView>
          </Card>
      </KeyboardModal>

      {/* Adjust Hours / Rates Modal */}
      <KeyboardModal visible={Boolean(adjustRecord)} onRequestClose={() => setAdjustRecord(null)} align="center">
          <Card style={{ maxHeight: '90%', gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Adjust Overtime Payout")}</Text>
              <TouchableOpacity onPress={() => setAdjustRecord(null)}>
                <X size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10 }}>
              <FieldInput
                label={_t("Approved OT Hours")}
                value={adjustForm.overtime_hours}
                onChangeText={(v) => setAdjustForm((p) => ({ ...p, overtime_hours: v }))}
                keyboardType="decimal-pad"
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Multiplier (e.g. 1.5x)")}
                    value={adjustForm.ot_multiplier}
                    onChangeText={(v) => setAdjustForm((p) => ({ ...p, ot_multiplier: v }))}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Hourly Rate")}
                    value={adjustForm.hourly_rate}
                    onChangeText={(v) => setAdjustForm((p) => ({ ...p, hourly_rate: v }))}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
              <FieldInput
                label={_t("Reviewer Notes")}
                value={adjustForm.reviewer_notes}
                onChangeText={(v) => setAdjustForm((p) => ({ ...p, reviewer_notes: v }))}
              />
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.success }}>
                {_t("Estimated Payout:")}{' '}
                {formatMoney(
                  (parseFloat(adjustForm.overtime_hours) || 0) *
                    (parseFloat(adjustForm.ot_multiplier) || 1.5) *
                    (parseFloat(adjustForm.hourly_rate) || 0),
                  currency
                )}
              </Text>
              <Button title={_t("Save Adjustment")} loading={saving} onPress={handleAdjustSubmit} />
            </ScrollView>
          </Card>
      </KeyboardModal>

      {/* OT Rules Modal */}
      <KeyboardModal visible={settingsOpen} onRequestClose={() => setSettingsOpen(false)} align="center">
          <Card style={{ maxHeight: '90%', gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Overtime Rules & Multipliers")}</Text>
              <TouchableOpacity onPress={() => setSettingsOpen(false)}>
                <X size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Daily Threshold (hrs)")}
                    value={otSettings.overtime_threshold}
                    onChangeText={(v) => setOtSettings((p) => ({ ...p, overtime_threshold: v }))}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Min Minutes")}
                    value={otSettings.ot_min_minutes}
                    onChangeText={(v) => setOtSettings((p) => ({ ...p, ot_min_minutes: v }))}
                    keyboardType="numeric"
                  />
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Weekday Multiplier")}
                    value={otSettings.ot_standard_multiplier}
                    onChangeText={(v) => setOtSettings((p) => ({ ...p, ot_standard_multiplier: v }))}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Weekend/Holiday")}
                    value={otSettings.ot_weekend_holiday_multiplier}
                    onChangeText={(v) => setOtSettings((p) => ({ ...p, ot_weekend_holiday_multiplier: v }))}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
              <Button title={_t("Save OT Rules")} loading={saving} onPress={handleSaveRules} />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
