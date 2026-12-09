import { useState, useEffect, useCallback } from 'react';
import { apiBaseUrl } from '../../../utils/env.js';
import { useHRMS } from '../context/HRMSContext';
import { 
  Laptop, HardDrive, Smartphone, Radio, Printer, Shield, 
  Search, Plus, Filter, UserCheck, ArrowRightLeft, RefreshCw, 
  Trash2, Edit3, Eye, CheckCircle2, AlertTriangle, Calendar, 
  MapPin, Hash, DollarSign, FileText, Clock, Info, ShieldAlert,
  LayoutGrid, List, Check
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Select } from '../../../components/ui/select';
import { Alert, AlertTitle, AlertDescription } from '../../../components/ui/alert';
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { useI18n } from '../../../i18n/I18nContext';

const categoryIcons = {
  'Laptop': Laptop,
  'Desktop': HardDrive,
  'Mobile': Smartphone,
  'SIM': Radio,
  'Printer': Printer,
  'Other': Shield
};

const categoryBadges = {
  'Laptop': 'default',
  'Desktop': 'secondary',
  'Mobile': 'outline',
  'SIM': 'outline',
  'Printer': 'secondary',
  'Other': 'outline'
};

const statusBadges = {
  'Available': 'success',
  'Assigned': 'default',
  'Under Repair': 'warning',
  'Scrapped': 'destructive'
};

const conditionBadges = {
  'New': 'success',
  'Good': 'default',
  'Fair': 'warning',
  'Damaged': 'destructive',
  'Under Repair': 'warning'
};

