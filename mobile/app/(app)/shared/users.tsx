import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  Switch,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  UserPlus,
  Mail,
  Phone,
  MapPin,
  Edit2,
  Trash2,
  UserCheck,
  Upload,
  Check,
  X,
  User,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch, getDefaultApiBaseUrl } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { useAuth } from '../../../src/context/AuthContext';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../../../src/components/ui/Primitives';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { getStorageItem, setStorageItem } from '../../../src/utils/storage';
import { useI18n } from '../../../src/i18n/I18nContext';

const ROLE_OPTIONS = ['Admin', 'Manager', 'Sales Associate', 'Employee'];
const GENDER_OPTIONS = ['Male', 'Female', 'Other', 'Prefer not to say'];

const APP_DETAILS: Record<string, { name: string; desc: string }> = {
  crm: {
    name: 'Lead & Sales Intelligence (CRM)',
    desc: 'Pipeline management, activity logging, and revenue analytics.',
  },
  hrms: {
    name: 'Human Resource Management (HRMS)',
    desc: 'Employee directory, attendance trackers, leaves, and payroll.',
  },
  accounting: {
    name: 'Double-Entry Financial Ledger',
    desc: 'Invoicing, bookkeeping accounts, and tax reporting.',
  },
  inventory: {
    name: 'Smart Inventory & Warehouse Control',
    desc: 'Stock levels, barcode cataloging, and purchase orders.',
  },
  servicedesk: {
    name: 'Service Desk & Ticketing',
    desc: 'Support SLA tracking, ticketing queue, and client resolution.',
  },
};

const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

const validatePhone = (phone: string) => {
  if (!phone.trim()) return true;
  const trimmed = phone.trim();
  if (!/^\+?[0-9\s\-()]{7,20}$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '').length;
  return digits >= 7 && digits <= 15;
};

