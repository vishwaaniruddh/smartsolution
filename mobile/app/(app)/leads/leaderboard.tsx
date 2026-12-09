import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {
  Trophy,
  IndianRupee,
  TrendingUp,
  Target,
  Activity,
  Award,
  RefreshCw,
  X,
  ChevronRight,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import { QuotaWidget } from '../../../src/components/leads/QuotaWidget';
import { formatMoney } from '../../../src/constants/leads';
import { useI18n } from '../../../src/i18n/I18nContext';

type PeriodKey = 'this_month' | 'this_quarter' | 'this_year' | 'all_time';
type RankSortKey = 'revenue' | 'win_rate' | 'deals_won' | 'quota_pct' | 'activities';

export default function LeaderboardScreen() {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';

  const [period, setPeriod] = useState<PeriodKey>('this_month');
  const [sortBy, setSortBy] = useState<RankSortKey>('revenue');
  const [summary, setSummary] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [showQuota, setShowQuota] = useState(false);
  const [selectedRep, setSelectedRep] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/leaderboard?period=${period}&sort_by=${sortBy}`);
      if (res.success) {
        setSummary(res.summary || null);
        setRows(Array.isArray(res.leaderboard) ? res.leaderboard : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [period, sortBy]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  const topThree = rows.slice(0, 3);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadLeaderboard} />}
      >
        {/* 4 Summary KPIs */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Team Revenue")}
            value={formatMoney(summary?.total_team_revenue, currency)}
            icon={<IndianRupee size={16} color={colors.success} />}
          />
          <KpiCard
            label={_t("Team Win Rate")}
            value={`${summary?.team_win_rate ?? 0}%`}
            subtitle={`${summary?.total_deals_won ?? 0} Won`}
            icon={<TrendingUp size={16} color={colors.accent} />}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={_t("Open Pipeline")}
            value={formatMoney(summary?.total_pipeline_value, currency)}
            icon={<Target size={16} color={colors.info} />}
          />
          <KpiCard
            label={_t("Top Performer")}
            value={summary?.top_performer?.name || '—'}
            subtitle={summary?.top_performer ? formatMoney(summary.top_performer.won_revenue, currency) : undefined}
            icon={<Trophy size={16} color={colors.warning} />}
          />
        </View>

        {/* Controls: Period, Quota Toggle, Refresh */}
        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {(
            [
              { k: 'this_month', l: 'This Month' },
              { k: 'this_quarter', l: 'Quarter' },
              { k: 'this_year', l: 'Year' },
              { k: 'all_time', l: 'All Time' },
            ] as { k: PeriodKey; l: string }[]
          ).map((p) => (
            <Button
              key={p.k}
              title={p.l}
              variant={period === p.k ? 'primary' : 'outline'}
              style={{ height: 32, paddingHorizontal: 10 }}
              onPress={() => setPeriod(p.k)}
            />
          ))}
          <Button
            title={_t("Quotas")}
            variant={showQuota ? 'primary' : 'outline'}
            style={{ height: 32, paddingHorizontal: 10 }}
            icon={<Target size={13} color={showQuota ? colors.primaryText : colors.accent} />}
            onPress={() => setShowQuota((v) => !v)}
          />
          <TouchableOpacity
            onPress={loadLeaderboard}
            style={{
              height: 32,
              width: 32,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.card,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RefreshCw size={14} color={colors.text} />
          </TouchableOpacity>
        </ScrollView>

        {showQuota ? <QuotaWidget /> : null}

        {/* Rank By Pills */}
        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {(
            [
              { k: 'revenue', l: 'Rank: Revenue' },
              { k: 'win_rate', l: 'Win Rate' },
              { k: 'deals_won', l: 'Deals Won' },
              { k: 'quota_pct', l: 'Quota %' },
              { k: 'activities', l: 'Activities' },
            ] as { k: RankSortKey; l: string }[]
          ).map((s) => (
            <Button
              key={s.k}
              title={s.l}
              variant={sortBy === s.k ? 'primary' : 'outline'}
              style={{ height: 30, paddingHorizontal: 10 }}
              onPress={() => setSortBy(s.k)}
            />
          ))}
        </ScrollView>

        {/* Podium Showcase (Top 3) */}
        {topThree.length > 0 ? (
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
              {_t("Podium Leaders")}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {topThree.map((rep, i) => {
                const medalTone = i === 0 ? 'warning' : i === 1 ? 'info' : 'neutral';
                return (
                  <TouchableOpacity key={rep.name} style={{ flex: 1 }} onPress={() => setSelectedRep(rep)}>
                    <Card style={{ gap: 6, padding: 10, borderColor: i === 0 ? colors.warning : colors.border }}>
                      <Badge label={`#${rep.rank}`} tone={medalTone} />
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                        {rep.name}
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: colors.success }}>
                        {formatMoney(rep.won_revenue, currency)}
                      </Text>
                      <Text style={{ fontSize: 10, color: colors.textSubtle }}>
                        {rep.deals_won} {_t("won •")} {rep.win_rate}%
                      </Text>
                    </Card>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Full Leaderboard Cards */}
        {rows.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {loading ? 'Calculating leaderboard...' : 'No sales representatives found.'}
            </Text>
          </Card>
        ) : (
          rows.map((rep) => {
            const pct = rep.quota_attainment_pct !== null && rep.quota_attainment_pct !== undefined
              ? Math.min(100, Math.max(0, Number(rep.quota_attainment_pct)))
              : null;

            return (
              <Card key={rep.name} style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <Badge label={`#${rep.rank}`} tone={rep.rank === 1 ? 'warning' : 'neutral'} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{rep.name}</Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>{rep.role}</Text>
                    </View>
                  </View>
                  <Button
                    title={_t("Scorecard")}
                    variant="outline"
                    style={{ height: 30, paddingHorizontal: 10 }}
                    icon={<ChevronRight size={13} color={colors.text} />}
                    onPress={() => setSelectedRep(rep)}
                  />
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View>
                    <Text style={{ fontSize: 10, color: colors.textSubtle }}>{_t("Revenue Won")}</Text>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.success }}>
                      {formatMoney(rep.won_revenue, currency)}
                    </Text>
                  </View>
                  <View>
                    <Text style={{ fontSize: 10, color: colors.textSubtle }}>{_t("Won / Lost")}</Text>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                      {rep.deals_won}W / {rep.deals_lost}L ({rep.win_rate}%)
                    </Text>
                  </View>
                  <View>
                    <Text style={{ fontSize: 10, color: colors.textSubtle }}>{_t("Pipeline")}</Text>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.accent }}>
                      {formatMoney(rep.pipeline_value, currency)}
                    </Text>
                  </View>
                </View>

                {pct !== null ? (
                  <View style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {_t("Quota Target:")} {formatMoney(rep.quota_target, currency)}
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: pct >= 100 ? colors.success : colors.accent }}>
                        {rep.quota_attainment_pct}%
                      </Text>
                    </View>
                    <View style={{ height: 6, borderRadius: 4, backgroundColor: colors.cardMuted, overflow: 'hidden' }}>
                      <View
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          backgroundColor: pct >= 100 ? colors.success : colors.accent,
                        }}
                      />
                    </View>
                  </View>
                ) : null}

                <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                  {_t("Open Deals:")} {rep.open_deals_count} {_t("• Touchpoints Logged:")} {rep.activities}
                </Text>
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* Detailed Rep Scorecard Modal */}
      <KeyboardModal
        visible={Boolean(selectedRep)}
        onRequestClose={() => setSelectedRep(null)}
      >
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Award size={18} color={colors.warning} />
                <View>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                    #{selectedRep?.rank} {selectedRep?.name}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>{selectedRep?.role}</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setSelectedRep(null)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <KpiCard label={_t("Won Revenue")} value={formatMoney(selectedRep?.won_revenue, currency)} />
                <KpiCard label={_t("Win Rate")} value={`${selectedRep?.win_rate ?? 0}%`} />
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <KpiCard label={_t("Avg Deal Size")} value={formatMoney(selectedRep?.avg_deal_size, currency)} />
                <KpiCard label={_t("Activities")} value={selectedRep?.activities ?? 0} icon={<Activity size={15} color={colors.info} />} />
              </View>

              {selectedRep?.quota_target > 0 ? (
                <Card style={{ gap: 6, backgroundColor: colors.cardMuted }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                    {_t("Target Quota Attainment (")}{selectedRep?.quota_attainment_pct ?? 0}%)
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>
                    {formatMoney(selectedRep?.won_revenue, currency)} {_t("achieved of")} {formatMoney(selectedRep?.quota_target, currency)}
                  </Text>
                </Card>
              ) : null}

              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{_t("Recent Won Opportunities")}</Text>
              {Array.isArray(selectedRep?.recent_wins) && selectedRep.recent_wins.length > 0 ? (
                selectedRep.recent_wins.map((w: any) => (
                  <Card key={w.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{w.name}</Text>
                      <Text style={{ fontSize: 10, color: colors.textSubtle }}>{w.date}</Text>
                    </View>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.success }}>
                      {formatMoney(w.value, currency)}
                    </Text>
                  </Card>
                ))
              ) : (
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("No recent wins recorded.")}</Text>
              )}
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
