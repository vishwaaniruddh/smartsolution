import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { Mail, MessageSquare } from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, KpiCard } from '../../../src/components/ui/Primitives';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function MessagingModuleScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMessaging = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/messaging');
      if (res.success && Array.isArray(res.data)) setLogs(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMessaging();
  }, [loadMessaging]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadMessaging} />}
    >
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <KpiCard label={_t("Dispatches")} value={logs.length} icon={<MessageSquare size={18} color={colors.accent} />} />
        <KpiCard label={_t("Channels")} value="Mail / SMS / WA" icon={<Mail size={18} color={colors.success} />} />
      </View>

      {logs.slice(0, 25).map((item, idx) => (
        <Card key={item.id || idx} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
              {item.recipient || item.to_address || 'Broadcast'}
            </Text>
            <Badge label={item.channel || item.type || 'MSG'} tone="info" />
          </View>
          <Text style={{ fontSize: 12, color: colors.textMuted }} numberOfLines={2}>
            {item.subject || item.message || '—'}
          </Text>
        </Card>
      ))}
    </ScrollView>
  );
}
