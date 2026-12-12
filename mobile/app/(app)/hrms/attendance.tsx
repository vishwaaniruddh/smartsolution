import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {
  Server,
  Activity,
  CheckCircle2,
  Save,
  Calendar,
  Settings,
  Upload,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  Zap,
  ChevronLeft,
  ChevronRight,
  Copy,
  Users,
} from 'lucide-react-native';
import { apiFetch, getDefaultApiBaseUrl } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { useAuth } from '../../../src/context/AuthContext';
import { Card, Badge, Button, FieldInput, KpiCard } from '../../../src/components/ui/Primitives';
import {
  ATTENDANCE_STATUSES,
  MONTH_NAMES,
  getLocalDateString,
  getStatusTone,
} from '../../../src/constants/hrms';
import {
  AttendanceSettingsModal,
  BiometricDeviceModal,
  SimulatePunchModal,
  AttendanceCsvImportModal,
} from '../../../src/components/hrms/AttendanceModals';
import { confirmAction, notify, shareTextOrCopy } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type MainTab = 'roster' | 'calendar' | 'biometric' | 'punches' | 'cloud';

interface RowAttEntry {
  status: string;
  clock_in: string;
  clock_out: string;
  working_hours?: number | null;
  remarks: string;
}

export default function HRMSAttendanceScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const isAdmin = ['Admin', 'Manager', 'Superadmin'].includes(user?.role || '');
  const apiBase = getDefaultApiBaseUrl();

  const [subTab, setSubTab] = useState<MainTab>('roster');
  const [selectedDate, setSelectedDate] = useState(getLocalDateString());
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');

  const [employees, setEmployees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [attMap, setAttMap] = useState<Record<number, RowAttEntry>>({});
  const [myTodayRecord, setMyTodayRecord] = useState<any>(null);

  // Calendar state
  const [calMonth, setCalMonth] = useState(new Date().getMonth() + 1);
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [calEmpId, setCalEmpId] = useState<string>('me');
  const [calRecords, setCalRecords] = useState<any[]>([]);

  // Biometric Hub & Logs
  const [devices, setDevices] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [logs, setLogs] = useState<any[]>([]);
  const [logSearch, setLogSearch] = useState('');
  const [logStatusFilter, setLogStatusFilter] = useState('All');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Modals
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<any>(null);
  const [simulateOpen, setSimulateOpen] = useState(false);

  const loadCalendar = useCallback(async () => {
    try {
      const targetEmp = isAdmin ? (calEmpId === 'me' && employees[0]?.id ? String(employees[0].id) : calEmpId) : 'me';
      const query =
        targetEmp && targetEmp !== 'me'
          ? `/hrms/attendance?employee_id=${targetEmp}&month=${calMonth}&year=${calYear}`
          : `/hrms/attendance?month=${calMonth}&year=${calYear}`;
      const res = await apiFetch(query);
      if (res.success && Array.isArray(res.data)) setCalRecords(res.data);
    } catch {
      // ignore
    }
  }, [isAdmin, calEmpId, employees, calMonth, calYear]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const attRes = await apiFetch(`/hrms/attendance?date=${selectedDate}`).catch(() => ({ success: false }));
      if (attRes?.success && Array.isArray(attRes.data)) {
        const m: Record<number, RowAttEntry> = {};
        attRes.data.forEach((a: any) => {
          m[a.employee_id] = {
            status: a.status,
            clock_in: a.clock_in || '',
            clock_out: a.clock_out || '',
            working_hours: a.working_hours ?? null,
            remarks: a.remarks || '',
          };
        });
        setAttMap(m);
        setMyTodayRecord(attRes.data[0] || null);
      }

      if (isAdmin) {
        const [empRes, depRes, dRes, sRes, lRes] = await Promise.all([
          apiFetch('/hrms/employees?status=Active').catch(() => ({ success: false })),
          apiFetch('/hrms/departments').catch(() => ({ success: false })),
          apiFetch('/hrms/biometric-devices').catch(() => ({ success: false })),
          apiFetch('/hrms/biometric-devices?action=summary').catch(() => ({ success: false })),
          apiFetch('/hrms/biometric-devices?action=punch_logs&limit=50').catch(() => ({ success: false })),
        ]);
        if (empRes?.success && Array.isArray(empRes.data)) {
          setEmployees(empRes.data);
          if (calEmpId === 'me' && empRes.data[0]?.id) {
            setCalEmpId(String(empRes.data[0].id));
          }
        }
        if (depRes?.success && Array.isArray(depRes.data)) setDepartments(depRes.data);
        if (dRes?.success && Array.isArray(dRes.data)) setDevices(dRes.data);
        if (sRes?.success && sRes.data) setSummary(sRes.data);
        if (lRes?.success && Array.isArray(lRes.data)) setLogs(lRes.data);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedDate, isAdmin, calEmpId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!isAdmin || subTab === 'calendar') {
      loadCalendar();
    }
  }, [isAdmin, subTab, loadCalendar]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (deptFilter !== 'All' && String(e.department_id) !== deptFilter) return false;
      if (!q) return true;
      return `${e.first_name || ''} ${e.last_name || ''} ${e.emp_code || ''} ${e.department_name || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [employees, search, deptFilter]);

  const rosterStats = useMemo(() => {
    let present = 0;
    let late = 0;
    let halfDay = 0;
    let absent = 0;
    let onLeave = 0;
    let unmarked = 0;
    filteredEmployees.forEach((e) => {
      const st = attMap[e.id]?.status;
      if (!st) unmarked++;
      else if (st === 'Present') present++;
      else if (st === 'Late') late++;
      else if (st === 'Half-Day') halfDay++;
      else if (st === 'Absent') absent++;
      else if (st === 'On Leave') onLeave++;
    });
    return { total: filteredEmployees.length, present, late, halfDay, absent, onLeave, unmarked };
  }, [filteredEmployees, attMap]);

  const updateRowField = (empId: number, patch: Partial<RowAttEntry>) => {
    setAttMap((prev) => ({
      ...prev,
      [empId]: {
        status: prev[empId]?.status || 'Present',
        clock_in: prev[empId]?.clock_in || '',
        clock_out: prev[empId]?.clock_out || '',
        working_hours: prev[empId]?.working_hours ?? null,
        remarks: prev[empId]?.remarks || '',
        ...patch,
      },
    }));
  };

  const handleMarkAll = (status: 'Present' | 'Absent') => {
    setAttMap((prev) => {
      const next = { ...prev };
      filteredEmployees.forEach((e) => {
        next[e.id] = {
          ...(next[e.id] || { clock_in: '', clock_out: '', remarks: '' }),
          status,
        };
      });
      return next;
    });
  };

  const handleSaveAttendance = async () => {
    // Only save employees that already exist in attMap so unmarked employees are not silently marked Present!
    const entries = employees
      .filter((emp) => Boolean(attMap[emp.id]?.status))
      .map((emp) => ({
        employee_id: emp.id,
        status: attMap[emp.id].status,
        clock_in: attMap[emp.id].clock_in || null,
        clock_out: attMap[emp.id].clock_out || null,
        working_hours: attMap[emp.id].working_hours ?? null,
        remarks: attMap[emp.id].remarks || '',
      }));

    if (entries.length === 0) {
      notify(_t("Nothing to Save"), _t("Mark at least one employee before saving."));
      return;
    }

    setSaving(true);
    try {
      const res = await apiFetch('/hrms/attendance', {
        method: 'POST',
        body: JSON.stringify({ entries, date: selectedDate }),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Attendance saved.');
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Could not save attendance.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEssPunch = async (kind: 'in' | 'out') => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`;
    const today = getLocalDateString(now);
    const payload =
      kind === 'in'
        ? {
            date: today,
            status: 'Present',
            clock_in: timeStr,
            remarks: 'Mobile self-service clock-in',
          }
        : {
            date: today,
            status: myTodayRecord?.status || 'Present',
            clock_in: myTodayRecord?.clock_in || timeStr,
            clock_out: timeStr,
            remarks: 'Mobile self-service clock-out',
          };
    setSaving(true);
    try {
      const res = await apiFetch('/hrms/attendance', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.success) {
        notify(_t("Punched"), kind === 'in' ? `${_t("Clocked in at")} ${timeStr}` : `${_t("Clocked out at")} ${timeStr}`);
        await loadData();
        await loadCalendar();
      } else {
        notify(_t("Error"), res.error || 'Could not record punch.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTestPing = async (device: any) => {
    const res = await apiFetch('/hrms/biometric-devices?action=test_ping', {
      method: 'POST',
      body: JSON.stringify({ device_id: device.id }),
    });
    notify(res.success ? 'Online' : 'Offline', res.message || res.error || 'Checked');
    loadData();
  };

  const handleSyncNow = async (device: any) => {
    const res = await apiFetch('/hrms/biometric-devices?action=sync_now', {
      method: 'POST',
      body: JSON.stringify({ device_id: device.id }),
    });
    notify(res.success ? 'Synced' : 'Error', res.message || res.error || 'Sync attempted.');
    loadData();
  };

  const handleDeleteDevice = async (device: any) => {
    const ok = await confirmAction(_t("Deactivate Terminal"), `Deactivate "${device.device_name}"?`, 'Deactivate', true);
    if (!ok) return;
    const res = await apiFetch(`/hrms/biometric-devices?id=${device.id}`, { method: 'DELETE' });
    if (res.success) {
      notify(_t("Removed"), res.message || 'Device deactivated.');
      loadData();
    } else {
      notify(_t("Error"), res.error || 'Failed.');
    }
  };

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((l) => {
      if (logStatusFilter !== 'All' && l.sync_status !== logStatusFilter) return false;
      if (!q) return true;
      return `${l.employee_name || ''} ${l.emp_code || ''} ${l.biometric_user_id || ''} ${l.device_name || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [logs, logSearch, logStatusFilter]);

  const enrollPct =
    summary.total_employees > 0
      ? Math.round(((summary.enrolled_employees || 0) / summary.total_employees) * 100)
      : 0;
  const monthPresentCount = calRecords.filter((r) => ['Present', 'Late', 'Half-Day'].includes(r.status)).length;
  const monthLeaveCount = calRecords.filter((r) => r.status === 'On Leave').length;
  const monthHours = calRecords.reduce((sum, r) => sum + (Number(r.working_hours) || 0), 0);
  const averageHours = calRecords.length ? (monthHours / calRecords.length).toFixed(1) : '0.0';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Sub-navigation Tabs */}
      <View style={{ backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: 10, gap: 6 }}>
          <Button
            title={isAdmin ? _t("Daily Roster") : _t("My Attendance")}
            variant={subTab === 'roster' ? 'primary' : 'outline'}
            style={{ height: 32, paddingHorizontal: 12 }}
            onPress={() => setSubTab('roster')}
          />
          <Button
            title={isAdmin ? _t("Timesheet Calendar") : _t("History")}
            variant={subTab === 'calendar' ? 'primary' : 'outline'}
            style={{ height: 32, paddingHorizontal: 12 }}
            onPress={() => setSubTab('calendar')}
          />
          {isAdmin ? (
            <>
              <Button
                title={_t("Biometric Hub")}
                variant={subTab === 'biometric' ? 'primary' : 'outline'}
                style={{ height: 32, paddingHorizontal: 12 }}
                onPress={() => setSubTab('biometric')}
              />
              <Button
                title={_t("Punch Stream")}
                variant={subTab === 'punches' ? 'primary' : 'outline'}
                style={{ height: 32, paddingHorizontal: 12 }}
                onPress={() => setSubTab('punches')}
              />
              <Button
                title={_t("ADMS Cloud Setup")}
                variant={subTab === 'cloud' ? 'primary' : 'outline'}
                style={{ height: 32, paddingHorizontal: 12 }}
                onPress={() => setSubTab('cloud')}
              />
            </>
          ) : null}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
      >
        {/* DAILY ROSTER */}
        {subTab === 'roster' ? (
          isAdmin ? (
            <>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                <Button
                  title={_t("Settings")}
                  variant="outline"
                  style={{ height: 34, paddingHorizontal: 10 }}
                  icon={<Settings size={13} color={colors.text} />}
                  onPress={() => setSettingsOpen(true)}
                />
                <Button
                  title={_t("CSV Import")}
                  variant="outline"
                  style={{ height: 34, paddingHorizontal: 10 }}
                  icon={<Upload size={13} color={colors.text} />}
                  onPress={() => setImportOpen(true)}
                />
                <Button
                  title={_t("Save All")}
                  style={{ flex: 1, height: 34 }}
                  loading={saving}
                  icon={<Save size={13} color={colors.primaryText} />}
                  onPress={handleSaveAttendance}
                />
              </View>

              <FieldInput
                label={_t("Roster Date (YYYY-MM-DD)")}
                value={selectedDate}
                onChangeText={setSelectedDate}
                placeholder="2026-12-08"
              />

              {/* 7 Summary Pills */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                <Badge label={`Total ${rosterStats.total}`} tone="neutral" />
                <Badge label={`Present ${rosterStats.present}`} tone="success" />
                <Badge label={`Late ${rosterStats.late}`} tone="warning" />
                <Badge label={`Half-Day ${rosterStats.halfDay}`} tone="warning" />
                <Badge label={`Leave ${rosterStats.onLeave}`} tone="info" />
                <Badge label={`Absent ${rosterStats.absent}`} tone="danger" />
                <Badge label={`Unmarked ${rosterStats.unmarked}`} tone="neutral" />
              </ScrollView>

              <FieldInput value={search} onChangeText={setSearch} placeholder={_t("Search employee name or code...")} />

              {departments.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  <Button
                    title={_t("All Depts")}
                    variant={deptFilter === 'All' ? 'primary' : 'outline'}
                    style={{ height: 28, paddingHorizontal: 10 }}
                    onPress={() => setDeptFilter('All')}
                  />
                  {departments.map((d) => (
                    <Button
                      key={d.id}
                      title={d.name}
                      variant={deptFilter === String(d.id) ? 'primary' : 'outline'}
                      style={{ height: 28, paddingHorizontal: 10 }}
                      onPress={() => setDeptFilter(String(d.id))}
                    />
                  ))}
                </ScrollView>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button
                  title={_t("Mark All Present")}
                  variant="outline"
                  style={{ flex: 1, height: 34 }}
                  onPress={() => handleMarkAll('Present')}
                />
                <Button
                  title={_t("Mark All Absent")}
                  variant="outline"
                  style={{ flex: 1, height: 34 }}
                  onPress={() => handleMarkAll('Absent')}
                />
              </View>

              {filteredEmployees.map((emp) => {
                const entry = attMap[emp.id] || { status: '', clock_in: '', clock_out: '', remarks: '' };
                const st = entry.status || 'Not Marked';
                return (
                  <Card key={String(emp.id)} style={{ gap: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                          {emp.first_name} {emp.last_name}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>
                          {emp.emp_code} • {emp.department_name || 'General'}
                        </Text>
                      </View>
                      <Badge label={st} tone={getStatusTone(st)} />
                    </View>

                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 5 }}>
                      {ATTENDANCE_STATUSES.map((opt) => (
                        <Button
                          key={opt}
                          title={opt}
                          variant={st === opt ? 'primary' : 'outline'}
                          style={{ height: 28, paddingHorizontal: 8 }}
                          onPress={() => updateRowField(emp.id, { status: opt })}
                        />
                      ))}
                    </ScrollView>

                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <View style={{ flex: 1 }}>
                        <FieldInput
                          placeholder={_t("In 09:30")}
                          value={entry.clock_in}
                          onChangeText={(v) => updateRowField(emp.id, { clock_in: v })}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <FieldInput
                          placeholder={_t("Out 18:30")}
                          value={entry.clock_out}
                          onChangeText={(v) => updateRowField(emp.id, { clock_out: v })}
                        />
                      </View>
                      <View style={{ flex: 1.3 }}>
                        <FieldInput
                          placeholder={_t("Remarks")}
                          value={entry.remarks}
                          onChangeText={(v) => updateRowField(emp.id, { remarks: v })}
                        />
                      </View>
                    </View>
                  </Card>
                );
              })}
            </>
          ) : (
            <>
              <View style={{ gap: 3 }}>
                <Text style={{ fontSize: 22, fontWeight: '800', letterSpacing: -0.4, color: colors.text }}>{_t("My attendance")}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Your time and shift details, all together.")}</Text>
              </View>

              <Card accentColor={colors.accent} style={{ gap: 12, padding: 16 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', color: colors.textSubtle }}>{_t("Today's shift")}</Text>
                    <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 3 }}>{_t("You're doing great")}</Text>
                  </View>
                  <Badge label={myTodayRecord?.status || 'Not Marked'} tone={getStatusTone(myTodayRecord?.status)} />
                </View>
                <View style={{ flexDirection: 'row', gap: 9 }}>
                  <View style={{ flex: 1, padding: 11, borderRadius: 12, backgroundColor: colors.cardMuted }}>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>{_t("Clock in")}</Text>
                    <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 3 }}>{myTodayRecord?.clock_in || '—'}</Text>
                  </View>
                  <View style={{ flex: 1, padding: 11, borderRadius: 12, backgroundColor: colors.cardMuted }}>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>{_t("Clock out")}</Text>
                    <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 3 }}>{myTodayRecord?.clock_out || '—'}</Text>
                  </View>
                </View>
                {myTodayRecord?.remarks ? <Text style={{ fontSize: 12, color: colors.textSubtle }}>{myTodayRecord.remarks}</Text> : null}
                {!myTodayRecord?.clock_in ? (
                  <Button title={_t("Clock in now")} loading={saving} onPress={() => handleEssPunch('in')} />
                ) : !myTodayRecord?.clock_out ? (
                  <Button title={_t("Clock out now")} loading={saving} onPress={() => handleEssPunch('out')} />
                ) : (
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>{_t("Your shift is complete for today.")}</Text>
                )}
              </Card>

              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{MONTH_NAMES[calMonth - 1]} {_t("summary")}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[
                    { label: 'Days worked', value: monthPresentCount, tone: colors.success },
                    { label: 'On leave', value: monthLeaveCount, tone: colors.accent },
                    { label: 'Avg. hours', value: averageHours, tone: colors.warning },
                  ].map((item) => (
                    <Card key={item.label} style={{ flex: 1, padding: 11, gap: 3 }}>
                      <Text style={{ fontSize: 10, color: colors.textMuted }}>{_t(item.label)}</Text>
                      <Text style={{ fontSize: 18, fontWeight: '800', color: item.tone }}>{item.value}</Text>
                    </Card>
                  ))}
                </View>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{_t("Recent days")}</Text>
                <TouchableOpacity onPress={() => setSubTab('calendar')}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>{_t("See month")}</Text>
                </TouchableOpacity>
              </View>
              {calRecords.length === 0 ? (
                <Card><Text style={{ textAlign: 'center', fontSize: 12, color: colors.textMuted, paddingVertical: 14 }}>{_t("Your attendance history will appear here.")}</Text></Card>
              ) : calRecords.slice(0, 5).map((rec, i) => (
                <Card key={String(rec.id || rec.date || i)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{rec.date}</Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{rec.clock_in || '—'} – {rec.clock_out || '—'}{rec.working_hours ? ` · ${rec.working_hours}h` : ''}</Text>
                  </View>
                  <Badge label={rec.status || 'Recorded'} tone={getStatusTone(rec.status)} />
                </Card>
              ))}
            </>
          )
        ) : null}

        {/* TIMESHEET CALENDAR */}
        {subTab === 'calendar' ? (
          <>
            {isAdmin && employees.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {employees.slice(0, 30).map((e) => (
                  <Button
                    key={e.id}
                    title={`${e.first_name} ${e.last_name}`}
                    variant={calEmpId === String(e.id) ? 'primary' : 'outline'}
                    style={{ height: 30, paddingHorizontal: 10 }}
                    onPress={() => setCalEmpId(String(e.id))}
                  />
                ))}
              </ScrollView>
            ) : null}

            <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10 }}>
              <Button
                title=""
                variant="outline"
                style={{ width: 38, height: 32, paddingHorizontal: 0 }}
                icon={<ChevronLeft size={16} color={colors.text} />}
                onPress={() => {
                  if (calMonth === 1) {
                    setCalMonth(12);
                    setCalYear((y) => y - 1);
                  } else setCalMonth((m) => m - 1);
                }}
              />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Calendar size={15} color={colors.accent} />
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                  {MONTH_NAMES[calMonth - 1]} {calYear}
                </Text>
              </View>
              <Button
                title=""
                variant="outline"
                style={{ width: 38, height: 32, paddingHorizontal: 0 }}
                icon={<ChevronRight size={16} color={colors.text} />}
                onPress={() => {
                  if (calMonth === 12) {
                    setCalMonth(1);
                    setCalYear((y) => y + 1);
                  } else setCalMonth((m) => m + 1);
                }}
              />
            </Card>

            {calRecords.length === 0 ? (
              <Card>
                <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 18 }}>
                  {_t("No attendance entries recorded for")} {MONTH_NAMES[calMonth - 1]} {calYear}.
                </Text>
              </Card>
            ) : (
              calRecords.map((rec, i) => (
                <Card key={String(rec.id || i)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{rec.date}</Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {_t("In:")} {rec.clock_in || '—'} {_t("• Out:")} {rec.clock_out || '—'}{' '}
                      {rec.working_hours ? `(${rec.working_hours}h)` : ''}
                    </Text>
                  </View>
                  <Badge label={rec.status} tone={getStatusTone(rec.status)} />
                </Card>
              ))
            )}
          </>
        ) : null}

        {/* BIOMETRIC HUB */}
        {subTab === 'biometric' && isAdmin ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title={_t("Add Terminal")}
                style={{ flex: 1, height: 36 }}
                icon={<Plus size={14} color={colors.primaryText} />}
                onPress={() => {
                  setEditingDevice(null);
                  setDeviceModalOpen(true);
                }}
              />
              <Button
                title={_t("Simulate Punch")}
                variant="outline"
                style={{ flex: 1, height: 36 }}
                icon={<Zap size={14} color={colors.warning} />}
                onPress={() => setSimulateOpen(true)}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard label={_t("Terminals")} value={summary.total_devices || devices.length} icon={<Server size={15} color={colors.accent} />} />
              <KpiCard label={_t("Online")} value={summary.online_devices || 0} icon={<CheckCircle2 size={15} color={colors.success} />} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("Today Punches")}
                value={summary.today_punches || 0}
                subtitle={`${summary.unmatched_punches || 0} unmatched`}
                icon={<Activity size={15} color={colors.info} />}
              />
              <KpiCard
                label={_t("Enrollment")}
                value={`${enrollPct}%`}
                subtitle={`${summary.enrolled_employees || 0}/${summary.total_employees || 0} staff`}
                icon={<Users size={15} color={colors.primary} />}
              />
            </View>

            {devices.map((dev) => (
              <Card key={String(dev.id)} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>{dev.device_name}</Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {_t("SN:")} {dev.serial_number} • {dev.brand} {dev.model_name}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                      {dev.location || 'HQ'} • {dev.device_ip || 'ADMS Cloud'}:{dev.device_port || 4370}
                    </Text>
                  </View>
                  <Badge label={dev.status || 'Online'} tone={getStatusTone(dev.status)} />
                </View>

                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  <Button
                    title={_t("Ping")}
                    variant="outline"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    onPress={() => handleTestPing(dev)}
                  />
                  <Button
                    title={_t("Sync Now")}
                    variant="outline"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    icon={<RefreshCw size={12} color={colors.accent} />}
                    onPress={() => handleSyncNow(dev)}
                  />
                  <Button
                    title={_t("Edit")}
                    variant="outline"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    icon={<Edit2 size={12} color={colors.text} />}
                    onPress={() => {
                      setEditingDevice(dev);
                      setDeviceModalOpen(true);
                    }}
                  />
                  <Button
                    title={_t("Remove")}
                    variant="danger"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    icon={<Trash2 size={12} color="#ffffff" />}
                    onPress={() => handleDeleteDevice(dev)}
                  />
                </View>
              </Card>
            ))}
          </>
        ) : null}

        {/* PUNCH STREAM */}
        {subTab === 'punches' && isAdmin ? (
          <>
            <FieldInput value={logSearch} onChangeText={setLogSearch} placeholder={_t("Search badge ID, staff, terminal...")} />
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {['All', 'Synced', 'Unmatched'].map((st) => (
                <Button
                  key={st}
                  title={st}
                  variant={logStatusFilter === st ? 'primary' : 'outline'}
                  style={{ height: 30, paddingHorizontal: 12 }}
                  onPress={() => setLogStatusFilter(st)}
                />
              ))}
            </View>
            {filteredLogs.length === 0 ? (
              <Card>
                <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 20 }}>
                  {_t("No punch telemetry logs match filters.")}
                </Text>
              </Card>
            ) : (
              filteredLogs.map((log, i) => (
                <Card key={String(log.id || i)} style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                      {log.employee_name || `Unregistered Badge ${log.biometric_user_id}`}
                    </Text>
                    <Badge label={log.sync_status || 'Synced'} tone={getStatusTone(log.sync_status)} />
                  </View>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>
                    {log.punch_time} • {log.verify_type || 'Fingerprint'} ({log.punch_state || 'Auto'})
                  </Text>
                  <Text style={{ fontSize: 10, color: colors.textSubtle }}>
                    {_t("Device:")} {log.device_name || log.device_serial || 'Terminal'} {log.emp_code ? `• ${log.emp_code}` : ''}
                  </Text>
                </Card>
              ))
            )}
          </>
        ) : null}

        {/* ADMS CLOUD SETUP GUIDE */}
        {subTab === 'cloud' && isAdmin ? (
          <Card style={{ gap: 10 }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{_t("ADMS Cloud Push Integration Guide")}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, lineHeight: 18 }}>
              Point your ZKTeco / eSSL / Hikvision ADMS Cloud server URL to your live webhook endpoint below, then enroll each staff member&apos;s Biometric ID to match their Employee Code (`EMP001`).
            </Text>
            <Card style={{ backgroundColor: colors.cardMuted, gap: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text }}>{_t("Push Endpoint URL")}</Text>
              <Text style={{ fontSize: 11, color: colors.textMuted }}>{`${apiBase}/hrms/biometric-webhook`}</Text>
              <Button
                title={_t("Copy Push URL")}
                variant="outline"
                style={{ height: 32 }}
                icon={<Copy size={13} color={colors.text} />}
                onPress={() => shareTextOrCopy('ADMS Endpoint', `${apiBase}/hrms/biometric-webhook`)}
              />
            </Card>
          </Card>
        ) : null}
      </ScrollView>

      {/* Modals */}
      <AttendanceSettingsModal visible={settingsOpen} onClose={() => setSettingsOpen(false)} onSaved={() => { setSettingsOpen(false); loadData(); }} />
      <BiometricDeviceModal visible={deviceModalOpen} device={editingDevice} onClose={() => setDeviceModalOpen(false)} onSaved={() => { setDeviceModalOpen(false); loadData(); }} />
      <SimulatePunchModal visible={simulateOpen} devices={devices} employees={employees} onClose={() => setSimulateOpen(false)} onSimulated={() => { setSimulateOpen(false); loadData(); }} />
      <AttendanceCsvImportModal visible={importOpen} defaultDate={selectedDate} onClose={() => setImportOpen(false)} onImported={() => { setImportOpen(false); loadData(); }} />
    </View>
  );
}
