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
  Truck,
  Plus,
  Navigation,
  CheckCircle2,
  RotateCcw,
  Edit3,
  Trash2,
  RefreshCw,
  ArrowRight,
  X,
  Package,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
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
  COURIER_TRACK_STEPS,
  COURIER_FILTER_STATUSES,
  getInventoryStatusTone,
} from '../../../src/constants/inventory';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

const CARRIER_PRESETS = ['DHL Express', 'FedEx Logistics', 'BlueDart', 'Delhivery'];
const STATUS_CHOICES = ['Dispatched', 'In Transit', 'Out for Delivery', 'Delivered', 'Returned'];

export default function InventoryCouriersScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();

  const [couriers, setCouriers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [simulatingId, setSimulatingId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [title, setTitle] = useState('');
  const [courierName, setCourierName] = useState('DHL Express');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shipStatus, setShipStatus] = useState('Dispatched');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [saving, setSaving] = useState(false);

  const loadCouriers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/inventory/couriers');
      if (res.success && Array.isArray(res.data)) setCouriers(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCouriers();
  }, [loadCouriers]);

  const stats = useMemo(() => {
    const active = couriers.filter((c) =>
      ['Dispatched', 'In Transit', 'Out for Delivery'].includes(c.status)
    ).length;
    const delivered = couriers.filter((c) => c.status === 'Delivered').length;
    const returned = couriers.filter((c) => c.status === 'Returned').length;
    return { active, delivered, returned };
  }, [couriers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return couriers.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (!q) return true;
      return `${c.tracking_number || ''} ${c.courier_name || ''} ${c.name || ''} ${c.origin || ''} ${c.destination || ''} #po-00${c.purchase_order_id || ''} #so-00${c.sales_id || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [couriers, search, statusFilter]);

  const openModal = (item: any | null = null) => {
    setEditing(item);
    setTitle(item?.name || '');
    setCourierName(item?.courier_name || 'DHL Express');
    setTrackingNumber(
      item?.tracking_number || `TRK-${Math.floor(100000 + Math.random() * 899999)}`
    );
    setShipStatus(item?.status || 'Dispatched');
    setOrigin(item?.origin || '');
    setDestination(item?.destination || '');
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!trackingNumber.trim() || !courierName.trim()) {
      notify(_t("Validation"), _t("Courier Partner and Tracking Number are required."));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...(editing ? { id: editing.id } : {}),
        name: title.trim() || 'Manual Dispatch',
        courier_name: courierName.trim(),
        tracking_number: trackingNumber.trim(),
        status: shipStatus,
        origin: origin.trim(),
        destination: destination.trim(),
      };
      const res = await apiFetch('/inventory/couriers', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      if (res.success) {
        notify(_t("Saved"), editing ? 'Shipment updated.' : 'Shipment tracking registered.');
        setModalOpen(false);
        loadCouriers();
      } else {
        notify(_t("Error"), res.error || 'Could not save shipment.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    } finally {
      setSaving(false);
    }
  };

  const handleSimulateAdvance = async (item: any) => {
    setSimulatingId(item.id);
    try {
      const res = await apiFetch('/inventory/couriers?action=simulate', {
        method: 'POST',
        body: JSON.stringify({ id: item.id }),
      });
      if (res.success) {
        notify(_t("Status Updated"), `Shipment ${item.tracking_number} -> ${res.status || 'Next Milestone'}`);
        loadCouriers();
      } else {
        notify(_t("Info"), res.error || 'Could not advance status.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    } finally {
      setSimulatingId(null);
    }
  };

  const handleDelete = async (item: any) => {
    const ok = await confirmAction(_t("Delete Shipment"), `Remove tracking ${item.tracking_number}?`);
    if (!ok) return;
    try {
      const res = await apiFetch(`/inventory/couriers?id=${item.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), _t("Tracking record removed."));
        loadCouriers();
      } else {
        notify(_t("Error"), res.error || 'Could not delete shipment.');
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
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadCouriers} />}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("Courier Tracker")}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {_t("Live PO/SO freight & milestone progression")}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Button
                  title={_t("Sync")}
                  variant="outline"
                  style={{ height: 34, paddingHorizontal: 10 }}
                  icon={<RefreshCw size={13} color={colors.text} />}
                  onPress={loadCouriers}
                />
                <Button
                  title={_t("Add")}
                  style={{ height: 34, paddingHorizontal: 12 }}
                  icon={<Plus size={14} color={colors.primaryText} />}
                  onPress={() => openModal(null)}
                />
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("Shipments")}
                value={couriers.length}
                tone="accent"
                icon={<Package size={15} color={colors.accent} />}
              />
              <KpiCard
                label={_t("In Transit")}
                value={stats.active}
                tone="info"
                icon={<Truck size={15} color={colors.info} />}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("Delivered")}
                value={stats.delivered}
                tone="success"
                icon={<CheckCircle2 size={15} color={colors.success} />}
              />
              <KpiCard
                label={_t("Returned")}
                value={stats.returned}
                tone={stats.returned > 0 ? 'danger' : 'neutral'}
                icon={<RotateCcw size={15} color={stats.returned > 0 ? colors.danger : colors.textMuted} />}
              />
            </View>

            <FieldInput
              placeholder={_t("Search tracking #, courier, origin, #PO or #SO...")}
              value={search}
              onChangeText={setSearch}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {COURIER_FILTER_STATUSES.map((st) => (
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
            <Truck size={28} color={colors.textMuted} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("No shipments tracked")}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {_t("Dispatch a PO/SO or register a shipment manually.")}
            </Text>
          </Card>
        }
        renderItem={({ item }) => {
          const stepIndex = COURIER_TRACK_STEPS.indexOf(item.status);
          const isReturned = item.status === 'Returned';
          const canAdvance = ['Dispatched', 'In Transit', 'Out for Delivery'].includes(item.status);
          const linkTag = item.purchase_order_id
            ? `Linked #PO-00${item.purchase_order_id}`
            : item.sales_id
              ? `Linked #SO-00${item.sales_id}`
              : item.name || 'Manual Consignment';

          return (
            <Card style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Text style={{ fontSize: 14.5, fontWeight: '800', color: colors.text }}>
                      {item.tracking_number}
                    </Text>
                    <Badge label={item.status} tone={getInventoryStatusTone(item.status)} />
                  </View>
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.info }}>
                    {item.courier_name} • {linkTag}
                  </Text>
                  <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                    {item.origin || 'Origin'} → {item.destination || 'Destination'}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity
                    onPress={() => openModal(item)}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      backgroundColor: colors.cardMuted,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Edit3 size={14} color={colors.text} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleDelete(item)}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      backgroundColor: colors.dangerBg,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Trash2 size={14} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* 4-Step Delivery Stepper */}
              {isReturned ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    padding: 8,
                    borderRadius: 9,
                    backgroundColor: colors.dangerBg,
                    borderWidth: 1,
                    borderColor: colors.dangerBorder,
                  }}
                >
                  <RotateCcw size={14} color={colors.danger} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.danger }}>
                    {_t("Shipment marked Returned to sender")}
                  </Text>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 2 }}>
                  {COURIER_TRACK_STEPS.map((st, idx) => {
                    const reached = stepIndex >= idx;
                    const isCurrent = stepIndex === idx;
                    return (
                      <View key={st} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
                          <View
                            style={{
                              flex: 1,
                              height: 2,
                              backgroundColor: idx === 0 ? 'transparent' : reached ? colors.success : colors.border,
                            }}
                          />
                          <View
                            style={{
                              width: isCurrent ? 12 : 9,
                              height: isCurrent ? 12 : 9,
                              borderRadius: 6,
                              backgroundColor: reached ? colors.success : colors.cardMuted,
                              borderWidth: 1.5,
                              borderColor: reached ? colors.success : colors.border,
                            }}
                          />
                          <View
                            style={{
                              flex: 1,
                              height: 2,
                              backgroundColor:
                                idx === COURIER_TRACK_STEPS.length - 1
                                  ? 'transparent'
                                  : stepIndex > idx
                                    ? colors.success
                                    : colors.border,
                            }}
                          />
                        </View>
                        <Text
                          style={{
                            fontSize: 9.5,
                            fontWeight: isCurrent ? '800' : '600',
                            color: reached ? colors.text : colors.textMuted,
                            textAlign: 'center',
                          }}
                          numberOfLines={1}
                        >
                          {_t(st === 'Out for Delivery' ? 'Out Delivery' : st)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}

              {canAdvance ? (
                <Button
                  title={_t("Advance Next Milestone")}
                  variant="outline"
                  loading={simulatingId === item.id}
                  style={{ height: 34 }}
                  icon={<ArrowRight size={13} color={colors.text} />}
                  onPress={() => handleSimulateAdvance(item)}
                />
              ) : null}
            </Card>
          );
        }}
      />

      <KeyboardModal visible={modalOpen} onRequestClose={() => setModalOpen(false)}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24, gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Navigation size={17} color={colors.accent} />
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                {editing ? _t("Update Shipment") : _t("Register Shipment")}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setModalOpen(false)}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10 }}>
            <FieldInput label={_t("Consignment Label")} value={title} onChangeText={setTitle} placeholder={_t("e.g. Q4 Electronics Restock")} />

            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>{_t("Courier Partner *")}</Text>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {CARRIER_PRESETS.map((cp) => (
                <Button
                  key={cp}
                  title={cp}
                  variant={courierName === cp ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => setCourierName(cp)}
                />
              ))}
            </ScrollView>
            <FieldInput value={courierName} onChangeText={setCourierName} placeholder={_t("Custom carrier name")} />

            <FieldInput
              label={_t("Tracking Number *")}
              value={trackingNumber}
              onChangeText={setTrackingNumber}
              autoCapitalize="characters"
              placeholder={_t("TRK-123456")}
            />

            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>{_t("Current Status")}</Text>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {STATUS_CHOICES.map((st) => (
                <Button
                  key={st}
                  title={st}
                  variant={shipStatus === st ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => setShipStatus(st)}
                />
              ))}
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <FieldInput label={_t("Origin")} value={origin} onChangeText={setOrigin} placeholder={_t("Mumbai Hub")} />
              </View>
              <View style={{ flex: 1 }}>
                <FieldInput label={_t("Destination")} value={destination} onChangeText={setDestination} placeholder={_t("Bengaluru Store")} />
              </View>
            </View>

            <Button title={editing ? _t("Update Shipment") : _t("Create Tracking")} loading={saving} onPress={handleSave} />
          </ScrollView>
        </Card>
      </KeyboardModal>
    </View>
  );
}
