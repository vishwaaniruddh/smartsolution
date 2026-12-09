import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Warehouse as WarehouseIcon,
  Plus,
  Edit3,
  Trash2,
  SlidersHorizontal,
  ArrowLeftRight,
  PackagePlus,
  RefreshCw,
  ShieldAlert,
  MapPin,
  Boxes,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard } from '../../../src/components/ui/Primitives';
import { getInventoryStatusTone, isInventoryManager } from '../../../src/constants/inventory';
import {
  WarehouseFormModal,
  StockAdjustModal,
  StockTransferModal,
} from '../../../src/components/inventory/WarehouseModals';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function InventoryWarehousesScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isAdmin = isInventoryManager(user?.role);

  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [warehouseStock, setWarehouseStock] = useState<any[]>([]);
  const [searchStock, setSearchStock] = useState('');
  const [loading, setLoading] = useState(true);
  const [stockLoading, setStockLoading] = useState(false);

  const [whModalOpen, setWhModalOpen] = useState(false);
  const [editingWh, setEditingWh] = useState<any>(null);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<any>(null);
  const [transferTarget, setTransferTarget] = useState<any>(null);

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [wRes, pRes] = await Promise.all([
        apiFetch('/inventory/warehouses').catch(() => ({ success: false })),
        apiFetch('/inventory/products').catch(() => ({ success: false })),
      ]);
      if (wRes?.success && Array.isArray(wRes.data)) {
        setWarehouses(wRes.data);
        setActiveId((prev) => {
          if (prev && wRes.data.some((w: any) => w.id === prev)) return prev;
          return wRes.data[0]?.id ?? null;
        });
      }
      if (pRes?.success && Array.isArray(pRes.data)) {
        setProducts(pRes.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadWarehouseStock = useCallback(async (wId: number | null) => {
    if (!wId) {
      setWarehouseStock([]);
      return;
    }
    setStockLoading(true);
    try {
      const res = await apiFetch(`/inventory/stock?warehouse_id=${wId}`);
      if (res.success && Array.isArray(res.data)) setWarehouseStock(res.data);
      else setWarehouseStock([]);
    } catch {
      setWarehouseStock([]);
    } finally {
      setStockLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) loadBase();
  }, [isAdmin, loadBase]);

  useEffect(() => {
    if (isAdmin && activeId) loadWarehouseStock(activeId);
  }, [isAdmin, activeId, loadWarehouseStock]);

  const activeWarehouse = useMemo(
    () => warehouses.find((w) => w.id === activeId) || null,
    [warehouses, activeId]
  );

  const metrics = useMemo(() => {
    const activeHubs = warehouses.filter((w) => w.status === 'Active').length;
    const totalUnits = warehouses.reduce((s, w) => s + Number(w.total_items || 0), 0);
    return { activeHubs, totalUnits };
  }, [warehouses]);

  const filteredStock = useMemo(() => {
    const q = searchStock.trim().toLowerCase();
    if (!q) return warehouseStock;
    return warehouseStock.filter((r) =>
      `${r.product_name || ''} ${r.product_sku || ''} ${r.product_category || ''}`.toLowerCase().includes(q)
    );
  }, [warehouseStock, searchStock]);

  const handleDeleteWarehouse = async (w: any) => {
    const ok = await confirmAction(
      _t("Delete Warehouse"),
      `Delete "${w.name}"? Warehouses containing active stock cannot be deleted.`,
      'Delete',
      true
    );
    if (!ok) return;
    try {
      const res = await apiFetch(`/inventory/warehouses?id=${w.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), res.message || 'Warehouse deleted.');
        loadBase();
      } else {
        notify(_t("Blocked"), res.error || 'Delete failed.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Delete request failed.');
    }
  };

  const refreshAll = () => {
    loadBase();
    if (activeId) loadWarehouseStock(activeId);
  };

  if (!isAdmin) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 20 }}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
          <ShieldAlert size={36} color={colors.warning} />
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Restricted Access")}</Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>
            {_t("Warehouse management and stock adjustments are restricted to Admins & Managers.")}
          </Text>
          <Button title={_t("Go to Inventory Dashboard")} onPress={() => router.replace('/(app)/inventory' as any)} />
        </Card>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={loading || stockLoading} onRefresh={refreshAll} />}
      >
        {/* 3 KPIs */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <KpiCard
            label={_t("Warehouses")}
            value={warehouses.length}
            tone="accent"
            icon={<WarehouseIcon size={14} color={colors.accent} />}
          />
          <KpiCard
            label={_t("Active Hubs")}
            value={metrics.activeHubs}
            tone="success"
            icon={<MapPin size={14} color={colors.success} />}
          />
          <KpiCard
            label={_t("Total Stock")}
            value={metrics.totalUnits}
            tone="info"
            icon={<Boxes size={14} color={colors.info} />}
          />
        </View>

        {/* Actions Toolbar */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{_t("Storage Hubs")}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              title={_t("Sync")}
              variant="outline"
              style={{ height: 36, paddingHorizontal: 12 }}
              icon={<RefreshCw size={14} color={colors.text} />}
              onPress={refreshAll}
            />
            <Button
              title={_t("Add Hub")}
              style={{ height: 36, paddingHorizontal: 12 }}
              icon={<Plus size={14} color={colors.primaryText} />}
              onPress={() => {
                setEditingWh(null);
                setWhModalOpen(true);
              }}
            />
          </View>
        </View>

        {/* Horizontal Warehouse Selector Cards */}
        {warehouses.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>{_t("No warehouses created yet.")}</Text>
          </Card>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {warehouses.map((w) => {
              const selected = w.id === activeId;
              return (
                <TouchableOpacity key={w.id} activeOpacity={0.8} onPress={() => setActiveId(w.id)}>
                  <Card
                    style={{
                      width: 240,
                      gap: 8,
                      borderColor: selected ? colors.accent : colors.border,
                      borderWidth: selected ? 1.8 : 1,
                    }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 14.5, fontWeight: '800', color: colors.text, flex: 1 }} numberOfLines={1}>
                        {w.name}
                      </Text>
                      <Badge label={w.status || 'Active'} tone={getInventoryStatusTone(w.status)} />
                    </View>
                    <Text style={{ fontSize: 12, color: colors.textMuted }} numberOfLines={1}>
                      {w.location || 'No location set'}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>
                      {w.total_items || 0} {_t("units •")} {w.unique_products || 0} {_t("SKUs")}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
                      <Button
                        title={_t("Edit")}
                        variant="outline"
                        style={{ flex: 1, height: 30, paddingHorizontal: 8 }}
                        icon={<Edit3 size={12} color={colors.text} />}
                        onPress={() => {
                          setEditingWh(w);
                          setWhModalOpen(true);
                        }}
                      />
                      <Button
                        title={_t("Del")}
                        variant="danger"
                        style={{ height: 30, paddingHorizontal: 10 }}
                        icon={<Trash2 size={12} color="#ffffff" />}
                        onPress={() => handleDeleteWarehouse(w)}
                      />
                    </View>
                  </Card>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Active Warehouse Stock Ledger */}
        {activeWarehouse ? (
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                  {activeWarehouse.name} {_t("Stock")}
                </Text>
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                  {filteredStock.length} {_t("tracked SKUs in this hub")}
                </Text>
              </View>
              <Button
                title={_t("Map SKU")}
                style={{ height: 34, paddingHorizontal: 12 }}
                icon={<PackagePlus size={14} color={colors.primaryText} />}
                onPress={() => {
                  setAdjustTarget(null);
                  setAdjustOpen(true);
                }}
              />
            </View>

            <FieldInput
              value={searchStock}
              onChangeText={setSearchStock}
              placeholder={_t("Filter SKUs in this warehouse...")}
            />

            {filteredStock.length === 0 ? (
              <Text style={{ fontSize: 12.5, color: colors.textMuted, textAlign: 'center', paddingVertical: 18 }}>
                {stockLoading ? 'Loading stock rows...' : 'No SKU inventory assigned to this warehouse yet.'}
              </Text>
            ) : (
              filteredStock.map((row) => {
                const qty = Number(row.quantity || 0);
                const limit = Number(row.reorder_level || 10);
                const isLow = qty <= limit;
                return (
                  <View
                    key={String(row.product_id)}
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      backgroundColor: colors.cardMuted,
                      borderWidth: 1,
                      borderColor: colors.border,
                      gap: 8,
                    }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.text }}>{row.product_name}</Text>
                        <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                          {row.product_sku} • {row.product_category || 'General'}
                        </Text>
                      </View>
                      <Badge label={`${qty} units`} tone={qty <= 0 ? 'danger' : isLow ? 'warning' : 'success'} />
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Button
                        title={_t("Adjust (+/-)")}
                        variant="outline"
                        style={{ flex: 1, height: 32, paddingHorizontal: 8 }}
                        icon={<SlidersHorizontal size={13} color={colors.accent} />}
                        onPress={() => {
                          setAdjustTarget(row);
                          setAdjustOpen(true);
                        }}
                      />
                      <Button
                        title={_t("Transfer")}
                        variant="outline"
                        style={{ flex: 1, height: 32, paddingHorizontal: 8 }}
                        disabled={qty <= 0}
                        icon={<ArrowLeftRight size={13} color={colors.info} />}
                        onPress={() => setTransferTarget(row)}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </Card>
        ) : null}
      </ScrollView>

      <WarehouseFormModal
        visible={whModalOpen}
        warehouse={editingWh}
        onClose={() => setWhModalOpen(false)}
        onSaved={loadBase}
      />

      <StockAdjustModal
        visible={adjustOpen}
        warehouse={activeWarehouse}
        products={products}
        stockRow={adjustTarget}
        onClose={() => setAdjustOpen(false)}
        onSaved={refreshAll}
      />

      <StockTransferModal
        visible={Boolean(transferTarget)}
        sourceWarehouse={activeWarehouse}
        warehouses={warehouses}
        stockRow={transferTarget}
        onClose={() => setTransferTarget(null)}
        onSaved={refreshAll}
      />
    </View>
  );
}
