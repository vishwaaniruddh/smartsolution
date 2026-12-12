import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { Plus, Trash2, Edit2, X, Calendar, Check } from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { useAuth } from '../../../src/context/AuthContext';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../../../src/components/ui/Primitives';
import { LEAVE_STATUSES, getLocalDateString, getStatusTone } from '../../../src/constants/hrms';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

function countLeaveDays(fromDate: string, toDate: string): number | null {
  const from = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fromDate.trim());
  const to = /^(\d{4})-(\d{2})-(\d{2})$/.exec(toDate.trim());
  if (!from || !to) return null;
  const start = Date.UTC(Number(from[1]), Number(from[2]) - 1, Number(from[3]));
  const end = Date.UTC(Number(to[1]), Number(to[2]) - 1, Number(to[3]));
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (startDate.getUTCMonth() !== Number(from[2]) - 1 || endDate.getUTCMonth() !== Number(to[2]) - 1 || end < start) return null;
  return Math.floor((end - start) / 86400000) + 1;
}

export default function HRMSLeavesScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const isAdmin = ['Admin', 'Manager', 'Superadmin'].includes(user?.role || '');

  const [tab, setTab] = useState<'requests' | 'policies'>('requests');
  const [leaves, setLeaves] = useState<any[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);
  const [balances, setBalances] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [search, setSearch] = useState('');

  // Apply Leave Modal
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyForm, setApplyForm] = useState({
    employee_id: '',
    leave_type_id: '',
    from_date: getLocalDateString(),
    to_date: getLocalDateString(),
    reason: '',
  });
  const [saving, setSaving] = useState(false);

  // Policy Modal (Admin)
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<any>(null);
  const [policyForm, setPolicyForm] = useState({ name: '', default_days: '12' });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, tRes, bRes, eRes] = await Promise.all([
        apiFetch('/hrms/leaves').catch(() => ({ success: false })),
        apiFetch('/hrms/leaves?action=types').catch(() => ({ success: false })),
        apiFetch('/hrms/leaves?action=balances').catch(() => ({ success: false })),
        isAdmin ? apiFetch('/hrms/employees?status=Active').catch(() => ({ success: false })) : Promise.resolve({ success: false }),
      ]);
      if (lRes?.success && Array.isArray(lRes.data)) setLeaves(lRes.data);
      if (tRes?.success && Array.isArray(tRes.data)) setLeaveTypes(tRes.data);
      if (bRes?.success && Array.isArray(bRes.data)) setBalances(bRes.data);
      if ((eRes as any)?.success && Array.isArray((eRes as any).data)) setEmployees((eRes as any).data);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const counts = useMemo(() => {
    return {
      All: leaves.length,
      Pending: leaves.filter((l) => l.status === 'Pending').length,
      Approved: leaves.filter((l) => l.status === 'Approved').length,
      Rejected: leaves.filter((l) => l.status === 'Rejected').length,
    };
  }, [leaves]);

  const filteredLeaves = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leaves.filter((l) => {
      if (statusFilter !== 'All' && l.status !== statusFilter) return false;
      if (typeFilter !== 'All' && String(l.leave_type_id) !== typeFilter) return false;
      if (!q) return true;
      return `${l.employee_name || ''} ${l.emp_code || ''} ${l.leave_type_name || ''} ${l.reason || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [leaves, statusFilter, typeFilter, search]);

  const handleDecision = async (id: number, status: 'Approved' | 'Rejected') => {
    const res = await apiFetch('/hrms/leaves', {
      method: 'PUT',
      body: JSON.stringify({ id, status, approved_by: user?.id || null }),
    });
    if (res.success) {
      notify(_t("Updated"), `Leave request ${status.toLowerCase()}.`);
      loadAll();
    } else {
      notify(_t("Error"), res.error || 'Could not update leave.');
    }
  };

  const handleCancelLeave = async (lv: any) => {
    const ok = await confirmAction(_t("Cancel Leave"), _t("Cancel this pending leave request?"), 'Cancel Request', true);
    if (!ok) return;
    const res = await apiFetch(`/hrms/leaves?id=${lv.id}`, { method: 'DELETE' });
    if (res.success) {
      notify(_t("Cancelled"), _t("Leave request withdrawn."));
      loadAll();
    } else {
      notify(_t("Error"), res.error || 'Could not cancel request.');
    }
  };

  const openApplyModal = () => {
    setApplyForm({
      employee_id: isAdmin ? (employees[0]?.id ? String(employees[0].id) : '') : 'me',
      leave_type_id: leaveTypes[0]?.id ? String(leaveTypes[0].id) : '',
      from_date: getLocalDateString(),
      to_date: getLocalDateString(),
      reason: '',
    });
    setApplyOpen(true);
  };

  const handleApplyLeave = async () => {
    if (!applyForm.leave_type_id) {
      notify(_t("Validation"), _t("Please select a leave type."));
      return;
    }
    if (!applyForm.from_date || !applyForm.to_date) {
      notify(_t("Validation"), _t("From Date and To Date are required."));
      return;
    }
    if (countLeaveDays(applyForm.from_date, applyForm.to_date) === null) {
      notify(_t("Check your dates"), _t("Enter dates as YYYY-MM-DD and make sure the end date is not before the start date."));
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/hrms/leaves', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: isAdmin && applyForm.employee_id ? Number(applyForm.employee_id) : 'me',
          leave_type_id: Number(applyForm.leave_type_id),
          from_date: applyForm.from_date.trim(),
          to_date: applyForm.to_date.trim(),
          reason: applyForm.reason.trim(),
        }),
      });
      if (res.success) {
        notify(_t("Submitted"), res.message || 'Leave request submitted.');
        setApplyOpen(false);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Could not apply for leave.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSavePolicy = async () => {
    if (!policyForm.name.trim()) {
      notify(_t("Validation"), _t("Policy name is required."));
      return;
    }
    setSaving(true);
    try {
      const isEdit = Boolean(editingPolicy?.id);
      const res = await apiFetch('/hrms/leaves?action=types', {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify({
          ...(isEdit ? { id: editingPolicy.id } : {}),
          name: policyForm.name.trim(),
          default_days: Number(policyForm.default_days || 12),
        }),
      });
      if (res.success) {
        notify(_t("Saved"), _t("Leave policy updated."));
        setPolicyModalOpen(false);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Failed to save policy.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePolicy = async (lt: any) => {
    const ok = await confirmAction(_t("Delete Policy"), `Delete leave policy "${lt.name}"?`, 'Delete', true);
    if (!ok) return;
    const res = await apiFetch(`/hrms/leaves?action=types&id=${lt.id}`, { method: 'DELETE' });
    if (res.success) {
      notify(_t("Deleted"), _t("Leave policy deleted."));
      loadAll();
    } else {
      notify(_t("Error"), res.error || 'Could not delete policy.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAll} />}
      >
        {/* Header Row */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>{isAdmin ? _t("Leave Management") : _t("My leave")}</Text>
            {!isAdmin ? <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Check your balance and manage time off.")}</Text> : null}
          </View>
          {tab === 'requests' ? (
            <Button
              title={_t("Apply Leave")}
              style={{ height: 36, paddingHorizontal: 12 }}
              icon={<Plus size={14} color={colors.primaryText} />}
              onPress={openApplyModal}
            />
          ) : (
            <Button
              title={_t("Add Policy")}
              style={{ height: 36, paddingHorizontal: 12 }}
              icon={<Plus size={14} color={colors.primaryText} />}
              onPress={() => {
                setEditingPolicy(null);
                setPolicyForm({ name: '', default_days: '12' });
                setPolicyModalOpen(true);
              }}
            />
          )}
        </View>

        {/* Admin Sub-tabs */}
        {isAdmin ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              title={`Leave Requests (${leaves.length})`}
              variant={tab === 'requests' ? 'primary' : 'outline'}
              style={{ flex: 1, height: 34 }}
              onPress={() => setTab('requests')}
            />
            <Button
              title={`Leave Policies (${leaveTypes.length})`}
              variant={tab === 'policies' ? 'primary' : 'outline'}
              style={{ flex: 1, height: 34 }}
              onPress={() => setTab('policies')}
            />
          </View>
        ) : null}

        {/* Leave Balances Strip (ESS always sees own; Admin sees summary) */}
        {balances.length > 0 && !isAdmin ? (
          <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {balances.map((b, i) => (
              <Card key={String(b.id || i)} style={{ padding: 10, minWidth: 120, gap: 2 }}>
                <Text style={{ fontSize: 11, color: colors.textMuted }} numberOfLines={1}>
                  {b.leave_type_name}
                </Text>
                <Text style={{ fontSize: 16, fontWeight: '800', color: colors.accent }}>
                  {b.remaining ?? 0} <Text style={{ fontSize: 11, color: colors.textSubtle }}>/ {b.allocated || 0}d</Text>
                </Text>
              </Card>
            ))}
          </ScrollView>
        ) : !isAdmin ? (
          <Card style={{ gap: 4 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Your leave balance")}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Balances will appear here when your leave policy is set up.")}</Text>
          </Card>
        ) : null}

        {tab === 'requests' ? (
          <>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {LEAVE_STATUSES.map((st) => (
                <Button
                  key={st}
                  title={`${st} (${counts[st as keyof typeof counts] ?? 0})`}
                  variant={statusFilter === st ? 'primary' : 'outline'}
                  style={{ height: 30, paddingHorizontal: 10 }}
                  onPress={() => setStatusFilter(st)}
                />
              ))}
            </ScrollView>

            {isAdmin && leaveTypes.length > 0 ? (
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                <Button
                  title={_t("All Types")}
                  variant={typeFilter === 'All' ? 'primary' : 'outline'}
                  style={{ height: 28, paddingHorizontal: 10 }}
                  onPress={() => setTypeFilter('All')}
                />
                {leaveTypes.map((lt) => (
                  <Button
                    key={lt.id}
                    title={lt.name}
                    variant={typeFilter === String(lt.id) ? 'primary' : 'outline'}
                    style={{ height: 28, paddingHorizontal: 10 }}
                    onPress={() => setTypeFilter(String(lt.id))}
                  />
                ))}
              </ScrollView>
            ) : null}

            {isAdmin ? <FieldInput value={search} onChangeText={setSearch} placeholder={_t("Search employee, code, reason...")} /> : null}

            {filteredLeaves.length === 0 ? (
              <Card>
                <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 22 }}>
                  {_t("No leave requests match filters.")}
                </Text>
              </Card>
            ) : (
              filteredLeaves.map((lv) => (
                <Card key={String(lv.id)} style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                        {isAdmin ? (lv.employee_name || _t("Leave Request")) : (lv.leave_type_name || _t("Leave request"))}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {isAdmin ? `${lv.leave_type_name || _t("Leave")} • ` : ''}{lv.from_date} → {lv.to_date} ({lv.days || 1} {_t("days")})
                      </Text>
                      {isAdmin && lv.department_name ? (
                        <Text style={{ fontSize: 10, color: colors.textSubtle }}>
                          {lv.emp_code} • {lv.department_name}
                        </Text>
                      ) : null}
                    </View>
                    <Badge label={lv.status} tone={getStatusTone(lv.status)} />
                  </View>

                  {lv.reason ? <Text style={{ fontSize: 12, color: colors.textMuted }}>{lv.reason}</Text> : null}

                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                    {isAdmin && lv.status === 'Pending' ? (
                      <>
                        <Button
                          title={_t("Approve")}
                          style={{ flex: 1, height: 34 }}
                          icon={<Check size={13} color={colors.primaryText} />}
                          onPress={() => handleDecision(lv.id, 'Approved')}
                        />
                        <Button
                          title={_t("Reject")}
                          variant="danger"
                          style={{ flex: 1, height: 34 }}
                          onPress={() => handleDecision(lv.id, 'Rejected')}
                        />
                      </>
                    ) : null}
                    {lv.status === 'Pending' ? (
                      <TouchableOpacity onPress={() => handleCancelLeave(lv)} style={{ padding: 6 }}>
                        <Trash2 size={16} color={colors.danger} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </Card>
              ))
            )}
          </>
        ) : (
          /* LEAVE POLICIES TAB (ADMIN) */
          leaveTypes.map((lt) => (
            <Card key={String(lt.id)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{lt.name}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{lt.default_days} {_t("days / year default")}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => {
                    setEditingPolicy(lt);
                    setPolicyForm({ name: lt.name || '', default_days: String(lt.default_days ?? 12) });
                    setPolicyModalOpen(true);
                  }}
                  style={{ padding: 6 }}
                >
                  <Edit2 size={15} color={colors.accent} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDeletePolicy(lt)} style={{ padding: 6 }}>
                  <Trash2 size={15} color={colors.danger} />
                </TouchableOpacity>
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      {/* Apply Leave Modal */}
      <KeyboardModal visible={applyOpen} onRequestClose={() => setApplyOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentBg }}>
                  <Calendar size={17} color={colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>{_t("Request time off")}</Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>{_t("Choose dates and add a short note.")}</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setApplyOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingBottom: 16 }}>
              {isAdmin && employees.length > 0 ? (
                <>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>{_t("EMPLOYEE")}</Text>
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

              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>{_t("Leave type")}</Text>
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {leaveTypes.map((lt) => (
                  <Button
                    key={lt.id}
                    title={lt.name}
                    variant={applyForm.leave_type_id === String(lt.id) ? 'primary' : 'outline'}
                    style={{ height: 32, paddingHorizontal: 12 }}
                    onPress={() => setApplyForm((p) => ({ ...p, leave_type_id: String(lt.id) }))}
                  />
                ))}
              </ScrollView>

              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>{_t("Dates")}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Start date")}
                    value={applyForm.from_date}
                    onChangeText={(v) => setApplyForm((p) => ({ ...p, from_date: v }))}
                    placeholder="YYYY-MM-DD"
                    keyboardType="numbers-and-punctuation"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("End date")}
                    value={applyForm.to_date}
                    onChangeText={(v) => setApplyForm((p) => ({ ...p, to_date: v }))}
                    placeholder="YYYY-MM-DD"
                    keyboardType="numbers-and-punctuation"
                  />
                </View>
              </View>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>
                  {countLeaveDays(applyForm.from_date, applyForm.to_date)
                    ? `${countLeaveDays(applyForm.from_date, applyForm.to_date)} ${_t("calendar days requested")}`
                    : _t("Use YYYY-MM-DD, for example 2026-12-18.")}
                </Text>
              </View>

              <FieldInput
                label={_t("Reason (optional)")}
                value={applyForm.reason}
                onChangeText={(v) => setApplyForm((p) => ({ ...p, reason: v }))}
                multiline
                placeholder={_t("Add context for your manager")}
              />

              <Button title={_t("Submit Leave Request")} loading={saving} onPress={handleApplyLeave} />
            </ScrollView>
          </Card>
      </KeyboardModal>

      {/* Policy Modal */}
      <KeyboardModal visible={policyModalOpen} onRequestClose={() => setPolicyModalOpen(false)} align="center">
          <Card style={{ maxHeight: '88%', gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                {editingPolicy ? _t("Edit Leave Policy") : _t("Add Leave Policy")}
              </Text>
              <TouchableOpacity onPress={() => setPolicyModalOpen(false)}>
                <X size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <FieldInput
                label={_t("Leave Type Name *")}
                value={policyForm.name}
                onChangeText={(v) => setPolicyForm((p) => ({ ...p, name: v }))}
                placeholder={_t("e.g. Bereavement Leave")}
              />
              <FieldInput
                label={_t("Annual Default Allowance (Days)")}
                value={policyForm.default_days}
                onChangeText={(v) => setPolicyForm((p) => ({ ...p, default_days: v }))}
                keyboardType="numeric"
              />
              <Button title={_t("Save Policy")} loading={saving} onPress={handleSavePolicy} />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
