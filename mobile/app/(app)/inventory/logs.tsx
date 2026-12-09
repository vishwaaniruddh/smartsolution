import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  History,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Download,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard } from '../../../src/components/ui/Primitives';
import {
  LOG_TYPES,
  getInventoryStatusTone,
  isInventoryManager,
} from '../../../src/constants/inventory';
import { exportCsvContent } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function InventoryLogsScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isAdmin = isInventoryManager(user?.role);

  const [logs, setLogs] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [warehouseFilter, setWarehouseFilter] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const whParam = warehouseFilter !== 'All' ? `&warehouse_id=${warehouseFilter}` : '';
      const [lRes, wRes] = await Promise.all([
        apiFetch(`/inventory/stock?logs=true${whParam}`).catch(() => ({ success: false })),
        apiFetch('/inventory/warehouses').catch(() => ({ success: false })),
      ]);
      if (lRes?.success && Array.isArray(lRes.data)) setLogs(lRes.data);
      if (wRes?.success && Array.isArray(wRes.data)) setWarehouses(wRes.data);
    } finally {
      setLoading(false);
    }
  }, [warehouseFilter]);

  useEffect(() => {
    if (isAdmin) loadLogs();
  }, [isAdmin, loadLogs]);

  const stats = useMemo(() => {
    const inCount = logs.filter((l) => l.type === 'IN').length;
    const outCount = logs.filter((l) => l.type === 'OUT').length;
    const adjCount = logs.filter((l) => ['TRANSFER', 'ADJUSTMENT'].includes(l.type)).length;
    return { inCount, outCount, adjCount };
  }, [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (typeFilter !== 'All' && l.type !== typeFilter) return false;
      if (!q) return true;
      return `${l.product_name || ''} ${l.product_sku || ''} ${l.warehouse_name || ''} ${l.remarks || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [logs, typeFilter, search]);

  const handleExport = async () => {
    const rows = [
      ['Timestamp', 'Type', 'Product', 'SKU', 'Warehouse', 'Qty Change', 'Remarks'],
      ...filtered.map((l) => [
        l.created_at || '',
        l.type || '',
        l.product_name || '',
        l.product_sku || '',
        l.warehouse_name || '',
        String(l.quantity_changed ?? 0),
        l.remarks || '',
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    await exportCsvContent('inventory-stock-logs.csv', csv);
  };

  if (!isAdmin) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 20 }}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
          <ShieldAlert size={36} color={colors.warning} />
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Restricted Access")}</Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>
            {_t("Stock Movement Audit Logs are restricted to Admins & Managers.")}
          </Text>
          <Button title={_t("Go to Inventory Dashboard")} onPress={() => router.replace('/(app)/inventory' as any)} />
        </Card>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={filtered}
        keyExtractor={(item, idx) => String(item.id || idx)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadLogs} />}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <KpiCard
                label={_t("Total Logs")}
                value={logs.length}
                tone="accent"
                icon={<History size={14} color={colors.accent} />}
              />
              <KpiCard
                label={_t("Stock IN")}
                value={stats.inCount}
                tone="success"
                icon={<ArrowDownLeft size={14} color={colors.success} />}
              />
              <KpiCard
                label={_t("Stock OUT")}
                value={stats.outCount}
                tone="danger"
                icon={<ArrowUpRight size={14} color={colors.danger} />}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <FieldInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder={_t("Search SKU, product, remarks...")}
                />
              </View>
              <Button
                title={_t("CSV")}
                variant="outline"
                style={{ height: 44, paddingHorizontal: 12 }}
                icon={<Download size={14} color={colors.text} />}
                onPress={handleExport}
              />
              <Button
                title=""
                variant="outline"
                style={{ height: 44, width: 44, paddingHorizontal: 0 }}
                icon={<RefreshCw size={15} color={colors.text} />}
                onPress={loadLogs}
              />
            </View>

            {/* Transaction Type Chips */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {LOG_TYPES.map((t) => (
                <Button
                  key={t}
                  title={t}
                  variant={typeFilter === t ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 12 }}
                  onPress={() => setTypeFilter(t)}
                />
              ))}
            </ScrollView>

            {/* Warehouse Filter Chips */}
            {warehouses.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                <Button
                  title={_t("All Warehouses")}
                  variant={warehouseFilter === 'All' ? 'primary' : 'outline'}
                  style={{ height: 30, paddingHorizontal: 10 }}
                  onPress={() => setWarehouseFilter('All')}
                />
                {warehouses.map((w) => (
                  <Button
                    key={w.id}
                    title={w.name}
                    variant={warehouseFilter === String(w.id) ? 'primary' : 'outline'}
                    style={{ height: 30, paddingHorizontal: 10 }}
                    onPress={() => setWarehouseFilter(String(w.id))}
                  />
                ))}
              </ScrollView>
            ) : null}

            <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>
              {filtered.length} {_t("audit events (")}{stats.adjCount} {_t("adjustments/transfers)")}
            </Text>
          </View>
        }
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', paddingVertical: 30 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? _t("Loading movement ledger...") : _t("No stock transactions found.")}
            </Text>
          </Card>
        }
        renderItem={({ item }) => {
          const qty = Number(item.quantity_changed || 0);
          const sign = qty > 0 ? `+${qty}` : String(qty);
          return (
            <Card style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                    {item.product_name || 'Product'}
                  </Text>
                  <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                    {_t("SKU:")} {item.product_sku || '—'} • {item.warehouse_name || 'N/A'}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: '800',
                      color: qty > 0 ? colors.success : qty < 0 ? colors.danger : colors.text,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {sign}
                  </Text>
                  <Badge label={item.type || 'LOG'} tone={getInventoryStatusTone(item.type)} />
                </View>
              </View>
              {item.remarks ? (
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{item.remarks}</Text>
              ) : null}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 11, color: colors.textSubtle }}>{item.created_at}</Text>
                {item.type === 'TRANSFER' ? <ArrowLeftRight size={13} color={colors.info} /> : null}
              </View>
            </Card>
          );
        }}
      />
    </View>
  );
}
