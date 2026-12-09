import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Linking,
} from 'react-native';
import {
  Users,
  Plus,
  Mail,
  Phone,
  MapPin,
  Edit3,
  Trash2,
  Download,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import {
  Card,
  Button,
  FieldInput,
  KpiCard,
  KeyboardModal,
} from '../../../src/components/ui/Primitives';
import { isInventoryManager } from '../../../src/constants/inventory';
import { confirmAction, exportCsvContent, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function InventorySuppliersScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const canAccess =
    isInventoryManager(user?.role) ||
    ['Accountant', 'Accounting'].includes(user?.role || '');

  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/inventory/suppliers');
      if (res.success && Array.isArray(res.data)) setSuppliers(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canAccess) loadSuppliers();
  }, [canAccess, loadSuppliers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) =>
      `${s.name || ''} ${s.contact_name || ''} ${s.email || ''} ${s.phone || ''} ${s.address || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [suppliers, search]);

  const reachableCount = useMemo(
    () => suppliers.filter((s) => Boolean(s.email || s.phone)).length,
    [suppliers]
  );

  if (!canAccess) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 20 }}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
          <ShieldAlert size={36} color={colors.warning} />
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Restricted Access")}</Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>
            {_t("Vendor and Supplier Directory management is restricted to Managers & Admins.")}
          </Text>
          <Button title={_t("Back to Inventory")} onPress={() => router.replace('/(app)/inventory' as any)} />
        </Card>
      </View>
    );
  }

  const openModal = (sup: any | null = null) => {
    setEditing(sup);
    setName(sup?.name || '');
    setContactName(sup?.contact_name || '');
    setEmail(sup?.email || '');
    setPhone(sup?.phone || '');
    setAddress(sup?.address || '');
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      notify(_t("Validation"), _t("Supplier Company Name is required."));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...(editing ? { id: editing.id } : {}),
        name: name.trim(),
        contact_name: contactName.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        address: address.trim() || null,
      };
      const res = await apiFetch('/inventory/suppliers', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      if (res.success) {
        notify(_t("Saved"), editing ? 'Supplier profile updated.' : 'New supplier onboarded.');
        setModalOpen(false);
        loadSuppliers();
      } else {
        notify(_t("Error"), res.error || 'Could not save supplier.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (sup: any) => {
    const ok = await confirmAction(_t("Delete Supplier"), `Remove "${sup.name}" from directory?`);
    if (!ok) return;
    try {
      const res = await apiFetch(`/inventory/suppliers?id=${sup.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), `${sup.name} removed.`);
        loadSuppliers();
      } else {
        notify(_t("Blocked"), res.error || 'Cannot delete supplier.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    }
  };

  const handleExport = async () => {
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['id', 'name', 'contact_name', 'email', 'phone', 'address'].join(','),
      ...filtered.map((s) => [s.id, esc(s.name), esc(s.contact_name), esc(s.email), esc(s.phone), esc(s.address)].join(',')),
    ];
    await exportCsvContent('suppliers_directory.csv', rows.join('\n'));
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadSuppliers} />}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("Vendor Directory")}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {_t("Procurement suppliers & direct contacts")}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Button
                  title=""
                  variant="outline"
                  style={{ width: 34, height: 34, paddingHorizontal: 0 }}
                  icon={<RefreshCw size={13} color={colors.text} />}
                  onPress={loadSuppliers}
                />
                <Button
                  title=""
                  variant="outline"
                  style={{ width: 34, height: 34, paddingHorizontal: 0 }}
                  icon={<Download size={13} color={colors.text} />}
                  onPress={handleExport}
                />
                <Button
                  title={_t("Add")}
                  style={{ height: 34, paddingHorizontal: 12 }}
                  icon={<Plus size={14} color={colors.primaryText} />}
                  onPress={() => openModal(null)}
                />
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("Total Vendors")}
                value={suppliers.length}
                tone="accent"
                icon={<Users size={15} color={colors.accent} />}
              />
              <KpiCard
                label={_t("Reachable")}
                value={reachableCount}
                tone="success"
                icon={<Phone size={15} color={colors.success} />}
              />
            </View>

            <FieldInput
              placeholder={_t("Search company, contact name, email or city...")}
              value={search}
              onChangeText={setSearch}
            />
          </View>
        }
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', paddingVertical: 28, gap: 8 }}>
            <Users size={28} color={colors.textMuted} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("No suppliers found")}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {_t("Tap Add to onboard a procurement vendor.")}
            </Text>
          </Card>
        }
        renderItem={({ item }) => (
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{item.name}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {item.contact_name ? `Contact: ${item.contact_name}` : _t("No primary contact named")}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => openModal(item)}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    backgroundColor: colors.cardMuted,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Edit3 size={14} color={colors.text} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleDelete(item)}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    backgroundColor: colors.dangerBg,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Trash2 size={14} color={colors.danger} />
                </TouchableOpacity>
              </View>
            </View>

            {item.address ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <MapPin size={13} color={colors.textMuted} />
                <Text style={{ fontSize: 12, color: colors.textMuted, flex: 1 }}>{item.address}</Text>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
              {item.phone ? (
                <TouchableOpacity
                  onPress={() => Linking.openURL(`tel:${item.phone}`)}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingVertical: 7,
                    paddingHorizontal: 10,
                    borderRadius: 9,
                    backgroundColor: colors.successBg,
                    borderWidth: 1,
                    borderColor: colors.successBorder,
                  }}
                >
                  <Phone size={13} color={colors.success} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }} numberOfLines={1}>
                    {item.phone}
                  </Text>
                </TouchableOpacity>
              ) : null}
              {item.email ? (
                <TouchableOpacity
                  onPress={() => Linking.openURL(`mailto:${item.email}`)}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingVertical: 7,
                    paddingHorizontal: 10,
                    borderRadius: 9,
                    backgroundColor: colors.infoBg,
                    borderWidth: 1,
                    borderColor: colors.infoBorder,
                  }}
                >
                  <Mail size={13} color={colors.info} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.info }} numberOfLines={1}>
                    {item.email}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </Card>
        )}
      />

      <KeyboardModal visible={modalOpen} onRequestClose={() => setModalOpen(false)}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24, gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
              {editing ? _t("Edit Supplier") : _t("New Supplier")}
            </Text>
            <TouchableOpacity onPress={() => setModalOpen(false)}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10 }}>
            <FieldInput label={_t("Company Name *")} value={name} onChangeText={setName} placeholder={_t("e.g. Apex Global Supplies")} />
            <FieldInput label={_t("Contact Person")} value={contactName} onChangeText={setContactName} placeholder={_t("e.g. Priya Sharma")} />
            <FieldInput
              label={_t("Email Address")}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder={_t("orders@supplier.com")}
            />
            <FieldInput label={_t("Phone Number")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+91 9876543210" />
            <FieldInput
              label={_t("Address")}
              value={address}
              onChangeText={setAddress}
              multiline
              numberOfLines={2}
              style={{ height: 64, textAlignVertical: 'top', paddingTop: 10 }}
              placeholder={_t("Industrial Park, City...")}
            />
            <Button title={editing ? _t("Save Changes") : _t("Create Supplier")} loading={saving} onPress={handleSave} />
          </ScrollView>
        </Card>
      </KeyboardModal>
    </View>
  );
}
