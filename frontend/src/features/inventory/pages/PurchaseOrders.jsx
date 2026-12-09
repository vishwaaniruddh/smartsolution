import { useState, useEffect } from 'react';
import { useInventory } from '../context/InventoryContext';
import { apiBaseUrl } from '../../../utils/env.js';
import { 
  Plus, 
  Trash2, 
  Calendar, 
  ClipboardList, 
  Send, 
  ArrowDownToLine, 
  RotateCcw, 
  Eye,
  ShoppingCart,
  Truck,
  Building2,
  CheckCircle2,
  Clock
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

const PurchaseOrders = () => {
  const { t: _t } = useI18n();
  const { tenantId, suppliers, products, warehouses, toast, currencySymbol, refreshSharedData } = useInventory();

  const [orders, setOrders] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showReceiveModal, setShowReceiveModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showQuickProduct, setShowQuickProduct] = useState(false);
  const [quickProductForm, setQuickProductForm] = useState({
    name: '',
    sku: '',
    category: 'Electronics',
    cost_price: 50,
    sale_price: 100,
    reorder_level: 5
  });

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [receiveWarehouseId, setReceiveWarehouseId] = useState('');

  // PO creation form state
  const [poForm, setPoForm] = useState({
    supplier_id: '',
    order_date: new Date().toISOString().split('T')[0],
    status: 'Draft',
    items: [] // { product_id, quantity, unit_cost }
  });

  const fetchOrders = () => {
    setLoading(true);
    fetch(`${apiBaseUrl}/inventory/orders?tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setOrders(data.data || []);
        }
      })
      .catch(err => console.error("Error fetching POs:", err))
      .finally(() => setLoading(false));
  };

  const fetchSuggestions = () => {
    setLoadingSuggestions(true);
    fetch(`${apiBaseUrl}/inventory/orders?reorder_suggestions=true&tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setSuggestions(data.data || []);
        }
      })
      .catch(err => console.error("Error fetching suggestions:", err))
      .finally(() => setLoadingSuggestions(false));
  };

  useEffect(() => {
    fetchOrders();
    fetchSuggestions();
  }, [tenantId]);

  const handleAddItemToForm = () => {
    const defaultProduct = (products && products.length > 0) ? products[0] : null;
    setPoForm(prev => ({
      ...prev,
      items: [
        ...(prev.items || []),
        { 
          product_id: defaultProduct ? defaultProduct.id : 1, 
          quantity: 10, 
          unit_cost: defaultProduct ? (Number(defaultProduct.cost_price) || 0.00) : 0.00 
        }
      ]
    }));
    if (!products || products.length === 0) {
      if (typeof refreshSharedData === 'function') refreshSharedData();
    }
  };

  const handleQuickProductSubmit = (e) => {
    e.preventDefault();
    if (!quickProductForm.name || !quickProductForm.sku) {
      toast.error(_t("Product Name and SKU are required."));
      return;
    }

    fetch(`${apiBaseUrl}/inventory/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...quickProductForm,
        tenant_id: tenantId
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Product created and added to PO items!"));
          const newProdId = data.id || Date.now();
          setPoForm(prev => ({
            ...prev,
            items: [
              ...prev.items,
              { 
                product_id: newProdId, 
                quantity: 10, 
                unit_cost: Number(quickProductForm.cost_price) || 0.00 
              }
            ]
          }));
          setShowQuickProduct(false);
          setQuickProductForm({
            name: '',
            sku: '',
            category: 'Electronics',
            cost_price: 50,
            sale_price: 100,
            reorder_level: 5
          });
          refreshSharedData();
        } else {
          toast.error(data.error || "Failed to create product.");
        }
      })
      .catch(err => {
        console.error("Error creating quick product:", err);
        toast.error(_t("Network error creating product."));
      });
  };

  const handleRemoveItemFromForm = (idx) => {
    setPoForm(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx)
    }));
  };

  const handleItemFieldChange = (idx, field, value) => {
    setPoForm(prev => {
      const updatedItems = [...prev.items];
      updatedItems[idx][field] = value;
      
      if (field === 'product_id') {
        const prod = products.find(p => p.id === parseInt(value, 10));
        if (prod) {
          updatedItems[idx]['unit_cost'] = Number(prod.cost_price) || 0.00;
        }
      }
      return { ...prev, items: updatedItems };
    });
  };

  const calculateFormTotal = () => {
    return poForm.items.reduce((sum, item) => sum + (item.quantity * item.unit_cost), 0);
  };

  const handleCreatePoSubmit = (e) => {
    e.preventDefault();
    if (!poForm.supplier_id) {
      toast.error(_t("Please select a supplier."));
      return;
    }
    if (poForm.items.length === 0) {
      toast.error(_t("Please add at least one item to the order."));
      return;
    }

    fetch(`${apiBaseUrl}/inventory/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...poForm,
        tenant_id: tenantId
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          setShowCreateModal(false);
          fetchOrders();
          fetchSuggestions();
        } else {
          toast.error(data.error || "Failed to create Purchase Order.");
        }
      })
      .catch(err => console.error("Error creating PO:", err));
  };

  const handleTriggerReorder = (sugg) => {
    setPoForm({
      supplier_id: suppliers.length > 0 ? suppliers[0].id : '',
      order_date: new Date().toISOString().split('T')[0],
      status: 'Sent',
      items: [
        {
          product_id: sugg.product_id,
          quantity: sugg.recommended_quantity,
          unit_cost: Number(sugg.cost_price) || 0.00
        }
      ]
    });
    setShowCreateModal(true);
  };

  const handleOpenReceive = (order) => {
    setSelectedOrder(order);
    setReceiveWarehouseId(warehouses.length > 0 ? warehouses[0].id : '');
    setShowReceiveModal(true);
  };

  const handleReceiveSubmit = (e) => {
    e.preventDefault();
    if (!receiveWarehouseId) {
      toast.error(_t("Please select a target warehouse."));
      return;
    }

    fetch(`${apiBaseUrl}/inventory/orders`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: selectedOrder.id,
        status: 'Received',
        warehouse_id: receiveWarehouseId,
        tenant_id: tenantId
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          setShowReceiveModal(false);
          fetchOrders();
          fetchSuggestions();
          refreshSharedData();
        } else {
          toast.error(data.error || "Receipt failed.");
        }
      })
      .catch(err => console.error("Error receiving PO:", err));
  };

  const handleOpenView = (order) => {
    setLoading(true);
    fetch(`${apiBaseUrl}/inventory/orders?id=${order.id}&tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setSelectedOrder(data.data);
          setShowViewModal(true);
        }
      })
      .catch(err => console.error("Error fetching PO details:", err))
      .finally(() => setLoading(false));
  };

  const updatePOStatusDirectly = (poId, newStatus) => {
    fetch(`${apiBaseUrl}/inventory/orders`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: poId,
        status: newStatus,
        tenant_id: tenantId
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          fetchOrders();
        } else {
          toast.error(data.error || "Status update failed.");
        }
      });
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50">
      
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {_t("Purchase Orders & Procurement")}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {_t("Create vendor POs, track replenishment consignments, and stock-in received shipments.")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => { fetchOrders(); fetchSuggestions(); }}
            className="h-9 gap-1.5"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{_t("Refresh")}</span>
          </Button>

          <Button 
            size="sm" 
            onClick={() => {
              const defaultProd = products && products.length > 0 ? products[0] : null;
              setPoForm({
                supplier_id: suppliers.length > 0 ? suppliers[0].id : '',
                order_date: new Date().toISOString().split('T')[0],
                status: 'Draft',
                items: [
                  { 
                    product_id: defaultProd ? defaultProd.id : 1, 
                    quantity: 10, 
                    unit_cost: defaultProd ? (Number(defaultProd.cost_price) || 0.00) : 0.00 
                  }
                ]
              });
              setShowCreateModal(true);
            }}
            className="h-9 gap-1.5 bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>{_t("Create Purchase Order")}</span>
          </Button>
        </div>
      </div>

      {/* Low Stock Auto Reorder Suggestions Panel */}
      {suggestions.length > 0 && (
        <Card className="border border-amber-200/80 bg-amber-50/30 dark:border-amber-900/40 dark:bg-amber-950/10 shadow-sm">
          <CardHeader className="pb-3 border-b border-amber-100 dark:border-amber-900/30 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4.5 w-4.5 text-amber-600 dark:text-amber-400" />
              <div>
                <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {_t("Automated Replenishment Recommendations")}
                </CardTitle>
                <CardDescription className="text-xs text-neutral-500">
                  {suggestions.length} {_t("items require replenishment based on current warehouse reorder limits")}
                </CardDescription>
              </div>
            </div>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={fetchSuggestions}
              className="text-xs h-7 text-amber-800 hover:text-amber-950 dark:text-amber-300"
            >
              {_t("Recalculate")}
            </Button>
          </CardHeader>

          <CardContent className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {suggestions.map((sugg) => (
                <div 
                  key={sugg.product_id}
                  className="p-3 rounded-lg border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex justify-between items-center gap-3 shadow-2xs"
                >
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 line-clamp-1">
                      {sugg.product_name}
                    </h4>
                    <div className="text-[11px] text-neutral-500">
                      {_t("In Stock:")} <strong className="text-amber-600 dark:text-amber-400">{sugg.total_stock} {_t("items")}</strong>
                    </div>
                    <div className="text-[10px] text-neutral-400">
                      {_t("Threshold:")} {sugg.reorder_level} {_t("| Order:")} <strong className="text-neutral-700 dark:text-neutral-300">+{sugg.recommended_quantity}</strong>
                    </div>
                  </div>
                  <Button 
                    size="sm"
                    onClick={() => handleTriggerReorder(sugg)}
                    className="h-7 text-xs px-2.5 gap-1 bg-amber-600 hover:bg-amber-700 text-white shrink-0"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{_t("Raise PO")}</span>
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main PO List Card */}
      <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm overflow-hidden">
        <CardHeader className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4.5 w-4.5 text-blue-600" />
            <div>
              <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {_t("Purchase Order Consignments")}
              </CardTitle>
              <CardDescription className="text-xs text-neutral-500">
                {_t("Audit trail of vendor PO shipments, line items, and stock receipts")}
              </CardDescription>
            </div>
          </div>
          <span className="text-xs text-neutral-500 font-medium">
            {_t("Total POs:")} {orders.length}
          </span>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 dark:bg-neutral-900/60 border-b border-neutral-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">{_t("PO Number")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Supplier Vendor")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Order Date")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("PO Total Value")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Status")}</th>
                  <th className="py-2.5 px-4 font-semibold text-center">{_t("Courier Tracking")}</th>
                  <th className="py-2.5 px-4 font-semibold text-center">{_t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/60 dark:divide-neutral-800/60 text-neutral-700 dark:text-neutral-300">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="text-center py-12 text-neutral-400 text-xs">
                      {_t("Loading purchase orders...")}
                    </td>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center py-12 text-neutral-400 text-xs">
                      {_t("No Purchase Orders recorded. Click \"Create Purchase Order\" above to issue a PO.")}
                    </td>
                  </tr>
                ) : orders.map((po) => {
                  let badgeClass = "border-neutral-200 text-neutral-600";
                  if (po.status === 'Sent') { 
                    badgeClass = "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800"; 
                  } else if (po.status === 'Received') { 
                    badgeClass = "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800"; 
                  } else if (po.status === 'Cancelled') { 
                    badgeClass = "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800"; 
                  }

                  return (
                    <tr key={po.id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40 transition-colors">
                      <td className="py-2.5 px-4 font-mono font-bold text-neutral-900 dark:text-neutral-100">
                        #PO-00{po.id}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-neutral-800 dark:text-neutral-200">
                        {po.supplier_name}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-neutral-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3 w-3 text-neutral-400" />
                          <span>{po.order_date}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-neutral-900 dark:text-neutral-100">
                        {currencySymbol}{Number(po.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-4">
                        <Badge variant="outline" className={`text-[10px] uppercase font-semibold px-2 py-0.5 border ${badgeClass}`}>
                          {po.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        {po.status === 'Sent' ? (
                          <Badge variant="outline" className="text-[10px] border-blue-200 bg-blue-50/50 text-blue-700 dark:border-blue-900 dark:text-blue-300 gap-1">
                            <Truck className="h-3 w-3" />
                            <span>{_t("In Transit")}</span>
                          </Badge>
                        ) : po.status === 'Received' ? (
                          <Badge variant="outline" className="text-[10px] border-emerald-200 bg-emerald-50/50 text-emerald-700 dark:border-emerald-900 dark:text-emerald-300 gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>{_t("Delivered")}</span>
                          </Badge>
                        ) : (
                          <span className="text-neutral-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => handleOpenView(po)} 
                            className="h-7 text-xs px-2 gap-1 text-neutral-700 dark:text-neutral-300"
                          >
                            <Eye className="h-3 w-3" />
                            <span>{_t("Items")}</span>
                          </Button>

                          {po.status === 'Draft' && (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => updatePOStatusDirectly(po.id, 'Sent')}
                              className="h-7 text-xs px-2 text-blue-600 hover:text-blue-700 border-blue-200 dark:border-blue-900 gap-1"
                            >
                              <Send className="h-3 w-3" />
                              <span>{_t("Dispatch")}</span>
                            </Button>
                          )}

                          {po.status === 'Sent' && (
                            <Button 
                              size="sm" 
                              onClick={() => handleOpenReceive(po)}
                              className="h-7 text-xs px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium gap-1"
                            >
                              <ArrowDownToLine className="h-3 w-3" />
                              <span>{_t("Receive Stock")}</span>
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
        </CardContent>
      </Card>

      {/* CREATE PURCHASE ORDER MODAL */}
      {showCreateModal && (
        <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
          <form onSubmit={handleCreatePoSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {_t("Create Vendor Purchase Order")}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Select supplier, assign expected order date, and add product lines with agreed unit costs.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Supplier Vendor *")}
                  </label>
                  <select 
                    value={poForm.supplier_id} 
                    onChange={e => setPoForm({ ...poForm, supplier_id: e.target.value })}
                    required
                    className="w-full h-8.5 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                  >
                    <option value="">{_t("Select Supplier")}</option>
                    {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Order Date *")}
                  </label>
                  <Input 
                    type="date" 
                    value={poForm.order_date} 
                    onChange={e => setPoForm({ ...poForm, order_date: e.target.value })} 
                    required 
                    className="h-8.5 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Initial Status")}
                  </label>
                  <select 
                    value={poForm.status} 
                    onChange={e => setPoForm({ ...poForm, status: e.target.value })}
                    className="w-full h-8.5 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                  >
                    <option value="Draft">{_t("Draft (Internal review)")}</option>
                    <option value="Sent">{_t("Sent (Dispatched to vendor)")}</option>
                  </select>
                </div>
                <div className="text-right">
                  <Button 
                    type="button" 
                    variant="outline"
                    size="sm" 
                    onClick={handleAddItemToForm}
                    className="h-8.5 text-xs gap-1.5 font-medium border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{_t("Add Line Item")}</span>
                  </Button>
                </div>
              </div>

              {/* Items Section Header */}
              <div className="pt-1">
                <div className="flex items-center justify-between pb-1.5">
                  <span className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                    {_t("PO Line Items (")}{poForm.items.length})
                  </span>
                  {poForm.items.length > 0 && (
                    <button
                      type="button"
                      onClick={handleAddItemToForm}
                      className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> {_t("Add item")}
                    </button>
                  )}
                </div>

                {/* Items Container */}
                <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg p-3 space-y-2 max-h-[260px] overflow-y-auto bg-neutral-50/50 dark:bg-neutral-900/30">
                  {poForm.items.length === 0 ? (
                    <div 
                      onClick={handleAddItemToForm}
                      className="text-center py-6 px-4 space-y-2 border-2 border-dashed border-neutral-300 dark:border-neutral-700 rounded-md bg-white/60 dark:bg-neutral-900/40 hover:border-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-900/80 cursor-pointer transition-colors"
                    >
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 font-medium">
                        {_t("No line items added yet.")}
                      </p>
                      <Button 
                        type="button" 
                        size="sm" 
                        onClick={(e) => { e.stopPropagation(); handleAddItemToForm(); }}
                        className="h-7 text-xs bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 gap-1.5"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{_t("Add First Line Item")}</span>
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-12 gap-2 px-1 text-[11px] font-medium text-neutral-500 uppercase tracking-wider">
                        <div className="col-span-6">{_t("Product / Catalog Item")}</div>
                        <div className="col-span-2 text-center">{_t("Qty")}</div>
                        <div className="col-span-3 text-right">{_t("Cost (")}{currencySymbol})</div>
                        <div className="col-span-1 text-center">{_t("Del")}</div>
                      </div>

                      {poForm.items.map((item, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-white dark:bg-neutral-950 p-2 rounded-md border border-neutral-200 dark:border-neutral-800 shadow-2xs">
                          <div className="col-span-6">
                            <select 
                              value={item.product_id}
                              onChange={e => handleItemFieldChange(idx, 'product_id', e.target.value)}
                              className="w-full h-8 text-xs px-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 truncate"
                            >
                              {products && products.length > 0 ? (
                                products.map(p => (
                                  <option key={p.id} value={p.id}>
                                    {p.name} ({p.sku})
                                  </option>
                                ))
                              ) : (
                                <option value={item.product_id || 1}>{_t("Standard Item")}</option>
                              )}
                            </select>
                          </div>

                          <div className="col-span-2">
                            <Input 
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={e => handleItemFieldChange(idx, 'quantity', parseInt(e.target.value, 10) || 1)}
                              placeholder={_t("Qty")}
                              required
                              className="h-8 text-xs text-center"
                            />
                          </div>

                          <div className="col-span-3">
                            <Input 
                              type="number" 
                              step="0.01"
                              value={item.unit_cost}
                              onChange={e => handleItemFieldChange(idx, 'unit_cost', parseFloat(e.target.value) || 0)}
                              placeholder={_t("Cost")}
                              required
                              className="h-8 text-xs font-mono text-right"
                            />
                          </div>

                          <div className="col-span-1 text-center">
                            <Button 
                              type="button" 
                              variant="ghost" 
                              size="sm" 
                              onClick={() => handleRemoveItemFromForm(idx)}
                              className="h-7 w-7 p-0 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
                              title={_t("Delete Item")}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}

                      <Button 
                        type="button" 
                        variant="outline" 
                        size="sm" 
                        onClick={handleAddItemToForm}
                        className="w-full h-7 text-xs gap-1 border-dashed text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 mt-1"
                      >
                        <Plus className="h-3 w-3" />
                        <span>{_t("Add Another Item")}</span>
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {/* Total valuation block */}
              <div className="flex justify-between items-center pt-2 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                <span className="text-neutral-500 font-medium">{_t("Estimated Purchase Order Total:")}</span>
                <span className="text-base font-bold text-neutral-900 dark:text-neutral-100 font-mono">
                  {currencySymbol}{calculateFormTotal().toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
            
            <DialogFooter className="pt-2">
              <Button 
                type="button" 
                variant="outline" 
                size="sm" 
                onClick={() => setShowCreateModal(false)}
                className="h-8.5 text-xs"
              >
                {_t("Cancel")}
              </Button>
              <Button 
                type="submit" 
                size="sm" 
                className="h-8.5 px-4 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-900"
              >
                {_t("Generate PO")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}

      {/* RECEIVE STOCK WAREHOUSE SELECTION MODAL */}
      {showReceiveModal && selectedOrder && (
        <Dialog open={showReceiveModal} onOpenChange={setShowReceiveModal}>
          <form onSubmit={handleReceiveSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {_t("Receive Stock Consignment")}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Confirm stock intake and assign items into the destination warehouse.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-1">
                <div className="text-neutral-500">
                  {_t("PO Reference:")} <strong className="text-neutral-900 dark:text-neutral-100">#PO-00{selectedOrder.id}</strong>
                </div>
                <div className="text-neutral-500">
                  {_t("Supplier:")} <strong className="text-neutral-900 dark:text-neutral-100">{selectedOrder.supplier_name}</strong>
                </div>
                <div className="text-neutral-500">
                  {_t("PO Total Value:")} <strong className="text-neutral-900 dark:text-neutral-100">{currencySymbol}{Number(selectedOrder.total_amount).toLocaleString()}</strong>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Designate Stock-In Warehouse *")}
                </label>
                <select 
                  value={receiveWarehouseId} 
                  onChange={e => setReceiveWarehouseId(e.target.value)}
                  required
                  className="w-full h-8.5 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                >
                  {warehouses.filter(w => w.status === 'Active').map(w => (
                    <option key={w.id} value={w.id}>{w.name} ({w.location || 'Default'})</option>
                  ))}
                </select>
                <span className="text-[11px] text-neutral-400 block pt-1">
                  {_t("Receiving will immediately increment warehouse product inventory and log IN activity transactions.")}
                </span>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button 
                type="button" 
                variant="outline" 
                size="sm" 
                onClick={() => setShowReceiveModal(false)}
                className="h-8.5 text-xs"
              >
                {_t("Cancel")}
              </Button>
              <Button 
                type="submit" 
                size="sm" 
                className="h-8.5 px-4 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {_t("Commit Stock In")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}

      {/* VIEW PO ITEMS DETAILS MODAL */}
      {showViewModal && selectedOrder && (
        <Dialog open={showViewModal} onOpenChange={setShowViewModal}>
          <div className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {_t("Purchase Order Details: #PO-00")}{selectedOrder.id}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Order date")} {selectedOrder.order_date} {_t("• Vendor:")} {selectedOrder.supplier_name}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30">
                <div>
                  <span className="text-neutral-400 block text-[11px]">{_t("Vendor Organization")}</span>
                  <strong className="text-neutral-900 dark:text-neutral-100 text-xs">{selectedOrder.supplier_name}</strong>
                  <div className="text-neutral-500 text-[11px] mt-0.5">
                    {selectedOrder.supplier_email || selectedOrder.supplier_phone || 'No direct contact recorded'}
                  </div>
                </div>
                <div>
                  <span className="text-neutral-400 block text-[11px]">{_t("Consignment Status")}</span>
                  <strong className="text-neutral-900 dark:text-neutral-100 text-xs">{selectedOrder.status}</strong>
                  <div className="text-neutral-500 text-[11px] mt-0.5">
                    {_t("Created on")} {selectedOrder.order_date}
                  </div>
                </div>
              </div>

              {/* Items detail list */}
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 dark:bg-neutral-900/60 border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                    <tr>
                      <th className="py-2 px-3 font-semibold">{_t("Product")}</th>
                      <th className="py-2 px-3 font-semibold text-center">{_t("Qty")}</th>
                      <th className="py-2 px-3 font-semibold text-right">{_t("Unit Cost")}</th>
                      <th className="py-2 px-3 font-semibold text-right">{_t("Subtotal")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200/60 dark:divide-neutral-800/60 text-neutral-700 dark:text-neutral-300">
                    {selectedOrder.items && selectedOrder.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3">
                          <span className="font-semibold text-neutral-900 dark:text-neutral-100 block">{item.product_name}</span>
                          <span className="text-[10px] text-neutral-400 font-mono">{item.product_sku}</span>
                        </td>
                        <td className="py-2 px-3 text-center">{item.quantity}</td>
                        <td className="py-2 px-3 text-right">{currencySymbol}{Number(item.unit_cost).toFixed(2)}</td>
                        <td className="py-2 px-3 text-right font-medium">{currencySymbol}{(item.quantity * item.unit_cost).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Courier Shipment detail link */}
              {selectedOrder.courier && (
                <div className="p-3 rounded-lg border border-cyan-200 bg-cyan-50/40 dark:border-cyan-900/40 dark:bg-cyan-950/20 text-xs flex justify-between items-center">
                  <div className="space-y-0.5">
                    <span className="font-semibold text-cyan-800 dark:text-cyan-300 flex items-center gap-1.5">
                      <Truck className="h-3.5 w-3.5" />
                      {_t("Shipment Courier:")} {selectedOrder.courier.courier_name}
                    </span>
                    <div className="text-neutral-500 font-mono text-[11px]">
                      {_t("AWB #")}{selectedOrder.courier.tracking_number} ({selectedOrder.courier.origin} → {selectedOrder.courier.destination})
                    </div>
                  </div>
                  <Badge variant="outline" className="border-cyan-300 text-cyan-800 dark:border-cyan-800 dark:text-cyan-300 text-[10px]">
                    {selectedOrder.courier.status}
                  </Badge>
                </div>
              )}

              <div className="flex justify-between items-center pt-2 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                <span className="text-neutral-500 font-medium">{_t("Consignment Total Amount:")}</span>
                <span className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                  {currencySymbol}{Number(selectedOrder.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button 
                size="sm" 
                onClick={() => setShowViewModal(false)}
                className="h-8.5 text-xs bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
              >
                {_t("Close Details")}
              </Button>
            </DialogFooter>
          </div>
        </Dialog>
      )}

      {/* QUICK ADD PRODUCT MODAL */}
      {showQuickProduct && (
        <Dialog open={showQuickProduct} onOpenChange={setShowQuickProduct}>
          <form onSubmit={handleQuickProductSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {_t("Quick Register Catalog Product")}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Add an item to your catalog. It will automatically be included in this purchase order.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Product SKU *")}
                  </label>
                  <Input 
                    value={quickProductForm.sku} 
                    onChange={e => setQuickProductForm({ ...quickProductForm, sku: e.target.value })}
                    required 
                    placeholder={_t("e.g. PRD-001")} 
                    className="h-8.5 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Category")}
                  </label>
                  <select 
                    value={quickProductForm.category} 
                    onChange={e => setQuickProductForm({ ...quickProductForm, category: e.target.value })}
                    className="w-full h-8.5 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                  >
                    <option value="Electronics">{_t("Electronics")}</option>
                    <option value="Furniture">{_t("Furniture")}</option>
                    <option value="Stationery">{_t("Stationery")}</option>
                    <option value="Hardware">{_t("Hardware")}</option>
                    <option value="General">{_t("General")}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Product Name *")}
                </label>
                <Input 
                  value={quickProductForm.name} 
                  onChange={e => setQuickProductForm({ ...quickProductForm, name: e.target.value })}
                  required 
                  placeholder={_t("e.g. Standard Wireless Mouse")} 
                  className="h-8.5 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Cost Price (")}{currencySymbol}) *
                  </label>
                  <Input 
                    type="number" 
                    step="0.01" 
                    value={quickProductForm.cost_price} 
                    onChange={e => setQuickProductForm({ ...quickProductForm, cost_price: e.target.value })}
                    required 
                    className="h-8.5 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Selling Price (")}{currencySymbol}) *
                  </label>
                  <Input 
                    type="number" 
                    step="0.01" 
                    value={quickProductForm.sale_price} 
                    onChange={e => setQuickProductForm({ ...quickProductForm, sale_price: e.target.value })}
                    required 
                    className="h-8.5 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button 
                type="button" 
                variant="outline" 
                size="sm" 
                onClick={() => setShowQuickProduct(false)}
                className="h-8.5 text-xs"
              >
                {_t("Cancel")}
              </Button>
              <Button 
                type="submit" 
                size="sm" 
                className="h-8.5 px-4 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-900"
              >
                {_t("Save & Add to PO")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}

    </div>
  );
};

export default PurchaseOrders;