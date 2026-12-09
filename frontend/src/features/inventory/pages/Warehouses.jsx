import { useState, useEffect } from 'react';
import { useInventory } from '../context/InventoryContext';
import { apiBaseUrl } from '../../../utils/env.js';
import { 
  Plus, 
  Edit3, 
  Trash2, 
  Warehouse, 
  MapPin, 
  ArrowLeftRight, 
  Activity, 
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Boxes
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

function intval(v) {
  const p = parseInt(v, 10);
  return isNaN(p) ? 0 : p;
}

const Warehouses = () => {
  const { t: _t } = useI18n();
  const { tenantId, warehouses, products, refreshSharedData, toast } = useInventory();

  const [activeWarehouse, setActiveWarehouse] = useState(null);
  const [warehouseStock, setWarehouseStock] = useState([]);
  const [loadingStock, setLoadingStock] = useState(false);

  // Modals state
  const [showWarehouseModal, setShowWarehouseModal] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  
  const [editingWarehouse, setEditingWarehouse] = useState(null);
  const [warehouseForm, setWarehouseForm] = useState({ name: '', location: '', status: 'Active' });

  const [selectedProductStock, setSelectedProductStock] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ quantity: 0, remarks: '' });
  const [transferForm, setTransferForm] = useState({ target_warehouse_id: '', quantity: 0, remarks: '' });

  const fetchStock = (wId) => {
    setLoadingStock(true);
    fetch(`${apiBaseUrl}/inventory/stock?warehouse_id=${wId}&tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setWarehouseStock(data.data || []);
        }
      })
      .catch(err => console.error("Error fetching stocks:", err))
      .finally(() => setLoadingStock(false));
  };

  useEffect(() => {
    if (activeWarehouse) {
      fetchStock(activeWarehouse.id);
    } else if (warehouses.length > 0) {
      setActiveWarehouse(warehouses[0]);
      fetchStock(warehouses[0].id);
    }
  }, [activeWarehouse, warehouses, tenantId]);

  const handleWarehouseSubmit = (e) => {
    e.preventDefault();
    if (!warehouseForm.name) return;

    const url = `${apiBaseUrl}/inventory/warehouses`;
    const payload = { ...warehouseForm, tenant_id: tenantId };
    if (editingWarehouse) payload.id = editingWarehouse.id;

    fetch(url, {
      method: editingWarehouse ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          setShowWarehouseModal(false);
          refreshSharedData();
        } else {
          toast.error(data.error || "Failed to save warehouse.");
        }
      })
      .catch(err => console.error("Error saving warehouse:", err));
  };

  const handleWarehouseDelete = (wId) => {
    if (!confirm("Are you sure you want to delete this warehouse? This is only possible if stock is empty.")) return;

    fetch(`${apiBaseUrl}/inventory/warehouses?id=${wId}&tenant_id=${tenantId}`, {
      method: 'DELETE'
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          refreshSharedData();
          if (activeWarehouse && activeWarehouse.id === wId) {
            setActiveWarehouse(null);
            setWarehouseStock([]);
          }
        } else {
          toast.error(data.error || "Delete failed.");
        }
      });
  };

  const handleAdjustSubmit = (e) => {
    e.preventDefault();
    if (adjustForm.quantity === 0) {
      toast.error(_t("Please enter a non-zero adjustment quantity."));
      return;
    }

    fetch(`${apiBaseUrl}/inventory/stock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'ADJUSTMENT',
        product_id: selectedProductStock.product_id,
        warehouse_id: activeWarehouse.id,
        quantity_changed: adjustForm.quantity,
        remarks: adjustForm.remarks,
        tenant_id: tenantId
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          setShowAdjustModal(false);
          fetchStock(activeWarehouse.id);
          refreshSharedData();
        } else {
          toast.error(data.error || "Adjustment failed.");
        }
      })
      .catch(err => console.error("Error adjusting stock:", err));
  };

  const handleTransferSubmit = (e) => {
    e.preventDefault();
    if (!transferForm.target_warehouse_id) {
      toast.error(_t("Please select a destination warehouse."));
      return;
    }
    if (transferForm.quantity <= 0) {
      toast.error(_t("Please enter a positive transfer quantity."));
      return;
    }

    fetch(`${apiBaseUrl}/inventory/stock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'TRANSFER',
        product_id: selectedProductStock.product_id,
        from_warehouse_id: activeWarehouse.id,
        to_warehouse_id: transferForm.target_warehouse_id,
        quantity: transferForm.quantity,
        remarks: transferForm.remarks,
        tenant_id: tenantId
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          setShowTransferModal(false);
          fetchStock(activeWarehouse.id);
          refreshSharedData();
        } else {
          toast.error(data.error || "Transfer failed.");
        }
      })
      .catch(err => console.error("Error transferring stock:", err));
  };

  const openWarehouseAdd = () => {
    setEditingWarehouse(null);
    setWarehouseForm({ name: '', location: '', status: 'Active' });
    setShowWarehouseModal(true);
  };

  const openWarehouseEdit = (w) => {
    setEditingWarehouse(w);
    setWarehouseForm({ name: w.name, location: w.location, status: w.status });
    setShowWarehouseModal(true);
  };

  const openAdjustModal = (item) => {
    setSelectedProductStock(item);
    setAdjustForm({ quantity: 0, remarks: '' });
    setShowAdjustModal(true);
  };

  const openTransferModal = (item) => {
    setSelectedProductStock(item);
    setTransferForm({ target_warehouse_id: '', quantity: 0, remarks: '' });
    setShowTransferModal(true);
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50">
      
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {_t("Warehouse Locations & Stock Control")}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {_t("Manage physical warehouses, stock quantities, internal transfers, and inventory adjustments.")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={refreshSharedData}
            className="h-9 gap-1.5"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{_t("Refresh")}</span>
          </Button>

          <Button 
            size="sm" 
            onClick={openWarehouseAdd}
            className="h-9 gap-1.5 bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>{_t("Add Warehouse")}</span>
          </Button>
        </div>
      </div>

      {/* Warehouses Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {warehouses.length === 0 ? (
          <div className="col-span-full text-center py-12 text-neutral-400 text-xs border border-dashed border-neutral-200 dark:border-neutral-800 rounded-xl">
            {_t("No warehouses registered yet. Click \"Add Warehouse\" to create your first facility.")}
          </div>
        ) : warehouses.map(w => {
          const isActive = activeWarehouse && activeWarehouse.id === w.id;
          return (
            <Card 
              key={w.id}
              onClick={() => setActiveWarehouse(w)}
              className={`cursor-pointer transition-all border shadow-xs hover:shadow-md ${
                isActive 
                  ? 'border-blue-600 ring-2 ring-blue-500/20 bg-blue-50/20 dark:bg-blue-950/10' 
                  : 'border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-300'
              }`}
            >
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 border ${
                      isActive 
                        ? 'bg-blue-600 text-white border-blue-600' 
                        : 'bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-400 dark:border-neutral-700'
                    }`}>
                      <Warehouse className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-neutral-900 dark:text-neutral-100 text-sm">
                        {w.name}
                      </h4>
                      {w.location && (
                        <span className="text-[11px] text-neutral-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="h-3 w-3" />
                          <span>{w.location}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5" onClick={e => e.stopPropagation()}>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => openWarehouseEdit(w)} 
                      className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                      title={_t("Edit Warehouse")}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => handleWarehouseDelete(w.id)} 
                      className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/50"
                      title={_t("Delete Warehouse")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-neutral-800/80 text-xs">
                  <span className="text-neutral-500">
                    {_t("Stock:")} <strong className="text-neutral-800 dark:text-neutral-200">{w.total_items || 0} {_t("items")}</strong>
                  </span>
                  <span className="text-neutral-500">
                    {_t("SKUs:")} <strong className="text-neutral-800 dark:text-neutral-200">{w.unique_products || 0}</strong>
                  </span>
                  <Badge 
                    variant="outline" 
                    className={`text-[10px] px-2 py-0.5 border ${
                      w.status === 'Active' 
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800' 
                        : 'bg-neutral-100 text-neutral-500 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-400'
                    }`}
                  >
                    {w.status}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Selected Warehouse Stock Details */}
      {activeWarehouse && (
        <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm overflow-hidden">
          <CardHeader className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4.5 w-4.5 text-blue-600" />
              <div>
                <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {_t("Stock Allocated at")} {activeWarehouse.name}
                </CardTitle>
                <CardDescription className="text-xs text-neutral-500">
                  {_t("Current SKU inventory, reorder thresholds, adjustments, and inter-warehouse transfers")}
                </CardDescription>
              </div>
            </div>

            <Button 
              size="sm"
              variant="outline"
              onClick={() => {
                if (products.length === 0) {
                  toast.error(_t("Please add products to the catalog first."));
                  return;
                }
                openAdjustModal({ product_id: products[0].id, product_name: products[0].name, product_sku: products[0].sku, quantity: 0 });
              }}
              className="h-8 text-xs gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{_t("Map / Add SKU Stock")}</span>
            </Button>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 dark:bg-neutral-900/60 border-b border-neutral-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">{_t("Product")}</th>
                    <th className="py-2.5 px-4 font-semibold">{_t("SKU")}</th>
                    <th className="py-2.5 px-4 font-semibold">{_t("Category")}</th>
                    <th className="py-2.5 px-4 font-semibold text-center">{_t("Reorder Threshold")}</th>
                    <th className="py-2.5 px-4 font-semibold text-center">{_t("Available Stock")}</th>
                    <th className="py-2.5 px-4 font-semibold text-center">{_t("Stock Operations")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200/60 dark:divide-neutral-800/60 text-neutral-700 dark:text-neutral-300">
                  {loadingStock ? (
                    <tr>
                      <td colSpan="6" className="text-center py-10 text-neutral-400 text-xs">
                        {_t("Loading warehouse stock levels...")}
                      </td>
                    </tr>
                  ) : warehouseStock.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center py-10 text-neutral-400 text-xs">
                        {_t("No inventory allocated in this warehouse yet. Click \"Map / Add SKU Stock\" above to add products.")}
                      </td>
                    </tr>
                  ) : warehouseStock.map((item) => {
                    const qty = Number(item.quantity) || 0;
                    const limit = Number(item.reorder_level) || 0;
                    const isLow = qty <= limit;

                    return (
                      <tr key={item.product_id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40 transition-colors">
                        <td className="py-2.5 px-4 font-semibold text-neutral-900 dark:text-neutral-100">
                          {item.product_name}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-neutral-500">
                          {item.product_sku}
                        </td>
                        <td className="py-2.5 px-4">
                          <Badge variant="outline" className="text-[11px] font-normal border-neutral-200 dark:border-neutral-800">
                            {item.product_category}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4 text-center font-medium">
                          {item.reorder_level}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <Badge 
                            variant="outline" 
                            className={`text-[11px] font-semibold border ${
                              isLow 
                                ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400' 
                                : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                            }`}
                          >
                            {qty} {_t("items")}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => openAdjustModal(item)}
                              className="h-7 text-xs px-2.5 text-neutral-700 dark:text-neutral-300"
                            >
                              {_t("Adjust Stock")}
                            </Button>
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => openTransferModal(item)}
                              className="h-7 text-xs px-2.5 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/40 border-blue-200 dark:border-blue-900 gap-1"
                            >
                              <ArrowLeftRight className="h-3 w-3" />
                              <span>{_t("Transfer")}</span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Warehouse CREATE/EDIT Modal */}
      {showWarehouseModal && (
        <Dialog open={showWarehouseModal} onOpenChange={setShowWarehouseModal}>
          <form onSubmit={handleWarehouseSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {editingWarehouse ? _t("Edit Warehouse Facility") : _t("Register New Warehouse")}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Setup location tags and operational status for your storage facility.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Warehouse Name *")}
                </label>
                <Input 
                  value={warehouseForm.name} 
                  onChange={e => setWarehouseForm({ ...warehouseForm, name: e.target.value })} 
                  required 
                  placeholder={_t("e.g. Central Warehouse / Hub A")} 
                  className="h-8.5 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Location / Address")}
                </label>
                <Input 
                  value={warehouseForm.location} 
                  onChange={e => setWarehouseForm({ ...warehouseForm, location: e.target.value })} 
                  placeholder={_t("e.g. Dallas, TX or Sector 18, Gurugram")} 
                  className="h-8.5 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Operational Status")}
                </label>
                <select 
                  value={warehouseForm.status} 
                  onChange={e => setWarehouseForm({ ...warehouseForm, status: e.target.value })}
                  className="w-full h-8.5 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                >
                  <option value="Active">{_t("Active")}</option>
                  <option value="Inactive">{_t("Inactive")}</option>
                </select>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button 
                type="button" 
                variant="outline" 
                size="sm" 
                onClick={() => setShowWarehouseModal(false)}
                className="h-8.5 text-xs"
              >
                {_t("Cancel")}
              </Button>
              <Button 
                type="submit" 
                size="sm" 
                className="h-8.5 px-4 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-900"
              >
                {editingWarehouse ? _t("Update Facility") : _t("Create Warehouse")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}

      {/* ADJUST STOCK MODAL */}
      {showAdjustModal && selectedProductStock && (
        <Dialog open={showAdjustModal} onOpenChange={setShowAdjustModal}>
          <form onSubmit={handleAdjustSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {_t("Adjust Physical Stock Level")}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Manually reconcile inventory counts, add stock-ins, or write off damaged goods.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-1">
                <div className="text-neutral-500">
                  {_t("Facility:")} <strong className="text-neutral-900 dark:text-neutral-100">{activeWarehouse.name}</strong>
                </div>
                <div className="text-neutral-500">
                  {_t("Product:")} <strong className="text-neutral-900 dark:text-neutral-100">{selectedProductStock.product_name} ({selectedProductStock.product_sku})</strong>
                </div>
                <div className="text-neutral-500">
                  {_t("Current Count:")} <strong className="text-neutral-900 dark:text-neutral-100">{selectedProductStock.quantity || 0} {_t("items")}</strong>
                </div>
              </div>

              {selectedProductStock.quantity === undefined && (
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Select Catalog Product *")}
                  </label>
                  <select 
                    value={selectedProductStock.product_id}
                    onChange={e => {
                      const found = products.find(p => p.id === intval(e.target.value));
                      setSelectedProductStock({ product_id: e.target.value, product_name: found?.name, product_sku: found?.sku });
                    }}
                    className="w-full h-8.5 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                  >
                    {products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Quantity Change *")}
                </label>
                <Input 
                  type="number" 
                  value={adjustForm.quantity} 
                  onChange={e => setAdjustForm({ ...adjustForm, quantity: intval(e.target.value) })}
                  placeholder={_t("e.g. +20 to add, -10 to reduce")}
                  required 
                  className="h-8.5 text-xs font-mono"
                />
                <span className="text-[11px] text-neutral-400 block">
                  {_t("Positive number adds stock (+). Negative number subtracts stock (-).")}
                </span>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Adjustment Reason / Remarks *")}
                </label>
                <Input 
                  value={adjustForm.remarks} 
                  onChange={e => setAdjustForm({ ...adjustForm, remarks: e.target.value })} 
                  placeholder={_t("e.g. Audit correction, physical stock count discrepancy")}
                  required
                  className="h-8.5 text-xs"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button 
                type="button" 
                variant="outline" 
                size="sm" 
                onClick={() => setShowAdjustModal(false)}
                className="h-8.5 text-xs"
              >
                {_t("Cancel")}
              </Button>
              <Button 
                type="submit" 
                size="sm" 
                className="h-8.5 px-4 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-900"
              >
                {_t("Save Adjustment")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}

      {/* TRANSFER STOCK MODAL */}
      {showTransferModal && selectedProductStock && (
        <Dialog open={showTransferModal} onOpenChange={setShowTransferModal}>
          <form onSubmit={handleTransferSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {_t("Transfer Stock Between Warehouses")}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Move inventory seamlessly from")} {activeWarehouse.name} {_t("to another active facility.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-1">
                <div className="text-neutral-500">
                  {_t("Source:")} <strong className="text-neutral-900 dark:text-neutral-100">{activeWarehouse.name}</strong>
                </div>
                <div className="text-neutral-500">
                  {_t("Product:")} <strong className="text-neutral-900 dark:text-neutral-100">{selectedProductStock.product_name}</strong>
                </div>
                <div className="text-neutral-500">
                  {_t("Available to Move:")} <strong className="text-neutral-900 dark:text-neutral-100">{selectedProductStock.quantity} {_t("items")}</strong>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Destination Warehouse *")}
                </label>
                <select 
                  value={transferForm.target_warehouse_id} 
                  onChange={e => setTransferForm({ ...transferForm, target_warehouse_id: e.target.value })}
                  required
                  className="w-full h-8.5 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                >
                  <option value="">{_t("Select Destination Warehouse")}</option>
                  {warehouses.filter(w => w.id !== activeWarehouse.id && w.status === 'Active').map(w => (
                    <option key={w.id} value={w.id}>{w.name} ({w.location || 'Default'})</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Transfer Quantity *")}
                </label>
                <Input 
                  type="number" 
                  min="1"
                  max={selectedProductStock.quantity}
                  value={transferForm.quantity} 
                  onChange={e => setTransferForm({ ...transferForm, quantity: intval(e.target.value) })}
                  required 
                  className="h-8.5 text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Transfer Notes")}
                </label>
                <Input 
                  value={transferForm.remarks} 
                  onChange={e => setTransferForm({ ...transferForm, remarks: e.target.value })} 
                  placeholder={_t("e.g. Inter-branch replenishment")}
                  className="h-8.5 text-xs"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button 
                type="button" 
                variant="outline" 
                size="sm" 
                onClick={() => setShowTransferModal(false)}
                className="h-8.5 text-xs"
              >
                {_t("Cancel")}
              </Button>
              <Button 
                type="submit" 
                size="sm" 
                className="h-8.5 px-4 text-xs bg-blue-600 hover:bg-blue-700 text-white"
              >
                {_t("Transfer Stock")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}

    </div>
  );
};

export default Warehouses;