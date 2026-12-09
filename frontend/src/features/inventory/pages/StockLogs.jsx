import { useState, useEffect } from 'react';
import { useInventory } from '../context/InventoryContext';
import { apiBaseUrl } from '../../../utils/env.js';
import { Search, RotateCcw, Calendar, History, ArrowDownRight, ArrowUpRight } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Badge
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const StockLogs = () => {
  const { t: _t } = useI18n();
  const { tenantId, warehouses } = useInventory();

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [warehouseFilter, setWarehouseFilter] = useState('ALL');

  const fetchLogs = () => {
    setLoading(true);
    let url = `${apiBaseUrl}/inventory/stock?logs=true&tenant_id=${tenantId}`;
    if (warehouseFilter !== 'ALL') {
      url += `&warehouse_id=${warehouseFilter}`;
    }

    fetch(url)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setLogs(data.data || []);
        }
      })
      .catch(err => console.error("Error fetching logs:", err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchLogs();
  }, [warehouseFilter, tenantId]);

  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.product_sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (log.remarks && log.remarks.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesType = typeFilter === 'ALL' || log.type === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {_t("Stock Movement & Transaction Logs")}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {_t("Complete audit trail of all warehouse inwards, outward shipments, transfers, and inventory reconciliations.")}
          </p>
        </div>

        <Button 
          variant="outline" 
          size="sm" 
          onClick={fetchLogs}
          className="h-9 gap-1.5 shrink-0"
        >
          <RotateCcw className="h-4 w-4" />
          <span>{_t("Refresh Logs")}</span>
        </Button>
      </div>

      {/* Filters & Search Toolbar */}
      <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
              <Input
                type="text"
                placeholder={_t("Search by product name, SKU, remarks...")}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs text-neutral-500 font-medium">{_t("Type:")}</span>
                <select
                  value={typeFilter}
                  onChange={e => setTypeFilter(e.target.value)}
                  className="h-9 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                >
                  <option value="ALL">{_t("All Transactions")}</option>
                  <option value="IN">{_t("IN (Supply/Receipts)")}</option>
                  <option value="OUT">{_t("OUT (Shipments/Sales)")}</option>
                  <option value="TRANSFER">{_t("TRANSFER (Inter-warehouse)")}</option>
                  <option value="ADJUSTMENT">{_t("ADJUSTMENT (Audits)")}</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-neutral-500 font-medium">{_t("Warehouse:")}</span>
                <select
                  value={warehouseFilter}
                  onChange={e => setWarehouseFilter(e.target.value)}
                  className="h-9 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                >
                  <option value="ALL">{_t("All Warehouses")}</option>
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Logs Table Card */}
      <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 dark:bg-neutral-900/60 border-b border-neutral-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">{_t("Timestamp")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Product Details")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Warehouse")}</th>
                  <th className="py-2.5 px-4 font-semibold text-center">{_t("Quantity Delta")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Transaction Type")}</th>
                  <th className="py-2.5 px-4 font-semibold">{_t("Remarks / Activity Notes")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/60 dark:divide-neutral-800/60 text-neutral-700 dark:text-neutral-300">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="text-center py-12 text-neutral-400 text-xs">
                      {_t("Loading stock audit logs...")}
                    </td>
                  </tr>
                ) : filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center py-12 text-neutral-400 text-xs">
                      {_t("No stock movements found matching filter parameters.")}
                    </td>
                  </tr>
                ) : filteredLogs.map((log) => {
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
                      <td className="py-2.5 px-4 whitespace-nowrap text-neutral-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3 w-3 text-neutral-400" />
                          <span>{new Date(log.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                          {log.product_name}
                        </div>
                        <div className="text-[10px] text-neutral-400 font-mono">
                          {_t("SKU:")} {log.product_sku}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 font-medium text-neutral-700 dark:text-neutral-300">
                        {log.warehouse_name || 'N/A'}
                      </td>
                      <td className="py-2.5 px-4 text-center font-bold">
                        <span className={isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                          {isPositive ? `+${log.quantity_changed}` : log.quantity_changed}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <Badge variant="outline" className={`text-[10px] uppercase font-semibold px-2 py-0.5 border ${badgeClass}`}>
                          {log.type}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-4 text-neutral-500 max-w-sm truncate">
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

export default StockLogs;