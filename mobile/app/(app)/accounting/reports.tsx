import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { useAuth } from '../../../src/context/AuthContext';
import { Card, KpiCard } from '../../../src/components/ui/Primitives';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function AccountingReportsScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/accounting/reports');
      if (res.success) setReport(res.data || res);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const sym = user?.currency_symbol || '₹';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
    >
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <KpiCard label={_t("Total Revenue")} value={`${sym}${Number(report?.total_revenue || 0).toLocaleString()}`} />
        <KpiCard label={_t("Total Expenses")} value={`${sym}${Number(report?.total_expenses || 0).toLocaleString()}`} />
      </View>
      <Card style={{ gap: 6 }}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
          {_t("Net Profit / Loss")}
        </Text>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.success }}>
          {sym}{Number(report?.net_profit || ((report?.total_revenue || 0) - (report?.total_expenses || 0))).toLocaleString()}
        </Text>
      </Card>
    </ScrollView>
  );
}
