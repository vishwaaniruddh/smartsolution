import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import {
  X,
  Sparkles,
  ScanBarcode,
  Radio,
  Package,
  Edit3,
  Trash2,
  Warehouse,
} from 'lucide-react-native';
import { apiFetch } from '../../api/client';
import { useTheme } from '../../context/ThemeContext';
import {
  Card,
  Badge,
  Button,
  FieldInput,
  KeyboardModal,
  SegmentedControl,
} from '../ui/Primitives';
import {
  PRODUCT_CATEGORIES,
  formatMoneyExact,
  generateProductCodes,
} from '../../constants/inventory';
import { confirmAction, notify } from '../../utils/feedback';
import { useI18n } from '../../i18n/I18nContext';

export function ProductFormModal({
  visible,
  product,
  onClose,
  onSaved,
}: {
  visible: boolean;
  product?: any | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const isEdit = Boolean(product?.id);

  const [form, setForm] = useState({
    name: '',
    sku: '',
    category: 'General',
    description: '',
    cost_price: '',
    sale_price: '',
    reorder_level: '10',
    barcode: '',
    rfid_tag: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (product) {
      setForm({
        name: product.name || '',
        sku: product.sku || '',
        category: product.category || 'General',
        description: product.description || '',
        cost_price: product.cost_price != null ? String(product.cost_price) : '0',
        sale_price: product.sale_price != null ? String(product.sale_price) : '0',
        reorder_level: product.reorder_level != null ? String(product.reorder_level) : '10',
        barcode: product.barcode || '',
        rfid_tag: product.rfid_tag || '',
      });
    } else {
      setForm({
        name: '',
        sku: '',
        category: 'General',
        description: '',
        cost_price: '',
        sale_price: '',
        reorder_level: '10',
        barcode: '',
        rfid_tag: '',
      });
    }
  }, [visible, product]);

  const handleSave = async () => {
    if (!form.name.trim() || !form.sku.trim()) {
      notify(_t("Validation"), _t("Product Name and SKU are required."));
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        name: form.name.trim(),
        sku: form.sku.trim(),
        category: form.category || 'General',
        description: form.description.trim(),
        cost_price: parseFloat(form.cost_price) || 0,
        sale_price: parseFloat(form.sale_price) || 0,
        reorder_level: parseInt(form.reorder_level, 10) || 10,
        barcode: form.barcode.trim() || null,
        rfid_tag: form.rfid_tag.trim() || null,
      };
      if (isEdit) payload.id = product.id;

      const res = await apiFetch('/inventory/products', {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || (isEdit ? 'Product updated.' : 'Product created.'));
        onSaved();
        onClose();
      } else {
        notify(_t("Error"), res.error || 'Failed to save product.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error saving product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
      <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24, gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
            {isEdit ? `Edit ${product?.name}` : _t("Add Catalog Product")}
          </Text>
          <TouchableOpacity onPress={onClose}>
            <X size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
          <FieldInput
            label={_t("Product Name *")}
            value={form.name}
            onChangeText={(v) => setForm((p) => ({ ...p, name: v }))}
            placeholder={_t("e.g. Wireless Mechanical Keyboard")}
          />

          <FieldInput
            label={_t("SKU Code *")}
            value={form.sku}
            onChangeText={(v) => setForm((p) => ({ ...p, sku: v }))}
            autoCapitalize="characters"
            placeholder={_t("e.g. KB-WRLS-01")}
          />

          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textMuted }}>{_t("Category")}</Text>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {PRODUCT_CATEGORIES.map((cat) => (
                <Button
                  key={cat}
                  title={cat}
                  variant={form.category === cat ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 12 }}
                  onPress={() => setForm((p) => ({ ...p, category: cat }))}
                />
              ))}
            </ScrollView>
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <FieldInput
                label={_t("Cost Price")}
                value={form.cost_price}
                onChangeText={(v) => setForm((p) => ({ ...p, cost_price: v }))}
                keyboardType="decimal-pad"
                placeholder="0.00"
              />
            </View>
            <View style={{ flex: 1 }}>
              <FieldInput
                label={_t("Sale Price")}
                value={form.sale_price}
                onChangeText={(v) => setForm((p) => ({ ...p, sale_price: v }))}
                keyboardType="decimal-pad"
                placeholder="0.00"
              />
            </View>
          </View>

          <FieldInput
            label={_t("Low Stock Alert Threshold (Reorder Level)")}
            value={form.reorder_level}
            onChangeText={(v) => setForm((p) => ({ ...p, reorder_level: v }))}
            keyboardType="numeric"
            placeholder="10"
          />

          <FieldInput
            label={_t("Description")}
            value={form.description}
            onChangeText={(v) => setForm((p) => ({ ...p, description: v }))}
            multiline
            placeholder={_t("Specifications, pack size, or warehouse notes...")}
          />

          <View
            style={{
              padding: 12,
              borderRadius: 12,
              backgroundColor: colors.cardMuted,
              borderWidth: 1,
              borderColor: colors.border,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>{_t("Tracking Identifiers")}</Text>
              <Button
                title={_t("Auto-Generate")}
                variant="outline"
                style={{ height: 30, paddingHorizontal: 10 }}
                icon={<Sparkles size={13} color={colors.accent} />}
                onPress={() => {
                  const codes = generateProductCodes(form.sku);
                  setForm((p) => ({ ...p, barcode: codes.barcode, rfid_tag: codes.rfid_tag }));
                }}
              />
            </View>
            <FieldInput
              label={_t("EAN / Barcode")}
              value={form.barcode}
              onChangeText={(v) => setForm((p) => ({ ...p, barcode: v }))}
              placeholder="8901031200112"
            />
            <FieldInput
              label={_t("RFID Tag")}
              value={form.rfid_tag}
              onChangeText={(v) => setForm((p) => ({ ...p, rfid_tag: v }))}
              autoCapitalize="characters"
              placeholder={_t("RFID-KB-001")}
            />
          </View>

          <Button
            title={isEdit ? _t("Save Changes") : _t("Create Product")}
            loading={saving}
            onPress={handleSave}
          />
        </ScrollView>
      </Card>
    </KeyboardModal>
  );
}

export function ProductScannerModal({
  visible,
  products,
  currency,
  onClose,
  onSelectProduct,
}: {
  visible: boolean;
  products: any[];
  currency: string;
  onClose: () => void;
  onSelectProduct: (prod: any) => void;
}) {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [scanMode, setScanMode] = useState<'barcode' | 'rfid'>('barcode');
  const [scanCode, setScanCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [found, setFound] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!visible) {
      setFound(null);
      setErrorMsg('');
      setScanCode('');
    }
  }, [visible]);

  const runLookup = async (codeOverride?: string, modeOverride?: 'barcode' | 'rfid') => {
    const code = (codeOverride ?? scanCode).trim();
    const mode = modeOverride ?? scanMode;
    if (!code) {
      setErrorMsg(`Enter or select a ${mode === 'barcode' ? 'Barcode' : 'RFID tag'} to look up.`);
      return;
    }
    setScanning(true);
    setErrorMsg('');
    setFound(null);
    try {
      const q = mode === 'barcode' ? `barcode=${encodeURIComponent(code)}` : `rfid=${encodeURIComponent(code)}`;
      const res = await apiFetch(`/inventory/products?${q}`);
      if (res.success && res.data) {
        setFound(res.data);
      } else {
        setErrorMsg(res.error || 'No matching product found.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lookup failed.');
    } finally {
      setScanning(false);
    }
  };

  const quickChips = products
    .filter((p) => (scanMode === 'barcode' ? Boolean(p.barcode) : Boolean(p.rfid_tag)))
    .slice(0, 5);

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
      <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ScanBarcode size={18} color={colors.accent} />
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Barcode & RFID Scanner")}</Text>
          </View>
          <TouchableOpacity onPress={onClose}>
            <X size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
          <SegmentedControl
            value={scanMode}
            onChange={(m) => {
              setScanMode(m);
              setScanCode('');
              setFound(null);
              setErrorMsg('');
            }}
            options={[
              { key: 'barcode', label: 'Barcode (EAN)' },
              { key: 'rfid', label: 'RFID Tag' },
            ]}
          />

          <FieldInput
            label={scanMode === 'barcode' ? _t("Scan or Type Barcode") : _t("Scan or Type RFID Tag")}
            value={scanCode}
            onChangeText={setScanCode}
            placeholder={scanMode === 'barcode' ? '8901031200112' : _t("RFID-KB-001")}
            autoCapitalize={scanMode === 'rfid' ? 'characters' : 'none'}
          />

          <Button
            title={`Lookup ${scanMode === 'barcode' ? 'Barcode' : 'RFID'}`}
            loading={scanning}
            icon={scanMode === 'barcode' ? <ScanBarcode size={15} color={colors.primaryText} /> : <Radio size={15} color={colors.primaryText} />}
            onPress={() => runLookup()}
          />

          {quickChips.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.textMuted }}>
                {_t("Quick Test from Catalog")}
              </Text>
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {quickChips.map((p) => {
                  const val = scanMode === 'barcode' ? p.barcode : p.rfid_tag;
                  return (
                    <Button
                      key={p.id}
                      title={`${p.sku}: ${val}`}
                      variant="outline"
                      style={{ height: 32, paddingHorizontal: 10 }}
                      onPress={() => {
                        setScanCode(val);
                        runLookup(val, scanMode);
                      }}
                    />
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {errorMsg ? (
            <Card style={{ backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder, padding: 12 }}>
              <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.danger }}>{errorMsg}</Text>
            </Card>
          ) : null}

          {found ? (
            <Card style={{ backgroundColor: colors.successBg, borderColor: colors.successBorder, gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text, flex: 1 }}>{found.name}</Text>
                <Badge label={`Stock: ${found.total_stock ?? 0}`} tone="success" />
              </View>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {_t("SKU:")} {found.sku} {_t("• Category:")} {found.category || 'General'}
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>
                  {_t("Cost")} {formatMoneyExact(found.cost_price, currency)} {_t("• Sale")} {formatMoneyExact(found.sale_price, currency)}
                </Text>
                <Button
                  title={_t("Inspect")}
                  variant="outline"
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => {
                    onClose();
                    onSelectProduct(found);
                  }}
                />
              </View>
            </Card>
          ) : null}
        </ScrollView>
      </Card>
    </KeyboardModal>
  );
}

