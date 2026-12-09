import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  ScrollView,
  TouchableOpacity,
  Switch,
  Linking,
} from 'react-native';
import {
  Users,
  Building2,
  Mail,
  Phone,
  Globe,
  Plus,
  Download,
  RefreshCw,
  Eye,
  Edit2,
  Trash2,
  Copy,
  Star,
  TrendingUp,
  X,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import { confirmAction, exportCsvContent, notify, shareTextOrCopy } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type DirTab = 'contacts' | 'accounts';

const CONTACT_SOURCES = ['Manual', 'Website', 'Referral', 'LinkedIn', 'Cold Call', 'Event'];
const ACCOUNT_INDUSTRIES = [
  'Technology',
  'Finance',
  'Healthcare',
  'Real Estate',
  'Retail',
  'Manufacturing',
  'Logistics',
  'Education',
  'Other',
];
const ACCOUNT_STATUSES = ['Prospect', 'Customer', 'Partner', 'Inactive'];

export default function ContactsScreen() {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';

  const [activeTab, setActiveTab] = useState<DirTab>('contacts');
  const [contacts, setContacts] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [companyFilter, setCompanyFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'name-asc' | 'name-desc' | 'secondary'>('name-asc');
  const [loading, setLoading] = useState(true);

  // View Details Modal
  const [viewContact, setViewContact] = useState<any>(null);
  const [viewAccount, setViewAccount] = useState<any>(null);

  // Contact Add/Edit Modal
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<any>(null);
  const [savingContact, setSavingContact] = useState(false);
  const [contactForm, setContactForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    job_title: '',
    department: '',
    account_id: '',
    is_primary_contact: false,
    lead_source: 'Manual',
    status: 'Active',
    notes: '',
  });

  // Account Add/Edit Modal
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<any>(null);
  const [savingAccount, setSavingAccount] = useState(false);
  const [accountForm, setAccountForm] = useState({
    name: '',
    industry: 'Technology',
    website: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    country: 'India',
    annual_revenue: '',
    employee_count: '11-50',
    status: 'Prospect',
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, aRes] = await Promise.all([
        apiFetch('/contacts').catch(() => ({ success: false })),
        apiFetch('/accounts').catch(() => ({ success: false })),
      ]);
      if (cRes?.success && Array.isArray(cRes.data)) setContacts(cRes.data);
      if (aRes?.success && Array.isArray(aRes.data)) setAccounts(aRes.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const stats = useMemo(() => {
    const primaryCount = contacts.filter((c) => Boolean(c.is_primary_contact)).length;
    const totalPipeline = accounts.reduce((acc, a) => acc + (parseFloat(a.total_deal_value) || 0), 0);
    const withEmail = contacts.filter((c) => Boolean(c.email && String(c.email).trim())).length;
    const withPhone = contacts.filter((c) => Boolean(c.phone && String(c.phone).trim())).length;
    return {
      totalContacts: contacts.length,
      totalAccounts: accounts.length,
      primaryCount,
      totalPipeline,
      withEmail,
      withPhone,
    };
  }, [contacts, accounts]);

  const companiesList = useMemo(() => {
    const set = new Set<string>();
    contacts.forEach((c) => {
      if (c.company_name) set.add(c.company_name);
    });
    return Array.from(set).sort();
  }, [contacts]);

  const filteredContacts = useMemo(() => {
    const q = search.toLowerCase().trim();
    return contacts
      .filter((c) => {
        if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
        if (companyFilter !== 'ALL' && c.company_name !== companyFilter) return false;
        if (!q) return true;
        return (
          `${c.full_name || ''} ${c.first_name || ''} ${c.last_name || ''}`.toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          (c.company_name || '').toLowerCase().includes(q) ||
          (c.job_title || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const na = (a.full_name || a.first_name || '').toLowerCase();
        const nb = (b.full_name || b.first_name || '').toLowerCase();
        if (sortBy === 'name-desc') return nb.localeCompare(na);
        if (sortBy === 'secondary') return (a.company_name || '').localeCompare(b.company_name || '');
        return na.localeCompare(nb);
      });
  }, [contacts, search, statusFilter, companyFilter, sortBy]);

  const filteredAccounts = useMemo(() => {
    const q = search.toLowerCase().trim();
    return accounts
      .filter((a) => {
        if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
        if (!q) return true;
        return (
          (a.name || '').toLowerCase().includes(q) ||
          (a.industry || '').toLowerCase().includes(q) ||
          (a.city || '').toLowerCase().includes(q) ||
          (a.email || '').toLowerCase().includes(q) ||
          (a.phone || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name-desc') return (b.name || '').localeCompare(a.name || '');
        if (sortBy === 'secondary') return (parseFloat(b.total_deal_value) || 0) - (parseFloat(a.total_deal_value) || 0);
        return (a.name || '').localeCompare(b.name || '');
      });
  }, [accounts, search, statusFilter, sortBy]);

  const handleExportCSV = async () => {
    const dateSlug = new Date().toISOString().slice(0, 10);
    if (activeTab === 'contacts') {
      if (filteredContacts.length === 0) {
        notify(_t("Export"), _t("No contacts available to export."));
        return;
      }
      const headers = ['#', 'Name', 'Job Title', 'Email', 'Phone', 'Company', 'Primary Contact', 'Status', 'Lead Source'];
      const rows = filteredContacts.map((c, i) => [
        i + 1,
        `"${(c.full_name || `${c.first_name || ''} ${c.last_name || ''}`).replace(/"/g, '""')}"`,
        `"${(c.job_title || '').replace(/"/g, '""')}"`,
        `"${(c.email || '').replace(/"/g, '""')}"`,
        `"${(c.phone || '').replace(/"/g, '""')}"`,
        `"${(c.company_name || '').replace(/"/g, '""')}"`,
        c.is_primary_contact ? 'Yes' : 'No',
        c.status || 'Active',
        `"${(c.lead_source || '').replace(/"/g, '""')}"`,
      ]);
      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      await exportCsvContent(`contacts-export-${dateSlug}.csv`, csv);
    } else {
      if (filteredAccounts.length === 0) {
        notify(_t("Export"), _t("No corporate accounts available to export."));
        return;
      }
      const headers = ['#', 'Company Name', 'Industry', 'Website', 'Phone', 'Email', 'City', 'Contacts', 'Deals', 'Total Value', 'Status'];
      const rows = filteredAccounts.map((a, i) => [
        i + 1,
        `"${(a.name || '').replace(/"/g, '""')}"`,
        `"${(a.industry || '').replace(/"/g, '""')}"`,
        `"${(a.website || '').replace(/"/g, '""')}"`,
        `"${(a.phone || '').replace(/"/g, '""')}"`,
        `"${(a.email || '').replace(/"/g, '""')}"`,
        `"${(a.city || '').replace(/"/g, '""')}"`,
        a.contacts_count || 0,
        a.deals_count || 0,
        a.total_deal_value || 0,
        a.status || 'Prospect',
      ]);
      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      await exportCsvContent(`accounts-export-${dateSlug}.csv`, csv);
    }
  };

  const openContactModal = (contact: any = null) => {
    setEditingContact(contact);
    if (contact) {
      setContactForm({
        first_name: contact.first_name || '',
        last_name: contact.last_name || '',
        email: contact.email || '',
        phone: contact.phone || '',
        job_title: contact.job_title || '',
        department: contact.department || '',
        account_id: contact.account_id ? String(contact.account_id) : '',
        is_primary_contact: Boolean(contact.is_primary_contact),
        lead_source: contact.lead_source || 'Manual',
        status: contact.status || 'Active',
        notes: contact.notes || '',
      });
    } else {
      setContactForm({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        job_title: '',
        department: '',
        account_id: accounts.length > 0 ? String(accounts[0].id) : '',
        is_primary_contact: false,
        lead_source: 'Manual',
        status: 'Active',
        notes: '',
      });
    }
    setContactModalOpen(true);
  };

  const handleSaveContact = async () => {
    if (!contactForm.first_name.trim()) {
      notify(_t("Validation"), _t("First Name is required."));
      return;
    }
    setSavingContact(true);
    try {
      const endpoint = editingContact ? `/contacts?id=${editingContact.id}` : '/contacts';
      const method = editingContact ? 'PUT' : 'POST';
      const res = await apiFetch(endpoint, {
        method,
        body: JSON.stringify({
          ...contactForm,
          account_id: contactForm.account_id ? parseInt(contactForm.account_id, 10) : null,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), editingContact ? 'Contact updated.' : 'Contact created.');
        setContactModalOpen(false);
        fetchData();
      } else {
        notify(_t("Error"), res.error || 'Failed to save contact.');
      }
    } catch {
      notify(_t("Error"), _t("Network error saving contact."));
    } finally {
      setSavingContact(false);
    }
  };

  const handleDeleteContact = async (c: any) => {
    const label = c.full_name || `${c.first_name || ''} ${c.last_name || ''}`.trim() || 'this contact';
    const ok = await confirmAction(_t("Delete Contact"), `Remove contact "${label}"?`, 'Delete', true);
    if (!ok) return;
    try {
      const res = await apiFetch(`/contacts?id=${c.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), _t("Contact deleted."));
        setViewContact(null);
        fetchData();
      } else {
        notify(_t("Error"), res.error || 'Failed to delete contact.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const openAccountModal = (account: any = null) => {
    setEditingAccount(account);
    if (account) {
      setAccountForm({
        name: account.name || '',
        industry: account.industry || 'Technology',
        website: account.website || '',
        phone: account.phone || '',
        email: account.email || '',
        address: account.address || '',
        city: account.city || '',
        state: account.state || '',
        country: account.country || 'India',
        annual_revenue: account.annual_revenue ? String(account.annual_revenue) : '',
        employee_count: account.employee_count || '11-50',
        status: account.status || 'Prospect',
      });
    } else {
      setAccountForm({
        name: '',
        industry: 'Technology',
        website: '',
        phone: '',
        email: '',
        address: '',
        city: '',
        state: '',
        country: 'India',
        annual_revenue: '',
        employee_count: '11-50',
        status: 'Prospect',
      });
    }
    setAccountModalOpen(true);
  };

  const handleSaveAccount = async () => {
    if (!accountForm.name.trim()) {
      notify(_t("Validation"), _t("Company / Account Name is required."));
      return;
    }
    setSavingAccount(true);
    try {
      const endpoint = editingAccount ? `/accounts?id=${editingAccount.id}` : '/accounts';
      const method = editingAccount ? 'PUT' : 'POST';
      const res = await apiFetch(endpoint, {
        method,
        body: JSON.stringify({
          ...accountForm,
          annual_revenue: accountForm.annual_revenue ? parseFloat(accountForm.annual_revenue) : 0,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), editingAccount ? 'Account updated.' : 'Account created.');
        setAccountModalOpen(false);
        fetchData();
      } else {
        notify(_t("Error"), res.error || 'Failed to save account.');
      }
    } catch {
      notify(_t("Error"), _t("Network error saving account."));
    } finally {
      setSavingAccount(false);
    }
  };

  const handleDeleteAccount = async (a: any) => {
    const ok = await confirmAction(
      _t("Delete Account"),
      `Remove "${a.name}"? Linked contacts and deals will be unlinked.`,
      'Delete',
      true
    );
    if (!ok) return;
    try {
      const res = await apiFetch(`/accounts?id=${a.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), _t("Account removed."));
        setViewAccount(null);
        fetchData();
      } else {
        notify(_t("Error"), res.error || 'Failed to delete account.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const activeList = activeTab === 'contacts' ? filteredContacts : filteredAccounts;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={activeList}
        keyExtractor={(item, idx) => `${activeTab}-${item.id || idx}`}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchData} />}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 28 }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {/* 4 KPI Cards */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("Contacts")}
                value={stats.totalContacts}
                subtitle={`${stats.primaryCount} Key Makers`}
                icon={<Users size={17} color={colors.accent} />}
              />
              <KpiCard
                label={_t("Companies")}
                value={stats.totalAccounts}
                icon={<Building2 size={17} color={colors.info} />}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("Pipeline Value")}
                value={`${currency}${Math.round(stats.totalPipeline).toLocaleString()}`}
                subtitle={`${stats.primaryCount} Key Makers`}
                icon={<TrendingUp size={17} color={colors.success} />}
              />
              <KpiCard
                label={_t("Direct Reachability")}
                value={`${stats.withEmail} / ${stats.withPhone}`}
                subtitle={_t("Verified Email / Phone")}
                icon={<Phone size={17} color={colors.warning} />}
              />
            </View>

            {/* Dual Mode Switcher */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title={`Contacts (${stats.totalContacts})`}
                variant={activeTab === 'contacts' ? 'primary' : 'outline'}
                style={{ flex: 1, height: 38 }}
                onPress={() => {
                  setActiveTab('contacts');
                  setStatusFilter('ALL');
                  setCompanyFilter('ALL');
                  setSortBy('name-asc');
                }}
              />
              <Button
                title={`Companies (${stats.totalAccounts})`}
                variant={activeTab === 'accounts' ? 'primary' : 'outline'}
                style={{ flex: 1, height: 38 }}
                onPress={() => {
                  setActiveTab('accounts');
                  setStatusFilter('ALL');
                  setCompanyFilter('ALL');
                  setSortBy('name-asc');
                }}
              />
            </View>

            {/* Action Bar */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title={_t("Refresh")}
                variant="outline"
                style={{ height: 36, paddingHorizontal: 10 }}
                icon={<RefreshCw size={13} color={colors.text} />}
                onPress={fetchData}
              />
              <Button
                title={_t("Export CSV")}
                variant="outline"
                style={{ height: 36, paddingHorizontal: 10 }}
                icon={<Download size={13} color={colors.text} />}
                onPress={handleExportCSV}
              />
              <Button
                title={activeTab === 'contacts' ? _t("Add Contact") : _t("Add Company")}
                style={{ flex: 1, height: 36 }}
                icon={<Plus size={14} color={colors.primaryText} />}
                onPress={() => (activeTab === 'contacts' ? openContactModal() : openAccountModal())}
              />
            </View>

            {/* Search Input */}
            <FieldInput
              value={search}
              onChangeText={setSearch}
              placeholder={
                activeTab === 'contacts'
                  ? _t("Search contacts by name, email, phone, company...")
                  : _t("Search companies by name, industry, city...")
              }
            />

            {/* Status & Sort Chips */}
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {(activeTab === 'contacts'
                ? ['ALL', 'Active', 'Inactive']
                : ['ALL', ...ACCOUNT_STATUSES]
              ).map((st) => (
                <Button
                  key={st}
                  title={st}
                  variant={statusFilter === st ? 'primary' : 'outline'}
                  style={{ height: 30, paddingHorizontal: 10 }}
                  onPress={() => setStatusFilter(st)}
                />
              ))}
              <Button
                title="A→Z"
                variant={sortBy === 'name-asc' ? 'primary' : 'outline'}
                style={{ height: 30, paddingHorizontal: 10 }}
                onPress={() => setSortBy('name-asc')}
              />
              <Button
                title="Z→A"
                variant={sortBy === 'name-desc' ? 'primary' : 'outline'}
                style={{ height: 30, paddingHorizontal: 10 }}
                onPress={() => setSortBy('name-desc')}
              />
              <Button
                title={activeTab === 'contacts' ? _t("Company") : _t("Highest Value")}
                variant={sortBy === 'secondary' ? 'primary' : 'outline'}
                style={{ height: 30, paddingHorizontal: 10 }}
                onPress={() => setSortBy('secondary')}
              />
            </ScrollView>

            {/* Company Filter Chips (Contacts tab only) */}
            {activeTab === 'contacts' && companiesList.length > 0 ? (
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {['ALL', ...companiesList].map((comp) => (
                  <Button
                    key={comp}
                    title={comp === 'ALL' ? 'All Companies' : comp}
                    variant={companyFilter === comp ? 'primary' : 'outline'}
                    style={{ height: 28, paddingHorizontal: 10 }}
                    onPress={() => setCompanyFilter(comp)}
                  />
                ))}
              </ScrollView>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading
                ? _t("Loading directory...")
                : activeTab === 'contacts'
                ? 'No contacts found.'
                : 'No companies found.'}
            </Text>
          </Card>
        }
        renderItem={({ item }) =>
          activeTab === 'contacts' ? (
            <Card style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                    {item.full_name || `${item.first_name || ''} ${item.last_name || ''}`.trim() || 'Unnamed Contact'}
                  </Text>
                  {item.job_title ? (
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>{item.job_title}</Text>
                  ) : null}
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {item.is_primary_contact ? <Badge label={_t("Primary")} tone="warning" /> : null}
                  <Badge label={item.status || 'Active'} tone={item.status === 'Active' ? 'success' : 'neutral'} />
                </View>
              </View>

              {item.company_name ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Building2 size={13} color={colors.textSubtle} />
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>{item.company_name}</Text>
                </View>
              ) : null}

              {item.email ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <TouchableOpacity
                    onPress={() => Linking.openURL(`mailto:${item.email}`).catch(() => {})}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}
                  >
                    <Mail size={13} color={colors.accent} />
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>{item.email}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => shareTextOrCopy('Email', item.email)} style={{ padding: 4 }}>
                    <Copy size={13} color={colors.textSubtle} />
                  </TouchableOpacity>
                </View>
              ) : null}

              {item.phone ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <TouchableOpacity
                    onPress={() => Linking.openURL(`tel:${item.phone}`).catch(() => {})}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}
                  >
                    <Phone size={13} color={colors.success} />
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>{item.phone}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => shareTextOrCopy('Phone', item.phone)} style={{ padding: 4 }}>
                    <Copy size={13} color={colors.textSubtle} />
                  </TouchableOpacity>
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 8, paddingTop: 4 }}>
                <Button
                  title={_t("View")}
                  variant="outline"
                  style={{ flex: 1, height: 32 }}
                  icon={<Eye size={13} color={colors.text} />}
                  onPress={() => setViewContact(item)}
                />
                <Button
                  title={_t("Edit")}
                  variant="outline"
                  style={{ flex: 1, height: 32 }}
                  icon={<Edit2 size={13} color={colors.accent} />}
                  onPress={() => openContactModal(item)}
                />
                <Button
                  title={_t("Delete")}
                  variant="outline"
                  style={{ flex: 1, height: 32 }}
                  icon={<Trash2 size={13} color={colors.danger} />}
                  onPress={() => handleDeleteContact(item)}
                />
              </View>
            </Card>
          ) : (
            <Card style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{item.name}</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    {item.industry || 'General'} {[item.city, item.country].filter(Boolean).join(', ')}
                  </Text>
                </View>
                <Badge
                  label={item.status || 'Prospect'}
                  tone={item.status === 'Customer' ? 'success' : item.status === 'Inactive' ? 'danger' : 'info'}
                />
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Contacts:")} {item.contacts_count || 0}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Deals:")} {item.deals_count || 0}</Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>
                  {currency}{parseFloat(item.total_deal_value || 0).toLocaleString()}
                </Text>
              </View>

              {item.website ? (
                <TouchableOpacity
                  onPress={() => Linking.openURL(item.website.startsWith('http') ? item.website : `https://${item.website}`).catch(() => {})}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                >
                  <Globe size={13} color={colors.accent} />
                  <Text style={{ fontSize: 12, color: colors.accent }}>{item.website}</Text>
                </TouchableOpacity>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 8, paddingTop: 4 }}>
                <Button
                  title={_t("View")}
                  variant="outline"
                  style={{ flex: 1, height: 32 }}
                  icon={<Eye size={13} color={colors.text} />}
                  onPress={() => setViewAccount(item)}
                />
                <Button
                  title={_t("Edit")}
                  variant="outline"
                  style={{ flex: 1, height: 32 }}
                  icon={<Edit2 size={13} color={colors.accent} />}
                  onPress={() => openAccountModal(item)}
                />
                <Button
                  title={_t("Delete")}
                  variant="outline"
                  style={{ flex: 1, height: 32 }}
                  icon={<Trash2 size={13} color={colors.danger} />}
                  onPress={() => handleDeleteAccount(item)}
                />
              </View>
            </Card>
          )
        }
      />

      {/* VIEW CONTACT DETAILS MODAL */}
      <KeyboardModal visible={Boolean(viewContact)} onRequestClose={() => setViewContact(null)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, gap: 12, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                  {viewContact?.full_name || `${viewContact?.first_name || ''} ${viewContact?.last_name || ''}`}
                </Text>
                <Badge
                  label={viewContact?.status || 'Active'}
                  tone={viewContact?.status === 'Active' ? 'success' : 'neutral'}
                />
                {viewContact?.is_primary_contact ? <Badge label={_t("Primary")} tone="warning" /> : null}
              </View>
              <TouchableOpacity onPress={() => setViewContact(null)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {viewContact?.job_title || 'Contact'} • {viewContact?.company_name || 'No Company Linked'}
            </Text>
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 12, color: colors.text }}>{_t("Email:")} {viewContact?.email || '—'}</Text>
                {viewContact?.email ? (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity onPress={() => Linking.openURL(`mailto:${viewContact.email}`).catch(() => {})}>
                      <Mail size={15} color={colors.accent} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => shareTextOrCopy('Email', viewContact.email)}>
                      <Copy size={15} color={colors.textSubtle} />
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 12, color: colors.text }}>{_t("Phone:")} {viewContact?.phone || '—'}</Text>
                {viewContact?.phone ? (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity onPress={() => Linking.openURL(`tel:${viewContact.phone}`).catch(() => {})}>
                      <Phone size={15} color={colors.success} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => shareTextOrCopy('Phone', viewContact.phone)}>
                      <Copy size={15} color={colors.textSubtle} />
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
              <Text style={{ fontSize: 12, color: colors.text }}>{_t("Department:")} {viewContact?.department || '—'}</Text>
              <Text style={{ fontSize: 12, color: colors.text }}>{_t("Source:")} {viewContact?.lead_source || 'Manual'}</Text>
            </View>
            {viewContact?.notes ? (
              <Card style={{ backgroundColor: colors.cardMuted }}>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{viewContact.notes}</Text>
              </Card>
            ) : null}
            <Button
              title={_t("Edit Contact")}
              onPress={() => {
                const c = viewContact;
                setViewContact(null);
                openContactModal(c);
              }}
            />
          </Card>
      </KeyboardModal>

      {/* VIEW ACCOUNT DETAILS MODAL */}
      <KeyboardModal visible={Boolean(viewAccount)} onRequestClose={() => setViewAccount(null)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{viewAccount?.name}</Text>
                <Badge
                  label={viewAccount?.status || 'Prospect'}
                  tone={viewAccount?.status === 'Customer' ? 'success' : viewAccount?.status === 'Inactive' ? 'danger' : 'info'}
                />
              </View>
              <TouchableOpacity onPress={() => setViewAccount(null)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {viewAccount?.industry || 'Industry'} • {[viewAccount?.city, viewAccount?.state, viewAccount?.country].filter(Boolean).join(', ') || 'Global'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <KpiCard label={_t("Stakeholders")} value={viewAccount?.contacts_count || 0} />
                <KpiCard label={_t("Pipeline")} value={`${currency}${parseFloat(viewAccount?.total_deal_value || 0).toLocaleString()}`} />
                <KpiCard label={_t("Deals")} value={viewAccount?.deals_count || 0} />
              </View>
              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: 12, color: colors.text }}>{_t("Email:")} {viewAccount?.email || '—'}</Text>
                <Text style={{ fontSize: 12, color: colors.text }}>{_t("Phone:")} {viewAccount?.phone || '—'}</Text>
                <Text style={{ fontSize: 12, color: colors.text }}>{_t("Employees:")} {viewAccount?.employee_count || '—'}</Text>
                {viewAccount?.website ? (
                  <TouchableOpacity
                    onPress={() =>
                      Linking.openURL(
                        viewAccount.website.startsWith('http') ? viewAccount.website : `https://${viewAccount.website}`
                      ).catch(() => {})
                    }
                  >
                    <Text style={{ fontSize: 12, color: colors.accent }}>{_t("Website:")} {viewAccount.website}</Text>
                  </TouchableOpacity>
                ) : null}
                {viewAccount?.address ? (
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Address:")} {viewAccount.address}</Text>
                ) : null}
              </View>

              {/* Key Decision Makers at this Account */}
              <View style={{ gap: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                  {_t("Key Decision Makers (")}{contacts.filter((c) => c.account_id === viewAccount?.id).length})
                </Text>
                {contacts.filter((c) => c.account_id === viewAccount?.id).length === 0 ? (
                  <Text style={{ fontSize: 12, color: colors.textSubtle }}>
                    {_t("No stakeholders linked to this account yet.")}
                  </Text>
                ) : (
                  contacts
                    .filter((c) => c.account_id === viewAccount?.id)
                    .map((ct) => (
                      <View
                        key={String(ct.id)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: 8,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: colors.border,
                          backgroundColor: colors.cardMuted,
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                            {ct.full_name || `${ct.first_name || ''} ${ct.last_name || ''}`.trim()}{' '}
                            {ct.is_primary_contact ? '★' : ''}
                          </Text>
                          <Text style={{ fontSize: 11, color: colors.textMuted }}>{ct.job_title || 'Executive'}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 10 }}>
                          {ct.email ? (
                            <TouchableOpacity onPress={() => Linking.openURL(`mailto:${ct.email}`).catch(() => {})}>
                              <Mail size={15} color={colors.accent} />
                            </TouchableOpacity>
                          ) : null}
                          {ct.phone ? (
                            <TouchableOpacity onPress={() => Linking.openURL(`tel:${ct.phone}`).catch(() => {})}>
                              <Phone size={15} color={colors.success} />
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      </View>
                    ))
                )}
              </View>

              <Button
                title={_t("Edit Company")}
                onPress={() => {
                  const a = viewAccount;
                  setViewAccount(null);
                  openAccountModal(a);
                }}
              />
            </ScrollView>
          </Card>
      </KeyboardModal>

      {/* ADD / EDIT CONTACT MODAL */}
      <KeyboardModal visible={contactModalOpen} onRequestClose={() => setContactModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {editingContact ? _t("Edit Contact") : _t("Add New Contact")}
              </Text>
              <TouchableOpacity onPress={() => setContactModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 20 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("First Name *")}
                    value={contactForm.first_name}
                    onChangeText={(v) => setContactForm((p) => ({ ...p, first_name: v }))}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Last Name")}
                    value={contactForm.last_name}
                    onChangeText={(v) => setContactForm((p) => ({ ...p, last_name: v }))}
                  />
                </View>
              </View>
              <FieldInput
                label={_t("Email")}
                value={contactForm.email}
                onChangeText={(v) => setContactForm((p) => ({ ...p, email: v }))}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <FieldInput
                label={_t("Phone")}
                value={contactForm.phone}
                onChangeText={(v) => setContactForm((p) => ({ ...p, phone: v }))}
                keyboardType="phone-pad"
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Job Title")}
                    value={contactForm.job_title}
                    onChangeText={(v) => setContactForm((p) => ({ ...p, job_title: v }))}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Department")}
                    value={contactForm.department}
                    onChangeText={(v) => setContactForm((p) => ({ ...p, department: v }))}
                  />
                </View>
              </View>

              {accounts.length > 0 ? (
                <>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Company Account")}</Text>
                  <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    <Button
                      title={_t("None")}
                      variant={contactForm.account_id === '' ? 'primary' : 'outline'}
                      style={{ height: 32, paddingHorizontal: 10 }}
                      onPress={() => setContactForm((p) => ({ ...p, account_id: '' }))}
                    />
                    {accounts.map((a) => (
                      <Button
                        key={a.id}
                        title={a.name}
                        variant={contactForm.account_id === String(a.id) ? 'primary' : 'outline'}
                        style={{ height: 32, paddingHorizontal: 10 }}
                        onPress={() => setContactForm((p) => ({ ...p, account_id: String(a.id) }))}
                      />
                    ))}
                  </ScrollView>
                </>
              ) : null}

              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Lead Source")}</Text>
                <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {CONTACT_SOURCES.map((src) => (
                    <Button
                      key={src}
                      title={src}
                      variant={contactForm.lead_source === src ? 'primary' : 'outline'}
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => setContactForm((p) => ({ ...p, lead_source: src }))}
                    />
                  ))}
                </ScrollView>
              </View>

              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Contact Status")}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {['Active', 'Inactive'].map((st) => (
                    <Button
                      key={st}
                      title={st}
                      variant={contactForm.status === st ? 'primary' : 'outline'}
                      style={{ height: 30, paddingHorizontal: 12 }}
                      onPress={() => setContactForm((p) => ({ ...p, status: st }))}
                    />
                  ))}
                </View>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{_t("Primary Decision Maker")}</Text>
                <Switch
                  value={contactForm.is_primary_contact}
                  onValueChange={(v) => setContactForm((p) => ({ ...p, is_primary_contact: v }))}
                />
              </View>

              <FieldInput
                label={_t("Notes")}
                value={contactForm.notes}
                onChangeText={(v) => setContactForm((p) => ({ ...p, notes: v }))}
                multiline
              />
              <Button
                title={editingContact ? _t("Update Contact") : _t("Create Contact")}
                loading={savingContact}
                onPress={handleSaveContact}
              />
            </ScrollView>
          </Card>
      </KeyboardModal>

      {/* ADD / EDIT ACCOUNT MODAL */}
      <KeyboardModal visible={accountModalOpen} onRequestClose={() => setAccountModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {editingAccount ? _t("Edit Company Account") : _t("Add Company Account")}
              </Text>
              <TouchableOpacity onPress={() => setAccountModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 20 }}>
              <FieldInput
                label={_t("Company Name *")}
                value={accountForm.name}
                onChangeText={(v) => setAccountForm((p) => ({ ...p, name: v }))}
              />
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Industry Sector")}</Text>
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {ACCOUNT_INDUSTRIES.map((ind) => (
                  <Button
                    key={ind}
                    title={ind}
                    variant={accountForm.industry === ind ? 'primary' : 'outline'}
                    style={{ height: 30, paddingHorizontal: 10 }}
                    onPress={() => setAccountForm((p) => ({ ...p, industry: ind }))}
                  />
                ))}
              </ScrollView>
              <FieldInput
                label={_t("Employees (e.g. 11-50)")}
                value={accountForm.employee_count}
                onChangeText={(v) => setAccountForm((p) => ({ ...p, employee_count: v }))}
              />
              <FieldInput
                label={_t("Website")}
                value={accountForm.website}
                onChangeText={(v) => setAccountForm((p) => ({ ...p, website: v }))}
                autoCapitalize="none"
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Email")}
                    value={accountForm.email}
                    onChangeText={(v) => setAccountForm((p) => ({ ...p, email: v }))}
                    autoCapitalize="none"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Phone")}
                    value={accountForm.phone}
                    onChangeText={(v) => setAccountForm((p) => ({ ...p, phone: v }))}
                  />
                </View>
              </View>
              <FieldInput
                label={_t("Address")}
                value={accountForm.address}
                onChangeText={(v) => setAccountForm((p) => ({ ...p, address: v }))}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("City")}
                    value={accountForm.city}
                    onChangeText={(v) => setAccountForm((p) => ({ ...p, city: v }))}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("State")}
                    value={accountForm.state}
                    onChangeText={(v) => setAccountForm((p) => ({ ...p, state: v }))}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Country")}
                    value={accountForm.country}
                    onChangeText={(v) => setAccountForm((p) => ({ ...p, country: v }))}
                  />
                </View>
              </View>
              <FieldInput
                label={_t("Annual Revenue")}
                value={accountForm.annual_revenue}
                onChangeText={(v) => setAccountForm((p) => ({ ...p, annual_revenue: v }))}
                keyboardType="decimal-pad"
              />
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Status")}</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                {ACCOUNT_STATUSES.map((st) => (
                  <Button
                    key={st}
                    title={st}
                    variant={accountForm.status === st ? 'primary' : 'outline'}
                    style={{ height: 32, paddingHorizontal: 10 }}
                    onPress={() => setAccountForm((p) => ({ ...p, status: st }))}
                  />
                ))}
              </View>
              <Button
                title={editingAccount ? _t("Update Company") : _t("Create Company")}
                loading={savingAccount}
                onPress={handleSaveAccount}
              />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
