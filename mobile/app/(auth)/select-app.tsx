import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Briefcase,
  Users,
  Package,
  Calculator,
  MessageSquare,
  Headphones,
  MessageCircle,
  Settings,
  LogOut,
  ChevronRight,
} from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { useI18n } from '../../src/i18n/I18nContext';
import { Card, Badge, Button } from '../../src/components/ui/Primitives';
import { LanguageSwitcher } from '../../src/components/ui/LanguageSwitcher';

const APP_META: Record<
  string,
  { title: string; subtitle: string; color: string; route: string; Icon: React.ComponentType<any> }
> = {
  crm: {
    title: 'CRM & Leads',
    subtitle: 'Pipeline, leads, quotas, workflows & field visits',
    color: '#0284c7',
    route: '/(app)/leads',
    Icon: Briefcase,
  },
  hrms: {
    title: 'HRMS & Payroll',
    subtitle: 'Staff, biometric attendance, overtime & payslips',
    color: '#059669',
    route: '/(app)/hrms',
    Icon: Users,
  },
  inventory: {
    title: 'Inventory & Orders',
    subtitle: 'Products, warehouses, PO/SO & courier tracking',
    color: '#d97706',
    route: '/(app)/inventory',
    Icon: Package,
  },
  accounting: {
    title: 'Accounting & Ledger',
    subtitle: 'Invoices, bills, chart of accounts & statements',
    color: '#7c3aed',
    route: '/(app)/accounting',
    Icon: Calculator,
  },
  messaging: {
    title: 'Messaging Hub',
    subtitle: 'Bulk Mail, SMS & WhatsApp campaigns',
    color: '#0891b2',
    route: '/(app)/messaging',
    Icon: MessageSquare,
  },
  servicedesk: {
    title: 'ServiceDesk',
    subtitle: 'Support tickets, SLAs, materials & field funds',
    color: '#4f46e5',
    route: '/(app)/servicedesk',
    Icon: Headphones,
  },
};

export default function SelectAppScreen() {
  const router = useRouter();
  const { user, selectApp, logout } = useAuth();
  const { colors } = useTheme();
  const { t } = useI18n();

  const apps = user?.apps || [];

  const handleOpenApp = async (appId: string) => {
    await selectApp(appId);
    const meta = APP_META[appId];
    router.replace((meta?.route || `/(app)/${appId}`) as any);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text }}>
              {t('Select Workspace')}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
              {user?.first_name} {user?.last_name} • {user?.tenant_name || t('Organization')}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <LanguageSwitcher variant="header" />
            <Badge label={user?.role || 'User'} tone="info" />
          </View>
        </View>

        {apps.length === 0 ? (
          <Card style={{ gap: 10, alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{t('No Applications Provisioned')}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>
              {t('Contact your organization administrator to assign application licenses.')}
            </Text>
          </Card>
        ) : (
          <View style={{ gap: 12 }}>
            {apps.map((appId) => {
              const meta = APP_META[appId] || {
                title: appId.toUpperCase(),
                subtitle: 'Enterprise workspace module',
                color: colors.accent,
                Icon: Briefcase,
              };
              const IconComp = meta.Icon;
              return (
                <TouchableOpacity key={appId} activeOpacity={0.8} onPress={() => handleOpenApp(appId)}>
                  <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <View
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 12,
                        backgroundColor: meta.color + '18',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <IconComp size={22} color={meta.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{t(meta.title)}</Text>
                      <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>{t(meta.subtitle)}</Text>
                    </View>
                    <ChevronRight size={18} color={colors.textSubtle} />
                  </Card>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Quick Global Tools */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            title={t("Team Chat")}
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => router.push('/(app)/shared/chat')}
            icon={<MessageCircle size={16} color={colors.text} />}
          />
          <Button
            title={t("Settings")}
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => router.push('/(app)/shared/settings')}
            icon={<Settings size={16} color={colors.text} />}
          />
        </View>

        <Button
          title={t("Sign Out")}
          variant="danger"
          onPress={async () => {
            await logout();
            router.replace('/(auth)/login');
          }}
          icon={<LogOut size={16} color="#ffffff" />}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