const Assets = () => {
  const { t: _t } = useI18n();
  const { toast, tenantId } = useHRMS();

  const [assets, setAssets] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [stats, setStats] = useState({ total_assets: 0, assigned_assets: 0, available_assets: 0, under_repair_assets: 0 });
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Modals
  const [showAssetModal, setShowAssetModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedAssetForAssign, setSelectedAssetForAssign] = useState(null);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [selectedAssignmentForReturn, setSelectedAssignmentForReturn] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedAssetDetail, setSelectedAssetDetail] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Forms
  const [assetForm, setAssetForm] = useState({
    asset_code: '',
    category: 'Laptop',
    brand_model: '',
    serial_number: '',
    purchase_date: '',
    purchase_cost: '',
    invoice_doc: '',
    warranty_end_date: '',
    amc_details: '',
    location: 'Head Office',
    asset_condition: 'Good',
    status: 'Available'
  });

  const [assignForm, setAssignForm] = useState({
    employee_id: '',
    assigned_date: new Date().toISOString().split('T')[0],
    expected_return_date: '',
    assignment_condition: 'Good',
    notes: ''
  });

  const [returnForm, setReturnForm] = useState({
    actual_return_date: new Date().toISOString().split('T')[0],
    return_condition: 'Good',
    notes: ''
  });

  // Fetch Stats
  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/hrms/assets?action=stats`, {
        headers: { 'X-Tenant-ID': tenantId }
      });
      const data = await res.json();
      if (data.success && data.data) {
        setStats(data.data);
      }
    } catch (err) {
      console.error("Failed to fetch asset stats:", err);
    }
  }, [tenantId]);

  // Fetch Employees for assignment dropdown
  const fetchEmployees = useCallback(async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/hrms/employees`, {
        headers: { 'X-Tenant-ID': tenantId }
      });
      const data = await res.json();
      if (data.success) {
        setEmployees(data.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch employees:", err);
    }
  }, [tenantId]);

  // Fetch Asset List
  const fetchAssets = useCallback(async () => {
    setLoading(true);
    try {
      let url = `${apiBaseUrl}/hrms/assets?search=${encodeURIComponent(searchTerm)}`;
      if (filterCategory) url += `&category=${encodeURIComponent(filterCategory)}`;
      if (filterStatus) url += `&status=${encodeURIComponent(filterStatus)}`;

      const res = await fetch(url, {
        headers: { 'X-Tenant-ID': tenantId }
      });
      const data = await res.json();
      if (data.success) {
        setAssets(data.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch assets:", err);
    } finally {
      setLoading(false);
    }
  }, [tenantId, searchTerm, filterCategory, filterStatus]);

  useEffect(() => {
    fetchAssets();
    fetchStats();
    fetchEmployees();
  }, [fetchAssets, fetchStats, fetchEmployees]);

  // Handle Add/Edit Asset Modal Open
  const handleOpenAssetModal = (asset = null) => {
    if (asset) {
      setEditingAsset(asset);
      setAssetForm({
        asset_code: asset.asset_code || '',
        category: asset.category || 'Laptop',
        brand_model: asset.brand_model || '',
        serial_number: asset.serial_number || '',
        purchase_date: asset.purchase_date || '',
        purchase_cost: asset.purchase_cost || '',
        invoice_doc: asset.invoice_doc || '',
        warranty_end_date: asset.warranty_end_date || '',
        amc_details: asset.amc_details || '',
        location: asset.location || 'Head Office',
        asset_condition: asset.asset_condition || 'Good',
        status: asset.status || 'Available'
      });
    } else {
      setEditingAsset(null);
      setAssetForm({
        asset_code: '',
        category: 'Laptop',
        brand_model: '',
        serial_number: '',
        purchase_date: '',
        purchase_cost: '',
        invoice_doc: '',
        warranty_end_date: '',
        amc_details: '',
        location: 'Head Office',
        asset_condition: 'Good',
        status: 'Available'
      });
    }
    setShowAssetModal(true);
  };

  // Submit Add/Edit Asset
  const handleSaveAsset = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const method = editingAsset ? 'PUT' : 'POST';
      const body = editingAsset ? { id: editingAsset.id, ...assetForm } : assetForm;

      const res = await fetch(`${apiBaseUrl}/hrms/assets`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-ID': tenantId
        },
        body: JSON.stringify(body)
      });
      const data = await res.json();

      if (data.success) {
        toast({
          title: editingAsset ? 'Asset Updated' : 'Asset Registered',
          description: data.message || 'Saved successfully',
          variant: 'success'
        });
        setShowAssetModal(false);
        fetchAssets();
        fetchStats();
      } else {
        toast({
          title: 'Operation Failed',
          description: data.error || 'Failed to save asset',
          variant: 'destructive'
        });
      }
    } catch (err) {
      console.error(err);
      toast({ title: 'Error', description: 'Network error', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  // Open Assign Modal
  const handleOpenAssignModal = (asset) => {
    setSelectedAssetForAssign(asset);
    setAssignForm({
      employee_id: '',
      assigned_date: new Date().toISOString().split('T')[0],
      expected_return_date: '',
      assignment_condition: asset.asset_condition || 'Good',
      notes: ''
    });
    setShowAssignModal(true);
  };

  // Submit Assignment
  const handleAssignAsset = async (e) => {
    e.preventDefault();
    if (!assignForm.employee_id) {
      toast({ title: 'Validation Error', description: 'Please select an employee', variant: 'warning' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${apiBaseUrl}/hrms/assets?action=assign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-ID': tenantId
        },
        body: JSON.stringify({
          asset_id: selectedAssetForAssign.id,
          ...assignForm
        })
      });
      const data = await res.json();

      if (data.success) {
        toast({ title: 'Assigned', description: 'Asset allocated to employee', variant: 'success' });
        setShowAssignModal(false);
        fetchAssets();
        fetchStats();
      } else {
        toast({ title: 'Error', description: data.error || 'Assignment failed', variant: 'destructive' });
      }
    } catch (err) {
      console.error(err);
      toast({ title: 'Error', description: 'Network error', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  // Open Return Modal
  const handleOpenReturnModal = (asset) => {
    fetch(`${apiBaseUrl}/hrms/assets?id=${asset.id}`, { headers: { 'X-Tenant-ID': tenantId } })
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          const fullAsset = data.data;
          const activeAssignment = fullAsset.assignment_history?.find(a => !a.actual_return_date);
          if (activeAssignment) {
            setSelectedAssignmentForReturn({ ...activeAssignment, asset: fullAsset });
            setReturnForm({
              actual_return_date: new Date().toISOString().split('T')[0],
              return_condition: fullAsset.asset_condition || 'Good',
              notes: ''
            });
            setShowReturnModal(true);
          } else {
            toast({ title: 'Notice', description: 'No active assignment record found for this asset', variant: 'warning' });
          }
        }
      });
  };

  // Submit Return Form
  const handleReturnAsset = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`${apiBaseUrl}/hrms/assets?action=return`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-ID': tenantId
        },
        body: JSON.stringify({
          assignment_id: selectedAssignmentForReturn.id,
          ...returnForm
        })
      });
      const data = await res.json();

      if (data.success) {
        toast({ title: 'Returned', description: 'Asset marked as returned to inventory', variant: 'success' });
        setShowReturnModal(false);
        fetchAssets();
        fetchStats();
      } else {
        toast({ title: 'Error', description: data.error || 'Return failed', variant: 'destructive' });
      }
    } catch (err) {
      console.error(err);
      toast({ title: 'Error', description: 'Network error', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  // Open Asset Details Drawer / Modal
  const handleViewDetails = (asset) => {
    fetch(`${apiBaseUrl}/hrms/assets?id=${asset.id}`, { headers: { 'X-Tenant-ID': tenantId } })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setSelectedAssetDetail(data.data);
          setShowDetailModal(true);
        }
      });
  };

  // Delete Asset
  const handleDeleteAsset = async (asset) => {
    if (!window.confirm(`Are you sure you want to delete asset ${asset.asset_code} (${asset.brand_model})?`)) return;

    try {
      const res = await fetch(`${apiBaseUrl}/hrms/assets?id=${asset.id}`, {
        method: 'DELETE',
        headers: { 'X-Tenant-ID': tenantId }
      });
      const data = await res.json();

      if (data.success) {
        toast({ title: 'Deleted', description: 'Asset removed successfully', variant: 'success' });
        fetchAssets();
        fetchStats();
      } else {
        toast({ title: 'Cannot Delete', description: data.error || 'Delete failed', variant: 'destructive' });
      }
    } catch (err) {
      console.error(err);
      toast({ title: 'Error', description: 'Server network error', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header - Shadcn Clean Style */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 flex items-center gap-2.5">
              <Laptop className="h-6 w-6 text-neutral-500" />
              {_t("Asset Management & Tracking")}
            </h1>
            <Badge variant="outline" className="font-mono text-xs text-neutral-600 dark:text-neutral-300">
              {stats.total_assets || assets.length} {_t("assets")}
            </Badge>
          </div>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {_t("Track hardware lifecycle, manage laptop & desktop allocations, and audit warranties.")}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => { fetchAssets(); fetchStats(); }} 
            className="gap-2 border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-xs h-9"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> {_t("Sync Data")}
          </Button>
          <Button 
            onClick={() => handleOpenAssetModal()} 
            className="gap-2 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 font-medium text-xs h-9 shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" /> {_t("Add IT Asset")}
          </Button>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{_t("Total Assets")}</span>
              <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">{stats.total_assets || 0}</div>
              <span className="text-[11px] text-neutral-500">{_t("Hardware registered")}</span>
            </div>
            <div className="h-10 w-10 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center border border-sky-100 dark:border-sky-900/50">
              <Laptop className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{_t("Assigned")}</span>
              <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">{stats.assigned_assets || 0}</div>
              <span className="text-[11px] text-neutral-500">{_t("Allocated to staff")}</span>
            </div>
            <div className="h-10 w-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/50">
              <UserCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{_t("Available Stock")}</span>
              <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">{stats.available_assets || 0}</div>
              <span className="text-[11px] text-neutral-500">{_t("Ready for assignment")}</span>
            </div>
            <div className="h-10 w-10 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 flex items-center justify-center border border-neutral-200 dark:border-neutral-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{_t("Under Repair")}</span>
              <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">{stats.under_repair_assets || 0}</div>
              <span className="text-[11px] text-neutral-500">{_t("Maintenance / AMC")}</span>
            </div>
            <div className="h-10 w-10 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-100 dark:border-amber-900/50">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter & View Switcher Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-center justify-between bg-white dark:bg-neutral-900 p-2.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-2xs">
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <Input
            placeholder={_t("Search code, model, serial no, location...")}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 text-xs h-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-end">
          <Select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="w-36 bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 text-xs h-9"
          >
            <option value="">{_t("All Categories")}</option>
            <option value="Laptop">{_t("Laptop")}</option>
            <option value="Desktop">{_t("Desktop")}</option>
            <option value="Mobile">{_t("Mobile")}</option>
            <option value="SIM">{_t("SIM Card")}</option>
            <option value="Printer">{_t("Printer")}</option>
            <option value="Other">{_t("Other")}</option>
          </Select>

          <Select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-32 bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 text-xs h-9"
          >
            <option value="">{_t("All Statuses")}</option>
            <option value="Available">{_t("Available")}</option>
            <option value="Assigned">{_t("Assigned")}</option>
            <option value="Under Repair">{_t("Under Repair")}</option>
            <option value="Scrapped">{_t("Scrapped")}</option>
          </Select>

          <div className="flex items-center bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200/60 dark:border-neutral-700/60 rounded-lg p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-2xs' : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'}`}
              title={_t("Grid View")}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'table' ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-2xs' : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'}`}
              title={_t("Table View")}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Asset Content: Grid View or Table View */}
      {loading ? (
        <div className="border border-neutral-200/80 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900 p-12 text-center shadow-2xs">
          <div className="flex flex-col items-center gap-3">
            <RefreshCw className="h-6 w-6 animate-spin text-neutral-400" />
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">{_t("Loading IT Asset Directory...")}</p>
          </div>
        </div>
      ) : assets.length === 0 ? (
        <div className="border border-neutral-200/80 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900 p-12 text-center shadow-2xs">
          <div className="flex flex-col items-center gap-3 max-w-sm mx-auto">
            <div className="h-12 w-12 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-500 border border-neutral-200 dark:border-neutral-700">
              <Laptop className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">{_t("No Assets Registered")}</h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              {_t("No registered hardware matches your current search term or filter selection. Click below to add equipment.")}
            </p>
            <Button onClick={() => handleOpenAssetModal()} className="mt-2 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 text-xs font-medium">
              <Plus className="h-3.5 w-3.5 mr-1" /> {_t("Add IT Asset")}
            </Button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        /* Grid View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {assets.map((asset) => {
            const CatIcon = categoryIcons[asset.category] || Shield;
            return (
              <Card key={asset.id} className="border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:shadow-xs transition-all flex flex-col justify-between shadow-2xs">
                <CardHeader className="p-4 pb-3 flex flex-row items-start justify-between space-y-0 border-b border-neutral-100 dark:border-neutral-800">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-neutral-700 dark:text-neutral-300">
                      <CatIcon className="h-4 w-4" />
                    </div>
                    <div>
                      <span className="font-semibold text-neutral-900 dark:text-neutral-100 text-sm block font-mono">{asset.asset_code}</span>
                      <span className="text-xs text-neutral-500">{asset.category}</span>
                    </div>
                  </div>

                  <Badge variant={statusBadges[asset.status] || 'secondary'}>
                    {asset.status}
                  </Badge>
                </CardHeader>

                <CardContent className="p-4 pt-3 space-y-3 flex-1">
                  <div>
                    <h4 className="font-semibold text-neutral-900 dark:text-neutral-100 text-sm leading-snug">{asset.brand_model}</h4>
                    <p className="text-xs text-neutral-500 mt-0.5 flex items-center gap-1 font-mono">
                      <Hash className="h-3 w-3 text-neutral-400" /> S/N: {asset.serial_number || 'N/A'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-neutral-100 dark:border-neutral-800">
                    <div>
                      <span className="text-[10px] text-neutral-500 block uppercase font-medium">{_t("Condition")}</span>
                      <span className="text-neutral-800 dark:text-neutral-200 font-medium">{asset.asset_condition}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-neutral-500 block uppercase font-medium">{_t("Location")}</span>
                      <span className="text-neutral-800 dark:text-neutral-200 font-medium flex items-center gap-1 truncate">
                        <MapPin className="h-3 w-3 text-neutral-400" /> {asset.location || 'Head Office'}
                      </span>
                    </div>
                  </div>

                  {/* Assigned Employee Info Card */}
                  <div className="pt-2">
                    {asset.status === 'Assigned' && asset.assigned_employee_name ? (
                      <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200/80 dark:border-neutral-700/80 flex items-center justify-between">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <UserCheck className="h-4 w-4 text-neutral-500 flex-shrink-0" />
                          <div className="truncate">
                            <span className="text-xs font-medium text-neutral-900 dark:text-neutral-200 block truncate">{asset.assigned_employee_name}</span>
                            <span className="text-[10px] text-neutral-500">{_t("Assigned Staff")}</span>
                          </div>
                        </div>
                        {asset.ack_status === 'Acknowledged' ? (
                          <Badge variant="success" className="text-[9px]">{_t("Ack")}</Badge>
                        ) : (
                          <Badge variant="warning" className="text-[9px]">{_t("Pending")}</Badge>
                        )}
                      </div>
                    ) : (
                      <div className="p-2 rounded-lg bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200/60 dark:border-neutral-800/60 text-center text-xs text-neutral-500">
                        {_t("Available for allocation")}
                      </div>
                    )}
                  </div>
                </CardContent>

                {/* Card Actions Footer */}
                <div className="p-3 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 flex items-center justify-between gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleViewDetails(asset)}
                    className="text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white gap-1 h-8"
                  >
                    <Eye className="h-3.5 w-3.5" /> {_t("Details")}
                  </Button>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      title={_t("Edit Asset")}
                      onClick={() => handleOpenAssetModal(asset)}
                      className="h-7 w-7 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>

                    {asset.status === 'Available' && (
                      <Button
                        size="sm"
                        onClick={() => handleOpenAssignModal(asset)}
                        className="h-7 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 font-medium gap-1 shadow-2xs"
                      >
                        <ArrowRightLeft className="h-3 w-3" /> {_t("Assign")}
                      </Button>
                    )}

                    {asset.status === 'Assigned' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenReturnModal(asset)}
                        className="h-7 text-xs border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 gap-1 shadow-2xs"
                      >
                        {_t("Return")}
                      </Button>
                    )}

                    {asset.status !== 'Assigned' && (
                      <Button
                        variant="ghost"
                        size="icon"
                        title={_t("Delete Asset")}
                        onClick={() => handleDeleteAsset(asset)}
                        className="h-7 w-7 text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <Card className="border border-neutral-200/80 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-neutral-800 dark:text-neutral-200">
              <thead className="bg-neutral-50/70 dark:bg-neutral-800/50 text-[11px] uppercase tracking-wider text-neutral-600 dark:text-neutral-400 border-b border-neutral-200/80 dark:border-neutral-800 font-mono">
                <tr>
                  <th className="px-4 py-3">{_t("Code / Category")}</th>
                  <th className="px-4 py-3">{_t("Brand & Model")}</th>
                  <th className="px-4 py-3">{_t("Serial Number")}</th>
                  <th className="px-4 py-3">{_t("Status")}</th>
                  <th className="px-4 py-3">{_t("Assigned To")}</th>
                  <th className="px-4 py-3">{_t("Location")}</th>
                  <th className="px-4 py-3 text-right">{_t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/60 dark:divide-neutral-800/60 text-xs">
                {assets.map((asset) => {
                  const CatIcon = categoryIcons[asset.category] || Shield;
                  return (
                    <tr key={asset.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-neutral-700 dark:text-neutral-300 flex-shrink-0">
                            <CatIcon className="h-3.5 w-3.5" />
                          </div>
                          <div>
                            <span className="font-medium text-neutral-900 dark:text-neutral-100 block font-mono text-xs">{asset.asset_code}</span>
                            <span className="text-[11px] text-neutral-500">{asset.category}</span>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <span className="font-medium text-neutral-900 dark:text-neutral-100 text-xs">{asset.brand_model}</span>
                        {asset.warranty_end_date && (
                          <span className="block text-[11px] text-neutral-500 mt-0.5">
                            {_t("Warranty:")} {asset.warranty_end_date}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 font-mono text-xs text-neutral-500">
                        {asset.serial_number || 'N/A'}
                      </td>

                      <td className="px-4 py-3">
                        <Badge variant={statusBadges[asset.status] || 'secondary'}>
                          {asset.status}
                        </Badge>
                      </td>

                      <td className="px-4 py-3 text-xs">
                        {asset.status === 'Assigned' && asset.assigned_employee_name ? (
                          <div className="flex items-center gap-1.5">
                            <UserCheck className="h-3.5 w-3.5 text-neutral-500" />
                            <span className="text-neutral-900 dark:text-neutral-200 font-medium">{asset.assigned_employee_name}</span>
                          </div>
                        ) : (
                          <span className="text-neutral-400 italic">{_t("Unassigned")}</span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-xs text-neutral-600 dark:text-neutral-400">
                        {asset.location || 'Head Office'}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title={_t("View Details")}
                            onClick={() => handleViewDetails(asset)}
                            className="h-7 w-7 text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>

                          <Button
                            variant="ghost"
                            size="icon"
                            title={_t("Edit Asset")}
                            onClick={() => handleOpenAssetModal(asset)}
                            className="h-7 w-7 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>

                          {asset.status === 'Available' && (
                            <Button
                              size="sm"
                              onClick={() => handleOpenAssignModal(asset)}
                              className="h-7 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 font-medium px-2.5 shadow-2xs"
                            >
                              {_t("Assign")}
                            </Button>
                          )}

                          {asset.status === 'Assigned' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenReturnModal(asset)}
                              className="h-7 text-xs border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 px-2.5 shadow-2xs"
                            >
                              {_t("Return")}
                            </Button>
                          )}

                          {asset.status !== 'Assigned' && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title={_t("Delete Asset")}
                              onClick={() => handleDeleteAsset(asset)}
                              className="h-7 w-7 text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Add / Edit Asset Modal */}
      <Dialog open={showAssetModal} onClose={() => setShowAssetModal(false)} maxWidth="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Laptop className="h-5 w-5 text-neutral-500" />
            {editingAsset ? _t("Edit Asset Details") : _t("Register New IT Asset")}
          </DialogTitle>
          <DialogDescription>
            {_t("Enter asset specifications, serial number, warranty details, and inventory location.")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSaveAsset} className="space-y-4 text-sm mt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Asset Code")}</label>
              <Input
                placeholder={_t("e.g. LAP-1001 (auto generated if blank)")}
                value={assetForm.asset_code}
                onChange={(e) => setAssetForm({ ...assetForm, asset_code: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>

            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Category *")}</label>
              <Select
                value={assetForm.category}
                onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              >
                <option value="Laptop">{_t("Laptop")}</option>
                <option value="Desktop">{_t("Desktop")}</option>
                <option value="Mobile">{_t("Mobile / Smartphone")}</option>
                <option value="SIM">{_t("SIM Card")}</option>
                <option value="Printer">{_t("Printer / Scanner")}</option>
                <option value="Other">{_t("Other IT Hardware")}</option>
              </Select>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Brand & Model Name *")}</label>
              <Input
                placeholder={_t("e.g. Dell Latitude 5420 / MacBook Pro M3")}
                value={assetForm.brand_model}
                onChange={(e) => setAssetForm({ ...assetForm, brand_model: e.target.value })}
                required
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>

            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Serial Number / Service Tag")}</label>
              <Input
                placeholder={_t("e.g. CN-088741-XYZ")}
                value={assetForm.serial_number}
                onChange={(e) => setAssetForm({ ...assetForm, serial_number: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>

            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Location / Office Site")}</label>
              <Input
                placeholder={_t("e.g. Head Office / Branch A")}
                value={assetForm.location}
                onChange={(e) => setAssetForm({ ...assetForm, location: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>

            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Purchase Date")}</label>
              <Input
                type="date"
                value={assetForm.purchase_date}
                onChange={(e) => setAssetForm({ ...assetForm, purchase_date: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>

            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Purchase Cost (₹)")}</label>
              <Input
                type="number"
                step="0.01"
                placeholder="e.g. 65000"
                value={assetForm.purchase_cost}
                onChange={(e) => setAssetForm({ ...assetForm, purchase_cost: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>

            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Warranty Expiry Date")}</label>
              <Input
                type="date"
                value={assetForm.warranty_end_date}
                onChange={(e) => setAssetForm({ ...assetForm, warranty_end_date: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>

            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("AMC Vendor / Contact")}</label>
              <Input
                placeholder={_t("e.g. Dell ProSupport / Local Vendor")}
                value={assetForm.amc_details}
                onChange={(e) => setAssetForm({ ...assetForm, amc_details: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>

            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Asset Condition")}</label>
              <Select
                value={assetForm.asset_condition}
                onChange={(e) => setAssetForm({ ...assetForm, asset_condition: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              >
                <option value="New">{_t("New")}</option>
                <option value="Good">{_t("Good")}</option>
                <option value="Fair">{_t("Fair")}</option>
                <option value="Damaged">{_t("Damaged")}</option>
                <option value="Under Repair">{_t("Under Repair")}</option>
              </Select>
            </div>

            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Status")}</label>
              <Select
                value={assetForm.status}
                onChange={(e) => setAssetForm({ ...assetForm, status: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              >
                <option value="Available">{_t("Available")}</option>
                <option value="Assigned">{_t("Assigned")}</option>
                <option value="Under Repair">{_t("Under Repair")}</option>
                <option value="Scrapped">{_t("Scrapped")}</option>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowAssetModal(false)} className="border-neutral-200 dark:border-neutral-800">
              {_t("Cancel")}
            </Button>
            <Button type="submit" disabled={submitting} className="bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 font-medium">
              {submitting ? _t("Saving...") : (editingAsset ? 'Update Asset' : 'Register Asset')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Assign Asset Modal */}
      <Dialog open={showAssignModal} onClose={() => setShowAssignModal(false)} maxWidth="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-neutral-500" />
            {_t("Assign Asset:")} {selectedAssetForAssign?.asset_code}
          </DialogTitle>
          <DialogDescription>
            {_t("Allocate")} {selectedAssetForAssign?.brand_model} {_t("to an employee.")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleAssignAsset} className="space-y-4 text-sm mt-2">
          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Select Employee *")}</label>
            <Select
              value={assignForm.employee_id}
              onChange={(e) => setAssignForm({ ...assignForm, employee_id: e.target.value })}
              required
              className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
            >
              <option value="">{_t("-- Choose Employee --")}</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.first_name} {emp.last_name} ({emp.emp_code || `EMP-${emp.id}`}) - {emp.department_name || 'Staff'}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Assignment Date *")}</label>
              <Input
                type="date"
                value={assignForm.assigned_date}
                onChange={(e) => setAssignForm({ ...assignForm, assigned_date: e.target.value })}
                required
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>

            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Expected Return Date")}</label>
              <Input
                type="date"
                value={assignForm.expected_return_date}
                onChange={(e) => setAssignForm({ ...assignForm, expected_return_date: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Condition on Allocation")}</label>
            <Select
              value={assignForm.assignment_condition}
              onChange={(e) => setAssignForm({ ...assignForm, assignment_condition: e.target.value })}
              className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
            >
              <option value="New">{_t("New")}</option>
              <option value="Good">{_t("Good")}</option>
              <option value="Fair">{_t("Fair")}</option>
            </Select>
          </div>

          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Allocation Notes / Handed Over Accessories")}</label>
            <Input
              placeholder={_t("e.g. Charger, backpack, wireless mouse handed over.")}
              value={assignForm.notes}
              onChange={(e) => setAssignForm({ ...assignForm, notes: e.target.value })}
              className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowAssignModal(false)} className="border-neutral-200 dark:border-neutral-800">
              {_t("Cancel")}
            </Button>
            <Button type="submit" disabled={submitting} className="bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 font-medium">
              {submitting ? _t("Assigning...") : _t("Confirm Allocation")}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Return Asset Modal */}
      <Dialog open={showReturnModal} onClose={() => setShowReturnModal(false)} maxWidth="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-neutral-500" />
            {_t("Return Asset:")} {selectedAssignmentForReturn?.asset?.asset_code}
          </DialogTitle>
          <DialogDescription>
            {_t("Process return of")} {selectedAssignmentForReturn?.asset?.brand_model} {_t("from")} {selectedAssignmentForReturn?.employee_name}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleReturnAsset} className="space-y-4 text-sm mt-2">
          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Return Date *")}</label>
            <Input
              type="date"
              value={returnForm.actual_return_date}
              onChange={(e) => setReturnForm({ ...returnForm, actual_return_date: e.target.value })}
              required
              className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
            />
          </div>

          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Condition on Return *")}</label>
            <Select
              value={returnForm.return_condition}
              onChange={(e) => setReturnForm({ ...returnForm, return_condition: e.target.value })}
              className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
            >
              <option value="Good">{_t("Good")}</option>
              <option value="Fair">{_t("Fair")}</option>
              <option value="Damaged">{_t("Damaged")}</option>
              <option value="Under Repair">{_t("Under Repair")}</option>
            </Select>
          </div>

          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1 text-xs">{_t("Inspection Notes / Damage Report")}</label>
            <Input
              placeholder={_t("e.g. Minor scratches, verified operational, charger received.")}
              value={returnForm.notes}
              onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })}
              className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowReturnModal(false)} className="border-neutral-200 dark:border-neutral-800">
              {_t("Cancel")}
            </Button>
            <Button type="submit" disabled={submitting} className="bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 font-medium">
              {submitting ? _t("Processing...") : _t("Mark Returned")}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Asset Detail & History Modal */}
      <Dialog open={showDetailModal} onClose={() => setShowDetailModal(false)} maxWidth="3xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
              <Info className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="flex items-center gap-2">
                {_t("Asset File:")} <span className="font-mono text-neutral-900 dark:text-white font-bold">{selectedAssetDetail?.asset_code}</span>
              </DialogTitle>
              <DialogDescription>
                {_t("Comprehensive hardware specifications, assignment status, and employee audit trail.")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {selectedAssetDetail && (
          <div className="space-y-4 my-2 text-xs">
            {/* Spec Grid Card */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200/80 dark:border-neutral-700/80">
              <div>
                <span className="text-[10px] text-neutral-500 uppercase font-medium block">{_t("Brand & Model")}</span>
                <span className="font-semibold text-neutral-900 dark:text-neutral-100 text-xs">{selectedAssetDetail.brand_model}</span>
              </div>
              <div>
                <span className="text-[10px] text-neutral-500 uppercase font-medium block">{_t("Category")}</span>
                <Badge variant="outline" className="text-[11px] mt-0.5">{selectedAssetDetail.category}</Badge>
              </div>
              <div>
                <span className="text-[10px] text-neutral-500 uppercase font-medium block">{_t("Serial Number")}</span>
                <span className="font-mono text-neutral-700 dark:text-neutral-300 text-xs">{selectedAssetDetail.serial_number || 'N/A'}</span>
              </div>
              <div>
                <span className="text-[10px] text-neutral-500 uppercase font-medium block">{_t("Status")}</span>
                <Badge variant={statusBadges[selectedAssetDetail.status] || 'secondary'} className="text-[11px] mt-0.5">
                  {selectedAssetDetail.status}
                </Badge>
              </div>
              <div>
                <span className="text-[10px] text-neutral-500 uppercase font-medium block">{_t("Condition")}</span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200 text-xs">{selectedAssetDetail.asset_condition}</span>
              </div>
              <div>
                <span className="text-[10px] text-neutral-500 uppercase font-medium block">{_t("Location")}</span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200 text-xs">{selectedAssetDetail.location || 'Head Office'}</span>
              </div>
            </div>

            {/* Currently Allocated Banner */}
            {selectedAssetDetail.status === 'Assigned' && selectedAssetDetail.current_assigned_employee && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">{_t("Currently Allocated To")}</div>
                    <div className="text-sm font-bold text-neutral-900 dark:text-neutral-100 mt-0.5">
                      {selectedAssetDetail.current_assigned_employee} 
                      <span className="text-xs text-neutral-500 ml-1.5 font-normal">({selectedAssetDetail.current_assigned_emp_code})</span>
                    </div>
                  </div>
                </div>
                <Badge variant="success">{_t("Active Allocation")}</Badge>
              </div>
            )}

            {/* Assignment Log History */}
            <div>
              <div className="flex items-center gap-2 mb-2 text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
                <Clock className="h-4 w-4 text-neutral-400" /> {_t("Assignment Audit Logs")}
              </div>
              {selectedAssetDetail.assignment_history && selectedAssetDetail.assignment_history.length > 0 ? (
                <div className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 overflow-hidden bg-white dark:bg-neutral-900 shadow-2xs">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-neutral-50/70 dark:bg-neutral-800/50 text-[11px] uppercase tracking-wider text-neutral-600 dark:text-neutral-400 border-b border-neutral-200/80 dark:border-neutral-800">
                      <tr>
                        <th className="px-3.5 py-2.5">{_t("Employee")}</th>
                        <th className="px-3.5 py-2.5">{_t("Assigned Date")}</th>
                        <th className="px-3.5 py-2.5">{_t("Return Date")}</th>
                        <th className="px-3.5 py-2.5">{_t("Ack Status")}</th>
                        <th className="px-3.5 py-2.5">{_t("Condition")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200/60 dark:divide-neutral-800/60">
                      {selectedAssetDetail.assignment_history.map((hist) => (
                        <tr key={hist.id} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-800/30">
                          <td className="px-3.5 py-2.5 font-medium text-neutral-900 dark:text-neutral-100">
                            {hist.employee_name} 
                            <span className="text-neutral-400 font-normal ml-1.5">({hist.emp_code})</span>
                          </td>
                          <td className="px-3.5 py-2.5 text-neutral-600 dark:text-neutral-300">{hist.assigned_date}</td>
                          <td className="px-3.5 py-2.5">
                            {hist.actual_return_date ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{hist.actual_return_date}</span>
                            ) : (
                              <Badge variant="outline" className="text-[10px]">{_t("Active Assignment")}</Badge>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <Badge variant={hist.ack_status === 'Acknowledged' ? 'success' : 'warning'} className="text-[10px]">
                              {hist.ack_status}
                            </Badge>
                          </td>
                          <td className="px-3.5 py-2.5 text-neutral-600 dark:text-neutral-300">{hist.return_condition || hist.assignment_condition || 'Good'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40">
                  <p className="text-xs text-neutral-500 italic">{_t("No allocation history recorded for this asset yet.")}</p>
                </div>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button 
            type="button" 
            variant="outline" 
            onClick={() => setShowDetailModal(false)}
            className="border-neutral-200 dark:border-neutral-800 text-xs"
          >
            {_t("Close")}
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
};

export default Assets;
