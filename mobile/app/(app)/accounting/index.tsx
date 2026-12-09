import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { FileText, Receipt } from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { useAuth } from '../../../src/context/AuthContext';
import { Card, Badge, KpiCard } from '../../../src/components/ui/Primitives';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function AccountingModuleScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [bills, setBills] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAccounting = useCallback(async () => {
    setLoading(true);
    try {
      const [invRes, billRes] = await Promise.all([
        apiFetch('/accounting/invoices'),
        apiFetch('/accounting/bills'),
      ]);
      if (invRes.success && Array.isArray(invRes.data)) setInvoices(invRes.data);
      if (billRes.success && Array.isArray(billRes.data)) setBills(billRes.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounting();
  }, [loadAccounting]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAccounting} />}
    >
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <KpiCard label={_t("Invoices")} value={invoices.length} icon={<FileText size={18} color={colors.accent} />} />
        <KpiCard label={_t("Bills")} value={bills.length} icon={<Receipt size={18} color={colors.warning} />} />
      </View>

      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
        {_t("Recent Invoices")}
      </Text>

      {invoices.slice(0, 20).map((inv) => (
        <Card key={inv.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
              {inv.invoice_number || `INV-${inv.id}`}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
              {inv.customer_name || inv.client_name || 'Customer'}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
              {user?.currency_symbol || '₹'}{Number(inv.total_amount || inv.amount || 0).toLocaleString()}
            </Text>
            <Badge label={inv.status || 'Draft'} tone={inv.status === 'Paid' ? 'success' : 'warning'} />
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}
