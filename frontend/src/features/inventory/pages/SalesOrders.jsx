import { useState, useEffect } from 'react';
import { useInventory } from '../context/InventoryContext';
import { apiBaseUrl } from '../../../utils/env.js';
import { 
  Plus, 
  Trash2, 
  Calendar, 
  ShoppingBag, 
  ArrowUpFromLine, 
  RotateCcw, 
  Eye, 
  CheckCircle2, 
  Truck,
  Building2,
  PackageCheck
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

const SalesOrders = () => {
  const { t: _t } = useI18n();
  const { tenantId, products, warehouses, toast, currencySymbol, refreshSharedData } = useInventory();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showQuickProduct, setShowQuickProduct] = useState(false);
  const [quickProductForm, setQuickProductForm] = useState({
    name: '',
    sku: '',
    category: 'Electronics',
    sale_price: 100,
    cost_price: 50,
    reorder_level: 5
  });

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [dispatchWarehouseId, setDispatchWarehouseId] = useState('');

  // Sales Order creation form state
  const [soForm, setSoForm] = useState({
    customer_name: '',
    order_date: new Date().toISOString().split('T')[0],
    status: 'Draft',
    items: [] // { product_id, quantity, unit_price }
  });

  const fetchOrders = () => {
    setLoading(true);
    fetch(`${apiBaseUrl}/inventory/sales-orders?tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setOrders(data.data || []);
        }
      })
      .catch(err => console.error("Error fetching Sales Orders:", err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchOrders();
  }, [tenantId]);

  const handleAddItemToForm = () => {
    const defaultProduct = (products && products.length > 0) ? products[0] : null;
    setSoForm(prev => ({
      ...prev,
      items: [
        ...(prev.items || []),
        { 
          product_id: defaultProduct ? defaultProduct.id : (products && products[0]?.id) || 1, 
          quantity: 1, 
          unit_price: defaultProduct ? (Number(defaultProduct.sale_price) || 0.00) : 0.00 
        }
      ]
    }));
    if (!products || products.length === 0) {
      if (typeof refreshSharedData === 'function') {
        refreshSharedData();
      }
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
          toast.success(_t("Product created and added to order items!"));
          const newProdId = data.id || Date.now();
          setSoForm(prev => ({
            ...prev,
            items: [
              ...prev.items,
              { 
                product_id: newProdId, 
                quantity: 1, 
                unit_price: Number(quickProductForm.sale_price) || 0.00 
              }
            ]
          }));
          setShowQuickProduct(false);
          setQuickProductForm({
            name: '',
            sku: '',
            category: 'Electronics',
            sale_price: 100,
            cost_price: 50,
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
    setSoForm(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx)
    }));
  };

  const handleItemFieldChange = (idx, field, value) => {
    setSoForm(prev => {
      const updatedItems = [...prev.items];
      updatedItems[idx] = { ...updatedItems[idx], [field]: value };
      
      if (field === 'product_id' && products && products.length > 0) {
        const prod = products.find(p => String(p.id) === String(value));
        if (prod) {
          updatedItems[idx]['unit_price'] = Number(prod.sale_price) || 0.00;
        }
      }
      return { ...prev, items: updatedItems };
    });
  };

  const calculateFormTotal = () => {
    return soForm.items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
  };

  const handleCreateSoSubmit = (e) => {
    e.preventDefault();
    if (!soForm.customer_name) {
      toast.error(_t("Please enter a customer name."));
      return;
    }
    if (soForm.items.length === 0) {
      toast.error(_t("Please add at least one item to the order."));
      return;
    }

    fetch(`${apiBaseUrl}/inventory/sales-orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...soForm,
        tenant_id: tenantId
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          setShowCreateModal(false);
          fetchOrders();
        } else {
          toast.error(data.error || "Failed to create Sales Order.");
        }
      })
      .catch(err => console.error("Error creating Sales Order:", err));
  };

  const handleOpenDispatch = (order) => {
    setSelectedOrder(order);
    setDispatchWarehouseId(warehouses.length > 0 ? warehouses[0].id : '');
    setShowDispatchModal(true);
  };

  const handleDispatchSubmit = (e) => {
    e.preventDefault();
    if (!dispatchWarehouseId) {
      toast.error(_t("Please select a source warehouse."));
      return;
    }

    fetch(`${apiBaseUrl}/inventory/sales-orders`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: selectedOrder.id,
        status: 'Shipped',
        warehouse_id: dispatchWarehouseId,
        tenant_id: tenantId
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          setShowDispatchModal(false);
          fetchOrders();
          refreshSharedData();
        } else {
          toast.error(data.error || "Dispatch failed.");
        }
      })
      .catch(err => console.error("Error dispatching Sales Order:", err));
  };

  const handleOpenView = (order) => {
    setLoading(true);
    fetch(`${apiBaseUrl}/inventory/sales-orders?id=${order.id}&tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setSelectedOrder(data.data);
          setShowViewModal(true);
        }
      })
      .catch(err => console.error("Error fetching Sales Order details:", err))
      .finally(() => setLoading(false));
  };

  const updateSOStatusDirectly = (soId, newStatus) => {
    fetch(`${apiBaseUrl}/inventory/sales-orders`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: soId,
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

  const handleDeleteSo = (soId) => {
    if (!window.confirm("Are you sure you want to delete this Sales Order?")) return;
    fetch(`${apiBaseUrl}/inventory/sales-orders?id=${soId}&tenant_id=${tenantId}`, {
      method: 'DELETE'
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          fetchOrders();
        } else {
          toast.error(data.error || "Delete failed.");
        }
      });
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {_t("Customer Sales Orders & Dispatches")}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {_t("Track outbound customer orders, deduct stock allocations from warehouses, and manage consignments.")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={fetchOrders}
            className="h-9 gap-1.5"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{_t("Refresh")}</span>
          </Button>

          <Button 
            size="sm" 
            onClick={() => {
              const defaultProd = products && products.length > 0 ? products[0] : null;
              setSoForm({
                customer_name: '',
                order_date: new Date().toISOString().split('T')[0],
                status: 'Draft',
                items: [
                  { 
                    product_id: defaultProd ? defaultProd.id : 1, 
                    quantity: 1, 
                    unit_price: defaultProd ? (Number(defaultProd.sale_price) || 0.00) : 0.00 
                  }
                ]
              });
              setShowCreateModal(true);
            }}
            className="h-9 gap-1.5 bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>{_t("Create Sales Order")}</span>
          </Button>
        </div>
      </div>

      {/* Main Table Card */}
      <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm overflow-hidden">
        <CardHeader className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4.5 w-4.5 text-blue-600" />
            <div>
              <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {_t("Outbound Sales Orders")}
              </CardTitle>
              <CardDescription className="text-xs text-neutral-500">
                {_t("Customer fulfillment orders, approval workflow, and warehouse dispatching")}
              </CardDescription>
            </div>
          </div>
          <span className="text-xs text-neutral-500 font-medium">
            {_t("Total Orders:")} {orders.length}
          </span>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 dark:bg-neutral-900/60 border-b border-neutral-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">{_t("Order ID")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Customer / Client")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Order Date")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Order Value")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Status")}</th>
                  <th className="py-2.5 px-4 font-semibold text-center">{_t("Delivery Fulfillment")}</th>
                  <th className="py-2.5 px-4 font-semibold text-center">{_t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/60 dark:divide-neutral-800/60 text-neutral-700 dark:text-neutral-300">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="text-center py-12 text-neutral-400 text-xs">
                      {_t("Loading sales orders...")}
                    </td>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center py-12 text-neutral-400 text-xs">
                      {_t("No Sales Orders recorded. Click \"Create Sales Order\" above to issue a customer order.")}
                    </td>
                  </tr>
                ) : orders.map((so) => {
                  let badgeClass = "border-neutral-200 text-neutral-600";
                  if (so.status === 'Approved') { 
                    badgeClass = "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800"; 
                  } else if (so.status === 'Shipped') { 
                    badgeClass = "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800"; 
                  } else if (so.status === 'Cancelled') { 
                    badgeClass = "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800"; 
                  }

                  return (
                    <tr key={so.id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40 transition-colors">
                      <td className="py-2.5 px-4 font-mono font-bold text-neutral-900 dark:text-neutral-100">
                        #SO-00{so.id}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-neutral-800 dark:text-neutral-200">
                        {so.customer_name}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-neutral-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3 w-3 text-neutral-400" />
                          <span>{so.order_date}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-neutral-900 dark:text-neutral-100">
                        {currencySymbol}{Number(so.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-4">
                        <Badge variant="outline" className={`text-[10px] uppercase font-semibold px-2 py-0.5 border ${badgeClass}`}>
                          {so.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        {so.status === 'Shipped' ? (
                          <Badge variant="outline" className="text-[10px] border-emerald-200 bg-emerald-50/50 text-emerald-700 dark:border-emerald-900 dark:text-emerald-300 gap-1">
                            <Truck className="h-3 w-3" />
                            <span>{_t("Dispatched")}</span>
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
                            onClick={() => handleOpenView(so)} 
                            className="h-7 text-xs px-2 gap-1 text-neutral-700 dark:text-neutral-300"
                          >
                            <Eye className="h-3 w-3" />
                            <span>{_t("Items")}</span>
                          </Button>

                          {so.status === 'Draft' && (
                            <>
                              <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => updateSOStatusDirectly(so.id, 'Approved')}
                                className="h-7 text-xs px-2 text-blue-600 hover:text-blue-700 border-blue-200 dark:border-blue-900 gap-1"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                <span>{_t("Approve")}</span>
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => handleDeleteSo(so.id)}
                                className="h-7 w-7 p-0 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/50"
                                title={_t("Delete Order")}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}

                          {so.status === 'Approved' && (
                            <Button 
                              size="sm" 
                              onClick={() => handleOpenDispatch(so)}
                              className="h-7 text-xs px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium gap-1"
                            >
                              <ArrowUpFromLine className="h-3 w-3" />
                              <span>{_t("Ship Stock OUT")}</span>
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

      {/* CREATE SALES ORDER MODAL */}
      {showCreateModal && (
        <Dialog open={showCreateModal} onClose={() => setShowCreateModal(false)}>
          <form onSubmit={handleCreateSoSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {_t("Create Customer Sales Order")}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Specify client information, dispatch date, and items to be allocated for delivery.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Customer / Client Name *")}
                  </label>
                  <Input 
                    type="text" 
                    value={soForm.customer_name} 
                    onChange={e => setSoForm({ ...soForm, customer_name: e.target.value })}
                    placeholder={_t("e.g. Acme Corporation")} 
                    required 
                    className="h-8.5 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    {_t("Order Date *")}
                  </label>
                  <Input 
                    type="date" 
                    value={soForm.order_date} 
                    onChange={e => setSoForm({ ...soForm, order_date: e.target.value })} 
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
                    value={soForm.status} 
                    onChange={e => setSoForm({ ...soForm, status: e.target.value })}
                    className="w-full h-8.5 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                  >
                    <option value="Draft">{_t("Draft (Awaiting approval)")}</option>
                    <option value="Approved">{_t("Approved (Ready for shipping)")}</option>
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
                    {_t("Order Line Items (")}{soForm.items.length})
                  </span>
                  {soForm.items.length > 0 && (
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
                  {soForm.items.length === 0 ? (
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
                        <div className="col-span-3 text-right">{_t("Price (")}{currencySymbol})</div>
                        <div className="col-span-1 text-center">{_t("Del")}</div>
                      </div>

                      {soForm.items.map((item, idx) => (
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
                              value={item.unit_price}
                              onChange={e => handleItemFieldChange(idx, 'unit_price', parseFloat(e.target.value) || 0)}
                              placeholder={_t("Price")}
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
                <span className="text-neutral-500 font-medium">{_t("Total Order Value:")}</span>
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
                {_t("Generate Sales Order")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}

      {/* DISPATCH STOCK WAREHOUSE SELECTION MODAL */}
      {showDispatchModal && selectedOrder && (
        <Dialog open={showDispatchModal} onOpenChange={setShowDispatchModal}>
          <form onSubmit={handleDispatchSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {_t("Dispatch Order: #SO-00")}{selectedOrder.id}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Select originating facility to deduct inventory and issue courier shipping dispatch.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-1">
                <div className="text-neutral-500">
                  {_t("Customer:")} <strong className="text-neutral-900 dark:text-neutral-100">{selectedOrder.customer_name}</strong>
                </div>
                <div className="text-neutral-500">
                  {_t("Order Total:")} <strong className="text-neutral-900 dark:text-neutral-100">{currencySymbol}{Number(selectedOrder.total_amount).toLocaleString()}</strong>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Source Warehouse to Ship From *")}
                </label>
                <select 
                  value={dispatchWarehouseId} 
                  onChange={e => setDispatchWarehouseId(e.target.value)}
                  required
                  className="w-full h-8.5 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                >
                  <option value="">{_t("Select Warehouse")}</option>
                  {warehouses.filter(w => w.status === 'Active').map(w => (
                    <option key={w.id} value={w.id}>{w.name} ({w.location || 'Default'})</option>
                  ))}
                </select>
                <span className="text-[11px] text-neutral-400 block pt-1">
                  {_t("Shipping this order will deduct allocated items from the facility and automatically generate tracking courier records.")}
                </span>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button 
                type="button" 
                variant="outline" 
                size="sm" 
                onClick={() => setShowDispatchModal(false)}
                className="h-8.5 text-xs"
              >
                {_t("Cancel")}
              </Button>
              <Button 
                type="submit" 
                size="sm" 
                className="h-8.5 px-4 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {_t("Commit Stock Out")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}

      {/* VIEW ORDER ITEMS DETAILS MODAL */}
      {showViewModal && selectedOrder && (
        <Dialog open={showViewModal} onOpenChange={setShowViewModal}>
          <div className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {_t("Sales Order Details: #SO-00")}{selectedOrder.id}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Customer:")} {selectedOrder.customer_name} {_t("• Date:")} {selectedOrder.order_date}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30">
                <div>
                  <span className="text-neutral-400 block text-[11px]">{_t("Customer / Client")}</span>
                  <strong className="text-neutral-900 dark:text-neutral-100 text-xs">{selectedOrder.customer_name}</strong>
                </div>
                <div>
                  <span className="text-neutral-400 block text-[11px]">{_t("Order Status")}</span>
                  <strong className="text-neutral-900 dark:text-neutral-100 text-xs">{selectedOrder.status}</strong>
                  <div className="text-neutral-500 text-[11px] mt-0.5">
                    {_t("Logged on")} {selectedOrder.order_date}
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
                      <th className="py-2 px-3 font-semibold text-right">{_t("Price")}</th>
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
                        <td className="py-2 px-3 text-right">{currencySymbol}{Number(item.unit_price).toFixed(2)}</td>
                        <td className="py-2 px-3 text-right font-medium">{currencySymbol}{(item.quantity * item.unit_price).toFixed(2)}</td>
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
                      {_t("Tracking #")}{selectedOrder.courier.tracking_number} ({selectedOrder.courier.origin} → {selectedOrder.courier.destination})
                    </div>
                  </div>
                  <Badge variant="outline" className="border-cyan-300 text-cyan-800 dark:border-cyan-800 dark:text-cyan-300 text-[10px]">
                    {selectedOrder.courier.status}
                  </Badge>
                </div>
              )}

              <div className="flex justify-between items-center pt-2 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                <span className="text-neutral-500 font-medium">{_t("Total Order Amount:")}</span>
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
                {_t("Add an item to your catalog. It will automatically be included in this sales order.")}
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
                {_t("Save & Add to Order")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}

    </div>
  );
};

export default SalesOrders;