import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {
  Users,
  Building2,
  Wallet,
  Receipt,
  Plus,
  Download,
  Edit2,
  Trash2,
  Eye,
  X,
  Check,
  ShieldAlert,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import { formatMoney, getLocalDateString, getStatusTone } from '../../../src/constants/hrms';
import { confirmAction, exportCsvContent, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type ContractorTab = 'deployments' | 'vendors' | 'invoices';

const RATE_TYPES = ['Monthly Fixed', 'Daily', 'Hourly'] as const;

export default function HRMSContractorsScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';
  const isAdmin = ['Admin', 'Manager', 'Superadmin'].includes(user?.role || '');

  const [tab, setTab] = useState<ContractorTab>('deployments');
  const [summary, setSummary] = useState<any>({});
  const [deployments, setDeployments] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [vendorFilter, setVendorFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Modals
  const [deployModalOpen, setDeployModalOpen] = useState(false);
  const [editingDep, setEditingDep] = useState<any>(null);
  const [depForm, setDepForm] = useState({
    contractor_name: '',
    contractor_code: '',
    vendor_id: '',
    department_id: '',
    designation: 'Contractor',
    work_order_po: '',
    start_date: getLocalDateString(),
    end_date: '',
    billing_rate_type: 'Daily',
    billing_rate: '2000',
    agency_fee_percent: '0',
    status: 'Active',
  });

  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<any>(null);
  const [vendorForm, setVendorForm] = useState({
    name: '',
    code: '',
    contact_person: '',
    email: '',
    phone: '',
    gstin: '',
    pan_number: '',
    agency_fee_percent: '8.5',
    billing_terms: 'Net 30',
    status: 'Active',
  });

  const [genInvoiceOpen, setGenInvoiceOpen] = useState(false);
  const [invGenForm, setInvGenForm] = useState({
    vendor_id: '',
    month: String(new Date().getMonth() + 1),
    year: String(new Date().getFullYear()),
  });
  const [viewInvoice, setViewInvoice] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, dRes, vRes, iRes, depRes] = await Promise.all([
        apiFetch('/hrms/contractors?action=summary').catch(() => ({ success: false })),
        apiFetch('/hrms/contractors').catch(() => ({ success: false })),
        apiFetch('/hrms/contractors?action=vendors').catch(() => ({ success: false })),
        apiFetch('/hrms/contractors?action=invoices').catch(() => ({ success: false })),
        apiFetch('/hrms/departments').catch(() => ({ success: false })),
      ]);
      if (sRes?.success && sRes.data) setSummary(sRes.data);
      if (dRes?.success && Array.isArray(dRes.data)) setDeployments(dRes.data);
      if (vRes?.success && Array.isArray(vRes.data)) setVendors(vRes.data);
      if (iRes?.success && Array.isArray(iRes.data)) setInvoices(iRes.data);
      if (depRes?.success && Array.isArray(depRes.data)) setDepartments(depRes.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredDeployments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deployments.filter((d) => {
      if (vendorFilter !== 'All' && String(d.vendor_id) !== vendorFilter) return false;
      if (statusFilter !== 'All' && d.status !== statusFilter) return false;
      if (!q) return true;
      return `${d.contractor_name || ''} ${d.contractor_code || ''} ${d.vendor_name || ''} ${d.designation || ''} ${d.work_order_po || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [deployments, vendorFilter, statusFilter, search]);

  const handleExportRoster = async () => {
    if (filteredDeployments.length === 0) {
      notify(_t("Export"), _t("No contractor deployments to export."));
      return;
    }
    const headers = ['Code', 'Name', 'Agency', 'Department', 'Role', 'PO', 'Rate Type', 'Rate', 'Status'];
    const rows = filteredDeployments.map((d) => [
      d.contractor_code,
      d.contractor_name,
      d.vendor_name,
      d.department_name || '',
      d.designation || '',
      d.work_order_po || '',
      d.billing_rate_type,
      d.billing_rate,
      d.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.map((c) => `"${String(c || '').replace(/"/g, '""')}"`).join(','))].join('\n');
    await exportCsvContent(`contractors-roster-${getLocalDateString()}.csv`, csv);
  };

  const openAddDeployment = () => {
    setEditingDep(null);
    setDepForm({
      contractor_name: '',
      contractor_code: `CON-${Math.floor(100 + Math.random() * 900)}`,
      vendor_id: vendors[0]?.id ? String(vendors[0].id) : '',
      department_id: '',
      designation: 'Contractor',
      work_order_po: '',
      start_date: getLocalDateString(),
      end_date: '',
      billing_rate_type: 'Daily',
      billing_rate: '2000',
      agency_fee_percent: '0',
      status: 'Active',
    });
    setDeployModalOpen(true);
  };

  const openEditDeployment = (d: any) => {
    setEditingDep(d);
    setDepForm({
      contractor_name: d.contractor_name || '',
      contractor_code: d.contractor_code || '',
      vendor_id: d.vendor_id ? String(d.vendor_id) : '',
      department_id: d.department_id ? String(d.department_id) : '',
      designation: d.designation || 'Contractor',
      work_order_po: d.work_order_po || '',
      start_date: d.start_date || getLocalDateString(),
      end_date: d.end_date || '',
      billing_rate_type: d.billing_rate_type || 'Daily',
      billing_rate: String(d.billing_rate || 0),
      agency_fee_percent: String(d.agency_fee_percent || 0),
      status: d.status || 'Active',
    });
    setDeployModalOpen(true);
  };

  const handleSaveDeployment = async () => {
    if (!depForm.contractor_name.trim() || !depForm.vendor_id) {
      notify(_t("Validation"), _t("Contractor Name and Staffing Agency are required."));
      return;
    }
    setSaving(true);
    try {
      const isEdit = Boolean(editingDep?.id);
      const res = await apiFetch('/hrms/contractors', {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify({
          ...(isEdit ? { id: editingDep.id } : {}),
          contractor_name: depForm.contractor_name.trim(),
          contractor_code: depForm.contractor_code.trim().toUpperCase(),
          vendor_id: Number(depForm.vendor_id),
          department_id: depForm.department_id ? Number(depForm.department_id) : null,
          designation: depForm.designation.trim() || 'Contractor',
          work_order_po: depForm.work_order_po.trim(),
          start_date: depForm.start_date.trim() || undefined,
          end_date: depForm.end_date.trim() || undefined,
          billing_rate_type: depForm.billing_rate_type,
          billing_rate: parseFloat(depForm.billing_rate) || 0,
          agency_fee_percent: parseFloat(depForm.agency_fee_percent) || 0,
          status: depForm.status,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Deployment saved.');
        setDeployModalOpen(false);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Could not save deployment.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTerminateDep = async (d: any) => {
    const ok = await confirmAction(_t("Terminate Deployment"), `End deployment for ${d.contractor_name}?`, 'Terminate', true);
    if (!ok) return;
    const res = await apiFetch(`/hrms/contractors?id=${d.id}`, { method: 'DELETE' });
    if (res.success) {
      notify(_t("Terminated"), _t("Contractor marked as Terminated."));
      loadAll();
    } else {
      notify(_t("Error"), res.error || 'Failed.');
    }
  };

  const openAddVendor = () => {
    setEditingVendor(null);
    setVendorForm({
      name: '',
      code: '',
      contact_person: '',
      email: '',
      phone: '',
      gstin: '',
      pan_number: '',
      agency_fee_percent: '8.5',
      billing_terms: 'Net 30',
      status: 'Active',
    });
    setVendorModalOpen(true);
  };

  const openEditVendor = (v: any) => {
    setEditingVendor(v);
    setVendorForm({
      name: v.name || '',
      code: v.code || '',
      contact_person: v.contact_person || '',
      email: v.email || '',
      phone: v.phone || '',
      gstin: v.gstin || '',
      pan_number: v.pan_number || '',
      agency_fee_percent: String(v.agency_fee_percent ?? '8.5'),
      billing_terms: v.billing_terms || 'Net 30',
      status: v.status || 'Active',
    });
    setVendorModalOpen(true);
  };

  const handleSaveVendor = async () => {
    if (!vendorForm.name.trim() || !vendorForm.code.trim()) {
      notify(_t("Validation"), _t("Agency Name and Code are required."));
      return;
    }
    setSaving(true);
    try {
      const isEdit = Boolean(editingVendor?.id);
      const res = await apiFetch('/hrms/contractors?action=vendors', {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify({
          ...(isEdit ? { id: editingVendor.id } : {}),
          ...vendorForm,
          name: vendorForm.name.trim(),
          code: vendorForm.code.trim().toUpperCase(),
          agency_fee_percent: parseFloat(vendorForm.agency_fee_percent) || 8.5,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Staffing agency saved.');
        setVendorModalOpen(false);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Could not save agency.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateInvoice = async () => {
    if (!invGenForm.vendor_id) {
      notify(_t("Validation"), _t("Select a staffing agency."));
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/hrms/contractors?action=generate_invoice', {
        method: 'POST',
        body: JSON.stringify({
          vendor_id: Number(invGenForm.vendor_id),
          month: Number(invGenForm.month),
          year: Number(invGenForm.year),
        }),
      });
      if (res.success) {
        notify(_t("Generated"), res.message || 'Vendor invoice generated.');
        setGenInvoiceOpen(false);
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Could not generate invoice.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateInvoiceStatus = async (inv: any, status: 'Approved' | 'Paid') => {
    const res = await apiFetch('/hrms/contractors?action=invoices', {
      method: 'PUT',
      body: JSON.stringify({
        id: inv.id,
        status,
        ...(status === 'Paid' ? { paid_on: getLocalDateString() } : {}),
      }),
    });
    if (res.success) {
      notify(_t("Updated"), `Invoice marked ${status}.`);
      setViewInvoice(null);
      loadAll();
    } else {
      notify(_t("Error"), res.error || 'Could not update invoice.');
    }
  };

  if (!isAdmin) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 20 }}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
          <ShieldAlert size={36} color={colors.warning} />
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Restricted Access")}</Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>
            {_t("Contractors & Vendor Management is restricted to HR Admins and Managers.")}
          </Text>
          <Button title={_t("Go to HR Dashboard")} onPress={() => router.replace('/(app)/hrms' as any)} />
        </Card>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAll} />}
      >
        {/* Header Actions */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("Contractors & Vendors")}</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {tab === 'deployments' ? (
              <Button
                title={_t("CSV")}
                variant="outline"
                style={{ height: 34, paddingHorizontal: 10 }}
                icon={<Download size={13} color={colors.text} />}
                onPress={handleExportRoster}
              />
            ) : null}
            <Button
              title={tab === 'deployments' ? _t("Deploy") : tab === 'vendors' ? 'Add Agency' : 'Gen Invoice'}
              style={{ height: 34, paddingHorizontal: 12 }}
              icon={<Plus size={14} color={colors.primaryText} />}
              onPress={() => {
                if (tab === 'deployments') openAddDeployment();
                else if (tab === 'vendors') openAddVendor();
                else {
                  setInvGenForm({
                    vendor_id: vendors[0]?.id ? String(vendors[0].id) : '',
                    month: String(new Date().getMonth() + 1),
                    year: String(new Date().getFullYear()),
                  });
                  setGenInvoiceOpen(true);
                }
              }}
            />
          </View>
        </View>

        {/* 4 Summary KPIs */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Active Contractors")}
            value={summary.active_contractors || 0}
            icon={<Users size={15} color={colors.accent} />}
          />
          <KpiCard
            label={_t("Staffing Agencies")}
            value={summary.active_vendors || 0}
            icon={<Building2 size={15} color={colors.info} />}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Est. Monthly Spend")}
            value={formatMoney(summary.estimated_monthly_spend || 0, currency)}
            icon={<Wallet size={15} color={colors.success} />}
          />
          <KpiCard
            label={_t("Pending Invoices")}
            value={summary.pending_invoices_count || 0}
            subtitle={formatMoney(summary.pending_invoices_amount || 0, currency)}
            icon={<Receipt size={15} color={colors.warning} />}
          />
        </View>

        {/* 3 Mode Tabs */}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Button
            title={`Deployments (${deployments.length})`}
            variant={tab === 'deployments' ? 'primary' : 'outline'}
            style={{ flex: 1, height: 34, paddingHorizontal: 4 }}
            onPress={() => setTab('deployments')}
          />
          <Button
            title={`Agencies (${vendors.length})`}
            variant={tab === 'vendors' ? 'primary' : 'outline'}
            style={{ flex: 1, height: 34, paddingHorizontal: 4 }}
            onPress={() => setTab('vendors')}
          />
          <Button
            title={`Invoices (${invoices.length})`}
            variant={tab === 'invoices' ? 'primary' : 'outline'}
            style={{ flex: 1, height: 34, paddingHorizontal: 4 }}
            onPress={() => setTab('invoices')}
          />
        </View>

        {/* TAB 1: DEPLOYMENTS */}
        {tab === 'deployments' ? (
          <>
            <FieldInput value={search} onChangeText={setSearch} placeholder={_t("Search contractor, code, PO, vendor...")} />
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {['All', 'Active', 'Expired', 'Terminated'].map((st) => (
                <Button
                  key={st}
                  title={st}
                  variant={statusFilter === st ? 'primary' : 'outline'}
                  style={{ height: 28, paddingHorizontal: 10 }}
                  onPress={() => setStatusFilter(st)}
                />
              ))}
            </ScrollView>
            {vendors.length > 0 ? (
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                <Button
                  title={_t("All Agencies")}
                  variant={vendorFilter === 'All' ? 'primary' : 'outline'}
                  style={{ height: 28, paddingHorizontal: 10 }}
                  onPress={() => setVendorFilter('All')}
                />
                {vendors.map((v) => (
                  <Button
                    key={v.id}
                    title={v.name}
                    variant={vendorFilter === String(v.id) ? 'primary' : 'outline'}
                    style={{ height: 28, paddingHorizontal: 10 }}
                    onPress={() => setVendorFilter(String(v.id))}
                  />
                ))}
              </ScrollView>
            ) : null}

            {filteredDeployments.length === 0 ? (
              <Card>
                <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 18 }}>
                  {_t("No contractor deployments found.")}
                </Text>
              </Card>
            ) : (
              filteredDeployments.map((d) => {
                const isExpired = d.end_date && d.end_date < getLocalDateString() && d.status === 'Active';
                return (
                  <Card key={String(d.id)} style={{ gap: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{d.contractor_name}</Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>
                          {d.contractor_code} • {d.designation || 'Contractor'} • {d.vendor_name}
                        </Text>
                      </View>
                      <Badge label={isExpired ? 'Contract Expired' : d.status} tone={getStatusTone(isExpired ? 'Expired' : d.status)} />
                    </View>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>
                        {formatMoney(d.billing_rate, currency)} / {d.billing_rate_type}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                        {d.department_name || 'General'} {d.work_order_po ? `• PO: ${d.work_order_po}` : ''}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {_t("Term:")} {d.start_date || '—'} → {d.end_date || 'Ongoing'}
                    </Text>

                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                      <Button
                        title={_t("Edit")}
                        variant="outline"
                        style={{ height: 30, paddingHorizontal: 10 }}
                        icon={<Edit2 size={12} color={colors.text} />}
                        onPress={() => openEditDeployment(d)}
                      />
                      {d.status !== 'Terminated' ? (
                        <Button
                          title={_t("Terminate")}
                          variant="danger"
                          style={{ height: 30, paddingHorizontal: 10 }}
                          icon={<Trash2 size={12} color="#ffffff" />}
                          onPress={() => handleTerminateDep(d)}
                        />
                      ) : null}
                    </View>
                  </Card>
                );
              })
            )}
          </>
        ) : null}

        {/* TAB 2: STAFFING AGENCIES */}
        {tab === 'vendors' ? (
          vendors.length === 0 ? (
            <Card>
              <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 18 }}>
                {_t("No staffing agencies added yet.")}
              </Text>
            </Card>
          ) : (
            vendors.map((v) => (
              <Card key={String(v.id)} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                      {v.name} ({v.code})
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {_t("Fee:")} {v.agency_fee_percent || 8.5}{_t("% • Deployed:")} {v.deployed_count || 0} {_t("• Terms:")} {v.billing_terms || 'Net 30'}
                    </Text>
                  </View>
                  <Badge label={v.status || 'Active'} tone={getStatusTone(v.status)} />
                </View>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>
                  {_t("Contact:")} {v.contact_person || '—'} • {v.email || '—'} • {v.phone || '—'}
                </Text>
                {v.gstin || v.pan_number ? (
                  <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                    {_t("GSTIN:")} {v.gstin || '—'} {_t("• PAN:")} {v.pan_number || '—'}
                  </Text>
                ) : null}
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                  <Button
                    title={_t("Edit Agency")}
                    variant="outline"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    icon={<Edit2 size={12} color={colors.text} />}
                    onPress={() => openEditVendor(v)}
                  />
                </View>
              </Card>
            ))
          )
        ) : null}

        {/* TAB 3: BILLING & INVOICES */}
        {tab === 'invoices' ? (
          invoices.length === 0 ? (
            <Card>
              <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 18 }}>
                {_t("No contractor invoices generated yet.")}
              </Text>
            </Card>
          ) : (
            invoices.map((inv) => (
              <Card key={String(inv.id)} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>{inv.invoice_number}</Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {inv.vendor_name} {_t("• Period")} {inv.billing_month}/{inv.billing_year} • {inv.contractor_count} {_t("staff")}
                    </Text>
                  </View>
                  <Badge label={inv.status} tone={getStatusTone(inv.status)} />
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    {_t("Base:")} {formatMoney(inv.base_payout, currency)} {_t("+ Margin:")} {formatMoney(inv.agency_margin, currency)}
                  </Text>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: colors.success }}>
                    {formatMoney(inv.net_payable, currency)}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }}>
                  <Button
                    title={_t("Details")}
                    variant="outline"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    icon={<Eye size={12} color={colors.text} />}
                    onPress={() => setViewInvoice(inv)}
                  />
                  {inv.status === 'Draft' ? (
                    <Button
                      title={_t("Approve")}
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => handleUpdateInvoiceStatus(inv, 'Approved')}
                    />
                  ) : null}
                  {inv.status === 'Approved' ? (
                    <Button
                      title={_t("Mark Paid")}
                      style={{ height: 30, paddingHorizontal: 10 }}
                      icon={<Check size={12} color={colors.primaryText} />}
                      onPress={() => handleUpdateInvoiceStatus(inv, 'Paid')}
                    />
                  ) : null}
                </View>
              </Card>
            ))
          )
        ) : null}
      </ScrollView>

      {/* Deploy / Edit Contractor Modal */}
      <KeyboardModal visible={deployModalOpen} onRequestClose={() => setDeployModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '90%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                {editingDep ? _t("Edit Deployment") : _t("Deploy Contractor")}
              </Text>
              <TouchableOpacity onPress={() => setDeployModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingBottom: 20 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>{_t("STAFFING AGENCY *")}</Text>
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {vendors.map((v) => (
                  <Button
                    key={v.id}
                    title={v.name}
                    variant={depForm.vendor_id === String(v.id) ? 'primary' : 'outline'}
                    style={{ height: 30, paddingHorizontal: 10 }}
                    onPress={() => setDepForm((p) => ({ ...p, vendor_id: String(v.id) }))}
                  />
                ))}
              </ScrollView>

              <FieldInput
                label={_t("Contractor Name *")}
                value={depForm.contractor_name}
                onChangeText={(v) => setDepForm((p) => ({ ...p, contractor_name: v }))}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Code *")}
                    value={depForm.contractor_code}
                    onChangeText={(v) => setDepForm((p) => ({ ...p, contractor_code: v }))}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Work Order PO")}
                    value={depForm.work_order_po}
                    onChangeText={(v) => setDepForm((p) => ({ ...p, work_order_po: v }))}
                  />
                </View>
              </View>
              <FieldInput
                label={_t("Role / Designation")}
                value={depForm.designation}
                onChangeText={(v) => setDepForm((p) => ({ ...p, designation: v }))}
              />

              {departments.length > 0 ? (
                <>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>{_t("DEPARTMENT")}</Text>
                  <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {departments.map((d) => (
                      <Button
                        key={d.id}
                        title={d.name}
                        variant={depForm.department_id === String(d.id) ? 'primary' : 'outline'}
                        style={{ height: 28, paddingHorizontal: 10 }}
                        onPress={() => setDepForm((p) => ({ ...p, department_id: String(d.id) }))}
                      />
                    ))}
                  </ScrollView>
                </>
              ) : null}

              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>{_t("BILLING RATE TYPE")}</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {RATE_TYPES.map((rt) => (
                  <Button
                    key={rt}
                    title={rt}
                    variant={depForm.billing_rate_type === rt ? 'primary' : 'outline'}
                    style={{ flex: 1, height: 32, paddingHorizontal: 4 }}
                    onPress={() => setDepForm((p) => ({ ...p, billing_rate_type: rt }))}
                  />
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Billing Rate")}
                    value={depForm.billing_rate}
                    onChangeText={(v) => setDepForm((p) => ({ ...p, billing_rate: v }))}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Agency Fee %")}
                    value={depForm.agency_fee_percent}
                    onChangeText={(v) => setDepForm((p) => ({ ...p, agency_fee_percent: v }))}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Start Date")}
                    value={depForm.start_date}
                    onChangeText={(v) => setDepForm((p) => ({ ...p, start_date: v }))}
                    placeholder={_t("YYYY-MM-DD")}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("End Date")}
                    value={depForm.end_date}
                    onChangeText={(v) => setDepForm((p) => ({ ...p, end_date: v }))}
                    placeholder={_t("YYYY-MM-DD")}
                  />
                </View>
              </View>

              <Button title={_t("Save Deployment")} loading={saving} onPress={handleSaveDeployment} />
            </ScrollView>
          </Card>
      </KeyboardModal>

      {/* Add / Edit Vendor Modal */}
      <KeyboardModal visible={vendorModalOpen} onRequestClose={() => setVendorModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '90%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                {editingVendor ? _t("Edit Agency") : _t("Add Staffing Agency")}
              </Text>
              <TouchableOpacity onPress={() => setVendorModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingBottom: 20 }}>
              <FieldInput label={_t("Agency Name *")} value={vendorForm.name} onChangeText={(v) => setVendorForm((p) => ({ ...p, name: v }))} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput label={_t("Code *")} value={vendorForm.code} onChangeText={(v) => setVendorForm((p) => ({ ...p, code: v }))} />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("Agency Fee %")}
                    value={vendorForm.agency_fee_percent}
                    onChangeText={(v) => setVendorForm((p) => ({ ...p, agency_fee_percent: v }))}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
              <FieldInput
                label={_t("Contact Person")}
                value={vendorForm.contact_person}
                onChangeText={(v) => setVendorForm((p) => ({ ...p, contact_person: v }))}
              />
              <FieldInput
                label={_t("Email")}
                value={vendorForm.email}
                onChangeText={(v) => setVendorForm((p) => ({ ...p, email: v }))}
                autoCapitalize="none"
              />
              <FieldInput label={_t("Phone")} value={vendorForm.phone} onChangeText={(v) => setVendorForm((p) => ({ ...p, phone: v }))} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <FieldInput label={_t("GSTIN")} value={vendorForm.gstin} onChangeText={(v) => setVendorForm((p) => ({ ...p, gstin: v }))} />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={_t("PAN Number")}
                    value={vendorForm.pan_number}
                    onChangeText={(v) => setVendorForm((p) => ({ ...p, pan_number: v }))}
                  />
                </View>
              </View>
              <Button title={_t("Save Agency")} loading={saving} onPress={handleSaveVendor} />
            </ScrollView>
          </Card>
      </KeyboardModal>

      {/* Generate Invoice Modal */}
      <KeyboardModal visible={genInvoiceOpen} onRequestClose={() => setGenInvoiceOpen(false)} align="center">
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Generate Vendor Invoice")}</Text>
              <TouchableOpacity onPress={() => setGenInvoiceOpen(false)}>
                <X size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {vendors.map((v) => (
                <Button
                  key={v.id}
                  title={v.name}
                  variant={invGenForm.vendor_id === String(v.id) ? 'primary' : 'outline'}
                  style={{ height: 30, paddingHorizontal: 10 }}
                  onPress={() => setInvGenForm((p) => ({ ...p, vendor_id: String(v.id) }))}
                />
              ))}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <FieldInput
                  label={_t("Month (1-12)")}
                  value={invGenForm.month}
                  onChangeText={(v) => setInvGenForm((p) => ({ ...p, month: v }))}
                  keyboardType="numeric"
                />
              </View>
              <View style={{ flex: 1 }}>
                <FieldInput
                  label={_t("Year")}
                  value={invGenForm.year}
                  onChangeText={(v) => setInvGenForm((p) => ({ ...p, year: v }))}
                  keyboardType="numeric"
                />
              </View>
            </View>
            <Button title={_t("Generate Invoice")} loading={saving} onPress={handleGenerateInvoice} />
          </Card>
      </KeyboardModal>

      {/* View Invoice Details Modal */}
      <KeyboardModal visible={Boolean(viewInvoice)} onRequestClose={() => setViewInvoice(null)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '85%', paddingBottom: 24, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{viewInvoice?.invoice_number}</Text>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>{viewInvoice?.vendor_name}</Text>
              </View>
              <TouchableOpacity onPress={() => setViewInvoice(null)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
              {(viewInvoice?.items || []).map((it: any, idx: number) => (
                <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
                  <Text style={{ fontSize: 12, color: colors.text }}>
                    {it.contractor_name} ({it.days_worked}d × {formatMoney(it.rate_per_unit, currency)})
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                    {formatMoney(it.total_amount, currency)}
                  </Text>
                </View>
              ))}
              <Card style={{ backgroundColor: colors.cardMuted, gap: 4 }}>
                <Text style={{ fontSize: 12, color: colors.text }}>{_t("Base Payout:")} {formatMoney(viewInvoice?.base_payout, currency)}</Text>
                <Text style={{ fontSize: 12, color: colors.text }}>{_t("Agency Margin:")} {formatMoney(viewInvoice?.agency_margin, currency)}</Text>
                <Text style={{ fontSize: 12, color: colors.text }}>{_t("GST (18%): +")}{formatMoney(viewInvoice?.tax_amount, currency)}</Text>
                <Text style={{ fontSize: 12, color: colors.danger }}>{_t("TDS (2%): -")}{formatMoney(viewInvoice?.tds_amount, currency)}</Text>
                <Text style={{ fontSize: 14, fontWeight: '800', color: colors.success, marginTop: 4 }}>
                  {_t("Net Payable:")} {formatMoney(viewInvoice?.net_payable, currency)}
                </Text>
              </Card>
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
