import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { UserPlus, RefreshCw, Edit3, Eye, ShieldAlert } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput } from '../../../src/components/ui/Primitives';
import { EMPLOYMENT_TYPES, getStatusTone } from '../../../src/constants/hrms';
import { EmployeeFormModal } from '../../../src/components/hrms/EmployeeFormModal';
import { EmployeeDetailModal } from '../../../src/components/hrms/EmployeeDetailModal';
import { useI18n } from '../../../src/i18n/I18nContext';

type StatusTab = 'All' | 'Active' | 'Probation' | 'Offboarded';

export default function HRMSEmployeesScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isAdmin = ['Admin', 'Manager', 'Superadmin'].includes(user?.role || '');

  const [employees, setEmployees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [statusTab, setStatusTab] = useState<StatusTab>('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<any>(null);
  const [detailEmp, setDetailEmp] = useState<any>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, dRes, desRes] = await Promise.all([
        apiFetch('/hrms/employees').catch(() => ({ success: false })),
        apiFetch('/hrms/departments').catch(() => ({ success: false })),
        apiFetch('/hrms/designations').catch(() => ({ success: false })),
      ]);
      if (eRes?.success && Array.isArray(eRes.data)) setEmployees(eRes.data);
      if (dRes?.success && Array.isArray(dRes.data)) setDepartments(dRes.data);
      if (desRes?.success && Array.isArray(desRes.data)) setDesignations(desRes.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const counts = useMemo(() => {
    const active = employees.filter((e) => e.status === 'Active').length;
    const probation = employees.filter((e) => e.status === 'Probation').length;
    const offboarded = employees.filter((e) => ['Resigned', 'Terminated'].includes(e.status)).length;
    return { all: employees.length, active, probation, offboarded };
  }, [employees]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (statusTab === 'Active' && e.status !== 'Active') return false;
      if (statusTab === 'Probation' && e.status !== 'Probation') return false;
      if (statusTab === 'Offboarded' && !['Resigned', 'Terminated'].includes(e.status)) return false;
      if (deptFilter !== 'All' && String(e.department_id) !== deptFilter) return false;
      if (typeFilter !== 'All' && (e.employment_type || 'Full-time') !== typeFilter) return false;
      if (!q) return true;
      return `${e.first_name || ''} ${e.last_name || ''} ${e.emp_code || ''} ${e.email || ''} ${e.department_name || ''} ${e.designation_name || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [employees, statusTab, deptFilter, typeFilter, search]);

  if (!isAdmin) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 20 }}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
          <ShieldAlert size={36} color={colors.warning} />
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Restricted Access")}</Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>
            {_t("Employee Directory administration is available to HR Admins & Managers only.")}
          </Text>
          <Button title={_t("Go to HR Dashboard")} onPress={() => router.replace('/(app)/hrms' as any)} />
        </Card>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={filtered}
        keyExtractor={(e) => String(e.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAll} />}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("Employee Directory")}</Text>
                <Badge label={`${employees.length} Staff`} tone="info" />
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button
                  title={_t("Sync")}
                  variant="outline"
                  style={{ height: 36, paddingHorizontal: 10 }}
                  icon={<RefreshCw size={13} color={colors.text} />}
                  onPress={loadAll}
                />
                <Button
                  title={_t("Add")}
                  style={{ height: 36, paddingHorizontal: 12 }}
                  icon={<UserPlus size={14} color={colors.primaryText} />}
                  onPress={() => {
                    setEditingEmp(null);
                    setFormOpen(true);
                  }}
                />
              </View>
            </View>

            <FieldInput
              value={search}
              onChangeText={setSearch}
              placeholder={_t("Search name, EMP code, email, dept, designation...")}
            />

            {/* Status Tabs with Counts */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {(
                [
                  { id: 'All', label: `All (${counts.all})` },
                  { id: 'Active', label: `Active (${counts.active})` },
                  { id: 'Probation', label: `Probation (${counts.probation})` },
                  { id: 'Offboarded', label: `Offboarded (${counts.offboarded})` },
                ] as { id: StatusTab; label: string }[]
              ).map((tab) => (
                <Button
                  key={tab.id}
                  title={tab.label}
                  variant={statusTab === tab.id ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 12 }}
                  onPress={() => setStatusTab(tab.id)}
                />
              ))}
            </ScrollView>

            {/* Department & Employment Type Filters */}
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

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {['All', ...EMPLOYMENT_TYPES].map((et) => (
                <Button
                  key={et}
                  title={et === 'All' ? _t("All Types") : et}
                  variant={typeFilter === et ? 'primary' : 'outline'}
                  style={{ height: 28, paddingHorizontal: 10 }}
                  onPress={() => setTypeFilter(et)}
                />
              ))}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          <Card>
            <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 24 }}>
              {_t("No employees match your filter criteria.")}
            </Text>
          </Card>
        }
        renderItem={({ item }) => (
          <Card style={{ gap: 10 }}>
            <TouchableOpacity onPress={() => setDetailEmp(item)} activeOpacity={0.8} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: colors.cardMuted,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                  {`${(item.first_name || '').charAt(0)}${(item.last_name || '').charAt(0)}`.toUpperCase() || 'E'}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                  {item.first_name} {item.last_name}
                </Text>
                <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                  {item.emp_code} • {item.designation_name || 'Staff'} • {item.department_name || 'Unassigned'}
                </Text>
              </View>
              <Badge label={item.status || 'Active'} tone={getStatusTone(item.status)} />
            </TouchableOpacity>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', flex: 1 }}>
                <Badge label={item.employment_type || 'Full-time'} tone="neutral" />
                {item.user_id ? (
                  Number(item.user_is_active ?? 1) === 0 ? (
                    <Badge label={_t("Login Disabled")} tone="danger" />
                  ) : (
                    <Badge label={`Login: ${item.user_role || 'Employee'}`} tone="info" />
                  )
                ) : (
                  <Badge label={_t("HR Only")} tone="neutral" />
                )}
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Button
                  title={_t("Details")}
                  variant="outline"
                  style={{ height: 30, paddingHorizontal: 10 }}
                  icon={<Eye size={12} color={colors.text} />}
                  onPress={() => setDetailEmp(item)}
                />
                <Button
                  title={_t("Edit")}
                  variant="outline"
                  style={{ height: 30, paddingHorizontal: 10 }}
                  icon={<Edit3 size={12} color={colors.accent} />}
                  onPress={() => {
                    setEditingEmp(item);
                    setFormOpen(true);
                  }}
                />
              </View>
            </View>
          </Card>
        )}
      />

      <EmployeeFormModal
        visible={formOpen}
        employee={editingEmp}
        departments={departments}
        designations={designations}
        managers={employees}
        onClose={() => {
          setFormOpen(false);
          setEditingEmp(null);
        }}
        onSaved={() => {
          setFormOpen(false);
          setEditingEmp(null);
          loadAll();
        }}
      />

      <EmployeeDetailModal
        visible={Boolean(detailEmp)}
        employee={detailEmp}
        departments={departments}
        designations={designations}
        employees={employees}
        isAdmin={isAdmin}
        onClose={() => setDetailEmp(null)}
        onEdit={async (emp) => {
          setDetailEmp(null);
          // Fetch full record so bank details are populated in Edit modal
          try {
            const fullRes = await apiFetch(`/hrms/employees?id=${emp.id}`);
            setEditingEmp(fullRes?.success && fullRes.data ? fullRes.data : emp);
          } catch {
            setEditingEmp(emp);
          }
          setFormOpen(true);
        }}
        onRefreshList={loadAll}
      />
    </View>
  );
}
