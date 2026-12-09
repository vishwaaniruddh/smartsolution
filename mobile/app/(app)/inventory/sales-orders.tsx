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
  ShoppingCart,
  Plus,
  CheckCircle2,
  Truck,
  Trash2,
  Wallet,
  Clock,
  RefreshCw,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import {
  Card,
  Badge,
  Button,
  FieldInput,
  KpiCard,
} from '../../../src/components/ui/Primitives';
import {
  SO_STATUSES,
  formatMoney,
  formatMoneyExact,
  getInventoryStatusTone,
} from '../../../src/constants/inventory';
import {
  SalesOrderFormModal,
  SalesOrderDispatchModal,
  SalesOrderDetailModal,
} from '../../../src/components/inventory/OrderModals';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function InventorySalesOrdersScreen() {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';

  const [orders, setOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [detailOrder, setDetailOrder] = useState<any | null>(null);
  const [dispatchOrder, setDispatchOrder] = useState<any | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [soRes, pRes, wRes] = await Promise.all([
        apiFetch('/inventory/sales-orders'),
        apiFetch('/inventory/products'),
        apiFetch('/inventory/warehouses'),
      ]);
      if (soRes.success && Array.isArray(soRes.data)) setOrders(soRes.data);
      if (pRes.success && Array.isArray(pRes.data)) setProducts(pRes.data);
      if (wRes.success && Array.isArray(wRes.data)) setWarehouses(wRes.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const totalSales = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
    const approved = orders.filter((o) => o.status === 'Approved').length;
    const shipped = orders.filter((o) => o.status === 'Shipped').length;
    return { totalSales, approved, shipped };
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (!q) return true;
      return `#so-00${o.id} ${o.customer_name || ''} ${o.status || ''} ${o.order_date || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [orders, search, statusFilter]);

  const handleApprove = async (so: any) => {
    try {
      const res = await apiFetch('/inventory/sales-orders', {
        method: 'PUT',
        body: JSON.stringify({ id: so.id, status: 'Approved' }),
      });
      if (res.success) {
        notify(_t("Approved"), `#SO-00${so.id} approved and queued for fulfillment.`);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Could not approve Sales Order.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    }
  };

  const handleDelete = async (so: any) => {
    const ok = await confirmAction(_t("Delete Sales Order"), `Delete #SO-00${so.id} for ${so.customer_name}?`);
    if (!ok) return;
    try {
      const res = await apiFetch(`/inventory/sales-orders?id=${so.id}`, {
        method: 'DELETE',
      });
      if (res.success) {
        notify(_t("Deleted"), `#SO-00${so.id} removed.`);
        loadData();
      } else {
        notify(_t("Blocked"), res.error || 'Could not delete Sales Order.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    }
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
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("Sales Orders")}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {_t("Outbound customer orders & FedEx dispatch")}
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
                  title={_t("New SO")}
                  style={{ height: 34, paddingHorizontal: 12 }}
                  icon={<Plus size={14} color={colors.primaryText} />}
                  onPress={() => setFormOpen(true)}
                />
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("Order Volume")}
                value={formatMoney(stats.totalSales, currency)}
                tone="success"
                icon={<Wallet size={15} color={colors.success} />}
              />
              <KpiCard
                label={_t("Total Orders")}
                value={orders.length}
                tone="accent"
                icon={<ShoppingCart size={15} color={colors.accent} />}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("Ready to Ship")}
                value={stats.approved}
                tone="info"
                icon={<Clock size={15} color={colors.info} />}
              />
              <KpiCard
                label={_t("Shipped")}
                value={stats.shipped}
                tone="purple"
                icon={<Truck size={15} color={colors.purple} />}
              />
            </View>

            <FieldInput
              placeholder={_t("Search #SO number, customer or date...")}
              value={search}
              onChangeText={setSearch}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {SO_STATUSES.map((st) => (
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
            <ShoppingCart size={28} color={colors.textMuted} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("No sales orders found")}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {_t("Create a customer order using New SO above.")}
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
                      #SO-00{item.id}
                    </Text>
                    <Badge label={item.status} tone={getInventoryStatusTone(item.status)} />
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                    {item.customer_name}
                  </Text>
                  <Text style={{ fontSize: 11.5, color: colors.textMuted }}>{_t("Order Date:")} {item.order_date}</Text>
                </View>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                  {formatMoneyExact(item.total_amount, currency)}
                </Text>
              </View>

              {item.status !== 'Shipped' ? (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {item.status === 'Draft' ? (
                    <Button
                      title={_t("Approve")}
                      variant="outline"
                      style={{ flex: 1, height: 34 }}
                      icon={<CheckCircle2 size={13} color={colors.text} />}
                      onPress={() => handleApprove(item)}
                    />
                  ) : null}
                  {item.status === 'Draft' || item.status === 'Approved' ? (
                    <Button
                      title={_t("Dispatch Stock")}
                      style={{ flex: 1, height: 34 }}
                      icon={<Truck size={13} color={colors.primaryText} />}
                      onPress={() => setDispatchOrder(item)}
                    />
                  ) : null}
                  <Button
                    title=""
                    variant="danger"
                    style={{ width: 38, height: 34, paddingHorizontal: 0 }}
                    icon={<Trash2 size={14} color={colors.danger} />}
                    onPress={() => handleDelete(item)}
                  />
                </View>
              ) : null}
            </Card>
          </TouchableOpacity>
        )}
      />

      <SalesOrderFormModal
        visible={formOpen}
        products={products}
        currency={currency}
        onClose={() => setFormOpen(false)}
        onSaved={loadData}
      />

      <SalesOrderDispatchModal
        visible={!!dispatchOrder}
        order={dispatchOrder}
        warehouses={warehouses}
        onClose={() => setDispatchOrder(null)}
        onShipped={loadData}
      />

      <SalesOrderDetailModal
        visible={!!detailOrder}
        order={detailOrder}
        currency={currency}
        onClose={() => setDetailOrder(null)}
        onApprove={handleApprove}
        onOpenDispatch={(so) => {
          setDetailOrder(null);
          setDispatchOrder(so);
        }}
        onDelete={handleDelete}
      />
    </View>
  );
}
