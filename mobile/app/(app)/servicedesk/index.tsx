import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { Headphones, AlertCircle } from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, KpiCard } from '../../../src/components/ui/Primitives';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function ServiceDeskModuleScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/servicedesk/tickets');
      if (res.success && Array.isArray(res.data)) setTickets(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const openCount = tickets.filter((t) => !['Resolved', 'Closed'].includes(t.status)).length;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadTickets} />}
    >
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <KpiCard label={_t("Total Tickets")} value={tickets.length} icon={<Headphones size={18} color={colors.accent} />} />
        <KpiCard label={_t("Open Queue")} value={openCount} icon={<AlertCircle size={18} color={colors.warning} />} />
      </View>

      {tickets.slice(0, 30).map((t) => (
        <Card key={t.id} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, flex: 1 }} numberOfLines={1}>
              {t.ticket_number ? `#${t.ticket_number} · ` : ''}
              {t.subject || t.title || 'Support Ticket'}
            </Text>
            <Badge
              label={t.status || 'Open'}
              tone={t.status === 'Resolved' || t.status === 'Closed' ? 'success' : 'warning'}
            />
          </View>
          <Text style={{ fontSize: 11, color: colors.textMuted }}>
            {_t("Priority:")} {t.priority || 'Medium'} • {t.requester_name || t.customer_name || 'Client'}
          </Text>
        </Card>
      ))}
    </ScrollView>
  );
}
