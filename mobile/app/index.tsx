import React from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { useTheme } from '../src/context/ThemeContext';
import { useI18n } from '../src/i18n/I18nContext';

const APP_ROUTE_MAP: Record<string, string> = {
  crm: '/(app)/leads',
  leads: '/(app)/leads',
  hrms: '/(app)/hrms',
  inventory: '/(app)/inventory',
  accounting: '/(app)/accounting',
  messaging: '/(app)/messaging',
  servicedesk: '/(app)/servicedesk',
};

export default function IndexGate() {
  const { t: _t } = useI18n();
  const { user, loading, activeApp } = useAuth();
  const { colors } = useTheme();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg, gap: 12 }}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Loading Dhurandhar ERP...")}</Text>
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role === 'Superadmin') {
    return <Redirect href="/(app)/superadmin" />;
  }

  const apps = user.apps || [];
  if (apps.length === 0) {
    return <Redirect href="/(auth)/select-app" />;
  }

  const targetApp = activeApp && apps.includes(activeApp) ? activeApp : apps.length === 1 ? apps[0] : null;
  if (!targetApp) {
    return <Redirect href="/(auth)/select-app" />;
  }

  const targetRoute = APP_ROUTE_MAP[targetApp] || '/(auth)/select-app';
  return <Redirect href={targetRoute as any} />;
}
