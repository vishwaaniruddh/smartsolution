import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  Pressable,
} from 'react-native';
import { Slot, useRouter, usePathname, useGlobalSearchParams } from 'expo-router';
import {
  Menu,
  X,
  Grid,
  MessageCircle,
  Video,
  LogOut,
  ArrowLeftCircle,
  ChevronDown,
  ChevronRight,
  Sun,
  Moon,
  MapPin,
} from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { useI18n } from '../../src/i18n/I18nContext';
import { LanguageSwitcher } from '../../src/components/ui/LanguageSwitcher';
import {
  inferActiveAppFromPath,
  getNavItemsForWorkspace,
  getWorkspaceLabel,
  getHeaderTitle,
} from '../../src/config/navigation';

export default function AppShellLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useGlobalSearchParams<{ tab?: string }>();
  const insets = useSafeAreaInsets();
  const { user, activeApp, isImpersonating, returnToSuperadmin, logout } = useAuth();
  const { colors, setMode } = useTheme();
  const { t } = useI18n();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [openDropdowns, setOpenDropdowns] = useState<Record<string, boolean>>({});

  const role = user?.role || 'Admin';
  const isSuperadmin = role === 'Superadmin';
  const resolvedApp = inferActiveAppFromPath(pathname, activeApp);
  const navItems = getNavItemsForWorkspace(role, resolvedApp);
  const moduleSubtitle = getWorkspaceLabel(role, resolvedApp);
  const headerTitle = getHeaderTitle(pathname);

  const navigateTo = (route: string) => {
    setDrawerOpen(false);
    router.push(route as any);
  };

  const toggleDropdown = (label: string) => {
    setOpenDropdowns((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const isRouteActive = (route: string) => {
    const cleanTarget = route.replace('/(app)', '');
    const [targetPath, targetQuery] = cleanTarget.split('?');
    if (pathname !== targetPath) return false;
    if (targetQuery && targetQuery.includes('tab=structures')) {
      return searchParams.tab === 'structures';
    }
    if (targetPath === '/hrms/payroll' && !targetQuery && searchParams.tab === 'structures') {
      return false;
    }
    return true;
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }} edges={['top']}>
      {/* Impersonation Banner */}
      {isImpersonating ? (
        <View
          style={{
            backgroundColor: colors.warningBg,
            paddingHorizontal: 14,
            paddingVertical: 8,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottomWidth: 1,
            borderBottomColor: colors.warningBorder,
          }}
        >
          <Text style={{ fontSize: 12, fontWeight: '600', color: colors.warning, flex: 1 }}>
            {t('Impersonating')} {user?.tenant_name || user?.email}
          </Text>
          <TouchableOpacity
            onPress={async () => {
              await returnToSuperadmin();
              router.replace('/' as any);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              backgroundColor: colors.warning,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 6,
            }}
          >
            <ArrowLeftCircle size={13} color="#ffffff" />
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#ffffff' }}>{t('Exit')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Top Navigation Bar */}
      <View
        style={{
          height: 56,
          backgroundColor: colors.card,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          paddingHorizontal: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
          <TouchableOpacity
            onPress={() => setDrawerOpen(true)}
            activeOpacity={0.7}
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              backgroundColor: colors.cardMuted,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Menu size={19} color={colors.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text, letterSpacing: -0.3 }} numberOfLines={1}>
              {t(headerTitle)}
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '500', color: colors.textSubtle }} numberOfLines={1}>
              {user?.tenant_name || 'SAR Software'} • {t(moduleSubtitle)}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <LanguageSwitcher variant="header" />
          <TouchableOpacity
            onPress={() => setMode(colors.isDark ? 'light' : 'dark')}
            activeOpacity={0.7}
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.cardMuted,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {colors.isDark ? <Sun size={16} color={colors.warning} /> : <Moon size={15} color={colors.textMuted} />}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(app)/shared/tracking-map')}
            activeOpacity={0.7}
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.cardMuted,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MapPin size={15} color={colors.success} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(app)/shared/chat')}
            activeOpacity={0.7}
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.cardMuted,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MessageCircle size={15} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(app)/shared/meetings')}
            activeOpacity={0.7}
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.cardMuted,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Video size={15} color={colors.text} />
          </TouchableOpacity>
          {!isSuperadmin ? (
            <TouchableOpacity
              onPress={() => router.push('/(auth)/select-app')}
              activeOpacity={0.7}
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.cardMuted,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Grid size={15} color={colors.text} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Main Content */}
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Slot />
      </View>

      {/* Obsidian Sidebar Drawer */}
      <Modal visible={drawerOpen} animationType="fade" transparent statusBarTranslucent onRequestClose={() => setDrawerOpen(false)}>
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View
            style={{
              width: 286,
              backgroundColor: '#0B0F17',
              borderRightWidth: 1,
              borderRightColor: 'rgba(148, 163, 184, 0.14)',
              paddingTop: Math.max(insets.top, 20) + 12,
              paddingBottom: Math.max(insets.bottom, 16) + 8,
              justifyContent: 'space-between',
            }}
          >
            {/* Brand Header inside Sidebar */}
            <View
              style={{
                paddingHorizontal: 16,
                paddingBottom: 14,
                borderBottomWidth: 1,
                borderBottomColor: 'rgba(148, 163, 184, 0.14)',
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#F8FAFC', letterSpacing: -0.3 }} numberOfLines={1}>
                  {user?.tenant_name || 'SAR Software'}
                </Text>
                <Text style={{ fontSize: 11.5, color: '#94A3B8', marginTop: 2 }}>{t(moduleSubtitle)}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setDrawerOpen(false)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  backgroundColor: 'rgba(255,255,255,0.06)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={17} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            {/* Workspace-specific Menu List */}
            <ScrollView style={{ flex: 1, paddingHorizontal: 12, paddingTop: 10 }} showsVerticalScrollIndicator={false}>
              {navItems.map((item, idx) => {
                if ('isHeader' in item && item.isHeader) {
                  return (
                    <Text
                      key={`hdr-${idx}-${item.label}`}
                      style={{
                        fontSize: 10.5,
                        fontWeight: '700',
                        color: '#64748B',
                        textTransform: 'uppercase',
                        letterSpacing: 0.9,
                        marginTop: idx === 0 ? 6 : 16,
                        marginBottom: 6,
                        paddingHorizontal: 10,
                      }}
                    >
                      {t(item.label)}
                    </Text>
                  );
                }

                if ('isDropdown' in item && item.isDropdown) {
                  const IconComp = item.icon;
                  const expanded = Boolean(openDropdowns[item.label]);
                  return (
                    <View key={`dd-${idx}-${item.label}`}>
                      <TouchableOpacity
                        onPress={() => toggleDropdown(item.label)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingVertical: 10,
                          paddingHorizontal: 10,
                          borderRadius: 10,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <IconComp size={16} color="#94A3B8" />
                          <Text style={{ fontSize: 13.5, fontWeight: '500', color: '#E2E8F0' }}>{t(item.label)}</Text>
                        </View>
                        {expanded ? (
                          <ChevronDown size={15} color="#64748B" />
                        ) : (
                          <ChevronRight size={15} color="#64748B" />
                        )}
                      </TouchableOpacity>
                      {expanded ? (
                        <View style={{ paddingLeft: 18, borderLeftWidth: 1, borderLeftColor: 'rgba(148, 163, 184, 0.16)', marginLeft: 18, marginBottom: 4 }}>
                          {item.subItems.map((sub) => {
                            const SubIcon = sub.icon;
                            const active = isRouteActive(sub.to);
                            return (
                              <TouchableOpacity
                                key={sub.to}
                                onPress={() => navigateTo(sub.to)}
                                style={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  gap: 9,
                                  paddingVertical: 8.5,
                                  paddingHorizontal: 10,
                                  borderRadius: 8,
                                  backgroundColor: active ? 'rgba(59, 130, 246, 0.16)' : 'transparent',
                                }}
                              >
                                <SubIcon size={14} color={active ? '#60A5FA' : '#64748B'} />
                                <Text
                                  style={{
                                    fontSize: 12.5,
                                    fontWeight: active ? '600' : '500',
                                    color: active ? '#F8FAFC' : '#94A3B8',
                                  }}
                                >
                                  {t(sub.label)}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      ) : null}
                    </View>
                  );
                }

                const navLink = item as { to: string; label: string; icon: React.ComponentType<any> };
                const IconComp = navLink.icon;
                const active = isRouteActive(navLink.to);
                return (
                  <TouchableOpacity
                    key={navLink.to}
                    onPress={() => navigateTo(navLink.to)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      paddingVertical: 10,
                      paddingHorizontal: 10,
                      borderRadius: 10,
                      backgroundColor: active ? 'rgba(59, 130, 246, 0.16)' : 'transparent',
                      borderWidth: active ? 1 : 0,
                      borderColor: 'rgba(96, 165, 250, 0.25)',
                    }}
                  >
                    <IconComp size={16} color={active ? '#60A5FA' : '#94A3B8'} />
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: active ? '700' : '500',
                        color: active ? '#F8FAFC' : '#CBD5E1',
                      }}
                    >
                      {t(navLink.label)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Footer Controls */}
            <View
              style={{
                paddingTop: 12,
                paddingHorizontal: 16,
                borderTopWidth: 1,
                borderTopColor: 'rgba(148, 163, 184, 0.14)',
                gap: 6,
              }}
            >
              {!isSuperadmin && (user?.apps?.length || 0) > 1 ? (
                <TouchableOpacity
                  onPress={() => {
                    setDrawerOpen(false);
                    router.push('/(auth)/select-app');
                  }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}
                >
                  <Grid size={16} color="#94A3B8" />
                  <Text style={{ fontSize: 13, fontWeight: '600', color: '#E2E8F0' }}>{t('Switch Workspace')}</Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                onPress={async () => {
                  setDrawerOpen(false);
                  await logout();
                  router.replace('/(auth)/login');
                }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}
              >
                <LogOut size={16} color="#F87171" />
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#F87171' }}>{t('Sign Out')}</Text>
              </TouchableOpacity>
            </View>
          </View>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }} onPress={() => setDrawerOpen(false)} />
        </View>
      </Modal>
    </SafeAreaView>
  );
}
