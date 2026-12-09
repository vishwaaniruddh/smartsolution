import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiBaseUrl } from '../../../utils/env.js';
import { useHRMS } from '../context/HRMSContext';
import { useAuth } from '../../../context/AuthContext';
import {
  Users, Briefcase, Building2, Receipt, Plus, Search, Filter, RefreshCw,
  FileText, CheckCircle2, Clock, DollarSign, Download, ArrowRight,
  ExternalLink, Calendar, ShieldCheck, AlertCircle, Edit2, Trash2,
  Check, X, FileSpreadsheet, Eye, ChevronRight, Hash, Phone, Mail, MapPin, Printer
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Select } from '../../../components/ui/select';
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import * as XLSX from 'xlsx';
import { useI18n } from '../../../i18n/I18nContext';

const avatarGradients = [
  'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
  'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
];

const getAvatarColor = (name) => {
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return avatarGradients[Math.abs(hash) % avatarGradients.length];
};

const Contractors = () => {
  const { t: _t } = useI18n();
  const { toast, tenantId } = useHRMS();
  const { user } = useAuth();
  const isHRMSAdmin = ['Admin', 'Manager', 'Superadmin'].includes(user?.role);

  // Active Tab: 'contractors' | 'vendors' | 'invoices' with URL sync
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'contractors';
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && ['contractors', 'vendors', 'invoices'].includes(tab)) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  const handleTabChange = (t) => {
    setActiveTab(t);
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('tab', t);
      return next;
    });
  };

  // Data states
  const [summary, setSummary] = useState(null);
  const [contractors, setContractors] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [vendorFilter, setVendorFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Modals
  const [showDeployModal, setShowDeployModal] = useState(false);
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [viewInvoiceModal, setViewInvoiceModal] = useState(null);
  const [editDeployItem, setEditDeployItem] = useState(null);
  const [editVendorItem, setEditVendorItem] = useState(null);

  // Forms
  const [deployForm, setDeployForm] = useState({
    contractor_name: '',
    contractor_code: '',
    vendor_id: '',
    email: '',
    phone: '',
    department_id: '',
    designation: 'Contractor',
    work_order_po: '',
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    billing_rate_type: 'Daily',
    billing_rate: 2000,
    agency_fee_percent: 0,
    status: 'Active'
  });

  const [vendorForm, setVendorForm] = useState({
    name: '',
    code: '',
    contact_person: '',
    email: '',
    phone: '',
    address: '',
    gstin: '',
    pan_number: '',
    billing_terms: 'Net 30',
    agency_fee_percent: 8.5,
    agreement_start: new Date().toISOString().split('T')[0],
    agreement_end: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    status: 'Active',
    notes: ''
  });

  const [invoiceGenForm, setInvoiceGenForm] = useState({
    vendor_id: '',
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    days_worked: {}
  });

  // Fetch summary
  const fetchSummary = useCallback(() => {
    fetch(`${apiBaseUrl}/hrms/contractors?action=summary&tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) setSummary(data.data);
      })
      .catch(err => console.error('Error fetching contractors summary:', err));
  }, [tenantId]);

  // Fetch contractors
  const fetchContractors = useCallback(() => {
    setLoading(true);
    let url = `${apiBaseUrl}/hrms/contractors?tenant_id=${tenantId}`;
    if (vendorFilter !== 'All') url += `&vendor_id=${vendorFilter}`;
    if (statusFilter !== 'All') url += `&status=${statusFilter}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;

    fetch(url)
      .then(res => res.json())
      .then(data => {
        if (data.success) setContractors(data.data || []);
      })
      .catch(err => console.error('Error fetching contractors:', err))
      .finally(() => setLoading(false));
  }, [tenantId, vendorFilter, statusFilter, search]);

  // Fetch vendors
  const fetchVendors = useCallback(() => {
    fetch(`${apiBaseUrl}/hrms/contractors?action=vendors&tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) setVendors(data.data || []);
      })
      .catch(err => console.error('Error fetching vendors:', err));
  }, [tenantId]);

  // Fetch invoices
  const fetchInvoices = useCallback(() => {
    fetch(`${apiBaseUrl}/hrms/contractors?action=invoices&tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) setInvoices(data.data || []);
      })
      .catch(err => console.error('Error fetching invoices:', err));
  }, [tenantId]);

  // Fetch departments
  const fetchDepartments = useCallback(() => {
    fetch(`${apiBaseUrl}/hrms/departments?tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) setDepartments(data.data || []);
      })
      .catch(() => {});
  }, [tenantId]);

  useEffect(() => {
    fetchSummary();
    fetchVendors();
    fetchDepartments();
  }, [fetchSummary, fetchVendors, fetchDepartments]);

  useEffect(() => {
    if (activeTab === 'contractors') fetchContractors();
    if (activeTab === 'vendors') fetchVendors();
    if (activeTab === 'invoices') fetchInvoices();
  }, [activeTab, fetchContractors, fetchVendors, fetchInvoices]);

  // Handlers for Deployments
  const handleSaveDeployment = (e) => {
    e.preventDefault();
    const isEdit = !!editDeployItem;
    const method = isEdit ? 'PUT' : 'POST';
    const payload = isEdit ? { ...deployForm, id: editDeployItem.id } : deployForm;

    fetch(`${apiBaseUrl}/hrms/contractors?tenant_id=${tenantId}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(isEdit ? 'Deployment updated.' : 'Contractor deployed successfully.');
          setShowDeployModal(false);
          setEditDeployItem(null);
          fetchContractors();
          fetchSummary();
        } else {
          toast.error(data.error || 'Failed to save deployment');
        }
      })
      .catch(() => toast.error(_t("Server connection error")));
  };

  const handleTerminateDeployment = (id) => {
    if (!window.confirm('Are you sure you want to terminate / release this contractor?')) return;
    fetch(`${apiBaseUrl}/hrms/contractors?id=${id}&tenant_id=${tenantId}`, { method: 'DELETE' })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Contractor deployment terminated."));
          fetchContractors();
          fetchSummary();
        } else {
          toast.error(data.error || 'Failed to terminate');
        }
      })
      .catch(() => toast.error(_t("Server connection error")));
  };

  // Handlers for Staffing Vendors
  const handleSaveVendor = (e) => {
    e.preventDefault();
    const isEdit = !!editVendorItem;
    const method = isEdit ? 'PUT' : 'POST';
    const payload = isEdit ? { ...vendorForm, id: editVendorItem.id } : vendorForm;

    fetch(`${apiBaseUrl}/hrms/contractors?action=vendors&tenant_id=${tenantId}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(isEdit ? 'Staffing agency updated.' : 'Staffing agency created successfully.');
          setShowVendorModal(false);
          setEditVendorItem(null);
          fetchVendors();
          fetchSummary();
        } else {
          toast.error(data.error || 'Failed to save agency');
        }
      })
      .catch(() => toast.error(_t("Server connection error")));
  };

  // Handlers for Invoices
  const handleGenerateInvoice = (e) => {
    e.preventDefault();
    if (!invoiceGenForm.vendor_id) {
      toast.error(_t("Please select a staffing agency."));
      return;
    }

    fetch(`${apiBaseUrl}/hrms/contractors?action=generate_invoice&tenant_id=${tenantId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(invoiceGenForm)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message || 'Invoice generated.');
          setShowInvoiceModal(false);
          fetchInvoices();
          fetchSummary();
        } else {
          toast.error(data.error || 'Failed to generate invoice');
        }
      })
      .catch(() => toast.error(_t("Server connection error")));
  };

  const handleUpdateInvoiceStatus = (id, newStatus) => {
    fetch(`${apiBaseUrl}/hrms/contractors?action=invoices&tenant_id=${tenantId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: newStatus, paid_on: newStatus === 'Paid' ? new Date().toISOString().split('T')[0] : null })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(`Invoice marked as ${newStatus}.`);
          fetchInvoices();
          fetchSummary();
        } else {
          toast.error(data.error || 'Failed to update invoice');
        }
      })
      .catch(() => toast.error(_t("Server connection error")));
  };

  // Export to Excel
  const handleExportContractors = () => {
    if (contractors.length === 0) {
      toast.error(_t("No contractor data to export."));
      return;
    }
    const rows = contractors.map(c => ({
      'Code': c.contractor_code,
      'Name': c.contractor_name,
      'Agency': c.vendor_name,
      'Department': c.department_name || 'N/A',
      'Designation': c.designation || 'Contractor',
      'Rate Type': c.billing_rate_type,
      'Rate (INR)': c.billing_rate,
      'Agency Fee %': c.agency_fee_percent,
      'Work Order PO': c.work_order_po || 'N/A',
      'Start Date': c.start_date,
      'End Date': c.end_date,
      'Status': c.status
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Contractors');
    XLSX.writeFile(wb, `Contractors_Directory_${new Date().toISOString().split('T')[0]}.xlsx`);
    toast.success(_t("Contractor roster exported to Excel."));
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-neutral-200/80">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-neutral-900">
              {_t("Contractual & Third-Party Workforce")}
            </h1>
            <Badge variant="outline" className="text-[10px] uppercase font-semibold bg-indigo-50 text-indigo-700 border-indigo-200">
              {_t("Vendor Management")}
            </Badge>
          </div>
          <p className="text-xs text-neutral-500 mt-1">
            {_t("Manage outsourced contractors, staffing vendor agencies, rate cards, and billing reconciliations.")}
          </p>
        </div>

        {isHRMSAdmin && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportContractors}
              className="h-8 text-xs font-medium border-neutral-300 hover:bg-neutral-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 mr-1 text-neutral-500" />
              {_t("Export Roster")}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                if (activeTab === 'vendors') {
                  setEditVendorItem(null);
                  setVendorForm({
                    name: '',
                    code: '',
                    contact_person: '',
                    email: '',
                    phone: '',
                    address: '',
                    gstin: '',
                    pan_number: '',
                    billing_terms: 'Net 30',
                    agency_fee_percent: 8.5,
                    agreement_start: new Date().toISOString().split('T')[0],
                    agreement_end: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                    status: 'Active',
                    notes: ''
                  });
                  setShowVendorModal(true);
                } else if (activeTab === 'invoices') {
                  setShowInvoiceModal(true);
                } else {
                  setEditDeployItem(null);
                  setDeployForm({
                    contractor_name: '',
                    contractor_code: `CON-${Math.floor(1000 + Math.random() * 9000)}`,
                    vendor_id: vendors[0]?.id || '',
                    email: '',
                    phone: '',
                    department_id: departments[0]?.id || '',
                    designation: 'Contractor',
                    work_order_po: `PO-2026-${Math.floor(100 + Math.random() * 900)}`,
                    start_date: new Date().toISOString().split('T')[0],
                    end_date: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                    billing_rate_type: 'Daily',
                    billing_rate: 2000,
                    agency_fee_percent: 0,
                    status: 'Active'
                  });
                  setShowDeployModal(true);
                }
              }}
              className="h-8 text-xs font-medium bg-neutral-900 hover:bg-neutral-800 text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              {activeTab === 'vendors' ? _t("Add Staffing Agency") : activeTab === 'invoices' ? 'Generate Monthly Invoice' : 'Deploy Contractor'}
            </Button>
          </div>
        )}
      </div>

      {/* KPI Ribbon */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-neutral-200/80 shadow-xs bg-white">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-neutral-500">
              <span className="text-[11px] font-medium uppercase tracking-wider">{_t("Active Contractors")}</span>
              <div className="p-1.5 rounded-lg bg-sky-50 text-sky-600 border border-sky-100">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-neutral-900">
                {summary?.active_contractors ?? '—'}
              </span>
              <span className="text-[11px] font-medium text-sky-600 bg-sky-50 px-1.5 py-0.5 rounded">{_t("Deployed")}</span>
            </div>
            <p className="text-[10px] text-neutral-400 mt-1">{_t("Across all project work orders")}</p>
          </CardContent>
        </Card>

        <Card className="border-neutral-200/80 shadow-xs bg-white">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-neutral-500">
              <span className="text-[11px] font-medium uppercase tracking-wider">{_t("Staffing Agencies")}</span>
              <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100">
                <Building2 className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-neutral-900">
                {summary?.active_vendors ?? '—'}
              </span>
              <span className="text-[11px] font-medium text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">{_t("Contracted")}</span>
            </div>
            <p className="text-[10px] text-neutral-400 mt-1">{_t("Authorized vendors & partners")}</p>
          </CardContent>
        </Card>

        <Card className="border-neutral-200/80 shadow-xs bg-white">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-neutral-500">
              <span className="text-[11px] font-medium uppercase tracking-wider">{_t("Est. Monthly Spend")}</span>
              <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100">
                <DollarSign className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-neutral-900">
                ₹{summary?.estimated_monthly_spend ? Number(summary.estimated_monthly_spend).toLocaleString('en-IN') : '0'}
              </span>
            </div>
            <p className="text-[10px] text-neutral-400 mt-1">{_t("Base rate + agency fee margins")}</p>
          </CardContent>
        </Card>

        <Card className="border-neutral-200/80 shadow-xs bg-white">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-neutral-500">
              <span className="text-[11px] font-medium uppercase tracking-wider">{_t("Pending Invoices")}</span>
              <div className="p-1.5 rounded-lg bg-amber-50 text-amber-600 border border-amber-100">
                <Receipt className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-neutral-900">
                {summary?.pending_invoices_count ?? 0}
              </span>
              {summary?.pending_invoices_amount > 0 && (
                <span className="text-[11px] font-medium text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">
                  ₹{Number(summary.pending_invoices_amount).toLocaleString('en-IN')}
                </span>
              )}
            </div>
            <p className="text-[10px] text-neutral-400 mt-1">{_t("Pending verification & payment")}</p>
          </CardContent>
        </Card>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex border-b border-neutral-200 dark:border-neutral-800 text-xs font-semibold gap-6">
        <button
          onClick={() => handleTabChange('contractors')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'contractors'
              ? 'border-neutral-900 text-neutral-900 dark:border-white dark:text-white'
              : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
          }`}
        >
          <Users className="h-4 w-4" />
          <span>{_t("Contractor Deployments")}</span>
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
            {contractors.length}
          </Badge>
        </button>

        <button
          onClick={() => handleTabChange('vendors')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'vendors'
              ? 'border-neutral-900 text-neutral-900 dark:border-white dark:text-white'
              : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
          }`}
        >
          <Building2 className="h-4 w-4" />
          <span>{_t("Staffing Agencies (Vendors)")}</span>
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
            {vendors.length}
          </Badge>
        </button>

        <button
          onClick={() => handleTabChange('invoices')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'invoices'
              ? 'border-neutral-900 text-neutral-900 dark:border-white dark:text-white'
              : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
          }`}
        >
          <Receipt className="h-4 w-4" />
          <span>{_t("Vendor Billing & Invoices")}</span>
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
            {invoices.length}
          </Badge>
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          TAB 1: CONTRACTOR DEPLOYMENTS ROSTER
      ───────────────────────────────────────────────────────────── */}
      {activeTab === 'contractors' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-neutral-50/70 p-3 rounded-xl border border-neutral-200/80">
            <div className="flex flex-1 items-center gap-2 w-full">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-neutral-400" />
                <Input
                  type="text"
                  placeholder={_t("Search by contractor name, code, PO...")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 h-9 text-xs bg-white border-neutral-300"
                />
              </div>

              <Select
                value={vendorFilter}
                onChange={(e) => setVendorFilter(e.target.value)}
                className="h-9 text-xs w-48 bg-white border-neutral-300"
              >
                <option value="All">{_t("All Staffing Agencies")}</option>
                {vendors.map(v => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </Select>

              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 text-xs w-36 bg-white border-neutral-300"
              >
                <option value="All">{_t("All Statuses")}</option>
                <option value="Active">{_t("Active")}</option>
                <option value="Expired">{_t("Expired")}</option>
                <option value="Terminated">{_t("Terminated")}</option>
              </Select>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={fetchContractors}
              className="h-9 text-xs border-neutral-300 hover:bg-neutral-100"
            >
              <RefreshCw className="h-3.5 w-3.5 text-neutral-500" />
            </Button>
          </div>

          {/* Roster Table */}
          <Card className="border-neutral-200/80 shadow-xs bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200/80 bg-neutral-50/75 text-neutral-500 font-semibold text-[11px] uppercase tracking-wider">
                    <th className="py-3 px-4">{_t("Contractor")}</th>
                    <th className="py-3 px-4">{_t("Agency / Partner")}</th>
                    <th className="py-3 px-4">{_t("Department & Role")}</th>
                    <th className="py-3 px-4">{_t("Billing Rate Card")}</th>
                    <th className="py-3 px-4">{_t("Work Order / PO")}</th>
                    <th className="py-3 px-4">{_t("Agreement Period")}</th>
                    <th className="py-3 px-4">{_t("Status")}</th>
                    {isHRMSAdmin && <th className="py-3 px-4 text-right">{_t("Actions")}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="text-center py-10 text-neutral-400">
                        <RefreshCw className="h-4 w-4 animate-spin mx-auto mb-2 text-neutral-400" />
                        {_t("Loading contractual workforce...")}
                      </td>
                    </tr>
                  ) : contractors.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-12 text-neutral-400">
                        <Users className="h-8 w-8 mx-auto mb-2 text-neutral-300" />
                        <p className="font-medium text-neutral-600">{_t("No contractors found")}</p>
                        <p className="text-[11px] text-neutral-400 mt-0.5">{_t("Deploy new third-party resources using the button above.")}</p>
                      </td>
                    </tr>
                  ) : (
                    contractors.map((c) => {
                      const isExpired = new Date(c.end_date) < new Date() && c.status === 'Active';
                      return (
                        <tr key={c.id} className="hover:bg-neutral-50/50 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs border ${getAvatarColor(c.contractor_name)}`}>
                                {c.contractor_name.slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <span className="font-semibold text-neutral-900 block">{c.contractor_name}</span>
                                <span className="text-[11px] text-neutral-400 font-mono">{c.contractor_code}</span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <Building2 className="h-3.5 w-3.5 text-neutral-400" />
                              <span className="font-medium text-neutral-800">{c.vendor_name}</span>
                            </div>
                            <span className="text-[10px] text-neutral-400 font-mono block pl-5">{c.vendor_code}</span>
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-medium text-neutral-800 block">{c.department_name || 'General Operations'}</span>
                            <span className="text-[11px] text-neutral-400">{c.designation || 'Contractor'}</span>
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-bold text-neutral-900 block">
                              ₹{Number(c.billing_rate).toLocaleString('en-IN')}
                              <span className="text-[10px] font-normal text-neutral-500"> / {c.billing_rate_type}</span>
                            </span>
                            {Number(c.agency_fee_percent) > 0 && (
                              <span className="text-[10px] text-indigo-600 font-medium">
                                +{c.agency_fee_percent}{_t("% agency fee")}
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-mono text-[11px] text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded border border-neutral-200">
                              {c.work_order_po || 'N/A'}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1 text-[11px] text-neutral-600">
                              <span>{c.start_date}</span>
                              <span className="text-neutral-400">→</span>
                              <span className={isExpired ? 'text-rose-600 font-semibold' : ''}>{c.end_date}</span>
                            </div>
                            {isExpired && (
                              <span className="text-[9px] text-rose-600 uppercase font-bold tracking-wider">{_t("Contract Expired")}</span>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-semibold ${
                                c.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : c.status === 'Expired'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {c.status}
                            </Badge>
                          </td>

                          {isHRMSAdmin && (
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setEditDeployItem(c);
                                    setDeployForm({
                                      contractor_name: c.contractor_name,
                                      contractor_code: c.contractor_code,
                                      vendor_id: c.vendor_id,
                                      email: c.email || '',
                                      phone: c.phone || '',
                                      department_id: c.department_id || '',
                                      designation: c.designation || 'Contractor',
                                      work_order_po: c.work_order_po || '',
                                      start_date: c.start_date,
                                      end_date: c.end_date,
                                      billing_rate_type: c.billing_rate_type,
                                      billing_rate: c.billing_rate,
                                      agency_fee_percent: c.agency_fee_percent || 0,
                                      status: c.status
                                    });
                                    setShowDeployModal(true);
                                  }}
                                  className="h-7 w-7 p-0 text-neutral-500 hover:text-neutral-800"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>

                                {c.status === 'Active' && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleTerminateDeployment(c.id)}
                                    className="h-7 w-7 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                                    title={_t("Release Contractor")}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 2: STAFFING AGENCIES (VENDORS)
      ───────────────────────────────────────────────────────────── */}
      {activeTab === 'vendors' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {vendors.map((v) => (
              <Card key={v.id} className="border-neutral-200/80 shadow-xs bg-white hover:border-neutral-300 transition-colors">
                <CardHeader className="p-4 pb-2 border-b border-neutral-100 flex flex-row items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-neutral-900">{v.name}</h3>
                      <Badge variant="outline" className="text-[9px] uppercase font-mono bg-neutral-50 text-neutral-600">
                        {v.code}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-neutral-400">
                      {_t("Agreement:")} {v.agreement_start || 'N/A'} → {v.agreement_end || 'N/A'}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={`text-[10px] font-semibold ${
                      v.status === 'Active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-neutral-50 text-neutral-600 border-neutral-200'
                    }`}
                  >
                    {v.status}
                  </Badge>
                </CardHeader>

                <CardContent className="p-4 space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2 bg-neutral-50/70 p-2.5 rounded-lg border border-neutral-100">
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-neutral-400 block">{_t("Deployed Staff")}</span>
                      <span className="text-base font-bold text-neutral-900">{v.deployed_count || 0}</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-neutral-400 block">{_t("Agency Margin")}</span>
                      <span className="text-base font-bold text-indigo-600">{v.agency_fee_percent}%</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-neutral-600 text-[11px]">
                    {v.contact_person && (
                      <div className="flex items-center gap-1.5">
                        <Users className="h-3 w-3 text-neutral-400" />
                        <span>{v.contact_person}</span>
                      </div>
                    )}
                    {v.email && (
                      <div className="flex items-center gap-1.5">
                        <Mail className="h-3 w-3 text-neutral-400" />
                        <span className="truncate">{v.email}</span>
                      </div>
                    )}
                    {v.phone && (
                      <div className="flex items-center gap-1.5">
                        <Phone className="h-3 w-3 text-neutral-400" />
                        <span>{v.phone}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-[10px] text-neutral-500 font-mono">
                    <span>{_t("GSTIN:")} {v.gstin || 'N/A'}</span>
                    <span>{_t("PAN:")} {v.pan_number || 'N/A'}</span>
                  </div>

                  {isHRMSAdmin && (
                    <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditVendorItem(v);
                          setVendorForm({
                            name: v.name,
                            code: v.code,
                            contact_person: v.contact_person || '',
                            email: v.email || '',
                            phone: v.phone || '',
                            address: v.address || '',
                            gstin: v.gstin || '',
                            pan_number: v.pan_number || '',
                            billing_terms: v.billing_terms || 'Net 30',
                            agency_fee_percent: v.agency_fee_percent || 8.5,
                            agreement_start: v.agreement_start || '',
                            agreement_end: v.agreement_end || '',
                            status: v.status || 'Active',
                            notes: v.notes || ''
                          });
                          setShowVendorModal(true);
                        }}
                        className="h-7 text-xs border-neutral-200 hover:bg-neutral-50"
                      >
                        <Edit2 className="h-3 w-3 mr-1" />
                        {_t("Edit Agency")}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 3: VENDOR BILLING & INVOICES
      ───────────────────────────────────────────────────────────── */}
      {activeTab === 'invoices' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <Card className="border-neutral-200/80 shadow-xs bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200/80 bg-neutral-50/75 text-neutral-500 font-semibold text-[11px] uppercase tracking-wider">
                    <th className="py-3 px-4">{_t("Invoice #")}</th>
                    <th className="py-3 px-4">{_t("Agency / Partner")}</th>
                    <th className="py-3 px-4">{_t("Period")}</th>
                    <th className="py-3 px-4">{_t("Headcount / Units")}</th>
                    <th className="py-3 px-4">{_t("Base Payout")}</th>
                    <th className="py-3 px-4">{_t("Agency Margin")}</th>
                    <th className="py-3 px-4">{_t("Taxes & TDS")}</th>
                    <th className="py-3 px-4">{_t("Net Payable")}</th>
                    <th className="py-3 px-4">{_t("Status")}</th>
                    {isHRMSAdmin && <th className="py-3 px-4 text-right">{_t("Actions")}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {invoices.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="text-center py-12 text-neutral-400">
                        <Receipt className="h-8 w-8 mx-auto mb-2 text-neutral-300" />
                        <p className="font-medium text-neutral-600">{_t("No vendor invoices generated")}</p>
                        <p className="text-[11px] text-neutral-400 mt-0.5">{_t("Use \"Generate Monthly Invoice\" to compute monthly contractor billing.")}</p>
                      </td>
                    </tr>
                  ) : (
                    invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-neutral-50/50 transition-colors">
                        <td className="py-3 px-4">
                          <span className="font-mono font-bold text-neutral-900 block">{inv.invoice_number}</span>
                          <span className="text-[10px] text-neutral-400">{_t("Dated")} {inv.invoice_date}</span>
                        </td>

                        <td className="py-3 px-4">
                          <span className="font-medium text-neutral-800 block">{inv.vendor_name}</span>
                          <span className="text-[10px] text-neutral-400 font-mono">{inv.vendor_code}</span>
                        </td>

                        <td className="py-3 px-4">
                          <span className="font-semibold text-neutral-700">
                            {new Date(inv.billing_year, inv.billing_month - 1).toLocaleString('default', { month: 'short', year: 'numeric' })}
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          <span className="font-medium text-neutral-800 block">{inv.contractor_count} {_t("contractors")}</span>
                          <span className="text-[10px] text-neutral-400">{inv.billable_units} {_t("billable units")}</span>
                        </td>

                        <td className="py-3 px-4 font-mono font-medium text-neutral-700">
                          ₹{Number(inv.base_payout).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-4 font-mono text-indigo-600 font-medium">
                          +₹{Number(inv.agency_margin).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-4 text-[11px] font-mono text-neutral-600">
                          <div>{_t("+GST 18%: ₹")}{Number(inv.tax_amount).toLocaleString('en-IN')}</div>
                          <div className="text-rose-600">{_t("-TDS 2%: ₹")}{Number(inv.tds_amount).toLocaleString('en-IN')}</div>
                        </td>

                        <td className="py-3 px-4">
                          <span className="font-mono font-bold text-sm text-neutral-900 block">
                            ₹{Number(inv.net_payable).toLocaleString('en-IN')}
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-semibold ${
                              inv.status === 'Paid'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : inv.status === 'Approved'
                                ? 'bg-sky-50 text-sky-700 border-sky-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {inv.status}
                          </Badge>
                          {inv.paid_on && (
                            <span className="text-[9px] text-neutral-400 block mt-0.5">{_t("Paid")} {inv.paid_on}</span>
                          )}
                        </td>

                        {isHRMSAdmin && (
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setViewInvoiceModal(inv)}
                                className="h-7 text-xs text-neutral-600 hover:text-neutral-900"
                              >
                                <Eye className="h-3.5 w-3.5 mr-1" />
                                {_t("Details")}
                              </Button>

                              {inv.status === 'Draft' && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleUpdateInvoiceStatus(inv.id, 'Approved')}
                                  className="h-7 text-xs border-sky-200 text-sky-700 hover:bg-sky-50 cursor-pointer"
                                >
                                  {_t("Approve")}
                                </Button>
                              )}

                              {inv.status === 'Approved' && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleUpdateInvoiceStatus(inv.id, 'Paid')}
                                  className="h-7 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                >
                                  {_t("Mark Paid")}
                                </Button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 1: DEPLOY CONTRACTOR
      ───────────────────────────────────────────────────────────── */}
      <Dialog open={showDeployModal} onOpenChange={setShowDeployModal}>
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-neutral-200 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <DialogHeader className="p-5 border-b border-neutral-100">
              <DialogTitle className="text-base font-bold text-neutral-900">
                {editDeployItem ? _t("Edit Contractor Deployment") : _t("Deploy Third-Party Contractor")}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Configure rate card, agency assignment, and contract tenure.")}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSaveDeployment}>
              <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Contractor Full Name *")}</label>
                    <Input
                      required
                      placeholder={_t("e.g. Arun Sundaram")}
                      value={deployForm.contractor_name}
                      onChange={(e) => setDeployForm({ ...deployForm, contractor_name: e.target.value })}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Contractor Code *")}</label>
                    <Input
                      required
                      placeholder={_t("e.g. CON-1001")}
                      value={deployForm.contractor_code}
                      onChange={(e) => setDeployForm({ ...deployForm, contractor_code: e.target.value.toUpperCase() })}
                      className="h-8 text-xs font-mono uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Staffing Vendor Agency *")}</label>
                    <Select
                      required
                      value={deployForm.vendor_id}
                      onChange={(e) => setDeployForm({ ...deployForm, vendor_id: e.target.value })}
                      className="h-8 text-xs"
                    >
                      <option value="">{_t("Select Vendor...")}</option>
                      {vendors.map(v => (
                        <option key={v.id} value={v.id}>{v.name} ({v.code})</option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Department")}</label>
                    <Select
                      value={deployForm.department_id}
                      onChange={(e) => setDeployForm({ ...deployForm, department_id: e.target.value })}
                      className="h-8 text-xs"
                    >
                      <option value="">{_t("Select Department...")}</option>
                      {departments.map(d => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Role / Designation")}</label>
                    <Input
                      placeholder={_t("e.g. Senior QA Engineer")}
                      value={deployForm.designation}
                      onChange={(e) => setDeployForm({ ...deployForm, designation: e.target.value })}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Work Order / PO Number")}</label>
                    <Input
                      placeholder={_t("e.g. PO-2026-881")}
                      value={deployForm.work_order_po}
                      onChange={(e) => setDeployForm({ ...deployForm, work_order_po: e.target.value })}
                      className="h-8 text-xs font-mono uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 bg-neutral-50 p-3 rounded-lg border border-neutral-200">
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Rate Type *")}</label>
                    <Select
                      value={deployForm.billing_rate_type}
                      onChange={(e) => setDeployForm({ ...deployForm, billing_rate_type: e.target.value })}
                      className="h-8 text-xs bg-white"
                    >
                      <option value="Daily">{_t("Daily")}</option>
                      <option value="Hourly">{_t("Hourly")}</option>
                      <option value="Monthly Fixed">{_t("Monthly Fixed")}</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Billing Rate (₹) *")}</label>
                    <Input
                      type="number"
                      min={0}
                      required
                      value={deployForm.billing_rate}
                      onChange={(e) => setDeployForm({ ...deployForm, billing_rate: e.target.value })}
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Extra Margin (%)")}</label>
                    <Input
                      type="number"
                      step="0.1"
                      min={0}
                      value={deployForm.agency_fee_percent}
                      onChange={(e) => setDeployForm({ ...deployForm, agency_fee_percent: e.target.value })}
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Agreement Start Date")}</label>
                    <Input
                      type="date"
                      value={deployForm.start_date}
                      onChange={(e) => setDeployForm({ ...deployForm, start_date: e.target.value })}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Agreement End Date")}</label>
                    <Input
                      type="date"
                      value={deployForm.end_date}
                      onChange={(e) => setDeployForm({ ...deployForm, end_date: e.target.value })}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              </div>

              <DialogFooter className="p-4 border-t border-neutral-100 flex items-center justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowDeployModal(false)}>
                  {_t("Cancel")}
                </Button>
                <Button type="submit" size="sm" className="bg-neutral-900 hover:bg-neutral-800 text-white">
                  {editDeployItem ? _t("Update Deployment") : _t("Confirm Deployment")}
                </Button>
              </DialogFooter>
            </form>
          </div>
        </div>
      </Dialog>

      {/* ─────────────────────────────────────────────────────────────
          MODAL 2: STAFFING AGENCY (VENDOR)
      ───────────────────────────────────────────────────────────── */}
      <Dialog open={showVendorModal} onOpenChange={setShowVendorModal}>
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-neutral-200 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <DialogHeader className="p-5 border-b border-neutral-100">
              <DialogTitle className="text-base font-bold text-neutral-900">
                {editVendorItem ? _t("Edit Staffing Agency") : _t("Add Staffing Vendor Partner")}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Register vendor details, tax registrations, and baseline agency fee margin.")}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSaveVendor}>
              <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Agency Name *")}</label>
                    <Input
                      required
                      placeholder={_t("e.g. TeamLease Services Ltd")}
                      value={vendorForm.name}
                      onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Agency Code *")}</label>
                    <Input
                      required
                      placeholder={_t("e.g. TLS")}
                      value={vendorForm.code}
                      onChange={(e) => setVendorForm({ ...vendorForm, code: e.target.value.toUpperCase() })}
                      className="h-8 text-xs font-mono uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Contact Person")}</label>
                    <Input
                      placeholder={_t("e.g. Rajesh Kumar")}
                      value={vendorForm.contact_person}
                      onChange={(e) => setVendorForm({ ...vendorForm, contact_person: e.target.value })}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Email")}</label>
                    <Input
                      type="email"
                      placeholder={_t("vendor@example.com")}
                      value={vendorForm.email}
                      onChange={(e) => setVendorForm({ ...vendorForm, email: e.target.value })}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Phone")}</label>
                    <Input
                      placeholder="+91 9876543210"
                      value={vendorForm.phone}
                      onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("GSTIN")}</label>
                    <Input
                      placeholder={_t("29AAAAA0000A1Z5")}
                      value={vendorForm.gstin}
                      onChange={(e) => setVendorForm({ ...vendorForm, gstin: e.target.value.toUpperCase() })}
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("PAN Number")}</label>
                    <Input
                      placeholder={_t("AAAAA0000A")}
                      value={vendorForm.pan_number}
                      onChange={(e) => setVendorForm({ ...vendorForm, pan_number: e.target.value.toUpperCase() })}
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Agency Margin (%)")}</label>
                    <Input
                      type="number"
                      step="0.1"
                      value={vendorForm.agency_fee_percent}
                      onChange={(e) => setVendorForm({ ...vendorForm, agency_fee_percent: e.target.value })}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Billing Terms")}</label>
                    <Select
                      value={vendorForm.billing_terms}
                      onChange={(e) => setVendorForm({ ...vendorForm, billing_terms: e.target.value })}
                      className="h-8 text-xs"
                    >
                      <option value="Net 15">{_t("Net 15 Days")}</option>
                      <option value="Net 30">{_t("Net 30 Days")}</option>
                      <option value="Net 45">{_t("Net 45 Days")}</option>
                      <option value="Immediate">{_t("Immediate on Presentation")}</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 block">{_t("Status")}</label>
                    <Select
                      value={vendorForm.status}
                      onChange={(e) => setVendorForm({ ...vendorForm, status: e.target.value })}
                      className="h-8 text-xs"
                    >
                      <option value="Active">{_t("Active")}</option>
                      <option value="Suspended">{_t("Suspended")}</option>
                      <option value="Inactive">{_t("Inactive")}</option>
                    </Select>
                  </div>
                </div>
              </div>

              <DialogFooter className="p-4 border-t border-neutral-100 flex items-center justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowVendorModal(false)}>
                  {_t("Cancel")}
                </Button>
                <Button type="submit" size="sm" className="bg-neutral-900 hover:bg-neutral-800 text-white">
                  {editVendorItem ? _t("Update Agency") : _t("Create Agency")}
                </Button>
              </DialogFooter>
            </form>
          </div>
        </div>
      </Dialog>

      {/* ─────────────────────────────────────────────────────────────
          MODAL 3: GENERATE MONTHLY VENDOR INVOICE
      ───────────────────────────────────────────────────────────── */}
      <Dialog open={showInvoiceModal} onOpenChange={setShowInvoiceModal}>
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-xl shadow-xl border border-neutral-200 dark:border-neutral-800 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <DialogHeader className="p-5 border-b border-neutral-100 dark:border-neutral-800">
              <DialogTitle className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                {_t("Generate Monthly Vendor Invoice")}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Auto-reconciles contractor timesheet days, calculates agency margin, 18% GST, and 2% TDS under section 194C.")}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleGenerateInvoice}>
              <div className="p-5 space-y-4 text-xs">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">{_t("Select Staffing Agency *")}</label>
                  <Select
                    required
                    value={invoiceGenForm.vendor_id}
                    onChange={(e) => setInvoiceGenForm({ ...invoiceGenForm, vendor_id: e.target.value })}
                    className="h-9 text-xs"
                  >
                    <option value="">{_t("Select Vendor...")}</option>
                    {vendors.map(v => (
                      <option key={v.id} value={v.id}>{v.name} ({v.deployed_count || 0} {_t("deployed staff)")}</option>
                    ))}
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">{_t("Billing Month")}</label>
                    <Select
                      value={invoiceGenForm.month}
                      onChange={(e) => setInvoiceGenForm({ ...invoiceGenForm, month: e.target.value })}
                      className="h-9 text-xs"
                    >
                      {Array.from({ length: 12 }, (_, i) => (
                        <option key={i + 1} value={i + 1}>
                          {new Date(2026, i).toLocaleString('default', { month: 'long' })}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">{_t("Billing Year")}</label>
                    <Select
                      value={invoiceGenForm.year}
                      onChange={(e) => setInvoiceGenForm({ ...invoiceGenForm, year: e.target.value })}
                      className="h-9 text-xs"
                    >
                      <option value="2026">2026</option>
                      <option value="2025">2025</option>
                    </Select>
                  </div>
                </div>

                <div className="p-3 bg-neutral-50 dark:bg-neutral-950/50 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                  <div className="flex items-center justify-between">
                    <span>{_t("Tax Structure:")}</span>
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200">{_t("GST 18.00% + TDS 2.00% (u/s 194C)")}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{_t("Default Working Days:")}</span>
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200">{_t("22 standard working days")}</span>
                  </div>
                </div>
              </div>

              <DialogFooter className="p-4 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowInvoiceModal(false)}>
                  {_t("Cancel")}
                </Button>
                <Button type="submit" size="sm" className="bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200">
                  {_t("Generate Draft Invoice")}
                </Button>
              </DialogFooter>
            </form>
          </div>
        </div>
      </Dialog>

      {/* ─────────────────────────────────────────────────────────────
          MODAL 4: INVOICE LINE ITEMS DETAIL
      ───────────────────────────────────────────────────────────── */}
      {viewInvoiceModal && (
        <Dialog open={!!viewInvoiceModal} onOpenChange={() => setViewInvoiceModal(null)}>
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-neutral-900 rounded-xl shadow-xl border border-neutral-200 dark:border-neutral-800 w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              <DialogHeader className="p-5 border-b border-neutral-100 dark:border-neutral-800 flex flex-row items-center justify-between">
                <div>
                  <DialogTitle className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                    {_t("Invoice Details —")} {viewInvoiceModal.invoice_number}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-neutral-500">
                    {_t("Vendor:")} {viewInvoiceModal.vendor_name} ({viewInvoiceModal.vendor_code})
                  </DialogDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.print()}
                    className="h-7 text-xs gap-1 border-neutral-200 dark:border-neutral-800"
                  >
                    <Printer className="h-3 w-3" /> {_t("Print")}
                  </Button>
                  <Badge variant="outline" className="text-xs">
                    {viewInvoiceModal.status}
                  </Badge>
                </div>
              </DialogHeader>

              <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
                <div className="grid grid-cols-4 gap-2 bg-neutral-50 dark:bg-neutral-950/60 p-3 rounded-lg border border-neutral-100 dark:border-neutral-800 text-center">
                  <div>
                    <span className="text-[10px] text-neutral-400 uppercase font-semibold">{_t("Base Payout")}</span>
                    <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100 block font-mono">₹{Number(viewInvoiceModal.base_payout).toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-neutral-400 uppercase font-semibold">{_t("Agency Margin")}</span>
                    <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400 block font-mono">₹{Number(viewInvoiceModal.agency_margin).toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-neutral-400 uppercase font-semibold">{_t("Taxes - TDS")}</span>
                    <span className="text-sm font-bold text-neutral-700 dark:text-neutral-300 block font-mono">
                      +₹{Number(viewInvoiceModal.tax_amount).toLocaleString('en-IN')} / -₹{Number(viewInvoiceModal.tds_amount).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-neutral-400 uppercase font-semibold">{_t("Net Payable")}</span>
                    <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400 block font-mono">₹{Number(viewInvoiceModal.net_payable).toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <h4 className="font-semibold text-neutral-800 dark:text-neutral-200 text-xs">{_t("Itemized Contractor Payouts")}</h4>
                  <table className="w-full text-left text-xs border border-neutral-200 dark:border-neutral-800 rounded-lg overflow-hidden">
                    <thead className="bg-neutral-50 dark:bg-neutral-800/60 border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 font-semibold text-[10px] uppercase">
                      <tr>
                        <th className="py-2 px-3">{_t("Contractor")}</th>
                        <th className="py-2 px-3">{_t("Billable Units")}</th>
                        <th className="py-2 px-3">{_t("Unit Rate")}</th>
                        <th className="py-2 px-3 text-right">{_t("Line Total")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {(viewInvoiceModal.items || []).map((it, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-medium text-neutral-800 dark:text-neutral-200">{it.contractor_name}</td>
                          <td className="py-2 px-3 text-neutral-600 dark:text-neutral-400">{it.days_worked} {_t("units")}</td>
                          <td className="py-2 px-3 font-mono text-neutral-700 dark:text-neutral-300">₹{Number(it.rate_per_unit).toLocaleString('en-IN')}</td>
                          <td className="py-2 px-3 text-right font-mono font-semibold text-neutral-900 dark:text-neutral-100">
                            ₹{Number(it.total_amount).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <DialogFooter className="p-4 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-end">
                <Button variant="outline" size="sm" onClick={() => setViewInvoiceModal(null)}>
                  {_t("Close")}
                </Button>
              </DialogFooter>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
};

export default Contractors;