export function ProductDetailModal({
  visible,
  product,
  currency,
  canManage,
  onClose,
  onEdit,
  onDeleted,
}: {
  visible: boolean;
  product: any | null;
  currency: string;
  canManage: boolean;
  onClose: () => void;
  onEdit: (prod: any) => void;
  onDeleted: () => void;
}) {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible || !product?.id) {
      setDetail(null);
      return;
    }
    setLoading(true);
    apiFetch(`/inventory/products?id=${product.id}`)
      .then((res) => {
        if (res.success && res.data) setDetail(res.data);
        else setDetail(product);
      })
      .catch(() => setDetail(product))
      .finally(() => setLoading(false));
  }, [visible, product]);

  const active = detail || product;
  if (!active) return null;

  const totalStock = Number(active.total_stock ?? 0);
  const reorder = Number(active.reorder_level ?? 0);
  const isLow = totalStock <= reorder;
  const warehouses: any[] = Array.isArray(active.warehouses) ? active.warehouses : [];

  const handleDelete = async () => {
    const ok = await confirmAction(
      _t("Delete Product"),
      `Delete "${active.name}" (${active.sku})? Products with active warehouse stock cannot be deleted.`,
      'Delete',
      true
    );
    if (!ok) return;
    try {
      const res = await apiFetch(`/inventory/products?id=${active.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), res.message || 'Product deleted.');
        onDeleted();
        onClose();
      } else {
        notify(_t("Cannot Delete"), res.error || 'Delete failed.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Delete request failed.');
    }
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
      <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '90%', paddingBottom: 24, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Package size={17} color={colors.accent} />
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{active.name}</Text>
            </View>
            <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
              {_t("SKU:")} {active.sku} • {active.category || 'General'}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose}>
            <X size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Card style={{ flex: 1, padding: 12, backgroundColor: colors.cardMuted }}>
              <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>{_t("Total Stock")}</Text>
              <Text style={{ fontSize: 20, fontWeight: '800', color: isLow ? colors.danger : colors.success, marginTop: 4 }}>
                {totalStock}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Reorder ≤")} {reorder}</Text>
            </Card>
            <Card style={{ flex: 1, padding: 12, backgroundColor: colors.cardMuted }}>
              <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>{_t("Pricing")}</Text>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 4 }}>
                {formatMoneyExact(active.sale_price, currency)}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                {_t("Cost:")} {formatMoneyExact(active.cost_price, currency)}
              </Text>
            </Card>
          </View>

          {active.description ? (
            <Card style={{ backgroundColor: colors.cardMuted, padding: 12 }}>
              <Text style={{ fontSize: 12.5, color: colors.textMuted }}>{active.description}</Text>
            </Card>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Badge label={`Barcode: ${active.barcode || 'None'}`} tone="neutral" />
            <Badge label={`RFID: ${active.rfid_tag || 'None'}`} tone="info" />
            <Badge label={isLow ? _t("Low Stock") : _t("Healthy")} tone={isLow ? 'warning' : 'success'} />
          </View>

          <Card style={{ gap: 8, backgroundColor: colors.cardMuted }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Warehouse size={14} color={colors.accent} />
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{_t("Stock by Warehouse")}</Text>
            </View>
            {loading ? (
              <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Loading breakdown...")}</Text>
            ) : warehouses.length === 0 ? (
              <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("No active warehouses recorded.")}</Text>
            ) : (
              warehouses.map((w, idx) => (
                <View
                  key={idx}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    paddingVertical: 6,
                    borderBottomWidth: idx < warehouses.length - 1 ? 1 : 0,
                    borderBottomColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 12.5, color: colors.text, fontWeight: '600' }}>{w.warehouse_name}</Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: Number(w.quantity) > 0 ? colors.success : colors.textSubtle }}>
                    {w.quantity} {_t("units")}
                  </Text>
                </View>
              ))
            )}
          </Card>

          {canManage ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button
                title={_t("Edit")}
                variant="outline"
                style={{ flex: 1 }}
                icon={<Edit3 size={15} color={colors.text} />}
                onPress={() => {
                  onClose();
                  onEdit(active);
                }}
              />
              <Button
                title={_t("Delete")}
                variant="danger"
                style={{ flex: 1 }}
                icon={<Trash2 size={15} color="#ffffff" />}
                onPress={handleDelete}
              />
            </View>
          ) : null}
        </ScrollView>
      </Card>
    </KeyboardModal>
  );
}
