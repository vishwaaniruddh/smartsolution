import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import {
  IndianRupee,
  Wallet,
  CheckCircle2,
  Clock,
  CreditCard,
  History,
  Trash2,
  RefreshCw,
  Send,
  X,
  Plus,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import { normalizeStage, getLeadPhone, getLeadValue, formatMoney } from '../../../src/constants/leads';
import { LeadDetailSheetModal } from '../../../src/components/leads/LeadDetailSheetModal';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

const SALES_STATUSES = ['Pending', 'In Progress', 'Delivered', 'Cancelled', 'Sales Done'];
const PAYMENT_METHODS = ['Bank Transfer', 'UPI', 'Credit Card', 'Cash', 'Cheque'];

export default function ClosedDealsScreen() {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isSA = user?.role === 'Sales Associate';
  const currency = user?.currency_symbol || '₹';

  const [deals, setDeals] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Timeline drawer
  const [logLead, setLogLead] = useState<any>(null);

  // Finalize & Payments Modal
  const [finalizeDeal, setFinalizeDeal] = useState<any>(null);
  const [installments, setInstallments] = useState<any[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);

  const [salesStatus, setSalesStatus] = useState('Pending');
  const [fulfillRemarks, setFulfillRemarks] = useState('');
  const [notifyFulfillmentEmail, setNotifyFulfillmentEmail] = useState(false);
  const [savingFulfillment, setSavingFulfillment] = useState(false);

  // New Payment Installment Form
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Bank Transfer');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payRef, setPayRef] = useState('');
  const [payRemarks, setPayRemarks] = useState('');
  const [sendReceiptEmail, setSendReceiptEmail] = useState(true);
  const [savingPayment, setSavingPayment] = useState(false);

  const loadDeals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/leads');
      if (res.success && Array.isArray(res.data)) {
        const closed = res.data.filter((l: any) => normalizeStage(l.status) === 'Closed');
        setDeals(closed);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDeals();
  }, [loadDeals]);

  const loadInstallments = async (leadId: number) => {
    setLoadingPayments(true);
    try {
      const res = await apiFetch(`/payments?lead_id=${leadId}`);
      if (res.success && Array.isArray(res.data)) setInstallments(res.data);
    } catch {
      // ignore
    } finally {
      setLoadingPayments(false);
    }
  };

  const openFinalizeModal = (deal: any) => {
    setFinalizeDeal(deal);
    setSalesStatus(deal.sales_status || 'Pending');
    setFulfillRemarks(deal.finalization_remarks || '');
    setNotifyFulfillmentEmail(false);
    setPayAmount('');
    setPayMethod('Bank Transfer');
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayRef('');
    setPayRemarks('');
    setSendReceiptEmail(true);
    loadInstallments(deal.id);
  };

  const kpis = useMemo(() => {
    let totalRev = 0;
    let received = 0;
    let completed = 0;
    deals.forEach((d) => {
      totalRev += getLeadValue(d);
      received += parseFloat(String(d.received_payment ?? 0)) || 0;
      if (d.sales_status === 'Sales Done') completed++;
    });
    return {
      totalRev,
      received,
      outstanding: Math.max(0, totalRev - received),
      completed,
    };
  }, [deals]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return deals;
    return deals.filter((d) =>
      `${d.name || ''} ${d.email || ''} ${getLeadPhone(d)} ${d.source || ''} ${d.agent || ''}`.toLowerCase().includes(q)
    );
  }, [deals, search]);

  const dealTotalValue = getLeadValue(finalizeDeal);
  const dealTotalCollected = installments.reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);
  const dealDueBalance = Math.max(0, dealTotalValue - dealTotalCollected);
  const isLockedForSA = isSA && finalizeDeal?.sales_status === 'Sales Done';

  const handleSaveFulfillment = async () => {
    if (!finalizeDeal) return;
    setSavingFulfillment(true);
    try {
      const res = await apiFetch('/leads', {
        method: 'PUT',
        body: JSON.stringify({
          id: finalizeDeal.id,
          sales_status: salesStatus,
          finalization_remarks: fulfillRemarks.trim(),
        }),
      });
      if (res.success) {
        if (notifyFulfillmentEmail && finalizeDeal.email) {
          await apiFetch('/send-lead-email', {
            method: 'POST',
            body: JSON.stringify({
              action: 'send_to_lead',
              lead_id: finalizeDeal.id,
              template_key: 'sales_fulfillment_update',
              sales_status: salesStatus,
              remarks: fulfillRemarks.trim(),
              currency_symbol: currency,
            }),
          }).catch(() => {});
        }
        notify(_t("Updated"), _t("Fulfillment status updated."));
        setFinalizeDeal((p: any) => ({ ...p, sales_status: salesStatus, finalization_remarks: fulfillRemarks }));
        loadDeals();
      } else {
        notify(_t("Error"), res.error || 'Could not update fulfillment status.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSavingFulfillment(false);
    }
  };

  const handleAddPayment = async () => {
    if (!finalizeDeal) return;
    const amt = parseFloat(payAmount);
    if (!amt || amt <= 0) {
      notify(_t("Validation"), _t("Enter a valid payment amount greater than zero."));
      return;
    }
    if (!payRef.trim()) {
      notify(_t("Validation"), _t("Transaction reference / receipt ID is required."));
      return;
    }
    setSavingPayment(true);
    try {
      const res = await apiFetch('/payments', {
        method: 'POST',
        body: JSON.stringify({
          lead_id: finalizeDeal.id,
          amount: amt,
          payment_method: payMethod,
          payment_date: payDate,
          transaction_reference: payRef.trim(),
          remarks: payRemarks.trim(),
          currency_symbol: currency,
        }),
      });
      if (res.success) {
        if (sendReceiptEmail && finalizeDeal.email) {
          await apiFetch('/send-lead-email', {
            method: 'POST',
            body: JSON.stringify({
              action: 'send_to_lead',
              lead_id: finalizeDeal.id,
              template_key: 'payment_receipt',
              amount: amt,
              payment_method: payMethod,
              transaction_reference: payRef.trim(),
              payment_date: payDate,
              currency_symbol: currency,
            }),
          }).catch(() => {});
        }
        notify(_t("Recorded"), res.message || 'Installment recorded.');
        setPayAmount('');
        setPayRef('');
        setPayRemarks('');
        await loadInstallments(finalizeDeal.id);
        loadDeals();
      } else {
        notify(_t("Error"), res.error || 'Could not record payment.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSavingPayment(false);
    }
  };

  const handleDeletePayment = async (p: any) => {
    const ok = await confirmAction(_t("Remove Installment"), `Delete payment of ${formatMoney(p.amount, currency)}?`, 'Remove', true);
    if (!ok) return;
    try {
      const res = await apiFetch(`/payments?id=${p.id}`, { method: 'DELETE' });
      if (res.success && finalizeDeal) {
        notify(_t("Deleted"), _t("Installment removed."));
        await loadInstallments(finalizeDeal.id);
        loadDeals();
      } else {
        notify(_t("Error"), res.error || 'Could not delete payment.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={filtered}
        keyExtractor={(d) => String(d.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadDeals} />}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 28 }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard label={_t("Sales Revenue")} value={formatMoney(kpis.totalRev, currency)} icon={<IndianRupee size={16} color={colors.accent} />} />
              <KpiCard label={_t("Received")} value={formatMoney(kpis.received, currency)} icon={<Wallet size={16} color={colors.success} />} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard label={_t("Outstanding")} value={formatMoney(kpis.outstanding, currency)} icon={<Clock size={16} color={colors.warning} />} />
              <KpiCard label={_t("Sales Done")} value={kpis.completed} icon={<CheckCircle2 size={16} color={colors.success} />} />
            </View>

            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <FieldInput value={search} onChangeText={setSearch} placeholder={_t("Search closed deals by client, source, rep...")} />
              </View>
              <TouchableOpacity
                onPress={loadDeals}
                style={{
                  height: 44,
                  width: 44,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.card,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <RefreshCw size={16} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>
        }
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? _t("Loading closed-won deals...") : _t("No closed deals found.")}
            </Text>
          </Card>
        }
        renderItem={({ item: d }) => {
          const val = getLeadValue(d);
          const paid = parseFloat(String(d.received_payment ?? 0)) || 0;
          const paySt = d.payment_status || (paid >= val && val > 0 ? 'Fully Paid' : paid > 0 ? 'Partially Paid' : 'Unpaid');
          return (
            <Card style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, flex: 1 }}>{d.name}</Text>
                <Badge
                  label={paySt}
                  tone={paySt === 'Fully Paid' ? 'success' : paySt === 'Partially Paid' ? 'warning' : 'danger'}
                />
              </View>

              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {getLeadPhone(d) || d.email || 'No contact'} • {d.source || 'Direct'}
                {!isSA ? ` • Rep: ${d.agent || 'Unassigned'}` : ''}
              </Text>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.success }}>
                  {_t("Collected:")} {formatMoney(paid, currency)} / {formatMoney(val, currency)}
                </Text>
                <Badge label={d.sales_status || 'Pending'} tone={d.sales_status === 'Sales Done' ? 'success' : 'info'} />
              </View>

              {d.finalization_remarks ? (
                <Text style={{ fontSize: 11, color: colors.textSubtle }}>{d.finalization_remarks}</Text>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 8, paddingTop: 4 }}>
                <Button
                  title={_t("Sale Log")}
                  variant="outline"
                  style={{ flex: 1, height: 34 }}
                  icon={<History size={13} color={colors.text} />}
                  onPress={() => setLogLead(d)}
                />
                <Button
                  title={_t("Finalize & Payments")}
                  style={{ flex: 1, height: 34 }}
                  icon={<CreditCard size={13} color={colors.primaryText} />}
                  onPress={() => openFinalizeModal(d)}
                />
              </View>
            </Card>
          );
        }}
      />

      {/* Sale Log Drawer */}
      <LeadDetailSheetModal
        visible={Boolean(logLead)}
        lead={logLead}
        onClose={() => setLogLead(null)}
        onEdit={() => {}}
        onOpenStageTransition={() => {}}
        onOpenAi={() => {}}
        onOpenProposal={() => {}}
        onOpenConvert={() => {}}
        onRefreshLeadList={loadDeals}
      />

      {/* Finalize Sale & Installments Modal */}
      <KeyboardModal
        visible={Boolean(finalizeDeal)}
        onRequestClose={() => setFinalizeDeal(null)}
      >
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                  {_t("Finalize Sale:")} {finalizeDeal?.name}
                </Text>
                <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Fulfillment & Installment Collections")}</Text>
              </View>
              <TouchableOpacity onPress={() => setFinalizeDeal(null)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 20 }}>
              {/* Financial Breakdown */}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <KpiCard label={_t("Deal Value")} value={formatMoney(dealTotalValue, currency)} />
                <KpiCard label={_t("Collected")} value={formatMoney(dealTotalCollected, currency)} />
                <KpiCard label={_t("Due")} value={formatMoney(dealDueBalance, currency)} />
              </View>

              {/* Fulfillment Status Form */}
              <Card style={{ gap: 10, backgroundColor: colors.cardMuted }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{_t("Deal Execution & Delivery")}</Text>
                {isLockedForSA ? (
                  <Badge label={_t("Locked: Sales Done verified by Admin")} tone="success" />
                ) : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {SALES_STATUSES.map((st) => (
                    <Button
                      key={st}
                      title={st}
                      disabled={isLockedForSA}
                      variant={salesStatus === st ? 'primary' : 'outline'}
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => setSalesStatus(st)}
                    />
                  ))}
                </View>
                <FieldInput
                  label={_t("Fulfillment Notes")}
                  value={fulfillRemarks}
                  onChangeText={setFulfillRemarks}
                  editable={!isLockedForSA}
                  multiline
                />
                {finalizeDeal?.email && !isLockedForSA ? (
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 11, color: colors.textMuted, flex: 1 }}>
                      {_t("Send fulfillment update email")}
                    </Text>
                    <Switch value={notifyFulfillmentEmail} onValueChange={setNotifyFulfillmentEmail} />
                  </View>
                ) : null}
                {!isLockedForSA ? (
                  <Button
                    title={_t("Save Fulfillment Status")}
                    loading={savingFulfillment}
                    onPress={handleSaveFulfillment}
                  />
                ) : null}
              </Card>

              {/* Payment Installments History */}
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                {_t("Payment Installments (")}{installments.length})
              </Text>
              {loadingPayments ? (
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Loading installments...")}</Text>
              ) : installments.length === 0 ? (
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("No installments recorded yet.")}</Text>
              ) : (
                installments.map((p) => (
                  <Card key={p.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: colors.success }}>
                        {formatMoney(p.amount, currency)} • {p.payment_method}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {_t("Ref:")} {p.transaction_reference} • {p.payment_date}
                      </Text>
                      {p.remarks ? <Text style={{ fontSize: 11, color: colors.textSubtle }}>{p.remarks}</Text> : null}
                    </View>
                    {!isSA ? (
                      <TouchableOpacity onPress={() => handleDeletePayment(p)} style={{ padding: 6 }}>
                        <Trash2 size={16} color={colors.danger} />
                      </TouchableOpacity>
                    ) : null}
                  </Card>
                ))
              )}

              {/* Add Installment Form */}
              {dealDueBalance > 0.01 && !isLockedForSA ? (
                <Card style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{_t("Record Installment")}</Text>
                    <Button
                      title={_t("Pay Full Due")}
                      variant="outline"
                      style={{ height: 28, paddingHorizontal: 10 }}
                      onPress={() => setPayAmount(String(dealDueBalance))}
                    />
                  </View>

                  <FieldInput
                    label={`Amount (${currency}) *`}
                    value={payAmount}
                    onChangeText={setPayAmount}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                  />

                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Payment Method")}</Text>
                  <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {PAYMENT_METHODS.map((pm) => (
                      <Button
                        key={pm}
                        title={pm}
                        variant={payMethod === pm ? 'primary' : 'outline'}
                        style={{ height: 30, paddingHorizontal: 10 }}
                        onPress={() => setPayMethod(pm)}
                      />
                    ))}
                  </ScrollView>

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <FieldInput label={_t("Date (YYYY-MM-DD) *")} value={payDate} onChangeText={setPayDate} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <FieldInput
                        label={_t("Reference / UTR *")}
                        value={payRef}
                        onChangeText={setPayRef}
                        placeholder={_t("TXN-...")}
                      />
                    </View>
                  </View>

                  <FieldInput label={_t("Remarks")} value={payRemarks} onChangeText={setPayRemarks} />

                  {finalizeDeal?.email ? (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 11, color: colors.textMuted, flex: 1 }}>{_t("Send official receipt email")}</Text>
                      <Switch value={sendReceiptEmail} onValueChange={setSendReceiptEmail} />
                    </View>
                  ) : null}

                  <Button
                    title={_t("Record Payment")}
                    loading={savingPayment}
                    icon={<Plus size={14} color={colors.primaryText} />}
                    onPress={handleAddPayment}
                  />
                </Card>
              ) : null}
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
