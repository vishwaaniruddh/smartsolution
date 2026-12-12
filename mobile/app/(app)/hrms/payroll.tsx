import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  Play,
  Copy,
  X,
  Wallet,
  Timer,
  MinusCircle,
  CheckCircle2,
  Plus,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Check,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { useAuth } from '../../../src/context/AuthContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import {
  MONTH_NAMES,
  formatMoney,
  getLocalDateString,
  getLocalMonthYear,
  getStatusTone,
} from '../../../src/constants/hrms';
import {
  SalaryPackageModal,
  TemplateFormModal,
  ComponentFormModal,
  PayslipDetailModal,
} from '../../../src/components/hrms/PayrollModals';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type MainTab = 'payroll' | 'structures';
type StructSubTab = 'employees' | 'templates' | 'components';

export default function HRMSPayrollScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const currency = user?.currency_symbol || '₹';
  const params = useLocalSearchParams<{ tab?: string }>();
  const isAdmin = ['Admin', 'Manager', 'Superadmin'].includes(user?.role || '');

  const [activeTab, setActiveTab] = useState<MainTab>(
    params.tab === 'structures' ? 'structures' : 'payroll'
  );
  const [subTab, setSubTab] = useState<StructSubTab>('employees');

  const nowMY = getLocalMonthYear();
  const [month, setMonth] = useState(nowMY.month);
  const [year, setYear] = useState(nowMY.year);

  const [runs, setRuns] = useState<any[]>([]);
  const [structures, setStructures] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [components, setComponents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedSlip, setSelectedSlip] = useState<any>(null);

  // Structure / Template / Component / Clone Modals
  const [pkgOpen, setPkgOpen] = useState(false);
  const [editingStructure, setEditingStructure] = useState<any>(null);
  const [tplOpen, setTplOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<any>(null);
  const [compOpen, setCompOpen] = useState(false);
  const [editingComp, setEditingComp] = useState<any>(null);

  const [cloneSource, setCloneSource] = useState<any>(null);
  const [cloneTargets, setCloneTargets] = useState<number[]>([]);
  const [cloneSearch, setCloneSearch] = useState('');
  const [cloneUnassignedOnly, setCloneUnassignedOnly] = useState(false);

  useEffect(() => {
    if (params.tab === 'structures') setActiveTab('structures');
  }, [params.tab]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, sRes, eRes, tRes, cRes] = await Promise.all([
        apiFetch(`/hrms/payroll?month=${month}&year=${year}`).catch(() => ({ success: false })),
        apiFetch('/hrms/payroll?action=structure').catch(() => ({ success: false })),
        isAdmin ? apiFetch('/hrms/employees?status=Active').catch(() => ({ success: false })) : Promise.resolve({ success: false }),
        isAdmin ? apiFetch('/hrms/salary-components?action=templates').catch(() => ({ success: false })) : Promise.resolve({ success: false }),
        isAdmin ? apiFetch('/hrms/salary-components').catch(() => ({ success: false })) : Promise.resolve({ success: false }),
      ]);

      if (rRes?.success && Array.isArray(rRes.data)) setRuns(rRes.data);
      if (sRes?.success && Array.isArray(sRes.data)) setStructures(sRes.data);
      if ((eRes as any)?.success && Array.isArray((eRes as any).data)) setEmployees((eRes as any).data);
      if ((tRes as any)?.success && Array.isArray((tRes as any).data)) setTemplates((tRes as any).data);
      if ((cRes as any)?.success && Array.isArray((cRes as any).data)) setComponents((cRes as any).data);
    } finally {
      setLoading(false);
    }
  }, [month, year, isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const kpis = useMemo(() => {
    const gross = runs.reduce((s, r) => s + (parseFloat(r.gross_salary) || 0), 0);
    const ot = runs.reduce((s, r) => s + (parseFloat(r.overtime_pay) || 0), 0);
    const ded = runs.reduce((s, r) => s + (parseFloat(r.total_deductions) || 0), 0);
    const net = runs.reduce((s, r) => s + (parseFloat(r.net_salary) || 0), 0);
    const paidCount = runs.filter((r) => r.status === 'Paid').length;
    return { gross, ot, ded, net, paidCount };
  }, [runs]);

  const assignedEmployeeIds = useMemo(() => new Set(structures.map((s) => Number(s.employee_id))), [structures]);

  const filteredCloneCandidates = useMemo(() => {
    const q = cloneSearch.trim().toLowerCase();
    return employees.filter((e) => {
      if (String(e.id) === String(cloneSource?.employee_id)) return false;
      if (cloneUnassignedOnly && assignedEmployeeIds.has(Number(e.id))) return false;
      if (!q) return true;
      return `${e.first_name || ''} ${e.last_name || ''} ${e.emp_code || ''}`.toLowerCase().includes(q);
    });
  }, [employees, cloneSource?.employee_id, cloneSearch, cloneUnassignedOnly, assignedEmployeeIds]);

  const handleRunPayroll = async () => {
    const ok = await confirmAction(
      _t("Process Payroll Run"),
      `Generate payroll slips for all active structured staff for ${MONTH_NAMES[month - 1]} ${year}?`,
      'Run Payroll'
    );
    if (!ok) return;
    const res = await apiFetch('/hrms/payroll?action=run', {
      method: 'POST',
      body: JSON.stringify({ month, year }),
    });
    if (res.success) {
      notify(_t("Processed"), res.message || 'Payroll run completed.');
      loadData();
    } else {
      notify(_t("Error"), res.error || 'Could not run payroll.');
    }
  };

  const handleMarkPaid = async (run: any) => {
    const res = await apiFetch('/hrms/payroll', {
      method: 'PUT',
      body: JSON.stringify({ id: run.id, status: 'Paid', paid_on: getLocalDateString() }),
    });
    if (res.success) {
      notify(_t("Paid"), `Marked ${run.employee_name}'s payslip as Paid.`);
      loadData();
    } else {
      notify(_t("Error"), res.error || 'Failed to update status.');
    }
  };

  const handleCloneAssign = async () => {
    if (!cloneSource || cloneTargets.length === 0) return;
    const res = await apiFetch('/hrms/payroll?action=clone_structure', {
      method: 'POST',
      body: JSON.stringify({
        source_employee_id: cloneSource.employee_id,
        target_employee_ids: cloneTargets,
      }),
    });
    if (res.success) {
      notify(_t("Assigned"), res.message || 'Structure assigned successfully.');
      setCloneSource(null);
      setCloneTargets([]);
      loadData();
    } else {
      notify(_t("Error"), res.error || 'Could not assign structure.');
    }
  };

  const handleDeleteTemplate = async (tpl: any) => {
    const ok = await confirmAction(_t("Delete Template"), `Delete salary template "${tpl.name}"?`, 'Delete', true);
    if (!ok) return;
    const res = await apiFetch(`/hrms/salary-components?action=template&id=${tpl.id}`, { method: 'DELETE' });
    if (res.success) {
      notify(_t("Deleted"), _t("Template deleted."));
      loadData();
    } else {
      notify(_t("Error"), res.error || 'Delete failed.');
    }
  };

  const handleDeactivateComponent = async (comp: any) => {
    const ok = await confirmAction(_t("Deactivate Head"), `Deactivate "${comp.name}"?`, 'Deactivate', true);
    if (!ok) return;
    const res = await apiFetch(`/hrms/salary-components?id=${comp.id}`, { method: 'DELETE' });
    if (res.success) {
      notify(_t("Updated"), _t("Salary component deactivated."));
      loadData();
    } else {
      notify(_t("Error"), res.error || 'Failed.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={{
          flexDirection: 'row',
          gap: 8,
          padding: 12,
          backgroundColor: colors.card,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <Button
          title={isAdmin ? _t("Monthly Payroll") : _t("My Payslips")}
          variant={activeTab === 'payroll' ? 'primary' : 'outline'}
          style={{ flex: 1, height: 36 }}
          onPress={() => setActiveTab('payroll')}
        />
        <Button
          title={isAdmin ? _t("Structures & Engine") : _t("My Salary Package")}
          variant={activeTab === 'structures' ? 'primary' : 'outline'}
          style={{ flex: 1, height: 36 }}
          onPress={() => setActiveTab('structures')}
        />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
      >
        {/* MONTHLY PAYROLL TAB */}
        {activeTab === 'payroll' ? (
          <>
            <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10 }}>
              <Button
                title=""
                variant="outline"
                style={{ width: 36, height: 32, paddingHorizontal: 0 }}
                icon={<ChevronLeft size={16} color={colors.text} />}
                onPress={() => {
                  if (month === 1) {
                    setMonth(12);
                    setYear((y) => y - 1);
                  } else setMonth((m) => m - 1);
                }}
              />
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                {MONTH_NAMES[month - 1]} {year}
              </Text>
              <Button
                title=""
                variant="outline"
                style={{ width: 36, height: 32, paddingHorizontal: 0 }}
                icon={<ChevronRight size={16} color={colors.text} />}
                onPress={() => {
                  if (month === 12) {
                    setMonth(1);
                    setYear((y) => y + 1);
                  } else setMonth((m) => m + 1);
                }}
              />
            </Card>

            {!isAdmin ? (
              <>
                <View style={{ gap: 3 }}>
                  <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>{_t("Your payslips")}</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Review your monthly pay statements securely.")}</Text>
                </View>
                {runs[0] ? (
                  <Card accentColor={colors.success} style={{ gap: 12, padding: 16 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>{_t("Take-home pay")}</Text>
                        <Text style={{ fontSize: 26, fontWeight: '800', color: colors.success, marginTop: 3 }}>
                          {formatMoney(runs[0].net_salary, currency)}
                        </Text>
                        <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                          {MONTH_NAMES[month - 1]} {year}
                        </Text>
                      </View>
                      <Badge label={runs[0].status || 'Processed'} tone={getStatusTone(runs[0].status)} />
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ flex: 1, padding: 10, borderRadius: 10, backgroundColor: colors.cardMuted }}>
                        <Text style={{ fontSize: 10, color: colors.textMuted }}>{_t("Gross pay")}</Text>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 3 }}>{formatMoney(runs[0].gross_salary, currency)}</Text>
                      </View>
                      <View style={{ flex: 1, padding: 10, borderRadius: 10, backgroundColor: colors.cardMuted }}>
                        <Text style={{ fontSize: 10, color: colors.textMuted }}>{_t("Deductions")}</Text>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 3 }}>{formatMoney(runs[0].total_deductions, currency)}</Text>
                      </View>
                    </View>
                    <Button title={_t("View pay breakdown")} variant="outline" onPress={() => setSelectedSlip(runs[0])} />
                  </Card>
                ) : null}
              </>
            ) : null}

            {isAdmin ? (
              <>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <KpiCard label={_t("Total Gross")} value={formatMoney(kpis.gross, currency)} icon={<Wallet size={15} color={colors.accent} />} />
                  <KpiCard label={_t("Overtime Pay")} value={formatMoney(kpis.ot, currency)} icon={<Timer size={15} color={colors.warning} />} />
                </View>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <KpiCard label={_t("Deductions")} value={formatMoney(kpis.ded, currency)} icon={<MinusCircle size={15} color={colors.danger} />} />
                  <KpiCard
                    label={_t("Net Take-Home")}
                    value={formatMoney(kpis.net, currency)}
                    subtitle={`${kpis.paidCount}/${runs.length} Disbursed`}
                    icon={<CheckCircle2 size={15} color={colors.success} />}
                  />
                </View>
                <Button
                  title={`Run Payroll (${MONTH_NAMES[month - 1].slice(0, 3)} ${year})`}
                  onPress={handleRunPayroll}
                  icon={<Play size={14} color={colors.primaryText} />}
                />
              </>
            ) : null}

            {runs.length === 0 ? (
              <Card>
                <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 22 }}>
                  {isAdmin ? _t("No payroll runs processed for") : _t("No payslip is available for")} {MONTH_NAMES[month - 1]} {year}.
                </Text>
                {!isAdmin ? <Text style={{ textAlign: 'center', fontSize: 11, color: colors.textSubtle, paddingBottom: 14 }}>{_t("When payroll is processed, your statement will show here.")}</Text> : null}
              </Card>
            ) : (
              runs.map((r) => (
                <Card key={String(r.id)} style={{ gap: 8 }}>
                  <TouchableOpacity onPress={() => setSelectedSlip(r)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                        {r.employee_name || 'Employee'}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {r.emp_code} • {r.department_name || 'Staff'} {_t("• Gross:")} {formatMoney(r.gross_salary, currency)}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                        {_t("OT:")} {formatMoney(r.overtime_pay, currency)} {_t("• Ded:")} {formatMoney(r.total_deductions, currency)}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: colors.success }}>
                        {formatMoney(r.net_salary, currency)}
                      </Text>
                      <Badge label={r.status || 'Processed'} tone={getStatusTone(r.status)} />
                    </View>
                  </TouchableOpacity>

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button
                      title={_t("View Payslip")}
                      variant="outline"
                      style={{ flex: 1, height: 32 }}
                      onPress={() => setSelectedSlip(r)}
                    />
                    {isAdmin && r.status !== 'Paid' ? (
                      <Button
                        title={_t("Mark Paid")}
                        style={{ flex: 1, height: 32 }}
                        icon={<Check size={13} color={colors.primaryText} />}
                        onPress={() => handleMarkPaid(r)}
                      />
                    ) : null}
                  </View>
                </Card>
              ))
            )}
          </>
        ) : (
          /* SALARY STRUCTURES & FORMULA ENGINE TAB */
          <>
            {isAdmin ? (
              <>
                <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  <Button
                    title={`Employee Packages (${structures.length})`}
                    variant={subTab === 'employees' ? 'primary' : 'outline'}
                    style={{ height: 32, paddingHorizontal: 10 }}
                    onPress={() => setSubTab('employees')}
                  />
                  <Button
                    title={`Templates (${templates.length})`}
                    variant={subTab === 'templates' ? 'primary' : 'outline'}
                    style={{ height: 32, paddingHorizontal: 10 }}
                    onPress={() => setSubTab('templates')}
                  />
                  <Button
                    title={`Formula Heads (${components.length})`}
                    variant={subTab === 'components' ? 'primary' : 'outline'}
                    style={{ height: 32, paddingHorizontal: 10 }}
                    onPress={() => setSubTab('components')}
                  />
                </ScrollView>

                {subTab === 'employees' ? (
                  <Button
                    title={_t("Configure Employee CTC Package")}
                    icon={<Plus size={14} color={colors.primaryText} />}
                    onPress={() => {
                      setEditingStructure(null);
                      setPkgOpen(true);
                    }}
                  />
                ) : subTab === 'templates' ? (
                  <Button
                    title={_t("New Structure Template")}
                    icon={<Plus size={14} color={colors.primaryText} />}
                    onPress={() => {
                      setEditingTpl(null);
                      setTplOpen(true);
                    }}
                  />
                ) : (
                  <Button
                    title={_t("Add Salary Head / Formula")}
                    icon={<Plus size={14} color={colors.primaryText} />}
                    onPress={() => {
                      setEditingComp(null);
                      setCompOpen(true);
                    }}
                  />
                )}
              </>
            ) : null}

            {/* SUBTAB: EMPLOYEE PACKAGES */}
            {subTab === 'employees' ? (
              structures.length === 0 ? (
                <Card>
                  <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 20 }}>
                    {_t("No salary packages configured yet.")}
                  </Text>
                </Card>
              ) : (
                structures.map((s) => (
                  <Card key={String(s.id)} style={{ gap: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{s.employee_name}</Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>
                          {s.emp_code} • {s.designation_name || s.department_name || 'Staff'}
                        </Text>
                      </View>
                      <Badge label={s.template_name || (s.template_id ? 'Template' : 'Dedicated')} tone="info" />
                    </View>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.success }}>
                      {_t("Annual CTC:")} {formatMoney(s.ctc_annual || (s.ctc_monthly || s.net_salary || 0) * 12, currency)} {_t("• Net:")}{' '}
                      {formatMoney(s.net_salary, currency)}/mo
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {_t("Basic:")} {formatMoney(s.basic, currency)} {_t("• HRA:")} {formatMoney(s.hra, currency)} {_t("• PF:")}{' '}
                      {formatMoney(s.pf_deduction, currency)}
                    </Text>
                    {isAdmin ? (
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Button
                          title={_t("Edit")}
                          variant="outline"
                          style={{ flex: 1, height: 32 }}
                          icon={<Edit2 size={12} color={colors.text} />}
                          onPress={() => {
                            setEditingStructure(s);
                            setPkgOpen(true);
                          }}
                        />
                        <Button
                          title={_t("1-Click Clone")}
                          variant="outline"
                          style={{ flex: 1, height: 32 }}
                          icon={<Copy size={12} color={colors.accent} />}
                          onPress={() => {
                            setCloneSource(s);
                            setCloneTargets([]);
                            setCloneSearch('');
                          }}
                        />
                      </View>
                    ) : null}
                  </Card>
                ))
              )
            ) : null}

            {/* SUBTAB: TEMPLATES */}
            {subTab === 'templates' && isAdmin ? (
              templates.map((tpl) => (
                <Card key={String(tpl.id)} style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{tpl.name}</Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {_t("Code:")} {tpl.code} {_t("• Default CTC:")} {formatMoney(tpl.annual_ctc_default, currency)}
                      </Text>
                    </View>
                    <Badge label={`${(tpl.items || []).length} Heads`} tone="info" />
                  </View>
                  {tpl.description ? <Text style={{ fontSize: 12, color: colors.textMuted }}>{tpl.description}</Text> : null}
                  <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                    <Button
                      title={_t("Edit")}
                      variant="outline"
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => {
                        setEditingTpl(tpl);
                        setTplOpen(true);
                      }}
                    />
                    <Button
                      title={_t("Delete")}
                      variant="danger"
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => handleDeleteTemplate(tpl)}
                    />
                  </View>
                </Card>
              ))
            ) : null}

            {/* SUBTAB: COMPONENTS & FORMULAS */}
            {subTab === 'components' && isAdmin ? (
              components.map((c) => (
                <Card key={String(c.id)} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                        {c.name} ({c.code})
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {c.calculation_type} •{' '}
                        {c.calculation_type === 'formula' ? c.formula : `${c.default_value}`}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 4 }}>
                      <Badge label={c.type} tone={c.type === 'Deduction' ? 'danger' : 'success'} />
                      <Badge label={c.status || 'Active'} tone={getStatusTone(c.status || 'Active')} />
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                    <Button
                      title={_t("Edit")}
                      variant="outline"
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => {
                        setEditingComp(c);
                        setCompOpen(true);
                      }}
                    />
                    {c.status !== 'Inactive' ? (
                      <TouchableOpacity onPress={() => handleDeactivateComponent(c)} style={{ padding: 6 }}>
                        <Trash2 size={15} color={colors.danger} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </Card>
              ))
            ) : null}
          </>
        )}
      </ScrollView>

      <PayslipDetailModal visible={Boolean(selectedSlip)} run={selectedSlip} onClose={() => setSelectedSlip(null)} />

      <SalaryPackageModal
        visible={pkgOpen}
        structure={editingStructure}
        employees={employees}
        templates={templates}
        components={components}
        onClose={() => setPkgOpen(false)}
        onSaved={() => {
          setPkgOpen(false);
          loadData();
        }}
      />

      <TemplateFormModal
        visible={tplOpen}
        template={editingTpl}
        components={components}
        onClose={() => setTplOpen(false)}
        onSaved={() => {
          setTplOpen(false);
          loadData();
        }}
      />

      <ComponentFormModal
        visible={compOpen}
        component={editingComp}
        onClose={() => setCompOpen(false)}
        onSaved={() => {
          setCompOpen(false);
          loadData();
        }}
      />

      {/* Enhanced Clone & Assign Modal */}
      <KeyboardModal visible={Boolean(cloneSource)} onRequestClose={() => setCloneSource(null)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '85%', paddingBottom: 24, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                {_t("Clone")} {cloneSource?.employee_name}{_t("'s Structure")}
              </Text>
              <TouchableOpacity onPress={() => setCloneSource(null)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <FieldInput value={cloneSearch} onChangeText={setCloneSearch} placeholder={_t("Search employees...")} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Button
                title={cloneUnassignedOnly ? _t("✓ Unassigned Only") : _t("Unassigned Only")}
                variant={cloneUnassignedOnly ? 'primary' : 'outline'}
                style={{ height: 28, paddingHorizontal: 10 }}
                onPress={() => setCloneUnassignedOnly((v) => !v)}
              />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity onPress={() => setCloneTargets(filteredCloneCandidates.map((e) => e.id))}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>{_t("Select All")}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setCloneTargets([])}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.danger }}>{_t("Clear")}</Text>
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6, maxHeight: 280 }}>
              {filteredCloneCandidates.map((emp) => {
                const selected = cloneTargets.includes(emp.id);
                const hasExisting = assignedEmployeeIds.has(Number(emp.id));
                return (
                  <Button
                    key={emp.id}
                    title={`${selected ? '✓ ' : ''}${emp.first_name} ${emp.last_name} (${emp.emp_code})${
                      hasExisting ? ' • Replace' : ' • Unassigned'
                    }`}
                    variant={selected ? 'primary' : 'outline'}
                    style={{ justifyContent: 'flex-start', height: 38 }}
                    onPress={() =>
                      setCloneTargets((prev) =>
                        prev.includes(emp.id) ? prev.filter((id) => id !== emp.id) : [...prev, emp.id]
                      )
                    }
                  />
                );
              })}
            </ScrollView>
            <Button
              title={`Assign to ${cloneTargets.length} Employee(s)`}
              onPress={handleCloneAssign}
              disabled={cloneTargets.length === 0}
            />
          </Card>
      </KeyboardModal>
    </View>
  );
}
