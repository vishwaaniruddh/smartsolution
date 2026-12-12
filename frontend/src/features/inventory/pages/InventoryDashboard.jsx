import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInventory } from '../context/InventoryContext';
import { apiBaseUrl } from '../../../utils/env.js';
import { isManagementRole } from '../../../utils/roles.js';
import { 
  Package, 
  DollarSign, 
  AlertTriangle, 
  Truck, 
  Warehouse, 
  ArrowRight, 
  Activity, 
  Plus, 
  ShieldAlert,
  Boxes,
  FileText,
  RotateCcw,
  Sparkles,
  ExternalLink
} from 'lucide-react';
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle, 
  CardDescription,
  Button, 
  Badge 
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const InventoryDashboard = () => {
  const { t: _t } = useI18n();
  const { tenantId, currencySymbol, activeRole, suppliers, toast, refreshSharedData } = useInventory();
  const navigate = useNavigate();

  const [metrics, setMetrics] = useState({
    total_products: 0,
    stock_valuation: 0,
    low_stock_count: 0,
    active_shipments: 0,
    distribution: [],
    recent_logs: [],
    low_stock_details: []
  });
  const [loading, setLoading] = useState(true);
  const [selectedSuppliers, setSelectedSuppliers] = useState({});
  const [raisingPoId, setRaisingPoId] = useState(null);

  const fetchDashboardData = () => {
    setLoading(true);
    fetch(`${apiBaseUrl}/inventory/dashboard?tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setMetrics(data.data);
        }
      })
      .catch(err => console.error("Error fetching dashboard details:", err))
      .finally(() => setLoading(false));
  };

  const handleOneClickPO = (prod) => {
    const defaultSupplier = suppliers.length > 0 ? suppliers[0].id : '';
    const supplierId = selectedSuppliers[prod.id] || defaultSupplier;
    if (!supplierId) {
      toast.error(_t("No supplier selected or available. Please register a supplier first."));
      return;
    }
    
    const qty = Number(prod.reorder_level) * 2 - Number(prod.total_stock);
    const recommendedQty = qty <= 0 ? 10 : qty;
    
    setRaisingPoId(prod.id);
    const poPayload = {
      supplier_id: Number(supplierId),
      order_date: new Date().toISOString().split('T')[0],
      status: 'Draft',
      items: [
        {
          product_id: prod.id,
          quantity: recommendedQty,
          unit_cost: Number(prod.cost_price) || 0.00
        }
      ]
    };

    fetch(`${apiBaseUrl}/inventory/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...poPayload,
        tenant_id: tenantId
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(`Purchase Order #PO-00${data.id} created successfully as Draft!`);
          fetchDashboardData();
          if (refreshSharedData) refreshSharedData();
        } else {
          toast.error(data.error || "Failed to create Purchase Order.");
        }
      })
      .catch(err => {
        console.error("Error creating PO:", err);
        toast.error(_t("Network error when creating Purchase Order."));
      })
      .finally(() => setRaisingPoId(null));
  };

  useEffect(() => {
    fetchDashboardData();
  }, [tenantId]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[320px] text-neutral-500 gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-800 dark:border-neutral-700 dark:border-t-neutral-100" />
        <span className="text-sm font-medium">{_t("Loading inventory metrics...")}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50">
      
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {_t("Inventory & Warehouse Overview")}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {_t("Real-time stock valuation, warehouse distribution, reorder monitoring, and activity logs.")}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => fetchDashboardData()}
            className="h-9 gap-1.5"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{_t("Refresh")}</span>
          </Button>

          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => navigate('/feature/inventory/products')}
            className="h-9 gap-1.5"
          >
            <Package className="h-4 w-4 text-blue-600" />
            <span>{_t("Products")}</span>
          </Button>

          {isManagementRole(activeRole) && (
            <Button 
              size="sm" 
              onClick={() => navigate('/feature/inventory/orders')}
              className="h-9 gap-1.5 bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
            >
              <Plus className="h-4 w-4" />
              <span>{_t("New Purchase Order")}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Top 4 KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Card 1: Valuation */}
        <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm hover:shadow-md transition-shadow">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                {_t("Total Stock Valuation")}
              </span>
              <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 tracking-tight">
                {currencySymbol}{Number(metrics.stock_valuation).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <p className="text-[11px] text-neutral-500">{_t("Asset value across all warehouses")}</p>
            </div>
            <div className="h-12 w-12 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 dark:text-cyan-400 flex items-center justify-center border border-cyan-100 dark:border-cyan-900/50">
              <DollarSign className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Catalog Products */}
        <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm hover:shadow-md transition-shadow">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                {_t("Catalog Items")}
              </span>
              <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 tracking-tight">
                {metrics.total_products}
              </div>
              <p className="text-[11px] text-neutral-500">{_t("Active SKUs tracked in system")}</p>
            </div>
            <div className="h-12 w-12 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-100 dark:border-blue-900/50">
              <Package className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Low Stock Warnings */}
        <Card className={`border shadow-sm hover:shadow-md transition-shadow ${
          metrics.low_stock_count > 0 
            ? 'border-amber-200 bg-amber-50/20 dark:border-amber-900/50 dark:bg-amber-950/10' 
            : 'border-neutral-200/80 dark:border-neutral-800'
        }`}>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                {_t("Low Stock Alerts")}
              </span>
              <div className={`text-2xl font-bold tracking-tight ${
                metrics.low_stock_count > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-900 dark:text-neutral-100'
              }`}>
                {metrics.low_stock_count}
              </div>
              <p className="text-[11px] text-neutral-500">{_t("Items below reorder threshold")}</p>
            </div>
            <div className={`h-12 w-12 rounded-xl flex items-center justify-center border ${
              metrics.low_stock_count > 0
                ? 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-800'
                : 'bg-neutral-100 text-neutral-500 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-400'
            }`}>
              <AlertTriangle className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Active Courier Shipments */}
        <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm hover:shadow-md transition-shadow">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                {_t("Active Shipments")}
              </span>
              <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 tracking-tight">
                {metrics.active_shipments}
              </div>
              <p className="text-[11px] text-neutral-500">{_t("Couriers in transit / out")}</p>
            </div>
            <div className="h-12 w-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/50">
              <Truck className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

      </div>

      {/* Critical Stock Alert Banner */}
      {metrics.low_stock_count > 0 && isManagementRole(activeRole) && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-amber-200 bg-amber-50/80 dark:border-amber-900/50 dark:bg-amber-950/20 text-neutral-900 dark:text-neutral-100">
          <div className="flex items-center gap-3.5">
            <div className="h-10 w-10 shrink-0 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                {_t("Action Required:")} {metrics.low_stock_count} {_t("products running below safety stock")}
              </h4>
              <p className="text-xs text-amber-700/90 dark:text-amber-300/80 mt-0.5">
                {_t("Replenish required quantities to avoid dispatch delays. You can raise purchase orders in one click below.")}
              </p>
            </div>
          </div>
          <Button 
            size="sm" 
            onClick={() => navigate('/feature/inventory/orders')}
            className="shrink-0 h-8.5 gap-1.5 text-xs bg-amber-600 hover:bg-amber-700 text-white font-medium shadow-sm"
          >
            <span>{_t("Review Reorders")}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {/* Middle Grid: Stock by Warehouse & Low Stock Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Warehouse Distributions */}
        <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm">
          <CardHeader className="pb-3 border-b border-neutral-100 dark:border-neutral-800/80 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Warehouse className="h-4.5 w-4.5 text-neutral-700 dark:text-neutral-300" />
              <div>
                <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {_t("Stock by Warehouse")}
                </CardTitle>
                <CardDescription className="text-xs text-neutral-500">
                  {_t("Total items and valuation allocated per facility")}
                </CardDescription>
              </div>
            </div>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => navigate('/feature/inventory/warehouses')}
              className="text-xs h-7 px-2 text-neutral-600 hover:text-neutral-900"
            >
              {_t("Manage")}
            </Button>
          </CardHeader>

          <CardContent className="p-5 space-y-4">
            {metrics.distribution.length === 0 ? (
              <div className="text-center py-8 text-neutral-400 text-xs">
                {_t("No warehouse stock distribution mapped yet.")}
              </div>
            ) : metrics.distribution.map((w, idx) => {
              const maxVal = Math.max(...metrics.distribution.map(d => Number(d.stock_value) || 1));
              const percentage = maxVal > 0 ? (Number(w.stock_value) / maxVal) * 100 : 0;
              return (
                <div key={idx} className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-medium text-neutral-800 dark:text-neutral-200">
                      {w.warehouse_name}
                    </span>
                    <span className="text-neutral-500 font-mono text-[11px]">
                      <strong className="text-neutral-700 dark:text-neutral-300 font-semibold">{w.total_quantity} {_t("items")}</strong> ({currencySymbol}{Number(w.stock_value).toLocaleString()})
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                    <div 
                      className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-all duration-500" 
                      style={{ width: `${Math.max(6, Math.min(100, percentage))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Low Stock Alerts */}
        <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm">
          <CardHeader className="pb-3 border-b border-neutral-100 dark:border-neutral-800/80 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4.5 w-4.5 text-amber-500" />
              <div>
                <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {_t("Low Stock Details")}
                </CardTitle>
                <CardDescription className="text-xs text-neutral-500">
                  {_t("Replenishment recommendations & 1-click POs")}
                </CardDescription>
              </div>
            </div>
            <Badge variant="outline" className="text-xs border-amber-300 text-amber-700 dark:border-amber-800 dark:text-amber-400">
              {metrics.low_stock_details.length} {_t("critical")}
            </Badge>
          </CardHeader>

          <CardContent className="p-5 space-y-3 max-h-[380px] overflow-y-auto">
            {metrics.low_stock_details.length === 0 ? (
              <div className="text-center py-10 text-neutral-500 text-xs flex flex-col items-center gap-2">
                <div className="h-9 w-9 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                  ✓
                </div>
                <span>{_t("All stock inventory levels are healthy!")}</span>
              </div>
            ) : metrics.low_stock_details.map((prod, idx) => {
              const stock = Number(prod.total_stock);
              const limit = Number(prod.reorder_level) || 1;
              const ratio = Math.min(100, (stock / limit) * 100);
              
              const defaultSupplier = suppliers.length > 0 ? suppliers[0].id : '';
              const chosenSupplier = selectedSuppliers[prod.id] || defaultSupplier;
              const isRaising = raisingPoId === prod.id;

              return (
                <div key={idx} className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-2">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <span className="font-semibold text-neutral-900 dark:text-neutral-100 text-xs block">
                        {prod.name}
                      </span>
                      <span className="text-[11px] text-neutral-500 font-mono">
                        {_t("SKU:")} {prod.sku}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className={`text-xs font-bold ${
                        stock === 0 ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'
                      }`}>
                        {stock} / {limit} {_t("left")}
                      </span>
                      <span className="block text-[10px] text-neutral-400">
                        {_t("Need: +")}{Math.max(1, limit * 2 - stock)}
                      </span>
                    </div>
                  </div>
                  
                  <div className="w-full h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all ${
                        stock === 0 ? 'bg-red-500' : stock <= limit * 0.5 ? 'bg-amber-500' : 'bg-yellow-500'
                      }`}
                      style={{ width: `${Math.max(5, ratio)}%` }}
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <select 
                      value={chosenSupplier}
                      onChange={(e) => setSelectedSuppliers(prev => ({ ...prev, [prod.id]: e.target.value }))}
                      className="flex-1 text-xs h-7 px-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                    >
                      {suppliers.length === 0 ? (
                        <option value="">{_t("No suppliers registered")}</option>
                      ) : suppliers.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>

                    <Button 
                      size="sm"
                      onClick={() => handleOneClickPO(prod)}
                      disabled={suppliers.length === 0 || isRaising}
                      className="h-7 text-xs px-2.5 gap-1 bg-amber-600 hover:bg-amber-700 text-white shrink-0"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{isRaising ? 'Creating...' : 'Raise PO'}</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

      </div>

      {/* Recent Activities Stock Logs */}
      <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm overflow-hidden">
        <CardHeader className="pb-3 border-b border-neutral-100 dark:border-neutral-800/80 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4.5 w-4.5 text-blue-600" />
            <div>
              <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {_t("Recent Stock Transactions")}
              </CardTitle>
              <CardDescription className="text-xs text-neutral-500">
                {_t("Real-time ledger of inwards, outwards, and inventory transfers")}
              </CardDescription>
            </div>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => navigate('/feature/inventory/logs')}
            className="text-xs h-8 gap-1.5"
          >
            <span>{_t("All Logs")}</span>
            <ExternalLink className="h-3 w-3 text-neutral-400" />
          </Button>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 dark:bg-neutral-900/60 border-b border-neutral-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">{_t("Timestamp")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Product SKU")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Warehouse")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Quantity Delta")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Type")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Remarks")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/60 dark:divide-neutral-800/60 text-neutral-700 dark:text-neutral-300">
                {metrics.recent_logs.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center py-8 text-neutral-400 text-xs">
                      {_t("No stock movement transactions logged yet.")}
                    </td>
                  </tr>
                ) : metrics.recent_logs.map((log) => {
                  let badgeVariant = "outline";
                  let badgeClass = "border-neutral-200 text-neutral-600";
                  if (log.type === 'IN') { 
                    badgeClass = "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800"; 
                  } else if (log.type === 'OUT') { 
                    badgeClass = "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800"; 
                  } else if (log.type === 'TRANSFER') { 
                    badgeClass = "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800"; 
                  } else if (log.type === 'ADJUSTMENT') { 
                    badgeClass = "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800"; 
                  }

                  const isPositive = Number(log.quantity_changed) > 0;

                  return (
                    <tr key={log.id} className="hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40 transition-colors">
                      <td className="py-2.5 px-4 text-neutral-500 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100 block">
                          {log.product_name}
                        </span>
                        <span className="text-[10px] text-neutral-400 font-mono">
                          {log.product_sku}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-medium text-neutral-700 dark:text-neutral-300">
                        {log.warehouse_name || 'N/A'}
                      </td>
                      <td className="py-2.5 px-4 font-semibold">
                        <span className={isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                          {isPositive ? `+${log.quantity_changed}` : log.quantity_changed}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <Badge variant="outline" className={`text-[10px] uppercase font-semibold px-2 py-0.5 border ${badgeClass}`}>
                          {log.type}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-4 text-neutral-500 max-w-xs truncate">
                        {log.remarks || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

    </div>
  );
};

export default InventoryDashboard;