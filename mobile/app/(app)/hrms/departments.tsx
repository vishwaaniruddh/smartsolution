import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Plus, Edit2, Trash2, Building, Briefcase, Users, X, ShieldAlert } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../../../src/components/ui/Primitives';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type OrgTab = 'departments' | 'designations';

export default function HRMSDepartmentsScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isAdmin = ['Admin', 'Manager', 'Superadmin'].includes(user?.role || '');

  const [tab, setTab] = useState<OrgTab>('departments');
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [headEmployeeId, setHeadEmployeeId] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, desRes, eRes] = await Promise.all([
        apiFetch('/hrms/departments').catch(() => ({ success: false })),
        apiFetch('/hrms/designations').catch(() => ({ success: false })),
        apiFetch('/hrms/employees?status=Active').catch(() => ({ success: false })),
      ]);
      if (dRes?.success && Array.isArray(dRes.data)) setDepartments(dRes.data);
      if (desRes?.success && Array.isArray(desRes.data)) setDesignations(desRes.data);
      if (eRes?.success && Array.isArray(eRes.data)) setEmployees(eRes.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingItem(null);
    setName('');
    setDescription('');
    setDepartmentId(departments[0]?.id ? String(departments[0].id) : '');
    setHeadEmployeeId('');
    setModalOpen(true);
  };

  const openEditModal = (item: any) => {
    setEditingItem(item);
    setName(item.name || '');
    setDescription(item.description || '');
    setDepartmentId(item.department_id ? String(item.department_id) : '');
    setHeadEmployeeId(item.head_employee_id ? String(item.head_employee_id) : '');
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      notify(_t("Validation"), `${tab === 'departments' ? 'Department' : 'Designation'} name is required.`);
      return;
    }
    setSaving(true);
    try {
      const isEdit = Boolean(editingItem?.id);
      const endpoint = tab === 'departments' ? '/hrms/departments' : '/hrms/designations';
      const payload =
        tab === 'departments'
          ? {
              ...(isEdit ? { id: editingItem.id } : {}),
              name: name.trim(),
              description: description.trim(),
              head_employee_id: headEmployeeId ? Number(headEmployeeId) : null,
            }
          : {
              ...(isEdit ? { id: editingItem.id } : {}),
              name: name.trim(),
              department_id: departmentId ? Number(departmentId) : null,
            };

      const res = await apiFetch(endpoint, {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Updated successfully.');
        setModalOpen(false);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Operation failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: any) => {
    const label = tab === 'departments' ? 'department' : 'designation';
    const ok = await confirmAction(_t("Delete"), `Delete ${label} "${item.name}"?`, 'Delete', true);
    if (!ok) return;
    try {
      const endpoint =
        tab === 'departments' ? `/hrms/departments?id=${item.id}` : `/hrms/designations?id=${item.id}`;
      const res = await apiFetch(endpoint, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), res.message || 'Removed.');
        loadData();
      } else {
        notify(_t("Blocked"), res.error || 'Could not delete item.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const activeData = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tab === 'departments' ? departments : designations;
    if (!q) return list;
    return list.filter((it) =>
      `${it.name || ''} ${it.description || ''} ${it.department_name || ''} ${it.head_name || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [tab, departments, designations, search]);

  if (!isAdmin) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 20 }}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
          <ShieldAlert size={36} color={colors.warning} />
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Restricted Access")}</Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>
            {_t("Departments & Designations structure is restricted to HR Admins and Managers.")}
          </Text>
          <Button title={_t("Back to HR Dashboard")} onPress={() => router.replace('/(app)/hrms' as any)} />
        </Card>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={activeData}
        keyExtractor={(it) => `${tab}-${it.id}`}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("Org Structure")}</Text>
              <Button
                title={tab === 'departments' ? _t("Add Dept") : _t("Add Designation")}
                style={{ height: 36, paddingHorizontal: 12 }}
                icon={<Plus size={14} color={colors.primaryText} />}
                onPress={openCreateModal}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title={`Departments (${departments.length})`}
                variant={tab === 'departments' ? 'primary' : 'outline'}
                style={{ flex: 1, height: 36 }}
                onPress={() => setTab('departments')}
              />
              <Button
                title={`Designations (${designations.length})`}
                variant={tab === 'designations' ? 'primary' : 'outline'}
                style={{ flex: 1, height: 36 }}
                onPress={() => setTab('designations')}
              />
            </View>

            <FieldInput
              value={search}
              onChangeText={setSearch}
              placeholder={tab === 'departments' ? _t("Search departments...") : _t("Search designations or dept...")}
            />
          </View>
        }
        ListEmptyComponent={
          <Card>
            <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 20 }}>
              {_t("No")} {tab} {_t("found.")}
            </Text>
          </Card>
        }
        renderItem={({ item }) =>
          tab === 'departments' ? (
            <Card style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Building size={15} color={colors.accent} />
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{item.name}</Text>
                  </View>
                  {item.description ? (
                    <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 3 }}>{item.description}</Text>
                  ) : null}
                </View>
                <Badge label={`${item.employee_count ?? 0} Employees`} tone="info" />
              </View>

              {item.head_name ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Users size={12} color={colors.textSubtle} />
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>{_t("Head:")} {item.head_name}</Text>
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
                <Button
                  title={_t("Edit")}
                  variant="outline"
                  style={{ height: 30, paddingHorizontal: 10 }}
                  icon={<Edit2 size={12} color={colors.text} />}
                  onPress={() => openEditModal(item)}
                />
                <Button
                  title={_t("Delete")}
                  variant="danger"
                  style={{ height: 30, paddingHorizontal: 10 }}
                  icon={<Trash2 size={12} color="#ffffff" />}
                  onPress={() => handleDelete(item)}
                />
              </View>
            </Card>
          ) : (
            <Card style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Briefcase size={15} color={colors.primary} />
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{item.name}</Text>
                  </View>
                  <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                    {_t("Department:")} {item.department_name || 'Global / Any'}
                  </Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                <Button
                  title={_t("Edit")}
                  variant="outline"
                  style={{ height: 30, paddingHorizontal: 10 }}
                  icon={<Edit2 size={12} color={colors.text} />}
                  onPress={() => openEditModal(item)}
                />
                <Button
                  title={_t("Delete")}
                  variant="danger"
                  style={{ height: 30, paddingHorizontal: 10 }}
                  icon={<Trash2 size={12} color="#ffffff" />}
                  onPress={() => handleDelete(item)}
                />
              </View>
            </Card>
          )
        }
      />

      {/* Add / Edit Modal */}
      <KeyboardModal visible={modalOpen} onRequestClose={() => setModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '85%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                {editingItem ? _t("Edit") : _t("Add")} {tab === 'departments' ? _t("Department") : _t("Designation")}
              </Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 20 }}>
              <FieldInput
                label={tab === 'departments' ? _t("Department Name *") : _t("Designation Title *")}
                value={name}
                onChangeText={setName}
                placeholder={tab === 'departments' ? _t("Engineering") : _t("Senior Developer")}
              />
              {tab === 'departments' ? (
                <>
                  <FieldInput
                    label={_t("Description")}
                    value={description}
                    onChangeText={setDescription}
                    multiline
                    placeholder={_t("Department mandate and scope...")}
                  />
                  {employees.length > 0 ? (
                    <View style={{ gap: 6 }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                        {_t("Department Head (Optional)")}
                      </Text>
                      <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                        <Button
                          title={_t("None")}
                          variant={headEmployeeId === '' ? 'primary' : 'outline'}
                          style={{ height: 30, paddingHorizontal: 10 }}
                          onPress={() => setHeadEmployeeId('')}
                        />
                        {employees.slice(0, 25).map((e) => (
                          <Button
                            key={e.id}
                            title={`${e.first_name} ${e.last_name}`}
                            variant={headEmployeeId === String(e.id) ? 'primary' : 'outline'}
                            style={{ height: 30, paddingHorizontal: 10 }}
                            onPress={() => setHeadEmployeeId(String(e.id))}
                          />
                        ))}
                      </ScrollView>
                    </View>
                  ) : null}
                </>
              ) : (
                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                    {_t("Department")}
                  </Text>
                  <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    <Button
                      title={_t("Global")}
                      variant={departmentId === '' ? 'primary' : 'outline'}
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => setDepartmentId('')}
                    />
                    {departments.map((d) => (
                      <Button
                        key={d.id}
                        title={d.name}
                        variant={departmentId === String(d.id) ? 'primary' : 'outline'}
                        style={{ height: 30, paddingHorizontal: 10 }}
                        onPress={() => setDepartmentId(String(d.id))}
                      />
                    ))}
                  </ScrollView>
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <Button title={_t("Cancel")} variant="outline" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
                <Button title={_t("Save")} onPress={handleSave} loading={saving} style={{ flex: 1 }} />
              </View>
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
