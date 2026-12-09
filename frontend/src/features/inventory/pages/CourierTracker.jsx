import { useState, useEffect } from 'react';
import { useInventory } from '../context/InventoryContext';
import { apiBaseUrl } from '../../../utils/env.js';
import { 
  Truck, 
  Search, 
  Play, 
  RotateCcw, 
  CheckCircle2, 
  MapPin, 
  ArrowRight,
  Package,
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
  Badge
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const CourierTracker = () => {
  const { t: _t } = useI18n();
  const { tenantId, toast } = useInventory();

  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [simulatingId, setSimulatingId] = useState(null);

  const fetchShipments = () => {
    setLoading(true);
    fetch(`${apiBaseUrl}/inventory/couriers?tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setShipments(data.data || []);
        }
      })
      .catch(err => console.error("Error fetching shipments:", err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchShipments();
  }, [tenantId]);

  const handleSimulateStatus = (courierId) => {
    setSimulatingId(courierId);
    fetch(`${apiBaseUrl}/inventory/couriers?action=simulate&tenant_id=${tenantId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: courierId })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          fetchShipments();
        } else {
          toast.error(data.error || "Simulation update failed.");
        }
      })
      .catch(err => console.error("Error simulating courier shipment:", err))
      .finally(() => setSimulatingId(null));
  };

  const getStatusStep = (status) => {
    switch (status) {
      case 'Dispatched': return 1;
      case 'In Transit': return 2;
      case 'Out for Delivery': return 3;
      case 'Delivered': return 4;
      default: return 0;
    }
  };

  const filteredShipments = shipments.filter(s => {
    const matchesSearch = 
      s.tracking_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.courier_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.name && s.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (s.origin && s.origin.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (s.destination && s.destination.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === 'ALL' || s.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50">
      
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {_t("Logistics & Courier Tracking Hub")}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {_t("Real-time multi-carrier shipment milestones, tracking numbers, and waypoint progression.")}
          </p>
        </div>

        <Button 
          variant="outline" 
          size="sm" 
          onClick={fetchShipments}
          className="h-9 gap-1.5 shrink-0"
        >
          <RotateCcw className="h-4 w-4" />
          <span>{_t("Refresh Shipments")}</span>
        </Button>
      </div>

      {/* Search and Filters Toolbar */}
      <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
              <Input
                type="text"
                placeholder={_t("Search by tracking number, courier, origin, destination...")}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <span className="text-xs text-neutral-500 font-medium">{_t("Status:")}</span>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="h-9 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-400"
              >
                <option value="ALL">{_t("All Statuses")}</option>
                <option value="Dispatched">{_t("Dispatched")}</option>
                <option value="In Transit">{_t("In Transit")}</option>
                <option value="Out for Delivery">{_t("Out for Delivery")}</option>
                <option value="Delivered">{_t("Delivered")}</option>
                <option value="Returned">{_t("Returned")}</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Courier Tracker Cards Container */}
      <div className="space-y-4">
        {loading ? (
          <div className="text-center py-12 text-neutral-400 text-xs">
            {_t("Loading active shipment trackers...")}
          </div>
        ) : filteredShipments.length === 0 ? (
          <div className="text-center py-12 text-neutral-400 text-xs border border-dashed border-neutral-200 dark:border-neutral-800 rounded-xl">
            {_t("No courier shipments tracked currently. Dispatching Purchase Orders or Sales Orders will automatically generate tracking records here.")}
          </div>
        ) : filteredShipments.map((shipment) => {
          const currentStep = getStatusStep(shipment.status);
          const steps = ['Dispatched', 'In Transit', 'Out for Delivery', 'Delivered'];
          const isDelivered = shipment.status === 'Delivered';
          
          return (
            <Card 
              key={shipment.id}
              className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm overflow-hidden"
            >
              <CardContent className="p-5 space-y-5">
                {/* Card Header Info */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className={`h-11 w-11 rounded-lg flex items-center justify-center shrink-0 border ${
                      isDelivered 
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800' 
                        : 'bg-cyan-50 text-cyan-600 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-400 dark:border-cyan-800'
                    }`}>
                      <Truck className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-neutral-900 dark:text-neutral-100 text-sm">
                        {shipment.name || `Shipment Consignment #${shipment.id}`}
                      </h4>
                      <div className="text-xs text-neutral-500 flex items-center gap-2 mt-0.5 flex-wrap">
                        <span>{_t("Carrier:")} <strong className="text-neutral-700 dark:text-neutral-300">{shipment.courier_name}</strong></span>
                        <span>•</span>
                        <span>{_t("AWB Tracking:")} <strong className="font-mono text-cyan-700 dark:text-cyan-400">{shipment.tracking_number}</strong></span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {shipment.purchase_order_id && (
                      <Badge variant="outline" className="text-[11px] font-mono border-neutral-200 dark:border-neutral-800">
                        {_t("PO Ref: #PO-00")}{shipment.purchase_order_id}
                      </Badge>
                    )}
                    {!isDelivered && shipment.status !== 'Returned' && (
                      <Button 
                        size="sm"
                        onClick={() => handleSimulateStatus(shipment.id)}
                        disabled={simulatingId === shipment.id}
                        className="h-7 text-xs px-2.5 gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                      >
                        <Play className="h-3 w-3" />
                        <span>{simulatingId === shipment.id ? 'Advancing...' : 'Advance Status'}</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Progress Stepper Timeline Graphic */}
                <div className="relative pt-3 pb-2 px-4 sm:px-12">
                  <div className="absolute top-[22px] left-[15%] right-[15%] h-1 bg-neutral-200 dark:bg-neutral-800 z-0" />
                  
                  {currentStep > 1 && (
                    <div 
                      className="absolute top-[22px] left-[15%] h-1 bg-blue-600 transition-all duration-500 z-0" 
                      style={{ width: `${((currentStep - 1) / 3) * 70}%` }}
                    />
                  )}

                  <div className="grid grid-cols-4 relative z-10 text-center">
                    {steps.map((st, idx) => {
                      const stepNum = idx + 1;
                      const isCompleted = stepNum < currentStep;
                      const isActive = stepNum === currentStep;

                      return (
                        <div key={idx} className="flex flex-col items-center">
                          <div className={`h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold border-2 transition-all ${
                            isCompleted 
                              ? 'bg-blue-600 border-blue-600 text-white' 
                              : isActive 
                                ? 'bg-white dark:bg-neutral-900 border-blue-600 text-blue-600 ring-4 ring-blue-500/20' 
                                : 'bg-white dark:bg-neutral-900 border-neutral-300 dark:border-neutral-700 text-neutral-400'
                          }`}>
                            {isCompleted ? '✓' : stepNum}
                          </div>
                          
                          <span className={`text-[11px] mt-2 font-medium ${
                            isActive 
                              ? 'text-neutral-900 dark:text-neutral-100 font-semibold' 
                              : isCompleted 
                                ? 'text-neutral-700 dark:text-neutral-300' 
                                : 'text-neutral-400'
                          }`}>
                            {st}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Courier origin & destination detail bar */}
                <div className="flex flex-col sm:flex-row justify-between items-center gap-2 p-3 rounded-lg border border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40 text-xs text-neutral-600 dark:text-neutral-400">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-neutral-400" />
                    <span>{_t("Origin:")} <strong className="text-neutral-800 dark:text-neutral-200">{shipment.origin || 'Supplier Facility'}</strong></span>
                  </div>

                  <ArrowRight className="h-3.5 w-3.5 text-neutral-400 hidden sm:block" />

                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-cyan-600" />
                    <span>{_t("Destination:")} <strong className="text-neutral-800 dark:text-neutral-200">{shipment.destination || 'Main Warehouse'}</strong></span>
                  </div>
                </div>

              </CardContent>
            </Card>
          );
        })}
      </div>

    </div>
  );
};

export default CourierTracker;