export default function UsersManagementScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { colors } = useTheme();
  const { user: currentUser, fetchUser } = useAuth();
  const activeRole = currentUser?.role || '';
  const availableApps = useMemo(
    () =>
      Array.isArray(currentUser?.apps) && currentUser!.apps.length > 0
        ? currentUser!.apps
        : ['crm', 'hrms', 'accounting', 'inventory', 'servicedesk'],
    [currentUser]
  );

  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'Profile' | 'Apps'>('Profile');
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [photoAsset, setPhotoAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    contact: '',
    gender: 'Male',
    address: '',
    password: '',
    role: 'Sales Associate',
    assigned_apps: [] as string[],
    is_active: true,
    sync_to_hrms: false,
    emp_code: '' as string | null,
  });

  const apiBase = getDefaultApiBaseUrl();

  const resolveAvatarUrl = (path?: string | null) => {
    if (!path) return null;
    if (
      path.startsWith('data:') ||
      path.startsWith('blob:') ||
      path.startsWith('file:') ||
      path.startsWith('http')
    ) {
      return path;
    }
    return `${apiBase}/${path.replace(/^\/+/, '')}`;
  };

  const getInitials = (u: any) =>
    `${(u.first_name || '').charAt(0)}${(u.last_name || '').charAt(0)}`.toUpperCase() || 'U';

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/users');
      if (res.success && Array.isArray(res.data)) setUsers(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openAddModal = () => {
    setEditingUserId(null);
    setModalTab('Profile');
    setPhotoAsset(null);
    setPhotoPreview(null);
    setForm({
      first_name: '',
      last_name: '',
      email: '',
      contact: '',
      gender: 'Male',
      address: '',
      password: '',
      role: 'Sales Associate',
      assigned_apps: availableApps.includes('crm') ? ['crm'] : [],
      is_active: true,
      sync_to_hrms: false,
      emp_code: null,
    });
    setModalOpen(true);
  };

  const openEditModal = (u: any) => {
    setEditingUserId(u.id);
    setModalTab('Profile');
    setPhotoAsset(null);
    setPhotoPreview(resolveAvatarUrl(u.profile_photo));
    setForm({
      first_name: u.first_name || '',
      last_name: u.last_name || '',
      email: u.email || '',
      contact: u.contact || '',
      gender: u.gender || 'Male',
      address: u.address || '',
      password: '',
      role: u.role || 'Sales Associate',
      assigned_apps: Array.isArray(u.assigned_apps) ? u.assigned_apps : [],
      is_active: Number(u.is_active ?? 1) !== 0,
      sync_to_hrms: Boolean(u.employee_id),
      emp_code: u.emp_code || null,
    });
    setModalOpen(true);
  };

  const handlePickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted && Platform.OS !== 'web') {
      notify(_t("Permission Needed"), _t("Please allow photo library access to upload a profile picture."));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets && result.assets[0]) {
      const asset = result.assets[0];
      setPhotoAsset(asset);
      setPhotoPreview(asset.uri);
    }
  };

  const handleSaveUser = async () => {
    if (!form.first_name.trim() || !form.last_name.trim() || !form.email.trim()) {
      setModalTab('Profile');
      notify(_t("Validation"), _t("First Name, Last Name, and Email Address are required."));
      return;
    }
    if (!validateEmail(form.email)) {
      setModalTab('Profile');
      notify(_t("Validation"), _t("Please enter a valid email address."));
      return;
    }
    if (form.contact && !validatePhone(form.contact)) {
      setModalTab('Profile');
      notify(_t("Validation"), _t("Please enter a valid contact number (7-15 digits)."));
      return;
    }
    if (editingUserId === null && !form.password.trim()) {
      setModalTab('Profile');
      notify(_t("Validation"), _t("Password is required for new accounts."));
      return;
    }

    setSaving(true);
    try {
      let res: any;
      if (photoAsset) {
        const fd = new FormData();
        if (editingUserId !== null) fd.append('id', String(editingUserId));
        fd.append('first_name', form.first_name.trim());
        fd.append('last_name', form.last_name.trim());
        fd.append('email', form.email.trim());
        fd.append('contact', form.contact.trim());
        fd.append('gender', form.gender);
        fd.append('address', form.address.trim());
        fd.append('role', form.role);
        fd.append('assigned_apps', JSON.stringify(form.assigned_apps));
        fd.append('is_active', form.is_active ? '1' : '0');
        fd.append('sync_to_hrms', form.sync_to_hrms ? '1' : '0');
        if (form.password.trim()) fd.append('password', form.password.trim());

        const fileName = photoAsset.fileName || `user_photo_${Date.now()}.jpg`;
        const mimeType = photoAsset.mimeType || 'image/jpeg';

        if (Platform.OS === 'web') {
          const blob = await fetch(photoAsset.uri).then((r) => r.blob());
          fd.append('profile_photo', blob, fileName);
        } else {
          fd.append('profile_photo', {
            uri: photoAsset.uri,
            name: fileName,
            type: mimeType,
          } as any);
        }

        res = await apiFetch('/users', {
          method: 'POST',
          body: fd,
        });
      } else {
        res = await apiFetch('/users', {
          method: 'POST',
          body: JSON.stringify({
            ...(editingUserId !== null ? { id: editingUserId } : {}),
            ...(form.password.trim() ? { password: form.password.trim() } : {}),
            first_name: form.first_name.trim(),
            last_name: form.last_name.trim(),
            email: form.email.trim(),
            contact: form.contact.trim(),
            gender: form.gender,
            address: form.address.trim(),
            role: form.role,
            assigned_apps: form.assigned_apps,
            is_active: form.is_active,
            sync_to_hrms: form.sync_to_hrms,
          }),
        });
      }

      if (res.success) {
        if (editingUserId === null && res.email_error) {
          notify(_t("Created (Email Warning)"), `User saved, but welcome email failed: ${res.email_error}`);
        } else {
          notify(_t("Success"), res.message || (editingUserId !== null ? 'User updated.' : 'User created.'));
        }
        setModalOpen(false);
        loadUsers();
      } else {
        notify(_t("Error"), res.error || 'Could not save user.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || _t("Network error saving user."));
    } finally {
      setSaving(false);
    }
  };

  const handleImpersonate = async (u: any) => {
    const ok = await confirmAction(
      _t("Impersonate User"),
      `Sign in as ${u.first_name} ${u.last_name} (${u.role})?`,
      'Impersonate'
    );
    if (!ok) return;

    try {
      const currentToken = await getStorageItem('crm_token');
      const res = await apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify({ action: 'impersonate', user_id: u.id }),
      });
      if (res.success && res.token) {
        if (currentToken) {
          if (activeRole === 'Superadmin') {
            await setStorageItem('crm_superadmin_token', currentToken);
          } else {
            await setStorageItem('crm_tenant_admin_token', currentToken);
          }
        }
        await setStorageItem('crm_token', res.token);
        await fetchUser(res.token);
        notify(_t("Impersonating"), `Signed in as ${u.first_name} ${u.last_name}`);
        router.replace('/' as any);
      } else {
        notify(_t("Error"), res.error || 'Failed to impersonate user.');
      }
    } catch {
      notify(_t("Error"), _t("Network error during impersonation."));
    }
  };

  const handleDeleteUser = async (u: any) => {
    const full = `${u.first_name || ''} ${u.last_name || ''}`.trim();
    const ok = await confirmAction(
      _t("Delete User"),
      `Are you sure you want to remove "${full}"?`,
      'Delete',
      true
    );
    if (!ok) return;

    try {
      const res = await apiFetch(`/users?id=${u.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), _t("User deleted successfully."));
        loadUsers();
      } else {
        notify(_t("Error"), res.error || 'Could not delete user.');
      }
    } catch {
      notify(_t("Error"), _t("Network error deleting user."));
    }
  };

  const toggleApp = (appId: string) => {
    setForm((prev) => ({
      ...prev,
      assigned_apps: prev.assigned_apps.includes(appId)
        ? prev.assigned_apps.filter((a) => a !== appId)
        : [...prev.assigned_apps, appId],
    }));
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (!q) return true;
      return `${u.first_name || ''} ${u.last_name || ''} ${u.email || ''} ${u.role || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [users, search]);

  const isRoleLocked = editingUserId !== null && activeRole !== 'Superadmin' && form.role === 'Admin';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={filtered}
        keyExtractor={(u) => String(u.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadUsers} />}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("User Management")}</Text>
                <Badge label={String(filtered.length)} tone="neutral" />
              </View>
              <TouchableOpacity
                onPress={openAddModal}
                style={{
                  height: 38,
                  paddingHorizontal: 14,
                  borderRadius: 10,
                  backgroundColor: colors.primary,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <UserPlus size={15} color={colors.primaryText} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primaryText }}>{_t("Add User")}</Text>
              </TouchableOpacity>
            </View>

            <FieldInput
              value={search}
              onChangeText={setSearch}
              placeholder={_t("Search by name, email, or role...")}
            />
          </View>
        }
        ListEmptyComponent={
          <Card>
            <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 20 }}>
              {_t("No team members match your search.")}
            </Text>
          </Card>
        }
        renderItem={({ item }) => {
          const avatarUrl = resolveAvatarUrl(item.profile_photo);
          const apps = Array.isArray(item.assigned_apps) ? item.assigned_apps : [];
          const isSelf = currentUser && Number(currentUser.id) === Number(item.id);
          const roleTone = item.role === 'Admin' ? 'info' : item.role === 'Manager' ? 'warning' : 'neutral';

          return (
            <Card style={{ gap: 10 }}>
              {/* Top Row: Avatar + Name/Gender + Role */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    backgroundColor: colors.cardMuted,
                    borderWidth: 1,
                    borderColor: colors.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {avatarUrl ? (
                    <Image source={{ uri: avatarUrl }} style={{ width: '100%', height: '100%' }} />
                  ) : (
                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>{getInitials(item)}</Text>
                  )}
                </View>

                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                      {item.first_name} {item.last_name}
                    </Text>
                    {item.emp_code ? <Badge label={item.emp_code} tone="success" /> : null}
                    {Number(item.is_active ?? 1) === 0 ? <Badge label={_t("Disabled")} tone="danger" /> : null}
                  </View>
                  <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                    {item.gender || 'Not specified'}
                  </Text>
                </View>

                <Badge label={item.role || 'Sales Associate'} tone={roleTone} />
              </View>

              {/* Contact & Address Details */}
              <View style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Mail size={12} color={colors.textSubtle} />
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>{item.email}</Text>
                </View>
                {item.contact ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Phone size={12} color={colors.textSubtle} />
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>{item.contact}</Text>
                  </View>
                ) : null}
                {item.address ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <MapPin size={12} color={colors.textSubtle} />
                    <Text style={{ fontSize: 12, color: colors.textMuted }} numberOfLines={1}>
                      {item.address}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Assigned Modules */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSubtle }}>{_t("Modules:")}</Text>
                {apps.length > 0 ? (
                  apps.map((appId: string) => (
                    <Badge key={appId} label={String(appId).toUpperCase()} tone="neutral" />
                  ))
                ) : (
                  <Text style={{ fontSize: 11, color: colors.textSubtle, fontStyle: 'italic' }}>{_t("None assigned")}</Text>
                )}
              </View>

              {/* Row Actions: Impersonate, Edit, Delete */}
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'flex-end',
                  gap: 8,
                  paddingTop: 8,
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                }}
              >
                {!isSelf ? (
                  <Button
                    title={_t("Impersonate")}
                    variant="outline"
                    style={{ height: 32, paddingHorizontal: 10 }}
                    icon={<UserCheck size={12} color={colors.info} />}
                    onPress={() => handleImpersonate(item)}
                  />
                ) : null}
                <Button
                  title={_t("Edit")}
                  variant="outline"
                  style={{ height: 32, paddingHorizontal: 10 }}
                  icon={<Edit2 size={12} color={colors.text} />}
                  onPress={() => openEditModal(item)}
                />
                {!isSelf ? (
                  <Button
                    title={_t("Delete")}
                    variant="danger"
                    style={{ height: 32, paddingHorizontal: 10 }}
                    icon={<Trash2 size={12} color="#ffffff" />}
                    onPress={() => handleDeleteUser(item)}
                  />
                ) : null}
              </View>
            </Card>
          );
        }}
      />

      {/* Create / Edit User Modal */}
      <KeyboardModal visible={modalOpen} onRequestClose={() => setModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '90%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                {editingUserId !== null ? _t("Edit User Account") : _t("Create User Account")}
              </Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Profile / Apps Tabs */}
            <View
              style={{
                flexDirection: 'row',
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
                marginBottom: 12,
              }}
            >
              {(['Profile', 'Apps'] as const).map((tab) => {
                const active = modalTab === tab;
                return (
                  <TouchableOpacity
                    key={tab}
                    onPress={() => setModalTab(tab)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      borderBottomWidth: 2,
                      borderBottomColor: active ? colors.primary : 'transparent',
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: active ? colors.text : colors.textMuted }}>
                      {tab === 'Profile' ? _t("User Profile") : `Application Access (${form.assigned_apps.length})`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
              {modalTab === 'Profile' ? (
                <>
                  {/* Role Selector */}
                  <View style={{ gap: 6 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                      {_t("Role")} {isRoleLocked ? '(Admin locked)' : ''}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      {ROLE_OPTIONS.map((r) => {
                        const active = form.role === r;
                        return (
                          <TouchableOpacity
                            key={r}
                            disabled={isRoleLocked}
                            onPress={() => setForm({ ...form, role: r })}
                            style={{
                              paddingHorizontal: 12,
                              paddingVertical: 7,
                              borderRadius: 8,
                              borderWidth: 1,
                              borderColor: active ? colors.primary : colors.border,
                              backgroundColor: active ? colors.primary : colors.card,
                              opacity: isRoleLocked ? 0.6 : 1,
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '700', color: active ? colors.primaryText : colors.text }}>
                              {r}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <FieldInput
                        label={_t("First Name *")}
                        value={form.first_name}
                        onChangeText={(v) => setForm({ ...form, first_name: v })}
                        placeholder={_t("Jane")}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <FieldInput
                        label={_t("Last Name *")}
                        value={form.last_name}
                        onChangeText={(v) => setForm({ ...form, last_name: v })}
                        placeholder={_t("Doe")}
                      />
                    </View>
                  </View>

                  <FieldInput
                    label={_t("Email Address *")}
                    value={form.email}
                    onChangeText={(v) => setForm({ ...form, email: v })}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder={_t("jane.doe@company.com")}
                  />

                  <FieldInput
                    label={_t("Contact Number")}
                    value={form.contact}
                    onChangeText={(v) => setForm({ ...form, contact: v })}
                    keyboardType="phone-pad"
                    placeholder="+91 9876543210"
                  />

                  {/* Gender */}
                  <View style={{ gap: 6 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                      {_t("Gender")}
                    </Text>
                    <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                      {GENDER_OPTIONS.map((g) => {
                        const active = form.gender === g;
                        return (
                          <TouchableOpacity
                            key={g}
                            onPress={() => setForm({ ...form, gender: g })}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 6,
                              borderRadius: 8,
                              borderWidth: 1,
                              borderColor: active ? colors.primary : colors.border,
                              backgroundColor: active ? colors.primary : colors.card,
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '600', color: active ? colors.primaryText : colors.text }}>
                              {g}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  <FieldInput
                    label={editingUserId !== null ? 'Password (leave blank to keep unchanged)' : 'Password *'}
                    value={form.password}
                    onChangeText={(v) => setForm({ ...form, password: v })}
                    secureTextEntry
                    placeholder="••••••••"
                  />

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: 10,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.cardMuted,
                    }}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                        {_t("Link to HRMS Employee Directory")} {form.emp_code ? `(${form.emp_code})` : ''}
                      </Text>
                      <Text style={{ fontSize: 10, color: colors.textSubtle }}>
                        {_t("Automatically creates or updates their employee profile in HRMS.")}
                      </Text>
                    </View>
                    <Switch
                      value={Boolean(form.sync_to_hrms || form.assigned_apps.includes('hrms'))}
                      onValueChange={(v) => setForm({ ...form, sync_to_hrms: v })}
                    />
                  </View>

                  {editingUserId !== null && (!currentUser || Number(currentUser.id) !== Number(editingUserId)) ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: 10,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: colors.cardMuted,
                      }}
                    >
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                          {_t("Account Active (Allow Sign In)")}
                        </Text>
                        <Text style={{ fontSize: 10, color: colors.textSubtle }}>
                          {_t("Disable to block login while keeping history.")}
                        </Text>
                      </View>
                      <Switch
                        value={Boolean(form.is_active)}
                        onValueChange={(v) => setForm({ ...form, is_active: v })}
                      />
                    </View>
                  ) : null}

                  <FieldInput
                    label={_t("Address")}
                    value={form.address}
                    onChangeText={(v) => setForm({ ...form, address: v })}
                    multiline
                    placeholder={_t("Street, city, state, zip...")}
                  />

                  {/* Profile Photo Picker */}
                  <View style={{ gap: 6 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                      {_t("Profile Photo")}
                    </Text>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        padding: 10,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: colors.cardMuted,
                      }}
                    >
                      <View
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 24,
                          backgroundColor: colors.card,
                          borderWidth: 1,
                          borderColor: colors.border,
                          alignItems: 'center',
                          justifyContent: 'center',
                          overflow: 'hidden',
                        }}
                      >
                        {photoPreview ? (
                          <Image source={{ uri: photoPreview }} style={{ width: '100%', height: '100%' }} />
                        ) : (
                          <User size={20} color={colors.textSubtle} />
                        )}
                      </View>
                      <View style={{ flex: 1, gap: 4 }}>
                        <Button
                          title={_t("Choose Photo")}
                          variant="outline"
                          style={{ height: 34, paddingHorizontal: 12 }}
                          icon={<Upload size={13} color={colors.text} />}
                          onPress={handlePickPhoto}
                        />
                        <Text style={{ fontSize: 10, color: colors.textSubtle }}>
                          {_t("JPG, PNG, WEBP, GIF")}
                        </Text>
                      </View>
                    </View>
                  </View>
                </>
              ) : (
                <View style={{ gap: 8 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                    {_t("Provision Applications")}
                  </Text>
                  {availableApps.length === 0 ? (
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>
                      {_t("No applications allocated for this organization.")}
                    </Text>
                  ) : (
                    availableApps.map((appId) => {
                      const info = APP_DETAILS[appId] || {
                        name: appId.toUpperCase(),
                        desc: 'Application module access',
                      };
                      const checked = form.assigned_apps.includes(appId);
                      return (
                        <TouchableOpacity
                          key={appId}
                          onPress={() => toggleApp(appId)}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'flex-start',
                            gap: 10,
                            padding: 12,
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: checked ? colors.primary : colors.border,
                            backgroundColor: checked ? `${colors.primary}0D` : colors.card,
                          }}
                        >
                          <View
                            style={{
                              width: 20,
                              height: 20,
                              borderRadius: 6,
                              borderWidth: 2,
                              borderColor: checked ? colors.primary : colors.border,
                              backgroundColor: checked ? colors.primary : 'transparent',
                              alignItems: 'center',
                              justifyContent: 'center',
                              marginTop: 2,
                            }}
                          >
                            {checked ? <Check size={12} color={colors.primaryText} /> : null}
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{info.name}</Text>
                            <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{info.desc}</Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })
                  )}
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                <Button title={_t("Cancel")} variant="outline" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
                <Button
                  title={editingUserId !== null ? _t("Update User") : _t("Add User")}
                  onPress={handleSaveUser}
                  loading={saving}
                  style={{ flex: 1 }}
                />
              </View>
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
