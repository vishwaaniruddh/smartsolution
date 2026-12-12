import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import Svg, { Path, Circle, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  Users,
  CheckCircle2,
  Clock,
  Calendar,
  Timer,
  Wallet,
  Download,
  RefreshCw,
  Briefcase,
  Cake,
  UserPlus,
  Building2,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, KpiCard, SegmentedControl } from '../../../src/components/ui/Primitives';
import {
  formatMoney,
  getLocalDateString,
  getStatusTone,
} from '../../../src/constants/hrms';
import { exportCsvContent, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type ChartMode = 'attendance' | 'overtime' | 'payroll';

export default function HRMSDashboardScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';
  const isAdmin = ['Admin', 'Manager', 'Superadmin'].includes(user?.role || '');

  const [dash, setDash] = useState<any>(null);
  const [chartMode, setChartMode] = useState<ChartMode>('attendance');
  const [loading, setLoading] = useState(true);
  const [essPunching, setEssPunching] = useState(false);

  const loadHRMS = useCallback(async () => {
    setLoading(true);
    try {
      const today = getLocalDateString();
      const url = isAdmin ? `/hrms/dashboard?date=${today}` : `/hrms/dashboard?date=${today}&ess=1`;
      const dRes = await apiFetch(url);
      if (dRes.success && dRes.data) setDash(dRes.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadHRMS();
  }, [loadHRMS]);

  const att = dash?.attendance || {};
  const totalEmp = Number(dash?.total_employees || 0);
  const presentCount = Number(att.present_count || 0);
  const lateCount = Number(att.late_count || 0);
  const attendanceRate = totalEmp > 0 ? Math.round(((presentCount + lateCount) / totalEmp) * 100) : 0;
  const punctualityRate =
    presentCount + lateCount > 0 ? Math.round((presentCount / (presentCount + lateCount)) * 100) : 100;

  const otVelocity: any[] = Array.isArray(dash?.overtime_velocity) ? dash.overtime_velocity : [];
  const totalOtHours = otVelocity.reduce((acc, o) => acc + (parseFloat(o.total_hours) || 0), 0);
  const totalOtPayout = otVelocity.reduce((acc, o) => acc + (parseFloat(o.total_payout) || 0), 0);

  const payrollSummary: any[] = Array.isArray(dash?.payroll_summary) ? dash.payroll_summary : [];
  const totalMonthlyPayroll = payrollSummary.reduce((acc, p) => acc + (parseFloat(p.total_payroll) || 0), 0);
  const avgSalaryPerHead = totalEmp > 0 ? totalMonthlyPayroll / totalEmp : 0;

  const deptBudget: any[] = Array.isArray(dash?.department_budget) ? dash.department_budget : [];
  const maxDeptBudget = Math.max(...deptBudget.map((d) => parseFloat(d.total_payroll) || 0), 1);

  const attendanceTrend: any[] = Array.isArray(dash?.attendance_trend) ? dash.attendance_trend : [];

  const chartSeries = useMemo(() => {
    if (chartMode === 'attendance') {
      return attendanceTrend.map((d) => ({
        label: String(d.date || '').slice(5),
        value: Number(d.present || 0) + Number(d.late || 0),
      }));
    }
    if (chartMode === 'overtime') {
      return otVelocity.map((o) => ({
        label: String(o.month_name || o.ym || ''),
        value: Math.round(parseFloat(o.total_payout) || 0),
      }));
    }
    return deptBudget.slice(0, 8).map((d) => ({
      label: String(d.department_name || '').slice(0, 8),
      value: Math.round(parseFloat(d.total_payroll) || 0),
    }));
  }, [chartMode, attendanceTrend, otVelocity, deptBudget]);

  const handleExportSummary = async () => {
    if (!dash) {
      notify(_t("Export"), _t("Dashboard metrics not loaded yet."));
      return;
    }
    const rows = [
      ['Metric', 'Value'],
      ['Active Employees', totalEmp],
      ['Present Today', presentCount],
      ['Marked Late', lateCount],
      ['On Leave', att.on_leave_count || 0],
      ['Half Day', att.half_day_count || 0],
      ['Absent', att.absent_count || 0],
      ['Not Marked', att.not_marked_count || 0],
      ['Pending Leaves', dash.pending_leave_count || 0],
      ['6M Overtime Payout', totalOtPayout],
      ['Monthly Payroll', totalMonthlyPayroll],
    ];
    deptBudget.forEach((d) => {
      rows.push([`Dept: ${d.department_name} (${d.headcount} staff)`, Number(d.total_payroll || 0)]);
    });
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    await exportCsvContent(`hrms-summary-${getLocalDateString()}.csv`, csv);
  };

  const handleEssPunch = async (kind: 'in' | 'out') => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`;
    const today = getLocalDateString(now);
    const attendance = dash?.my_attendance || {};
    const payload = kind === 'in'
      ? { date: today, status: 'Present', clock_in: time, remarks: 'Mobile self-service clock-in' }
      : {
          date: today,
          status: attendance.status || 'Present',
          clock_in: attendance.clock_in || time,
          clock_out: time,
          remarks: 'Mobile self-service clock-out',
        };
    setEssPunching(true);
    try {
      const res = await apiFetch('/hrms/attendance', { method: 'POST', body: JSON.stringify(payload) });
      if (res.success) {
        notify(_t("Attendance updated"), kind === 'in' ? `${_t("Clocked in at")} ${time}` : `${_t("Clocked out at")} ${time}`);
        await loadHRMS();
      } else {
        notify(_t("Could not update attendance"), res.error || _t("Please try again."));
      }
    } finally {
      setEssPunching(false);
    }
  };

  // ESS Self-Service Dashboard View
  if (dash?.is_ess || !isAdmin) {
    const myLeaves: any[] = Array.isArray(dash?.my_leaves) ? dash.my_leaves : [];
    const myPayslips: any[] = Array.isArray(dash?.my_payslips) ? dash.my_payslips : [];
    const holidays: any[] = Array.isArray(dash?.upcoming_holidays) ? dash.upcoming_holidays : [];
    const myAttendance = dash?.my_attendance || {};
    const canClockIn = !myAttendance.clock_in;
    const canClockOut = Boolean(myAttendance.clock_in && !myAttendance.clock_out);
    const firstName = user?.first_name || _t("there");
    const todayLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 36 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadHRMS} />}
      >
        <View style={{ gap: 4 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSubtle }}>{todayLabel}</Text>
          <Text style={{ fontSize: 25, fontWeight: '800', letterSpacing: -0.6, color: colors.text }}>
            {_t("Good to see you,")} {firstName}
          </Text>
          <Text style={{ fontSize: 13, color: colors.textMuted }}>{_t("Your workday, time off and pay in one place.")}</Text>
        </View>

        {dash?.error ? (
          <Card>
            <Text style={{ fontSize: 13, color: colors.warning }}>{dash.error}</Text>
          </Card>
        ) : null}

        <Card accentColor={colors.accent} style={{ gap: 14, padding: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.7, textTransform: 'uppercase', color: colors.textSubtle }}>
                {_t("Today's attendance")}
              </Text>
              <Text style={{ fontSize: 19, fontWeight: '800', color: colors.text }}>
                {canClockIn ? _t("Ready to start?") : canClockOut ? _t("You're on the clock") : _t("Workday complete")}
              </Text>
            </View>
            <Badge label={myAttendance.status || 'Not Marked'} tone={getStatusTone(myAttendance.status)} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1, padding: 11, borderRadius: 12, backgroundColor: colors.cardMuted }}>
              <Text style={{ fontSize: 11, color: colors.textMuted }}>{_t("Clock in")}</Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 3 }}>{myAttendance.clock_in || '—'}</Text>
            </View>
            <View style={{ flex: 1, padding: 11, borderRadius: 12, backgroundColor: colors.cardMuted }}>
              <Text style={{ fontSize: 11, color: colors.textMuted }}>{_t("Clock out")}</Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 3 }}>{myAttendance.clock_out || '—'}</Text>
            </View>
          </View>
          {canClockIn ? (
            <Button title={_t("Clock in now")} loading={essPunching} onPress={() => handleEssPunch('in')} />
          ) : canClockOut ? (
            <Button title={_t("Clock out now")} loading={essPunching} onPress={() => handleEssPunch('out')} />
          ) : (
            <Button title={_t("View attendance history")} variant="outline" onPress={() => router.push('/(app)/hrms/attendance' as any)} />
          )}
        </Card>

        <View style={{ gap: 9 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Quick access")}</Text>
          <View style={{ flexDirection: 'row', gap: 9 }}>
            {[
              { label: 'Attendance', icon: Clock, route: '/(app)/hrms/attendance', color: colors.accent },
              { label: 'Request leave', icon: Calendar, route: '/(app)/hrms/leaves', color: colors.warning },
              { label: 'Payslips', icon: Wallet, route: '/(app)/hrms/payroll', color: colors.success },
            ].map((item) => (
              <TouchableOpacity
                key={item.label}
                activeOpacity={0.78}
                onPress={() => router.push(item.route as any)}
                style={{ flex: 1, minHeight: 84, justifyContent: 'space-between', padding: 11, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card }}
              >
                <item.icon size={19} color={item.color} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>{_t(item.label)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{_t("Leave balance")}</Text>
            <TouchableOpacity onPress={() => router.push('/(app)/hrms/leaves' as any)}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>{_t("My leave")}</Text>
            </TouchableOpacity>
          </View>
          {myLeaves.length === 0 ? (
            <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Your available balance will appear here once it is set up.")}</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {myLeaves.map((lb, idx) => (
                <View key={String(lb.id || idx)} style={{ minWidth: 126, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardMuted }}>
                  <Text numberOfLines={1} style={{ fontSize: 11, color: colors.textMuted }}>{lb.leave_type_name || _t("Leave")}</Text>
                  <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text, marginTop: 4 }}>
                    {lb.remaining ?? lb.remaining_days ?? 0}<Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}> / {lb.allocated || 0} {_t("days")}</Text>
                  </Text>
                </View>
              ))}
            </ScrollView>
          )}
        </Card>

        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{_t("Recent payslips")}</Text>
              <Text style={{ fontSize: 11, color: colors.textMuted }}>{_t("Your salary statements")}</Text>
            </View>
            <TouchableOpacity onPress={() => router.push('/(app)/hrms/payroll' as any)}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>{_t("View all")}</Text>
            </TouchableOpacity>
          </View>
          {myPayslips.length > 0 ? (
            <>
              <View style={{ padding: 13, borderRadius: 12, backgroundColor: colors.successBg, borderWidth: 1, borderColor: colors.successBorder }}>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>{_t("Latest take-home pay")}</Text>
                <Text style={{ fontSize: 24, fontWeight: '800', color: colors.success, marginTop: 3 }}>
                  {formatMoney(myPayslips[0].net_salary, currency)}
                </Text>
                <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                  {myPayslips[0].month}/{myPayslips[0].year} · {myPayslips[0].status || _t("Processed")}
                </Text>
              </View>
            </>
          ) : (
            <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Your payslips will appear here after payroll is processed.")}</Text>
          )}
          {myPayslips.slice(0, 3).map((ps, idx) => (
            <View key={String(ps.id || idx)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7, borderTopWidth: idx === 0 ? 1 : 0, borderTopColor: colors.border }}>
              <Text style={{ fontSize: 12, color: colors.text }}>{ps.month}/{ps.year}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{formatMoney(ps.net_salary, currency)}</Text>
                <Badge label={ps.status || 'Processed'} tone={getStatusTone(ps.status)} />
              </View>
            </View>
          ))}
        </Card>

        {holidays.length > 0 ? (
          <Card style={{ gap: 8 }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{_t("Coming up")}</Text>
            {holidays.slice(0, 3).map((h, idx) => (
              <View key={String(h.id || idx)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 }}>
                <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: colors.text }}>{h.title}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{h.from_date}</Text>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    );
  }

  // SVG Chart Geometry
  const chartW = 300;
  const chartH = 115;
  const maxVal = Math.max(...chartSeries.map((s) => s.value), 1);
  const points = chartSeries.map((s, idx) => {
    const x = chartSeries.length <= 1 ? chartW / 2 : 14 + (idx * (chartW - 28)) / (chartSeries.length - 1);
    const y = chartH - 14 - (s.value / maxVal) * (chartH - 28);
    return { x, y, ...s };
  });
  const linePath =
    points.length > 0
      ? points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
      : '';
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${chartH - 14} L ${points[0].x.toFixed(1)} ${chartH - 14} Z`
      : '';
  const chartStroke =
    chartMode === 'attendance' ? colors.success : chartMode === 'overtime' ? colors.info : colors.purple;
  const deptPalette = [colors.accent, colors.primary, colors.danger, colors.success, colors.warning];

  const rec = dash?.recruitment || {};
  const recentCandidates: any[] = Array.isArray(rec.recent_candidates) ? rec.recent_candidates : [];
  const birthdays: any[] = Array.isArray(dash?.upcoming_birthdays) ? dash.upcoming_birthdays : [];
  const recentHires: any[] = Array.isArray(dash?.recent_hires) ? dash.recent_hires : [];
  const conSum = dash?.contractors_summary || {};
  const genderList: any[] = Array.isArray(dash?.gender_distribution) ? dash.gender_distribution : [];
  const tenure = dash?.tenure_distribution || {};
  const totalTimeMarked = Math.max(
    (att.present_count || 0) +
      (att.late_count || 0) +
      (att.on_leave_count || 0) +
      (att.half_day_count || 0) +
      (att.absent_count || 0) +
      (att.not_marked_count || 0),
    1
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 36 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadHRMS} />}
    >
      {/* Toolbar */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, letterSpacing: -0.4 }}>{_t("Workforce Command")}</Text>
          <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Real-time HR, attendance, payroll & ATS metrics")}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Button
            title={_t("Sync")}
            variant="outline"
            style={{ height: 34, paddingHorizontal: 10 }}
            icon={<RefreshCw size={13} color={colors.text} />}
            onPress={loadHRMS}
          />
          <Button
            title={_t("CSV")}
            variant="outline"
            style={{ height: 34, paddingHorizontal: 10 }}
            icon={<Download size={13} color={colors.text} />}
            onPress={handleExportSummary}
          />
        </View>
      </View>

      {/* Hero Pulse Card + 3-up Quick Summary + Quick Dock */}
      <Card accentColor={colors.accent} style={{ gap: 14, padding: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 0.7, textTransform: 'uppercase', color: colors.textSubtle }}>
              {_t("Present Today")}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 2 }}>
              <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] }}>
                {attendanceRate}%
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.success }}>
                {presentCount} / {totalEmp} {_t("Present")}
              </Text>
            </View>
          </View>
          <Badge
            label={Number(dash?.pending_leave_count || 0) > 0 ? `${dash.pending_leave_count} ${_t("Pending Leaves")}` : _t("Clear")}
            tone={Number(dash?.pending_leave_count || 0) > 0 ? 'warning' : 'success'}
          />
        </View>

        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: 10, gap: 8 }}>
          <TouchableOpacity onPress={() => router.push('/(app)/hrms/employees' as any)} style={{ flex: 1, borderRightWidth: 1, borderRightColor: colors.border, paddingRight: 6 }}>
            <Text style={{ fontSize: 10, fontWeight: '700', textTransform: 'uppercase', color: colors.textSubtle }}>{_t("Active Staff")}</Text>
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] }}>{totalEmp}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push('/(app)/hrms/attendance' as any)} style={{ flex: 1, borderRightWidth: 1, borderRightColor: colors.border, paddingHorizontal: 4 }}>
            <Text style={{ fontSize: 10, fontWeight: '700', textTransform: 'uppercase', color: colors.textSubtle }}>{_t("On Leave")}</Text>
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.accent, fontVariant: ['tabular-nums'] }}>{att.on_leave_count || 0}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push('/(app)/hrms/payroll' as any)} style={{ flex: 1, paddingLeft: 4 }}>
            <Text style={{ fontSize: 10, fontWeight: '700', textTransform: 'uppercase', color: colors.textSubtle }}>{_t("Payroll")}</Text>
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
              {formatMoney(totalMonthlyPayroll, currency)}
            </Text>
          </TouchableOpacity>
        </View>
      </Card>

      {/* Bauhaus Quick Actions Strip */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {[
          { label: 'Attendance', route: '/(app)/hrms/attendance', Icon: Calendar, color: colors.accent },
          { label: 'Leaves', route: '/(app)/hrms/leaves', Icon: Clock, color: colors.warning },
          { label: 'Payroll', route: '/(app)/hrms/payroll', Icon: Wallet, color: colors.success },
          { label: 'Employees', route: '/(app)/hrms/employees', Icon: Users, color: colors.text },
          { label: 'Overtime', route: '/(app)/hrms/overtime', Icon: Timer, color: colors.danger },
        ].map((act) => (
          <TouchableOpacity
            key={act.label}
            activeOpacity={0.8}
            onPress={() => router.push(act.route as any)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 12,
              paddingVertical: 9,
              borderRadius: 11,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <act.Icon size={14} color={act.color} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>{_t(act.label)}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Interactive Workforce Chart */}
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{_t("Workforce Trends")}</Text>
            <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Daily velocity & payout curve")}</Text>
          </View>
          <Badge
            label={chartMode === 'attendance' ? _t("Attendance") : chartMode === 'overtime' ? 'Overtime' : 'Payroll'}
            tone={chartMode === 'attendance' ? 'success' : chartMode === 'overtime' ? 'info' : 'purple'}
          />
        </View>
        <SegmentedControl
          value={chartMode}
          onChange={setChartMode}
          options={[
            { key: 'attendance', label: 'Attendance' },
            { key: 'overtime', label: 'Overtime' },
            { key: 'payroll', label: 'Payroll' },
          ]}
        />

        {points.length === 0 ? (
          <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', paddingVertical: 18 }}>
            {_t("No trend data recorded yet.")}
          </Text>
        ) : (
          <View style={{ alignItems: 'center' }}>
            <Svg width="100%" height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
              <Defs>
                <LinearGradient id="hrmsChartGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={chartStroke} stopOpacity="0.28" />
                  <Stop offset="100%" stopColor={chartStroke} stopOpacity="0.0" />
                </LinearGradient>
              </Defs>
              <Line x1={12} y1={chartH - 14} x2={chartW - 12} y2={chartH - 14} stroke={colors.border} strokeWidth={1} />
              <Line x1={12} y1={chartH / 2} x2={chartW - 12} y2={chartH / 2} stroke={colors.border} strokeDasharray="3 3" strokeWidth={0.9} />
              <Line x1={12} y1={14} x2={chartW - 12} y2={14} stroke={colors.border} strokeDasharray="3 3" strokeWidth={0.9} />
              {areaPath ? <Path d={areaPath} fill="url(#hrmsChartGrad)" /> : null}
              {points.length > 1 ? (
                <Path d={linePath} fill="none" stroke={chartStroke} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
              ) : null}
              {points.map((p, i) => (
                <Circle key={i} cx={p.x} cy={p.y} r={4} fill={colors.card} stroke={chartStroke} strokeWidth={2.2} />
              ))}
            </Svg>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%', paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.borderSubtle }}>
              {points.slice(0, 6).map((p, i) => (
                <View key={i} style={{ alignItems: 'center', gap: 1 }}>
                  <Text style={{ fontSize: 9.5, fontWeight: '600', color: colors.textSubtle }}>{p.label}</Text>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] }}>
                    {chartMode === 'attendance' ? p.value : formatMoney(p.value, currency)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </Card>

      {/* Today's Timekeeping Status 6-grid */}
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Today's Timekeeping Status")}</Text>
          <Button
            title={_t("Roster")}
            variant="outline"
            style={{ height: 28, paddingHorizontal: 10 }}
            onPress={() => router.push('/(app)/hrms/attendance' as any)}
          />
        </View>
        <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.cardMuted }}>
          {presentCount > 0 ? <View style={{ flex: presentCount / totalTimeMarked, backgroundColor: colors.success }} /> : null}
          {lateCount > 0 ? <View style={{ flex: lateCount / totalTimeMarked, backgroundColor: colors.warning }} /> : null}
          {(att.on_leave_count || 0) > 0 ? (
            <View style={{ flex: (att.on_leave_count || 0) / totalTimeMarked, backgroundColor: colors.info }} />
          ) : null}
          {(att.absent_count || 0) > 0 ? (
            <View style={{ flex: (att.absent_count || 0) / totalTimeMarked, backgroundColor: colors.danger }} />
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[
            { label: 'Present', val: presentCount, tone: colors.success },
            { label: 'Late', val: lateCount, tone: colors.warning },
            { label: 'On Leave', val: att.on_leave_count || 0, tone: colors.info },
            { label: 'Half Day', val: att.half_day_count || 0, tone: colors.warning },
            { label: 'Absent', val: att.absent_count || 0, tone: colors.danger },
            { label: 'Unmarked', val: att.not_marked_count || 0, tone: colors.textSubtle },
          ].map((tile) => (
            <View
              key={tile.label}
              style={{
                width: '31%',
                padding: 8,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.cardMuted,
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: '800', color: tile.tone }}>{tile.val}</Text>
              <Text style={{ fontSize: 10, color: colors.textMuted }}>{tile.label}</Text>
            </View>
          ))}
        </View>
      </Card>

      {/* Department Headcount & Budget Share */}
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Building2 size={15} color={colors.accent} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Department Budget Share")}</Text>
          </View>
          <Button
            title={_t("Manage")}
            variant="outline"
            style={{ height: 28, paddingHorizontal: 10 }}
            onPress={() => router.push('/(app)/hrms/departments' as any)}
          />
        </View>
        {deptBudget.length === 0 ? (
          <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("No department payroll structures configured.")}</Text>
        ) : (
          deptBudget.map((d, i) => {
            const val = parseFloat(d.total_payroll) || 0;
            const pct = Math.max(6, Math.round((val / maxDeptBudget) * 100));
            const barColor = deptPalette[i % deptPalette.length];
            return (
              <View key={i} style={{ gap: 5 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: barColor }} />
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.text }}>
                      {d.department_name} ({d.headcount})
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] }}>
                    {formatMoney(val, currency)}
                  </Text>
                </View>
                <View style={{ height: 7, borderRadius: 999, backgroundColor: colors.cardMuted, overflow: 'hidden' }}>
                  <View style={{ width: `${pct}%`, height: '100%', borderRadius: 999, backgroundColor: barColor }} />
                </View>
              </View>
            );
          })
        )}
      </Card>

      {/* Tenure & Gender Diversity */}
      <Card style={{ gap: 10 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Tenure & Diversity Breakdown")}</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[
            { label: '<6M', val: tenure.under_6m || 0 },
            { label: '6-12M', val: tenure.m6_to_1y || 0 },
            { label: '1-2Y', val: tenure.y1_to_2y || 0 },
            { label: '2Y+', val: tenure.over_2y || 0 },
          ].map((b) => (
            <View
              key={b.label}
              style={{
                flex: 1,
                padding: 8,
                borderRadius: 8,
                backgroundColor: colors.cardMuted,
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>{b.val}</Text>
              <Text style={{ fontSize: 10, color: colors.textMuted }}>{b.label}</Text>
            </View>
          ))}
        </View>
        {genderList.length > 0 ? (
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {genderList.map((g, i) => (
              <Badge key={i} label={`${g.gender || 'Unspecified'}: ${g.count}`} tone="neutral" />
            ))}
          </View>
        ) : null}
      </Card>

      {/* Recruitment Pipeline Snapshot */}
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Recruitment & ATS")}</Text>
          <Button
            title={_t("Open ATS")}
            variant="outline"
            style={{ height: 28, paddingHorizontal: 10 }}
            onPress={() => router.push('/(app)/hrms/recruitment' as any)}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <KpiCard label={_t("Openings")} value={rec.active_jobs_count || 0} />
          <KpiCard label={_t("Candidates")} value={rec.candidates_count || 0} />
          <KpiCard label={_t("Interviews")} value={rec.interviews_count || 0} />
        </View>
        {recentCandidates.slice(0, 4).map((c, i) => (
          <View key={String(c.id || i)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                {c.first_name} {c.last_name}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textMuted }}>{c.job_title}</Text>
            </View>
            <Badge label={c.stage} tone={getStatusTone(c.stage)} />
          </View>
        ))}
      </Card>

      {/* Culture Milestones: Birthdays & New Hires */}
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Cake size={15} color={colors.warning} />
          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Birthdays & New Hires")}</Text>
        </View>
        {birthdays.map((b, i) => (
          <Text key={`b-${i}`} style={{ fontSize: 12, color: colors.textMuted }}>
            🎂 {b.first_name} {b.last_name} ({b.emp_code}) — DOB: {b.dob}
          </Text>
        ))}
        {recentHires.map((h, i) => (
          <View key={`h-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <UserPlus size={12} color={colors.success} />
            <Text style={{ fontSize: 12, color: colors.text }}>
              {h.first_name} {h.last_name} • {h.department_name || 'Joined'} ({h.date_of_joining})
            </Text>
          </View>
        ))}
        {birthdays.length === 0 && recentHires.length === 0 ? (
          <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("No upcoming birthdays or recent 30d hires.")}</Text>
        ) : null}
      </Card>

      {/* Third-Party Contractors Snapshot */}
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Briefcase size={15} color={colors.primary} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Contractors & Vendors")}</Text>
          </View>
          <Button
            title={_t("Manage")}
            variant="outline"
            style={{ height: 28, paddingHorizontal: 10 }}
            onPress={() => router.push('/(app)/hrms/contractors' as any)}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <KpiCard label={_t("Contractors")} value={conSum.active_contractors || 0} />
          <KpiCard label={_t("Agencies")} value={conSum.active_vendors || 0} />
          <KpiCard label={_t("Pending Inv")} value={conSum.pending_invoices_count || 0} />
        </View>
      </Card>
    </ScrollView>
  );
}
