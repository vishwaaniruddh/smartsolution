import { useState, useEffect } from 'react';
import { useInventory } from '../context/InventoryContext';
import { apiBaseUrl } from '../../../utils/env.js';
import { 
  Plus, 
  Edit3, 
  Trash2, 
  Search, 
  Users, 
  Mail, 
  Phone, 
  MapPin,
  RotateCcw,
  Building2,
  ExternalLink
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Badge,
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const Suppliers = () => {
  const { t: _t } = useI18n();
  const { tenantId, toast, refreshSharedData } = useInventory();

  const [suppliersList, setSuppliersList] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const [form, setForm] = useState({
    name: '',
    contact_name: '',
    email: '',
    phone: '',
    address: ''
  });

  const fetchSuppliers = () => {
    setLoading(true);
    fetch(`${apiBaseUrl}/inventory/suppliers?tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setSuppliersList(data.data || []);
        }
      })
      .catch(err => console.error("Error fetching suppliers:", err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchSuppliers();
  }, [tenantId]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setForm({ name: '', contact_name: '', email: '', phone: '', address: '' });
    setShowModal(true);
  };

  const handleOpenEdit = (supplier) => {
    setEditingItem(supplier);
    setForm({
      name: supplier.name || '',
      contact_name: supplier.contact_name || '',
      email: supplier.email || '',
      phone: supplier.phone || '',
      address: supplier.address || ''
    });
    setShowModal(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name) return;

    const url = `${apiBaseUrl}/inventory/suppliers`;
    const payload = { ...form, tenant_id: tenantId };
    if (editingItem) payload.id = editingItem.id;

    fetch(url, {
      method: editingItem ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          setShowModal(false);
          fetchSuppliers();
          refreshSharedData();
        } else {
          toast.error(data.error || "Failed to save supplier.");
        }
      })
      .catch(err => console.error("Error saving supplier:", err));
  };

  const handleDelete = (id) => {
    if (!confirm("Are you sure you want to delete this supplier?")) return;

    fetch(`${apiBaseUrl}/inventory/suppliers?id=${id}&tenant_id=${tenantId}`, {
      method: 'DELETE'
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          fetchSuppliers();
          refreshSharedData();
        } else {
          toast.error(data.error || "Delete failed.");
        }
      })
      .catch(err => console.error("Error deleting supplier:", err));
  };

  const filteredSuppliers = suppliersList.filter(s => {
    const term = searchTerm.toLowerCase();
    return (
      s.name.toLowerCase().includes(term) ||
      (s.contact_name && s.contact_name.toLowerCase().includes(term)) ||
      (s.email && s.email.toLowerCase().includes(term)) ||
      (s.phone && s.phone.includes(term))
    );
  });

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50">
      
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {_t("Suppliers & Vendor Directory")}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {_t("Maintain authorized supplier contacts, ordering addresses, and billing credentials.")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={fetchSuppliers}
            className="h-9 gap-1.5"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{_t("Refresh")}</span>
          </Button>

          <Button 
            size="sm" 
            onClick={handleOpenAdd}
            className="h-9 gap-1.5 bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>{_t("Add Supplier")}</span>
          </Button>
        </div>
      </div>

      {/* Search Toolbar */}
      <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
              <Input
                type="text"
                placeholder={_t("Search suppliers by name, contact person, email, phone...")}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>
            <span className="text-xs text-neutral-500 font-medium self-end sm:self-center">
              {_t("Total Suppliers:")} {filteredSuppliers.length}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Suppliers Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full text-center py-12 text-neutral-400 text-xs">
            {_t("Loading supplier directory...")}
          </div>
        ) : filteredSuppliers.length === 0 ? (
          <div className="col-span-full text-center py-12 text-neutral-400 text-xs border border-dashed border-neutral-200 dark:border-neutral-800 rounded-xl">
            {_t("No suppliers found. Click \"Add Supplier\" to register your vendor contacts.")}
          </div>
        ) : filteredSuppliers.map(s => (
          <Card 
            key={s.id}
            className="border border-neutral-200/80 dark:border-neutral-800 shadow-xs hover:shadow-md transition-shadow"
          >
            <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900/50">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-neutral-900 dark:text-neutral-100 text-sm">
                        {s.name}
                      </h4>
                      <span className="text-[10px] text-neutral-400 font-mono">
                        {_t("Vendor ID: #")}{s.id}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => handleOpenEdit(s)} 
                      className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                      title={_t("Edit Supplier")}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => handleDelete(s.id)} 
                      className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/50"
                      title={_t("Delete Supplier")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-neutral-100 dark:border-neutral-800 text-xs text-neutral-600 dark:text-neutral-400">
                  {s.contact_name && (
                    <div className="flex items-center gap-2">
                      <Users className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                      <span>{s.contact_name}</span>
                    </div>
                  )}
                  {s.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                      <a href={`mailto:${s.email}`} className="text-blue-600 hover:underline truncate">
                        {s.email}
                      </a>
                    </div>
                  )}
                  {s.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                      <span>{s.phone}</span>
                    </div>
                  )}
                  {s.address && (
                    <div className="flex items-start gap-2 pt-0.5">
                      <MapPin className="h-3.5 w-3.5 text-neutral-400 shrink-0 mt-0.5" />
                      <span className="line-clamp-2 leading-relaxed">{s.address}</span>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Supplier Form Modal */}
      {showModal && (
        <Dialog open={showModal} onOpenChange={setShowModal}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {editingItem ? _t("Edit Supplier Record") : _t("Register New Supplier")}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Enter vendor contact credentials and physical warehouse address for purchase orders.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Supplier / Vendor Company Name *")}
                </label>
                <Input 
                  value={form.name} 
                  onChange={e => setForm({ ...form, name: e.target.value })} 
                  required 
                  placeholder={_t("e.g. Apex Global Logistics & Supplies")} 
                  className="h-8.5 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Primary Contact Person")}
                </label>
                <Input 
                  value={form.contact_name} 
                  onChange={e => setForm({ ...form, contact_name: e.target.value })} 
                  placeholder={_t("e.g. John Doe")} 
                  className="h-8.5 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Email Address")}
                  </label>
                  <Input 
                    type="email" 
                    value={form.email} 
                    onChange={e => setForm({ ...form, email: e.target.value })} 
                    placeholder={_t("vendor@company.com")} 
                    className="h-8.5 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Phone Number")}
                  </label>
                  <Input 
                    value={form.phone} 
                    onChange={e => setForm({ ...form, phone: e.target.value })} 
                    placeholder="+91 98765 43210" 
                    className="h-8.5 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Office / Delivery Address")}
                </label>
                <textarea 
                  value={form.address} 
                  onChange={e => setForm({ ...form, address: e.target.value })} 
                  placeholder={_t("Street address, city, state, zip...")} 
                  className="w-full min-h-[56px] text-xs p-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button 
                type="button" 
                variant="outline" 
                size="sm" 
                onClick={() => setShowModal(false)}
                className="h-8.5 text-xs"
              >
                {_t("Cancel")}
              </Button>
              <Button 
                type="submit" 
                size="sm" 
                className="h-8.5 px-4 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-900"
              >
                {editingItem ? _t("Update Supplier") : _t("Save Supplier")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}

    </div>
  );
};

export default Suppliers;