import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { X, ArrowLeftRight, SlidersHorizontal, Warehouse as WarehouseIcon } from 'lucide-react-native';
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
import { notify } from '../../utils/feedback';
import { useI18n } from '../../i18n/I18nContext';

export function WarehouseFormModal({
  visible,
  warehouse,
  onClose,
  onSaved,
}: {
  visible: boolean;
  warehouse?: any | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const isEdit = Boolean(warehouse?.id);

  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (warehouse) {
      setName(warehouse.name || '');
      setLocation(warehouse.location || '');
      setStatus(warehouse.status === 'Inactive' ? 'Inactive' : 'Active');
    } else {
      setName('');
      setLocation('');
      setStatus('Active');
    }
  }, [visible, warehouse]);

  const handleSave = async () => {
    if (!name.trim()) {
      notify(_t("Validation"), _t("Warehouse name is required."));
      return;
    }
    setSaving(true);
    try {
      const payload: any = { name: name.trim(), location: location.trim(), status };
      if (isEdit) payload.id = warehouse.id;
      const res = await apiFetch('/inventory/warehouses', {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Warehouse saved.');
        onSaved();
        onClose();
      } else {
        notify(_t("Error"), res.error || 'Failed to save warehouse.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
      <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <WarehouseIcon size={17} color={colors.accent} />
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
              {isEdit ? _t("Edit Warehouse") : _t("New Warehouse")}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose}>
            <X size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
          <FieldInput
            label={_t("Warehouse Name *")}
            value={name}
            onChangeText={setName}
            placeholder={_t("e.g. Mumbai Central Hub")}
          />
          <FieldInput
            label={_t("Address / Location")}
            value={location}
            onChangeText={setLocation}
            placeholder={_t("MIDC Andheri East, Mumbai")}
          />
          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textMuted }}>{_t("Operational Status")}</Text>
            <SegmentedControl
              value={status}
              onChange={setStatus}
              options={[
                { key: 'Active', label: 'Active' },
                { key: 'Inactive', label: 'Inactive' },
              ]}
            />
          </View>
          <Button
            title={isEdit ? _t("Update Warehouse") : _t("Create Warehouse")}
            loading={saving}
            onPress={handleSave}
          />
        </ScrollView>
      </Card>
    </KeyboardModal>
  );
}

