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
  Package,
  Plus,
  ScanBarcode,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Trash2,
  RefreshCw,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard } from '../../../src/components/ui/Primitives';
import {
  PRODUCT_CATEGORIES,
  formatMoneyExact,
  isInventoryManager,
} from '../../../src/constants/inventory';
import {
  ProductFormModal,
  ProductScannerModal,
  ProductDetailModal,
} from '../../../src/components/inventory/ProductModals';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function InventoryProductsScreen() {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';
  const canManage = isInventoryManager(user?.role) || user?.role === 'Sales Associate';

  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<any>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [detailProd, setDetailProd] = useState<any>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/inventory/products');
      if (res.success && Array.isArray(res.data)) setProducts(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const stats = useMemo(() => {
    const totalUnits = products.reduce((s, p) => s + Number(p.total_stock || 0), 0);
    const lowStock = products.filter((p) => Number(p.total_stock || 0) <= Number(p.reorder_level || 0)).length;
    return { totalUnits, lowStock };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'All' && (p.category || 'General') !== catFilter) return false;
      if (!q) return true;
      return `${p.name || ''} ${p.sku || ''} ${p.barcode || ''} ${p.rfid_tag || ''} ${p.category || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [products, search, catFilter]);

  const handleDelete = async (p: any) => {
    const ok = await confirmAction(
      _t("Delete Product"),
      `Delete "${p.name}" (${p.sku})? Products with active stock cannot be deleted.`,
      'Delete',
      true
    );
    if (!ok) return;
    try {
      const res = await apiFetch(`/inventory/products?id=${p.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), res.message || 'Product deleted.');
        loadProducts();
      } else {
        notify(_t("Cannot Delete"), res.error || 'Delete failed.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Delete request failed.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadProducts} />}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            {/* 3 KPIs */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <KpiCard
                label={_t("Catalog SKUs")}
                value={products.length}
                tone="accent"
                icon={<Package size={14} color={colors.accent} />}
              />
              <KpiCard
                label={_t("Total Units")}
                value={stats.totalUnits}
                tone="success"
                icon={<CheckCircle2 size={14} color={colors.success} />}
              />
              <KpiCard
                label={_t("Low Stock")}
                value={stats.lowStock}
                tone={stats.lowStock > 0 ? 'warning' : 'success'}
                icon={<AlertTriangle size={14} color={stats.lowStock > 0 ? colors.warning : colors.success} />}
              />
            </View>

            {/* Toolbar */}
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <FieldInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder={_t("Search SKU, name, barcode, RFID...")}
                />
              </View>
              <Button
                title={_t("Scan")}
                variant="outline"
                style={{ height: 44, paddingHorizontal: 12 }}
                icon={<ScanBarcode size={16} color={colors.accent} />}
                onPress={() => setScannerOpen(true)}
              />
              {canManage ? (
                <Button
                  title={_t("Add")}
                  style={{ height: 44, paddingHorizontal: 12 }}
                  icon={<Plus size={16} color={colors.primaryText} />}
                  onPress={() => {
                    setEditingProd(null);
                    setFormOpen(true);
                  }}
                />
              ) : null}
            </View>

            {/* Category Chips */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, flexGrow: 1 }}>
                {(['All', ...PRODUCT_CATEGORIES] as const).map((cat) => (
                  <Button
                    key={cat}
                    title={cat}
                    variant={catFilter === cat ? 'primary' : 'outline'}
                    style={{ height: 32, paddingHorizontal: 12 }}
                    onPress={() => setCatFilter(cat)}
                  />
                ))}
              </ScrollView>
              <TouchableOpacity
                onPress={loadProducts}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.card,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <RefreshCw size={14} color={colors.text} />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>
              {_t("Showing")} {filtered.length} {_t("of")} {products.length} {_t("products")}
            </Text>
          </View>
        }
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', paddingVertical: 30 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? _t("Loading product catalog...") : _t("No matching products found.")}
            </Text>
          </Card>
        }
        renderItem={({ item }) => {
          const stock = Number(item.total_stock ?? 0);
          const limit = Number(item.reorder_level ?? 10);
          const isLow = stock <= limit;
          return (
            <TouchableOpacity activeOpacity={0.78} onPress={() => setDetailProd(item)}>
              <Card style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14.5, fontWeight: '800', color: colors.text }}>{item.name}</Text>
                    <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                      {_t("SKU:")} {item.sku} • {item.category || 'General'}
                    </Text>
                  </View>
                  <Badge label={`${stock} in stock`} tone={stock <= 0 ? 'danger' : isLow ? 'warning' : 'success'} />
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] }}>
                    {_t("Sale:")} {formatMoneyExact(item.sale_price, currency)}{' '}
                    <Text style={{ fontWeight: '500', color: colors.textMuted }}>
                      {_t("• Cost:")} {formatMoneyExact(item.cost_price, currency)}
                    </Text>
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Reorder ≤")} {limit}</Text>
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4, borderTopWidth: 1, borderTopColor: colors.borderSubtle }}>
                  <View style={{ flexDirection: 'row', gap: 6, flex: 1, flexWrap: 'wrap' }}>
                    {item.barcode ? <Badge label={`EAN ${item.barcode}`} tone="neutral" /> : null}
                    {item.rfid_tag ? <Badge label={item.rfid_tag} tone="info" /> : null}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Button
                      title={_t("Edit")}
                      variant="outline"
                      style={{ height: 30, paddingHorizontal: 10 }}
                      icon={<Edit3 size={12} color={colors.text} />}
                      onPress={() => {
                        setEditingProd(item);
                        setFormOpen(true);
                      }}
                    />
                    <Button
                      title={_t("Del")}
                      variant="danger"
                      style={{ height: 30, paddingHorizontal: 10 }}
                      icon={<Trash2 size={12} color="#ffffff" />}
                      onPress={() => handleDelete(item)}
                    />
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          );
        }}
      />

      <ProductFormModal
        visible={formOpen}
        product={editingProd}
        onClose={() => setFormOpen(false)}
        onSaved={loadProducts}
      />

      <ProductScannerModal
        visible={scannerOpen}
        products={products}
        currency={currency}
        onClose={() => setScannerOpen(false)}
        onSelectProduct={(p) => setDetailProd(p)}
      />

      <ProductDetailModal
        visible={Boolean(detailProd)}
        product={detailProd}
        currency={currency}
        canManage={canManage}
        onClose={() => setDetailProd(null)}
        onEdit={(p) => {
          setEditingProd(p);
          setFormOpen(true);
        }}
        onDeleted={loadProducts}
      />
    </View>
  );
}
