import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { Card, SearchBar } from '../../src/components/ui/Primitives';
import {
  getSegregatedMoreSections,
  SegregatedMoreItem,
} from '../../src/config/navigation';
import { useI18n } from '../../src/i18n/I18nContext';

interface LiveHubCounts {
  openTasks: number;
  pendingApprovals: number;
  contactsCount: number;
}

export default function MobileMoreHubScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user, activeApp } = useAuth();
  const { colors } = useTheme();

  const role = user?.role || 'Admin';
  const resolvedApp = role === 'Superadmin' ? 'superadmin' : activeApp || 'crm';

  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [counts, setCounts] = useState<LiveHubCounts>({
    openTasks: 0,
    pendingApprovals: 0,
    contactsCount: 0,
  });

  const loadCounts = useCallback(async () => {
    if (resolvedApp !== 'crm') return;
    setRefreshing(true);
    try {
      const [tRes, aRes, cRes] = await Promise.all([
        apiFetch('/tasks').catch(() => null),
        apiFetch('/approvals').catch(() => null),
        apiFetch('/contacts').catch(() => null),
      ]);

      const openTasks =
        tRes?.success && Array.isArray(tRes.data)
          ? tRes.data.filter((t: any) => t.status !== 'Completed').length
          : 0;
      const pendingApprovals = Number(aRes?.kpis?.pending_count ?? 0) || 0;
      const contactsCount =
        cRes?.success && Array.isArray(cRes.data) ? cRes.data.length : 0;

      setCounts({ openTasks, pendingApprovals, contactsCount });
    } catch {
      // ignore offline or restricted endpoint
    } finally {
      setRefreshing(false);
    }
  }, [resolvedApp]);

  useEffect(() => {
    void loadCounts();
  }, [loadCounts]);

  const sections = useMemo(() => {
    const base = getSegregatedMoreSections(role, resolvedApp);
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base
      .map((sec) => ({
        ...sec,
        items: sec.items.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            _t(item.label).toLowerCase().includes(q) ||
            sec.title.toLowerCase().includes(q)
        ),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [role, resolvedApp, search, _t]);

  const renderBadgeOrSub = (item: SegregatedMoreItem) => {
    if (item.badgeKey === 'tasks' && counts.openTasks > 0) {
      return {
        pillText: `${counts.openTasks} ${_t('Open')}`,
        pillBg: colors.accentBg,
        pillFg: colors.accent,
      };
    }
    if (item.badgeKey === 'approvals' && counts.pendingApprovals > 0) {
      return {
        pillText: `${counts.pendingApprovals} ${_t('Pending')}`,
        pillBg: colors.dangerBg,
        pillFg: colors.danger,
      };
    }
    if (item.badgeKey === 'live') {
      return {
        liveDot: true,
        pillText: _t('Live'),
        pillBg: colors.successBg,
        pillFg: colors.success,
      };
    }
    if (item.badgeKey === 'contacts' && counts.contactsCount > 0) {
      return {
        subText: `${counts.contactsCount} ${_t('Accounts')}`,
      };
    }
    return {};
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 92 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadCounts} />}
    >
      {/* Voice-Enabled Search Bar */}
      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder={_t("Search tasks, tools, settings...")}
        speechFieldId="more-hub-search"
      />

      {sections.length === 0 ? (
        <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
          <Text style={{ fontSize: 13.5, color: colors.textMuted }}>
            {_t("No matching screens found.")}
          </Text>
        </Card>
      ) : (
        sections.map((section) => (
          <View key={section.id} style={{ gap: 10 }}>
            <Text
              style={{
                fontSize: 11,
                fontWeight: '700',
                letterSpacing: 0.8,
                color: colors.textSubtle,
                textTransform: 'uppercase',
              }}
            >
              {_t(section.title)}
            </Text>

            {/* BENTO 2x2 GRID (Daily Execution) */}
            {section.layout === 'bento' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {section.items.map((item) => {
                  const IconComp = item.icon;
                  const meta = renderBadgeOrSub(item);
                  const tint = item.accentColor || colors.text;

                  return (
                    <TouchableOpacity
                      key={item.to}
                      activeOpacity={0.82}
                      onPress={() => router.push(item.to as any)}
                      style={{ width: '48.3%' }}
                    >
                      <Card
                        accentColor={item.accentColor}
                        style={{
                          padding: 13,
                          paddingLeft: item.accentColor ? 15 : 13,
                          minHeight: 106,
                          justifyContent: 'space-between',
                          gap: 10,
                          borderRadius: 14,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <View
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 10,
                              backgroundColor: item.accentColor ? `${tint}14` : colors.cardMuted,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <IconComp size={17} color={tint} />
                          </View>

                          {meta.pillText ? (
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 4,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderRadius: 999,
                                backgroundColor: meta.pillBg,
                              }}
                            >
                              {meta.liveDot ? (
                                <View
                                  style={{
                                    width: 6,
                                    height: 6,
                                    borderRadius: 3,
                                    backgroundColor: meta.pillFg,
                                  }}
                                />
                              ) : null}
                              <Text style={{ fontSize: 10.5, fontWeight: '800', color: meta.pillFg }} numberOfLines={1}>
                                {meta.pillText}
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        <View style={{ gap: 2 }}>
                          <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.text }} numberOfLines={2}>
                            {_t(item.label)}
                          </Text>
                          {meta.subText ? (
                            <Text style={{ fontSize: 11.5, color: colors.textMuted }} numberOfLines={1}>
                              {meta.subText}
                            </Text>
                          ) : null}
                        </View>
                      </Card>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}

            {/* TWO-COLUMN COMPACT TILES (Insights / Automation) */}
            {section.layout === 'two-col' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {section.items.map((item) => {
                  const IconComp = item.icon;
                  return (
                    <TouchableOpacity
                      key={item.to}
                      activeOpacity={0.82}
                      onPress={() => router.push(item.to as any)}
                      style={{ width: '48.3%' }}
                    >
                      <Card
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 12,
                          borderRadius: 13,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 10,
                          minHeight: 58,
                        }}
                      >
                        <View
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 9.5,
                            backgroundColor: colors.cardMuted,
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <IconComp size={16} color={colors.accent} />
                        </View>
                        <Text
                          style={{ flex: 1, fontSize: 13, fontWeight: '700', color: colors.text }}
                          numberOfLines={2}
                        >
                          {_t(item.label)}
                        </Text>
                      </Card>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}

            {/* GROUPED LIST CARD (Administration & Settings) */}
            {section.layout === 'list' ? (
              <Card style={{ padding: 0, borderRadius: 14, overflow: 'hidden' }}>
                {section.items.map((item, idx) => {
                  const IconComp = item.icon;
                  return (
                    <TouchableOpacity
                      key={item.to}
                      activeOpacity={0.75}
                      onPress={() => router.push(item.to as any)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingHorizontal: 14,
                        paddingVertical: 13,
                        borderBottomWidth: idx < section.items.length - 1 ? 1 : 0,
                        borderBottomColor: colors.borderSubtle,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 }}>
                        <IconComp size={17} color={colors.textMuted} />
                        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }} numberOfLines={1}>
                          {_t(item.label)}
                        </Text>
                      </View>
                      <ChevronRight size={16} color={colors.textSubtle} />
                    </TouchableOpacity>
                  );
                })}
              </Card>
            ) : null}
          </View>
        ))
      )}
    </ScrollView>
  );
}
