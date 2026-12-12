import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import {
  UserPlus,
  Users,
  Building2,
  Shield,
  Mail,
  Phone,
  Key,
  Edit3,
  RefreshCw,
  X,
  Check,
  Eye,
  EyeOff,
  Sparkles,
  Calendar,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import { AVAILABLE_APPS_LIST } from '../../../src/constants/superadmin';
import { notify, generateStrongPassword } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

const ROLE_OPTIONS = ['Admin', 'Manager', 'Sales Associate', 'Employee', 'Superadmin'];

export default function SuperadminTenantUsersScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [users, setUsers] = useState<any[]>([]);
  const [tenants, setTenants] = useState<any[]>([]);
  const [availableApps, setAvailableApps] = useState<{ id: string; name: string }[]>(
    AVAILABLE_APPS_LIST.map((a) => ({ id: a.id, name: a.name }))
  );

  const [search, setSearch] = useState('');
  const [tenantFilter, setTenantFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  // Create / Edit User Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [showCreatePass, setShowCreatePass] = useState(false);
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    contact: '',
    gender: 'Other',
    address: '',
    password: '',
    role: 'Admin',
    tenant_id: '',
    assigned_apps: ['crm', 'hrms'] as string[],
  });

  // Reset Password Modal state
  const [pwUser, setPwUser] = useState<any>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showResetPass, setShowResetPass] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, tRes, aRes] = await Promise.all([
        apiFetch('/users'),
        apiFetch('/tenants'),
        apiFetch('/apps'),
      ]);
      if (uRes.success && Array.isArray(uRes.data)) setUsers(uRes.data);
      if (tRes.success && Array.isArray(tRes.data)) setTenants(tRes.data);
      if (aRes.success && Array.isArray(aRes.data) && aRes.data.length > 0) {
        setAvailableApps(aRes.data);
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

  const openCreateModal = () => {
    const defaultTenant = tenants[0] || null;
    const defaultApps = defaultTenant?.apps?.length
      ? defaultTenant.apps.map((a: any) => (typeof a === 'string' ? a : a.app_id))
      : availableApps.map((a) => a.id);

    setEditingUser(null);
    setShowCreatePass(false);
    setForm({
      first_name: '',
      last_name: '',
      email: '',
      contact: '',
      gender: 'Other',
      address: '',
      password: '',
      role: 'Admin',
      tenant_id: defaultTenant ? String(defaultTenant.id) : '',
      assigned_apps: defaultApps,
    });
    setModalOpen(true);
  };

  const openEditModal = (u: any) => {
    setEditingUser(u);
    setShowCreatePass(false);
    setForm({
      first_name: u.first_name || '',
      last_name: u.last_name || '',
      email: u.email || '',
      contact: u.contact || '',
      gender: u.gender || 'Other',
      address: u.address || '',
      password: '',
      role: u.role || 'Admin',
      tenant_id: u.tenant_id ? String(u.tenant_id) : '',
      assigned_apps: Array.isArray(u.assigned_apps) ? u.assigned_apps : [],
    });
    setModalOpen(true);
  };

  const toggleAppAssignment = (appId: string) => {
    setForm((prev) => {
      const exists = prev.assigned_apps.includes(appId);
      return {
        ...prev,
        assigned_apps: exists
          ? prev.assigned_apps.filter((id) => id !== appId)
          : [...prev.assigned_apps, appId],
      };
    });
  };

  const handleSaveUser = async () => {
    if (!form.first_name.trim() || !form.last_name.trim() || !form.email.trim()) {
      notify(_t("Validation"), _t("First Name, Last Name, and Email are required."));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      notify(_t("Validation"), _t("Please enter a valid email address."));
      return;
    }
    if (form.contact.trim()) {
      const digits = form.contact.replace(/\D/g, '').length;
      if (!/^\+?[0-9\s\-()]+$/.test(form.contact.trim()) || digits < 7 || digits > 15) {
        notify(_t("Validation"), _t("Please enter a valid contact number (7-15 digits)."));
        return;
      }
    }
    const isCreate = !editingUser;
    if (isCreate && form.password.length < 6) {
      notify(_t("Validation"), _t("Password must be at least 6 characters."));
      return;
    }
    if (isCreate && form.role !== 'Superadmin' && !form.tenant_id) {
      notify(_t("Validation"), _t("Please select an organization (Tenant) for this user."));
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...(editingUser ? { id: editingUser.id } : { password: form.password }),
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        contact: form.contact.trim(),
        gender: form.gender,
        address: form.address.trim(),
        role: form.role,
        tenant_id: form.tenant_id ? parseInt(form.tenant_id, 10) : null,
        assigned_apps: form.assigned_apps,
      };

      const res = await apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || (isCreate ? 'User created successfully.' : 'User details updated.'));
        setModalOpen(false);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Failed to save user.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || _t("Network error while saving user."));
    } finally {
      setSaving(false);
    }
  };

  const openPasswordModal = (u: any) => {
    setPwUser(u);
    setNewPassword('');
    setConfirmPassword('');
    setShowResetPass(false);
  };

  const handleResetPw = async () => {
    if (!pwUser || newPassword.length < 6) {
      notify(_t("Validation"), _t("New password must be at least 6 characters."));
      return;
    }
    if (newPassword !== confirmPassword) {
      notify(_t("Validation"), _t("Passwords do not match."));
      return;
    }
    setPwSaving(true);
    try {
      const res = await apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify({
          action: 'superadmin_reset_password',
          user_id: pwUser.id,
          new_password: newPassword,
        }),
      });
      if (res.success) {
        notify(_t("Password Reset"), `Password updated for ${pwUser.first_name} ${pwUser.last_name}.`);
        setPwUser(null);
        setNewPassword('');
        setConfirmPassword('');
      } else {
        notify(_t("Error"), res.error || 'Could not reset password.');
      }
    } catch {
      notify(_t("Error"), _t("Network error while resetting password."));
    } finally {
      setPwSaving(false);
    }
  };

  const totalUsers = users.length;
  const uniqueTenantsCount = useMemo(
    () => new Set(users.filter((u) => u.tenant_id).map((u) => u.tenant_id)).size,
    [users]
  );
  const adminUsers = users.filter((u) => u.role === 'Admin').length;
  const staffUsers = users.filter((u) => u.role !== 'Admin' && u.role !== 'Superadmin').length;

  const filtered = useMemo(() => {
    return users.filter((u) => {
      if (tenantFilter !== 'all' && String(u.tenant_id) !== String(tenantFilter)) return false;
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        `${u.first_name || ''} ${u.last_name || ''}`.toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.contact || '').toLowerCase().includes(q) ||
        (u.tenant_name || '').toLowerCase().includes(q) ||
        (u.role || '').toLowerCase().includes(q)
      );
    });
  }, [users, tenantFilter, roleFilter, search]);

  const hasFilters = Boolean(search.trim()) || tenantFilter !== 'all' || roleFilter !== 'all';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={filtered}
        keyExtractor={(u) => String(u.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 28 }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {/* 4 KPI Cards */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard label={_t("Total Users")} value={totalUsers} icon={<Users size={17} color={colors.accent} />} />
              <KpiCard label={_t("Active Tenants")} value={uniqueTenantsCount} icon={<Building2 size={17} color={colors.info} />} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard label={_t("Tenant Admins")} value={adminUsers} icon={<Shield size={17} color={colors.success} />} />
              <KpiCard label={_t("Staff / Assoc")} value={staffUsers} icon={<Users size={17} color={colors.warning} />} />
            </View>

            {/* Search + Refresh + Add Toolbar */}
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <FieldInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder={_t("Search by name, email, or contact...")}
                />
              </View>
              <TouchableOpacity
                onPress={loadData}
                style={{
                  height: 44,
                  width: 44,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.card,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <RefreshCw size={16} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={openCreateModal}
                style={{
                  height: 44,
                  paddingHorizontal: 14,
                  borderRadius: 10,
                  backgroundColor: colors.primary,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <UserPlus size={16} color={colors.primaryText} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primaryText }}>{_t("Add")}</Text>
              </TouchableOpacity>
            </View>

            {/* Tenant Filter Row */}
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              <Button
                title={`All Orgs (${tenants.length})`}
                variant={tenantFilter === 'all' ? 'primary' : 'outline'}
                style={{ height: 32, paddingHorizontal: 10 }}
                onPress={() => setTenantFilter('all')}
              />
              {tenants.map((t) => (
                <Button
                  key={t.id}
                  title={t.name}
                  variant={tenantFilter === String(t.id) ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => setTenantFilter(String(t.id))}
                />
              ))}
            </ScrollView>

            {/* Role Filter Row */}
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {['all', ...ROLE_OPTIONS].map((r) => (
                <Button
                  key={r}
                  title={r === 'all' ? _t("All Roles") : r}
                  variant={roleFilter === r ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => setRoleFilter(r)}
                />
              ))}
              {hasFilters ? (
                <Button
                  title={_t("Clear")}
                  variant="ghost"
                  style={{ height: 32, paddingHorizontal: 8 }}
                  onPress={() => {
                    setSearch('');
                    setTenantFilter('all');
                    setRoleFilter('all');
                  }}
                />
              ) : null}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? _t("Loading user accounts...") : _t("No user accounts match your criteria.")}
            </Text>
          </Card>
        }
        renderItem={({ item: u }) => (
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, flex: 1 }}>
                {u.first_name} {u.last_name}
              </Text>
              <Badge
                label={u.role || 'User'}
                tone={u.role === 'Superadmin' ? 'warning' : u.role === 'Admin' ? 'success' : 'info'}
              />
            </View>

            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Mail size={12} color={colors.textSubtle} />
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{u.email}</Text>
              </View>
              {u.contact ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Phone size={12} color={colors.textSubtle} />
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    {u.contact} {u.gender ? `• ${u.gender}` : ''}
                  </Text>
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Building2 size={12} color={colors.textSubtle} />
                  <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                    {u.tenant_name || (u.role === 'Superadmin' ? 'System Platform' : 'No Tenant')}
                  </Text>
                </View>
                {u.created_at ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Calendar size={11} color={colors.textSubtle} />
                    <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                      {new Date(u.created_at).toLocaleDateString()}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {/* Assigned App Modules */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {Array.isArray(u.assigned_apps) && u.assigned_apps.length > 0 ? (
                u.assigned_apps.map((appId: string) => (
                  <Badge key={appId} label={String(appId).toUpperCase()} tone="neutral" />
                ))
              ) : (
                <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("All Modules")}</Text>
              )}
            </View>

            {/* Row Action Buttons: Edit + Password */}
            <View style={{ flexDirection: 'row', gap: 8, paddingTop: 4 }}>
              <Button
                title={_t("Edit")}
                variant="outline"
                style={{ flex: 1, height: 34 }}
                icon={<Edit3 size={13} color={colors.text} />}
                onPress={() => openEditModal(u)}
              />
              <Button
                title={_t("Password")}
                variant="outline"
                style={{ flex: 1, height: 34 }}
                icon={<Key size={13} color={colors.warning} />}
                onPress={() => openPasswordModal(u)}
              />
            </View>
          </Card>
        )}
      />

      {/* CREATE / EDIT USER MODAL */}
      <KeyboardModal visible={modalOpen} onRequestClose={() => setModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {editingUser ? `Edit Profile: ${editingUser.first_name} ${editingUser.last_name}` : _t("Create User Account")}
              </Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("First Name *")}
                    value={form.first_name}
                    onChangeText={(v) => setForm((p) => ({ ...p, first_name: v }))}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Last Name *")}
                    value={form.last_name}
                    onChangeText={(v) => setForm((p) => ({ ...p, last_name: v }))}
                  />
                </View>
              </View>

              <FieldInput
                label={_t("Email Address *")}
                value={form.email}
                onChangeText={(v) => setForm((p) => ({ ...p, email: v }))}
                autoCapitalize="none"
                keyboardType="email-address"
              />

              <FieldInput
                label={_t("Contact Number")}
                value={form.contact}
                onChangeText={(v) => setForm((p) => ({ ...p, contact: v }))}
                keyboardType="phone-pad"
              />

              {!editingUser ? (
                <View style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Initial Password *")}</Text>
                    <TouchableOpacity
                      onPress={() => {
                        setForm((p) => ({ ...p, password: generateStrongPassword() }));
                        setShowCreatePass(true);
                      }}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                    >
                      <Sparkles size={12} color={colors.warning} />
                      <Text style={{ fontSize: 11, fontWeight: '700', color: colors.accent }}>{_t("Generate Strong")}</Text>
                    </TouchableOpacity>
                  </View>
                  <FieldInput
                    value={form.password}
                    onChangeText={(v) => setForm((p) => ({ ...p, password: v }))}
                    placeholder={_t("Minimum 6 characters")}
                    enableSpeech={false} secureTextEntry={!showCreatePass}
                    rightSlot={
                      <TouchableOpacity onPress={() => setShowCreatePass((v) => !v)} style={{ paddingHorizontal: 8 }}>
                        {showCreatePass ? <EyeOff size={16} color={colors.textMuted} /> : <Eye size={16} color={colors.textMuted} />}
                      </TouchableOpacity>
                    }
                  />
                </View>
              ) : null}

              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("System Role")}</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                {ROLE_OPTIONS.map((r) => (
                  <Button
                    key={r}
                    title={r}
                    variant={form.role === r ? 'primary' : 'outline'}
                    style={{ height: 32, paddingHorizontal: 10 }}
                    onPress={() => setForm((p) => ({ ...p, role: r }))}
                  />
                ))}
              </View>

              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Assigned Organization (Tenant)")}</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                <Button
                  title={_t("No Tenant (System User)")}
                  variant={form.tenant_id === '' ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => setForm((p) => ({ ...p, tenant_id: '' }))}
                />
                {tenants.map((t) => (
                  <Button
                    key={t.id}
                    title={`${t.name} (#${t.id})`}
                    variant={form.tenant_id === String(t.id) ? 'primary' : 'outline'}
                    style={{ height: 32, paddingHorizontal: 10 }}
                    onPress={() => setForm((p) => ({ ...p, tenant_id: String(t.id) }))}
                  />
                ))}
              </View>

              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Gender")}</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {['Male', 'Female', 'Other'].map((g) => (
                  <Button
                    key={g}
                    title={g}
                    variant={form.gender === g ? 'primary' : 'outline'}
                    style={{ flex: 1, height: 32 }}
                    onPress={() => setForm((p) => ({ ...p, gender: g }))}
                  />
                ))}
              </View>

              <FieldInput
                label={_t("Address")}
                value={form.address}
                onChangeText={(v) => setForm((p) => ({ ...p, address: v }))}
                placeholder={_t("Optional physical address")}
              />

              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Accessible App Modules")}</Text>
              <View style={{ gap: 8 }}>
                {availableApps.map((app) => {
                  const isChecked = form.assigned_apps.includes(app.id);
                  return (
                    <TouchableOpacity
                      key={app.id}
                      onPress={() => toggleAppAssignment(app.id)}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: 12,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: isChecked ? colors.primary : colors.border,
                        backgroundColor: isChecked ? colors.cardMuted : colors.card,
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{app.name}</Text>
                      {isChecked ? <Check size={16} color={colors.success} /> : null}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Button
                title={editingUser ? _t("Save Changes") : _t("Create User")}
                onPress={handleSaveUser}
                loading={saving}
                style={{ marginTop: 6 }}
              />
            </ScrollView>
          </Card>
      </KeyboardModal>

      {/* DIRECT PASSWORD RESET MODAL */}
      <KeyboardModal visible={Boolean(pwUser)} onRequestClose={() => setPwUser(null)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', gap: 12, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("Reset Password")}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {pwUser?.first_name} {pwUser?.last_name} ({pwUser?.email})
                </Text>
              </View>
              <TouchableOpacity onPress={() => setPwUser(null)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14 }}>
              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("New Password *")}</Text>
                  <TouchableOpacity
                    onPress={() => {
                      const p = generateStrongPassword();
                      setNewPassword(p);
                      setConfirmPassword(p);
                      setShowResetPass(true);
                    }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                  >
                    <Sparkles size={12} color={colors.warning} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.accent }}>{_t("Generate Strong")}</Text>
                  </TouchableOpacity>
                </View>
                <FieldInput
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder={_t("Enter at least 6 characters")}
                  enableSpeech={false} secureTextEntry={!showResetPass}
                  rightSlot={
                    <TouchableOpacity onPress={() => setShowResetPass((v) => !v)} style={{ paddingHorizontal: 8 }}>
                      {showResetPass ? <EyeOff size={16} color={colors.textMuted} /> : <Eye size={16} color={colors.textMuted} />}
                    </TouchableOpacity>
                  }
                />
              </View>

              <FieldInput
                label={_t("Confirm New Password *")}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder={_t("Re-enter new password")}
                enableSpeech={false} secureTextEntry={!showResetPass}
              />

              <Button title={_t("Set Password Now")} onPress={handleResetPw} loading={pwSaving} />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