export function StockAdjustModal({
  visible,
  warehouse,
  products,
  stockRow,
  onClose,
  onSaved,
}: {
  visible: boolean;
  warehouse: any | null;
  products: any[];
  stockRow?: any | null; // null/undefined when mapping a new SKU to warehouse
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [selectedProdId, setSelectedProdId] = useState<string>('');
  const [delta, setDelta] = useState('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (stockRow?.product_id) {
      setSelectedProdId(String(stockRow.product_id));
      setDelta('');
      setRemarks('');
    } else {
      setSelectedProdId(products[0] ? String(products[0].id) : '');
      setDelta('10');
      setRemarks('Initial warehouse allocation');
    }
  }, [visible, stockRow, products]);

  const currentQty = stockRow ? Number(stockRow.quantity || 0) : 0;
  const deltaNum = parseInt(delta, 10) || 0;
  const previewQty = currentQty + deltaNum;

  const handleSave = async () => {
    const pid = stockRow?.product_id || Number(selectedProdId);
    if (!warehouse?.id || !pid) {
      notify(_t("Validation"), _t("Select a product and warehouse."));
      return;
    }
    if (deltaNum === 0) {
      notify(_t("Validation"), _t("Enter a non-zero quantity change (+ or -)."));
      return;
    }


    if (previewQty < 0) {
      notify(_t("Validation"), `Insufficient stock (current: ${currentQty}, change: ${deltaNum}).`);
      return;
    }
    if (!remarks.trim()) {
      notify(_t("Validation"), _t("Adjustment remarks are required."));
      return;
    }

    setSaving(true);
    try {
      const res = await apiFetch('/inventory/stock', {
        method: 'POST',
        body: JSON.stringify({
          type: 'ADJUSTMENT',
          product_id: Number(pid),
          warehouse_id: Number(warehouse.id),
          quantity_changed: deltaNum,
          remarks: remarks.trim(),
        }),
      });
      if (res.success) {
        notify(_t("Updated"), res.message || `New stock: ${res.new_quantity ?? previewQty}`);
        onSaved();
        onClose();
      } else {
        notify(_t("Error"), res.error || 'Adjustment failed.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
      <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '90%', paddingBottom: 24, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <SlidersHorizontal size={17} color={colors.accent} />
            <View>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                {stockRow ? _t("Adjust Stock Level") : _t("Map SKU Stock")}
              </Text>
              <Text style={{ fontSize: 11.5, color: colors.textMuted }}>{warehouse?.name}</Text>
            </View>
          </View>
          <TouchableOpacity onPress={onClose}>
            <X size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
          {stockRow ? (
            <Card style={{ backgroundColor: colors.cardMuted, padding: 12, gap: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{stockRow.product_name}</Text>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {_t("SKU:")} {stockRow.product_sku} {_t("• Current:")} {currentQty} {_t("units")}
              </Text>
            </Card>
          ) : (
            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textMuted }}>{_t("Select Product SKU *")}</Text>
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {products.map((p) => (
                  <Button
                    key={p.id}
                    title={`${p.sku} (${p.name})`}
                    variant={selectedProdId === String(p.id) ? 'primary' : 'outline'}
                    style={{ height: 32, paddingHorizontal: 10 }}
                    onPress={() => setSelectedProdId(String(p.id))}
                  />
                ))}
              </ScrollView>
            </View>
          )}

          <View style={{ flexDirection: 'row', gap: 6 }}>
            {['-10', '-1', '+1', '+10', '+50'].map((preset) => (
              <Button
                key={preset}
                title={preset}
                variant="outline"
                style={{ flex: 1, height: 34, paddingHorizontal: 4 }}
                onPress={() => setDelta(preset.replace('+', ''))}
              />
            ))}
          </View>

          <FieldInput
            label={_t("Quantity Change (+ add / - deduct) *")}
            value={delta}
            onChangeText={setDelta}
            keyboardType="numbers-and-punctuation"
            placeholder={_t("e.g. 25 or -5")}
          />

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Resulting Warehouse Qty")}</Text>
            <Badge
              label={`${previewQty} units`}
              tone={previewQty < 0 ? 'danger' : deltaNum > 0 ? 'success' : 'warning'}
            />
          </View>

          <FieldInput
            label={_t("Audit Remarks *")}
            value={remarks}
            onChangeText={setRemarks}
            placeholder={_t("e.g. Damaged units write-off / Cycle count")}
          />

          <Button title={_t("Apply Stock Adjustment")} loading={saving} onPress={handleSave} />
        </ScrollView>
      </Card>
    </KeyboardModal>
  );
}

export function StockTransferModal({
  visible,
  sourceWarehouse,
  warehouses,
  stockRow,
  onClose,
  onSaved,
}: {
  visible: boolean;
  sourceWarehouse: any | null;
  warehouses: any[];
  stockRow: any | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [targetId, setTargetId] = useState<string>('');
  const [qty, setQty] = useState('1');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const targets = warehouses.filter((w) => w.id !== sourceWarehouse?.id && w.status === 'Active');

  useEffect(() => {
    if (!visible) return;
    setTargetId(targets[0] ? String(targets[0].id) : '');
    setQty('1');
    setRemarks('');
  }, [visible, sourceWarehouse?.id]);

  if (!stockRow || !sourceWarehouse) return null;

  const available = Number(stockRow.quantity || 0);

  const handleTransfer = async () => {
    const q = parseInt(qty, 10) || 0;
    if (!targetId) {
      notify(_t("Validation"), _t("Select a destination warehouse."));
      return;
    }
    if (q <= 0 || q > available) {
      notify(_t("Validation"), `Quantity must be between 1 and ${available}.`);
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/inventory/stock', {
        method: 'POST',
        body: JSON.stringify({
          type: 'TRANSFER',
          product_id: Number(stockRow.product_id),
          from_warehouse_id: Number(sourceWarehouse.id),
          to_warehouse_id: Number(targetId),
          quantity: q,
          remarks: remarks.trim() || 'Mobile stock transfer',
        }),
      });
      if (res.success) {
        notify(_t("Transferred"), res.message || 'Stock transferred cleanly.');
        onSaved();
        onClose();
      } else {
        notify(_t("Error"), res.error || 'Transfer failed.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
      <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '90%', paddingBottom: 24, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ArrowLeftRight size={17} color={colors.info} />
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Transfer Stock")}</Text>
          </View>
          <TouchableOpacity onPress={onClose}>
            <X size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
          <Card style={{ backgroundColor: colors.cardMuted, padding: 12, gap: 4 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{stockRow.product_name}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {_t("From:")} {sourceWarehouse.name} {_t("• Available:")} {available}
            </Text>
          </Card>

          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textMuted }}>{_t("Destination Active Warehouse *")}</Text>
            {targets.length === 0 ? (
              <Text style={{ fontSize: 12, color: colors.warning }}>
                {_t("No other active warehouse available. Create another active hub first.")}
              </Text>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {targets.map((w) => (
                  <Button
                    key={w.id}
                    title={w.name}
                    variant={targetId === String(w.id) ? 'primary' : 'outline'}
                    style={{ height: 34, paddingHorizontal: 12 }}
                    onPress={() => setTargetId(String(w.id))}
                  />
                ))}
              </ScrollView>
            )}
          </View>

          <FieldInput
            label={`Transfer Quantity (Max ${available}) *`}
            value={qty}
            onChangeText={setQty}
            keyboardType="numeric"
          />

          <FieldInput
            label={_t("Transfer Remarks")}
            value={remarks}
            onChangeText={setRemarks}
            placeholder={_t("e.g. Regional balancing replenishment")}
          />

          <Button title={_t("Confirm Stock Transfer")} loading={saving} disabled={targets.length === 0} onPress={handleTransfer} />
        </ScrollView>
      </Card>
    </KeyboardModal>
  );
}
