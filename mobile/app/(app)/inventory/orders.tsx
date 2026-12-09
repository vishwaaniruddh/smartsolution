import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {
  ShoppingBag,
  Plus,
  Send,
  PackageCheck,
  XCircle,
  AlertTriangle,
  Wallet,
  Truck,
  CheckCircle2,
  ShieldAlert,
  RefreshCw,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import {
  Card,
  Badge,
  Button,
  FieldInput,
  KpiCard,
  KeyboardModal,
} from '../../../src/components/ui/Primitives';
import {
  PO_STATUSES,
  formatMoney,
  formatMoneyExact,
  getLocalDateString,
  getInventoryStatusTone,
  isInventoryManager,
} from '../../../src/constants/inventory';
import {
  PurchaseOrderFormModal,
  PurchaseOrderReceiveModal,
  PurchaseOrderDetailModal,
} from '../../../src/components/inventory/OrderModals';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function InventoryOrdersScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';
  const isManager = isInventoryManager(user?.role);

  const [orders, setOrders] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [detailOrder, setDetailOrder] = useState<any | null>(null);
  const [receiveOrder, setReceiveOrder] = useState<any | null>(null);
  const [reorderTarget, setReorderTarget] = useState<any | null>(null);
  const [raisingSuggestionId, setRaisingSuggestionId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [oRes, rRes, sRes, pRes, wRes] = await Promise.all([
        apiFetch('/inventory/orders'),
        apiFetch('/inventory/orders?reorder_suggestions=true'),
        apiFetch('/inventory/suppliers'),
        apiFetch('/inventory/products'),
        apiFetch('/inventory/warehouses'),
      ]);
      if (oRes.success && Array.isArray(oRes.data)) setOrders(oRes.data);
      if (rRes.success && Array.isArray(rRes.data)) setSuggestions(rRes.data);
      if (sRes.success && Array.isArray(sRes.data)) setSuppliers(sRes.data);
      if (pRes.success && Array.isArray(pRes.data)) setProducts(pRes.data);
      if (wRes.success && Array.isArray(wRes.data)) setWarehouses(wRes.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isManager) loadData();
  }, [isManager, loadData]);

  const stats = useMemo(() => {
    const totalSpend = orders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
    const sentCount = orders.filter((o) => o.status === 'Sent').length;
    const receivedCount = orders.filter((o) => o.status === 'Received').length;
    return { totalSpend, sentCount, receivedCount };
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (!q) return true;
      return `#po-00${o.id} ${o.supplier_name || ''} ${o.status || ''} ${o.order_date || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [orders, search, statusFilter]);

  if (!isManager) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 20 }}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
          <ShieldAlert size={36} color={colors.warning} />
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Restricted Access")}</Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>
            {_t("Purchase Orders and Vendor Procurement require Inventory Manager or Admin privileges.")}
          </Text>
          <Button title={_t("Back to Inventory")} onPress={() => router.replace('/(app)/inventory' as any)} />
        </Card>
      </View>
    );
  }

  const handleDispatchPO = async (po: any) => {
    try {
      const res = await apiFetch('/inventory/orders', {
        method: 'PUT',
        body: JSON.stringify({ id: po.id, status: 'Sent' }),
      });
      if (res.success) {
        notify(_t("PO Dispatched"), `#PO-00${po.id} sent. DHL Express tracking record initialized.`);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Could not dispatch Purchase Order.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    }
  };

  const handleCancelPO = async (po: any) => {
    const ok = await confirmAction(_t("Cancel Purchase Order"), `Cancel #PO-00${po.id} (${po.supplier_name})?`);
    if (!ok) return;
    try {
      const res = await apiFetch('/inventory/orders', {
        method: 'PUT',
        body: JSON.stringify({ id: po.id, status: 'Cancelled' }),
      });
      if (res.success) {
        notify(_t("Cancelled"), `#PO-00${po.id} marked Cancelled.`);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Failed to cancel.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    }
  };

  const createDraftFromSuggestion = async (sugg: any, supplierId: number) => {
    setRaisingSuggestionId(sugg.product_id);
    try {
      const res = await apiFetch('/inventory/orders', {
        method: 'POST',
        body: JSON.stringify({
          supplier_id: supplierId,
          order_date: getLocalDateString(),
          status: 'Draft',
          items: [
            {
              product_id: Number(sugg.product_id),
              quantity: Number(sugg.recommended_quantity || 10),
              unit_cost: Number(sugg.cost_price || 0),
            },
          ],
        }),
      });
      if (res.success) {
        notify(_t("Reorder PO Created"), `#PO-00${res.id} drafted for ${sugg.product_name}.`);
        setReorderTarget(null);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Failed to draft PO.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    } finally {
      setRaisingSuggestionId(null);
    }
  };

  const handleGenerateSuggestionPO = (sugg: any) => {
    if (suppliers.length === 0) {
      notify(_t("No Supplier"), _t("Register at least one Supplier first."));
      return;
    }
    if (suppliers.length === 1) {
      createDraftFromSuggestion(sugg, Number(suppliers[0].id));
      return;
    }
    setReorderTarget(sugg);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {/* Header */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("Purchase Orders")}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {_t("Vendor procurement, auto-reorder & inbound stock")}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Button
                  title={_t("Sync")}
                  variant="outline"
                  style={{ height: 34, paddingHorizontal: 10 }}
                  icon={<RefreshCw size={13} color={colors.text} />}
                  onPress={loadData}
                />
                <Button
                  title={_t("New PO")}
                  style={{ height: 34, paddingHorizontal: 12 }}
                  icon={<Plus size={14} color={colors.primaryText} />}
                  onPress={() => setFormOpen(true)}
                />
              </View>
            </View>

            {/* KPIs */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("Total Spend")}
                value={formatMoney(stats.totalSpend, currency)}
                tone="accent"
                icon={<Wallet size={15} color={colors.accent} />}
              />
              <KpiCard
                label={_t("Total Orders")}
                value={orders.length}
                badge={_t("Live")}
                tone="info"
                icon={<ShoppingBag size={15} color={colors.info} />}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("In Transit")}
                value={stats.sentCount}
                tone="warning"
                icon={<Truck size={15} color={colors.warning} />}
              />
              <KpiCard
                label={_t("Received")}
                value={stats.receivedCount}
                tone="success"
                icon={<CheckCircle2 size={15} color={colors.success} />}
              />
            </View>

            {/* Auto-Reorder Suggestions */}
            {suggestions.length > 0 ? (
              <Card
                style={{
                  backgroundColor: colors.warningBg,
                  borderColor: colors.warningBorder,
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <AlertTriangle size={15} color={colors.warning} />
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.text }}>
                      {_t("Auto-Reorder Suggestions")}
                    </Text>
                  </View>
                  <Badge label={`${suggestions.length} low`} tone="warning" />
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {suggestions.map((s) => (
                    <Card
                      key={String(s.product_id)}
                      style={{ width: 225, padding: 10, gap: 6, backgroundColor: colors.card }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                        {s.product_name}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {s.product_sku} {_t("• Stock")} {s.total_stock}/{s.reorder_level}
                      </Text>
                      <Button
                        title={`Draft PO (${s.recommended_quantity} units)`}
                        loading={raisingSuggestionId === s.product_id}
                        style={{ height: 30 }}
                        onPress={() => handleGenerateSuggestionPO(s)}
                      />
                    </Card>
                  ))}
                </ScrollView>
              </Card>
            ) : null}

            {/* Search & Status Pills */}
            <FieldInput
              placeholder={_t("Search #PO number, supplier or date...")}
              value={search}
              onChangeText={setSearch}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {PO_STATUSES.map((st) => (
                <Button
                  key={st}
                  title={st}
                  variant={statusFilter === st ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 12 }}
                  onPress={() => setStatusFilter(st)}
                />
              ))}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', paddingVertical: 28, gap: 8 }}>
            <ShoppingBag size={28} color={colors.textMuted} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("No purchase orders found")}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {_t("Create a new Purchase Order or adjust filters.")}
            </Text>
          </Card>
        }
        renderItem={({ item }) => (
          <TouchableOpacity activeOpacity={0.85} onPress={() => setDetailOrder(item)}>
            <Card style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={{ fontSize: 14.5, fontWeight: '800', color: colors.text }}>
                      #PO-00{item.id}
                    </Text>
                    <Badge label={item.status} tone={getInventoryStatusTone(item.status)} />
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                    {item.supplier_name || 'Vendor'}
                  </Text>
                  <Text style={{ fontSize: 11.5, color: colors.textMuted }}>{_t("Order Date:")} {item.order_date}</Text>
                </View>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                  {formatMoneyExact(item.total_amount, currency)}
                </Text>
              </View>

              {item.status !== 'Received' && item.status !== 'Cancelled' ? (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {item.status === 'Draft' ? (
                    <Button
                      title={_t("Send & Dispatch")}
                      style={{ flex: 1, height: 34 }}
                      icon={<Send size={13} color={colors.primaryText} />}
                      onPress={() => handleDispatchPO(item)}
                    />
                  ) : null}
                  {item.status === 'Sent' || item.status === 'Draft' ? (
                    <Button
                      title={_t("Receive Stock")}
                      variant={item.status === 'Sent' ? 'primary' : 'outline'}
                      style={{ flex: 1, height: 34 }}
                      icon={
                        <PackageCheck
                          size={13}
                          color={item.status === 'Sent' ? colors.primaryText : colors.text}
                        />
                      }
                      onPress={() => setReceiveOrder(item)}
                    />
                  ) : null}
                  <Button
                    title={_t("Cancel")}
                    variant="danger"
                    style={{ height: 34, paddingHorizontal: 10 }}
                    icon={<XCircle size={13} color={colors.danger} />}
                    onPress={() => handleCancelPO(item)}
                  />
                </View>
              ) : null}
            </Card>
          </TouchableOpacity>
        )}
      />

      {/* Supplier Picker for Auto-Reorder Suggestion */}
      <KeyboardModal
        visible={!!reorderTarget}
        align="center"
        onRequestClose={() => setReorderTarget(null)}
      >
        <Card style={{ maxHeight: '75%', gap: 10 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
            {_t("Select Supplier for")} {reorderTarget?.product_name}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textMuted }}>
            {_t("Drafting PO for")} {reorderTarget?.recommended_quantity} {_t("recommended units.")}
          </Text>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
            {suppliers.map((s) => (
              <TouchableOpacity
                key={s.id}
                disabled={raisingSuggestionId === reorderTarget?.product_id}
                onPress={() => createDraftFromSuggestion(reorderTarget, Number(s.id))}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.cardMuted,
                }}
              >
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.text }}>{s.name}</Text>
                {s.email ? <Text style={{ fontSize: 11.5, color: colors.textMuted }}>{s.email}</Text> : null}
              </TouchableOpacity>
            ))}
          </ScrollView>
          <Button title={_t("Cancel")} variant="outline" onPress={() => setReorderTarget(null)} />
        </Card>
      </KeyboardModal>

      <PurchaseOrderFormModal
        visible={formOpen}
        suppliers={suppliers}
        products={products}
        currency={currency}
        onClose={() => setFormOpen(false)}
        onSaved={loadData}
      />

      <PurchaseOrderReceiveModal
        visible={!!receiveOrder}
        order={receiveOrder}
        warehouses={warehouses}
        onClose={() => setReceiveOrder(null)}
        onReceived={loadData}
      />

      <PurchaseOrderDetailModal
        visible={!!detailOrder}
        order={detailOrder}
        currency={currency}
        onClose={() => setDetailOrder(null)}
        onDispatch={handleDispatchPO}
        onOpenReceive={(po) => {
          setDetailOrder(null);
          setReceiveOrder(po);
        }}
        onStatusUpdated={loadData}
      />
    </View>
  );
}
