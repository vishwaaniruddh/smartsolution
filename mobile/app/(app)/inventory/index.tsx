import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {
  Wallet,
  Package,
  AlertTriangle,
  Truck,
  Plus,
  RefreshCw,
  Warehouse,
  Activity,
  ChevronRight,
  ShoppingCart,
  Boxes,
  FileSpreadsheet,
  Users,
  ArrowUpRight,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import {
  Card,
  Badge,
  Button,
  KpiCard,
  KeyboardModal,
} from '../../../src/components/ui/Primitives';
import {
  formatMoney,
  formatMoneyExact,
  getLocalDateString,
  getInventoryStatusTone,
  calcRecommendedQty,
  isInventoryManager,
} from '../../../src/constants/inventory';
import { PurchaseOrderFormModal } from '../../../src/components/inventory/OrderModals';
import { notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function InventoryDashboardScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';
  const isManager = isInventoryManager(user?.role);

  const [metrics, setMetrics] = useState<any>({
    total_products: 0,
    stock_valuation: 0,
    low_stock_count: 0,
    active_shipments: 0,
    distribution: [],
    recent_logs: [],
    low_stock_details: [],
  });
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [selectedSuppliers, setSelectedSuppliers] = useState<Record<number, number>>({});
  const [pickerProduct, setPickerProduct] = useState<any | null>(null);
  const [raisingPoId, setRaisingPoId] = useState<number | null>(null);
  const [poFormOpen, setPoFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const reqs: Promise<any>[] = [apiFetch('/inventory/dashboard')];
      if (isManager) {
        reqs.push(apiFetch('/inventory/suppliers'));
        reqs.push(apiFetch('/inventory/products'));
      }
      const [dRes, sRes, pRes] = await Promise.all(reqs);
      if (dRes?.success && dRes.data) setMetrics(dRes.data);
      if (sRes?.success && Array.isArray(sRes.data)) setSuppliers(sRes.data);
      if (pRes?.success && Array.isArray(pRes.data)) setProducts(pRes.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [isManager]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleOneClickPO = async (prod: any) => {
    const chosenId = selectedSuppliers[prod.id] || (suppliers[0] ? Number(suppliers[0].id) : 0);
    if (!chosenId) {
      notify(_t("No Supplier"), _t("Please add a vendor under Suppliers before raising a PO."));
      return;
    }
    const recQty = calcRecommendedQty(prod.reorder_level, prod.total_stock);
    setRaisingPoId(prod.id);
    try {
      const res = await apiFetch('/inventory/orders', {
        method: 'POST',
        body: JSON.stringify({
          supplier_id: chosenId,
          order_date: getLocalDateString(),
          status: 'Draft',
          items: [
            {
              product_id: Number(prod.id),
              quantity: recQty,
              unit_cost: Number(prod.cost_price) || 0,
            },
          ],
        }),
      });
      if (res.success) {
        notify(_t("PO Created"), `Purchase Order #PO-00${res.id} raised as Draft for ${recQty} units.`);
        loadDashboard();
      } else {
        notify(_t("Error"), res.error || 'Could not raise PO.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    } finally {
      setRaisingPoId(null);
    }
  };

  const lowStockCount = Number(metrics.low_stock_count || 0);
  const distribution: any[] = Array.isArray(metrics.distribution) ? metrics.distribution : [];
  const lowStockDetails: any[] = Array.isArray(metrics.low_stock_details) ? metrics.low_stock_details : [];
  const recentLogs: any[] = Array.isArray(metrics.recent_logs) ? metrics.recent_logs : [];
  const totalDistQty = Math.max(
    distribution.reduce((sum, d) => sum + Number(d.total_quantity || 0), 0),
    1
  );
  const barColors = [colors.accent, colors.info, colors.success, colors.purple, colors.warning];

  const quickLinks = isManager
    ? [
        { label: 'Catalog', route: '/(app)/inventory/products', icon: Package, color: colors.accent },
        { label: 'Sales Orders', route: '/(app)/inventory/sales-orders', icon: ShoppingCart, color: colors.success },
        { label: 'Purchase Orders', route: '/(app)/inventory/orders', icon: Boxes, color: colors.warning },
        { label: 'Warehouses', route: '/(app)/inventory/warehouses', icon: Warehouse, color: colors.info },
        { label: 'Couriers', route: '/(app)/inventory/couriers', icon: Truck, color: colors.purple },
        { label: 'Suppliers', route: '/(app)/inventory/suppliers', icon: Users, color: colors.accent },
        { label: 'Stock Logs', route: '/(app)/inventory/logs', icon: Activity, color: colors.textMuted },
        { label: 'Bulk & Audit', route: '/(app)/inventory/bulk-operations', icon: FileSpreadsheet, color: colors.info },
      ]
    : [
        { label: 'Catalog', route: '/(app)/inventory/products', icon: Package, color: colors.accent },
        { label: 'Sales Orders', route: '/(app)/inventory/sales-orders', icon: ShoppingCart, color: colors.success },
        { label: 'Courier Tracker', route: '/(app)/inventory/couriers', icon: Truck, color: colors.info },
      ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 36 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadDashboard} />}
      >
        {/* Executive Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("Inventory Command")}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {_t("Valuation, warehouse distribution & supply chain")}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Button
              title={_t("Sync")}
              variant="outline"
              style={{ height: 34, paddingHorizontal: 10 }}
              icon={<RefreshCw size={13} color={colors.text} />}
              onPress={loadDashboard}
            />
            {isManager ? (
              <Button
                title={_t("New PO")}
                style={{ height: 34, paddingHorizontal: 12 }}
                icon={<Plus size={14} color={colors.primaryText} />}
                onPress={() => setPoFormOpen(true)}
              />
            ) : (
              <Button
                title={_t("Sales")}
                style={{ height: 34, paddingHorizontal: 12 }}
                icon={<ArrowUpRight size={14} color={colors.primaryText} />}
                onPress={() => router.push('/(app)/inventory/sales-orders' as any)}
              />
            )}
          </View>
        </View>

        {/* 2x2 Clickable KPI Grid */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Stock Valuation")}
            value={formatMoney(metrics.stock_valuation, currency)}
            subtitle={isManager ? _t("Warehouses →") : _t("Total Inventory Value")}
            tone="success"
            icon={<Wallet size={15} color={colors.success} />}
            onPress={() =>
              router.push((isManager ? '/(app)/inventory/warehouses' : '/(app)/inventory/products') as any)
            }
          />
          <KpiCard
            label={_t("Catalog Items")}
            value={Number(metrics.total_products || 0)}
            subtitle={_t("Product Catalog →")}
            tone="accent"
            icon={<Package size={15} color={colors.accent} />}
            onPress={() => router.push('/(app)/inventory/products' as any)}
          />
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Low Stock Alerts")}
            value={lowStockCount}
            badge={lowStockCount > 0 ? _t("Action") : _t("Healthy")}
            subtitle={isManager ? _t("Purchase Orders →") : _t("Catalog Items →")}
            tone={lowStockCount > 0 ? 'danger' : 'success'}
            icon={
              <AlertTriangle
                size={15}
                color={lowStockCount > 0 ? colors.danger : colors.success}
              />
            }
            onPress={() =>
              router.push((isManager ? '/(app)/inventory/orders' : '/(app)/inventory/products') as any)
            }
          />
          <KpiCard
            label={_t("Active Shipments")}
            value={Number(metrics.active_shipments || 0)}
            subtitle={_t("Courier Tracker →")}
            tone="info"
            icon={<Truck size={15} color={colors.info} />}
            onPress={() => router.push('/(app)/inventory/couriers' as any)}
          />
        </View>

        {/* Quick Navigation Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {quickLinks.map((q) => {
            const Icon = q.icon;
            return (
              <TouchableOpacity
                key={q.label}
                activeOpacity={0.8}
                onPress={() => router.push(q.route as any)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 7,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  borderRadius: 12,
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Icon size={14} color={q.color} />
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>{_t(q.label)}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Critical Low-Stock Alert Banner */}
        {lowStockCount > 0 ? (
          <Card
            style={{
              backgroundColor: colors.dangerBg,
              borderColor: colors.dangerBorder,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <AlertTriangle size={18} color={colors.danger} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.text }}>
                  {lowStockCount} {_t(lowStockCount === 1 ? 'product is' : 'products are')} {_t("at or below reorder threshold")}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {_t("Review stock alerts below to prevent stockouts.")}
                </Text>
              </View>
            </View>
            <Button
              title={isManager ? 'Open Procurement Queue' : 'Inspect Product Catalog'}
              variant="outline"
              style={{ height: 34, borderColor: colors.dangerBorder }}
              onPress={() =>
                router.push((isManager ? '/(app)/inventory/orders' : '/(app)/inventory/products') as any)
              }
            />
          </Card>
        ) : null}

        {/* Stock by Warehouse */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Warehouse size={16} color={colors.accent} />
              <Text style={{ fontSize: 14.5, fontWeight: '800', color: colors.text }}>{_t("Stock by Warehouse")}</Text>
            </View>
            {isManager ? (
              <TouchableOpacity onPress={() => router.push('/(app)/inventory/warehouses' as any)}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>{_t("Manage →")}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          {distribution.length === 0 ? (
            <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
              {_t("No active warehouses or distributed inventory recorded yet.")}
            </Text>
          ) : (
            distribution.map((w, idx) => {
              const qty = Number(w.total_quantity || 0);
              const pct = Math.max(Math.round((qty / totalDistQty) * 100), qty > 0 ? 4 : 0);
              const barColor = barColors[idx % barColors.length];
              return (
                <View key={w.warehouse_name + idx} style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{w.warehouse_name}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>
                      {qty} {_t("units •")} {formatMoney(w.stock_value, currency)}
                    </Text>
                  </View>
                  <View
                    style={{
                      height: 7,
                      borderRadius: 4,
                      backgroundColor: colors.cardMuted,
                      overflow: 'hidden',
                    }}
                  >
                    <View
                      style={{
                        width: `${Math.min(pct, 100)}%`,
                        height: '100%',
                        borderRadius: 4,
                        backgroundColor: barColor,
                      }}
                    />
                  </View>
                </View>
              );
            })
          )}
        </Card>

        {/* Low Stock Details + 1-Click Raise PO */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <AlertTriangle size={16} color={colors.warning} />
              <Text style={{ fontSize: 14.5, fontWeight: '800', color: colors.text }}>{_t("Low Stock Reorder Watch")}</Text>
            </View>
            <Badge label={`${lowStockDetails.length}`} tone={lowStockDetails.length > 0 ? 'warning' : 'success'} />
          </View>
          {lowStockDetails.length === 0 ? (
            <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
              {_t("All catalog products are currently stocked above reorder points.")}
            </Text>
          ) : (
            lowStockDetails.map((prod, idx) => {
              const stock = Number(prod.total_stock || 0);
              const minLvl = Math.max(Number(prod.reorder_level || 0), 1);
              const fillPct = Math.min(Math.round((stock / minLvl) * 100), 100);
              const recQty = calcRecommendedQty(prod.reorder_level, prod.total_stock);
              const chosenSupplierId =
                selectedSuppliers[prod.id] || (suppliers[0] ? Number(suppliers[0].id) : 0);
              const chosenSupplier = suppliers.find((s) => Number(s.id) === Number(chosenSupplierId));

              return (
                <View
                  key={String(prod.id || idx)}
                  style={{
                    paddingTop: idx > 0 ? 10 : 0,
                    borderTopWidth: idx > 0 ? 1 : 0,
                    borderTopColor: colors.borderSubtle,
                    gap: 6,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.text }}>{prod.name}</Text>
                      <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                        {prod.sku} {_t("• Cost")} {formatMoneyExact(prod.cost_price, currency)}
                      </Text>
                    </View>
                    <Badge
                      label={`${stock} / ${prod.reorder_level} min`}
                      tone={stock === 0 ? 'danger' : 'warning'}
                    />
                  </View>

                  <View style={{ height: 5, borderRadius: 3, backgroundColor: colors.cardMuted, overflow: 'hidden' }}>
                    <View
                      style={{
                        width: `${fillPct}%`,
                        height: '100%',
                        backgroundColor: stock === 0 ? colors.danger : colors.warning,
                      }}
                    />
                  </View>

                  {isManager ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
                      <TouchableOpacity
                        onPress={() => setPickerProduct(prod)}
                        style={{
                          flex: 1,
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingHorizontal: 10,
                          height: 32,
                          borderRadius: 9,
                          backgroundColor: colors.cardMuted,
                          borderWidth: 1,
                          borderColor: colors.border,
                        }}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.text }} numberOfLines={1}>
                          {chosenSupplier ? chosenSupplier.name : 'Select supplier'}
                        </Text>
                        <ChevronRight size={13} color={colors.textMuted} />
                      </TouchableOpacity>
                      <Button
                        title={`Raise PO (${recQty})`}
                        loading={raisingPoId === prod.id}
                        style={{ height: 32, paddingHorizontal: 12 }}
                        onPress={() => handleOneClickPO(prod)}
                      />
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </Card>

        {/* Recent Stock Transactions */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Activity size={16} color={colors.info} />
              <Text style={{ fontSize: 14.5, fontWeight: '800', color: colors.text }}>{_t("Recent Stock Movements")}</Text>
            </View>
            {isManager ? (
              <TouchableOpacity onPress={() => router.push('/(app)/inventory/logs' as any)}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>{_t("All Logs →")}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          {recentLogs.length === 0 ? (
            <Text style={{ fontSize: 12.5, color: colors.textMuted }}>{_t("No recent stock movements logged.")}</Text>
          ) : (
            recentLogs.map((log, idx) => {
              const qty = Number(log.quantity_changed || 0);
              const isOut = log.type === 'OUT' || qty < 0;
              return (
                <View
                  key={String(log.id || idx)}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: idx > 0 ? 8 : 0,
                    borderTopWidth: idx > 0 ? 1 : 0,
                    borderTopColor: colors.borderSubtle,
                    gap: 8,
                  }}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                      {log.product_name || 'Product'} ({log.product_sku || '—'})
                    </Text>
                    <Text style={{ fontSize: 11.5, color: colors.textMuted }} numberOfLines={1}>
                      {log.warehouse_name || 'Warehouse'}
                      {log.remarks ? ` • ${log.remarks}` : ''}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 3 }}>
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: '800',
                        color: isOut ? colors.danger : colors.success,
                      }}
                    >
                      {qty > 0 && !isOut ? `+${qty}` : `${qty}`}
                    </Text>
                    <Badge label={log.type || 'LOG'} tone={getInventoryStatusTone(log.type)} />
                  </View>
                </View>
              );
            })
          )}
        </Card>
      </ScrollView>

      {/* Supplier Selector Modal for 1-Click PO */}
      <KeyboardModal
        visible={!!pickerProduct}
        align="center"
        onRequestClose={() => setPickerProduct(null)}
      >
        <Card style={{ maxHeight: '75%', gap: 10 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
            {_t("Select Supplier for")} {pickerProduct?.name}
          </Text>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
            {suppliers.length === 0 ? (
              <Text style={{ fontSize: 12.5, color: colors.textMuted }}>{_t("No suppliers available yet.")}</Text>
            ) : (
              suppliers.map((s) => {
                const isSelected =
                  Number(selectedSuppliers[pickerProduct?.id] || suppliers[0]?.id) === Number(s.id);
                return (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => {
                      if (pickerProduct) {
                        setSelectedSuppliers((prev) => ({
                          ...prev,
                          [pickerProduct.id]: Number(s.id),
                        }));
                      }
                      setPickerProduct(null);
                    }}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: isSelected ? colors.accent : colors.border,
                      backgroundColor: isSelected ? colors.accentBg : colors.cardMuted,
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <View>
                      <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.text }}>{s.name}</Text>
                      {s.contact_name ? (
                        <Text style={{ fontSize: 11.5, color: colors.textMuted }}>{s.contact_name}</Text>
                      ) : null}
                    </View>
                    {isSelected ? <Badge label={_t("Selected")} tone="accent" /> : null}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
          <Button title={_t("Close")} variant="outline" onPress={() => setPickerProduct(null)} />
        </Card>
      </KeyboardModal>

      {isManager ? (
        <PurchaseOrderFormModal
          visible={poFormOpen}
          suppliers={suppliers}
          products={products}
          currency={currency}
          onClose={() => setPoFormOpen(false)}
          onSaved={loadDashboard}
        />
      ) : null}
    </View>
  );
}
