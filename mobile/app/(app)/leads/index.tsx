import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Linking,
} from 'react-native';
import Svg, { Path, Circle, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  TrendingUp,
  Target,
  Award,
  Activity,
  Download,
  RefreshCw,
  ArrowRight,
  Phone,
  SquarePen,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, SearchBar } from '../../../src/components/ui/Primitives';
import { QuotaWidget } from '../../../src/components/leads/QuotaWidget';
import {
  PIPELINE_STAGES,
  STAGE_WIN_PROBABILITY,
  normalizeStage,
  getStageTone,
  getLeadValue,
  formatMoney,
  buildLeadsCsv,
  subscribeLeadSaved,
} from '../../../src/constants/leads';
import { exportCsvContent } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type TimeRange = '30d' | '90d' | '6m' | 'ytd' | 'all';
type ChartMetric = 'revenue' | 'pipeline' | 'deals';
type RepSortKey = 'revenue' | 'winRate' | 'deals';

export default function LeadsDashboardScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';

  const [leads, setLeads] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [timeRange, setTimeRange] = useState<TimeRange>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showQuota, setShowQuota] = useState(false);
  const [chartMetric] = useState<ChartMetric>('revenue');
  const [repSort, setRepSort] = useState<RepSortKey>('revenue');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, aRes] = await Promise.all([
        apiFetch('/leads').catch(() => ({ success: false })),
        apiFetch('/activities').catch(() => ({ success: false })),
      ]);
      if (lRes?.success && Array.isArray(lRes.data)) setLeads(lRes.data);
      if (aRes?.success && Array.isArray(aRes.data)) setActivities(aRes.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => subscribeLeadSaved(loadData), [loadData]);

  const scopedLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = new Date();
    let cutoff = new Date(0);
    if (timeRange === '30d') cutoff = new Date(now.getTime() - 30 * 86400000);
    else if (timeRange === '90d') cutoff = new Date(now.getTime() - 90 * 86400000);
    else if (timeRange === '6m') cutoff = new Date(now.getTime() - 180 * 86400000);
    else if (timeRange === 'ytd') cutoff = new Date(now.getFullYear(), 0, 1);

    return leads.filter((l) => {
      if (timeRange !== 'all') {
        if (!l.created_at) return false;
        const d = new Date(String(l.created_at).replace(' ', 'T'));
        if (isNaN(d.getTime()) || d < cutoff) return false;
      }
      if (!q) return true;
      return `${l.name || ''} ${l.company || ''} ${l.agent || ''} ${l.status || ''} ${l.source || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [leads, timeRange, searchQuery]);

  const metrics = useMemo(() => {
    let totalPipeline = 0;
    let wonRevenue = 0;
    let wonCount = 0;
    let lostCount = 0;
    let openPipeline = 0;
    let weightedForecast = 0;

    scopedLeads.forEach((l) => {
      const val = getLeadValue(l);
      const stage = normalizeStage(l.status);
      totalPipeline += val;
      if (stage === 'Closed') {
        wonRevenue += val;
        wonCount++;
        weightedForecast += val;
      } else if (stage === 'Lost') {
        lostCount++;
      } else {
        openPipeline += val;
        weightedForecast += val * ((STAGE_WIN_PROBABILITY[stage] || 10) / 100);
      }
    });

    const resolvedCount = wonCount + lostCount;
    const winRate = resolvedCount > 0 ? Math.round((wonCount / resolvedCount) * 100) : 0;
    const acv = wonCount > 0 ? Math.round(wonRevenue / wonCount) : 0;
    return {
      totalLeads: scopedLeads.length,
      totalPipeline,
      wonRevenue,
      wonCount,
      winRate,
      weightedForecast,
      acv,
      openPipeline,
    };
  }, [scopedLeads]);

  // Monthly 6-period chart series
  const monthlySeries = useMemo(() => {
    const map: Record<string, { label: string; revenue: number; pipeline: number; deals: number }> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      map[key] = { label: d.toLocaleDateString('en-US', { month: 'short' }), revenue: 0, pipeline: 0, deals: 0 };
    }
    scopedLeads.forEach((l) => {
      const key = String(l.created_at || '').slice(0, 7);
      if (map[key]) {
        const val = getLeadValue(l);
        map[key].pipeline += val;
        map[key].deals += 1;
        if (normalizeStage(l.status) === 'Closed') map[key].revenue += val;
      }
    });
    return Object.values(map);
  }, [scopedLeads]);

  const stageFunnel = useMemo(() => {
    const total = scopedLeads.length || 1;
    return PIPELINE_STAGES.map((st) => {
      const subset = scopedLeads.filter((l) => normalizeStage(l.status) === st);
      const sum = subset.reduce((s, l) => s + getLeadValue(l), 0);
      return {
        stage: st,
        count: subset.length,
        value: sum,
        pct: Math.round((subset.length / total) * 100),
      };
    });
  }, [scopedLeads]);

  const sourcesBreakdown = useMemo(() => {
    const map: Record<string, { source: string; count: number; value: number }> = {};
    scopedLeads.forEach((l) => {
      const src = l.source || 'Direct';
      if (!map[src]) map[src] = { source: src, count: 0, value: 0 };
      map[src].count += 1;
      map[src].value += getLeadValue(l);
    });
    return Object.values(map).sort((a, b) => b.value - a.value);
  }, [scopedLeads]);

  const repsMatrix = useMemo(() => {
    const map: Record<string, { agent: string; deals: number; won: number; resolved: number; revenue: number }> = {};
    scopedLeads.forEach((l) => {
      const ag = l.agent || 'Unassigned';
      if (!map[ag]) map[ag] = { agent: ag, deals: 0, won: 0, resolved: 0, revenue: 0 };
      map[ag].deals += 1;
      const st = normalizeStage(l.status);
      if (st === 'Closed') {
        map[ag].won += 1;
        map[ag].resolved += 1;
        map[ag].revenue += getLeadValue(l);
      } else if (st === 'Lost') {
        map[ag].resolved += 1;
      }
    });
    return Object.values(map)
      .map((r) => ({ ...r, winRate: r.resolved > 0 ? Math.round((r.won / r.resolved) * 100) : 0 }))
      .sort((a, b) => b[repSort] - a[repSort]);
  }, [scopedLeads, repSort]);

  const recentWon = useMemo(
    () => scopedLeads.filter((l) => normalizeStage(l.status) === 'Closed').slice(0, 5),
    [scopedLeads]
  );

  const highValueLeads = useMemo(
    () =>
      [...scopedLeads]
        .filter((l) => normalizeStage(l.status) !== 'Lost')
        .sort((a, b) => getLeadValue(b) - getLeadValue(a))
        .slice(0, 3),
    [scopedLeads]
  );

  const chartW = 300;
  const chartH = 104;

  // SVG chart coordinates
  const chartPoints = useMemo(() => {
    const vals = monthlySeries.map((m) => m[chartMetric]);
    const max = Math.max(1, ...vals);
    return vals
      .map((v, i) => {
        const x = 14 + (i * (chartW - 28)) / Math.max(1, vals.length - 1);
        const y = chartH - 14 - (v / max) * (chartH - 26);
        return { x, y, val: v, label: monthlySeries[i].label };
      });
  }, [monthlySeries, chartMetric]);

  const chartLinePath = chartPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const chartAreaPath =
    chartPoints.length > 0
      ? `${chartLinePath} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${chartH - 12} L ${chartPoints[0].x.toFixed(1)} ${chartH - 12} Z`
      : '';

  const stageColorMap: Record<string, string> = {
    New: '#CBD5E1',
    Contacted: '#52525B',
    Qualified: '#1D4ED8',
    Closed: '#18181B',
    Lost: colors.danger,
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, gap: 14, paddingBottom: 88 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
    >
      {/* Row 1: Floating Capsule Timeframe Pills (30D / 90D / 6M / YTD / All) */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {(
          [
            { key: '30d', label: '30D' },
            { key: '90d', label: '90D' },
            { key: '6m', label: '6M' },
            { key: 'ytd', label: 'YTD' },
            { key: 'all', label: 'All' },
          ] as { key: TimeRange; label: string }[]
        ).map((opt) => {
          const active = timeRange === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              activeOpacity={0.8}
              onPress={() => setTimeRange(opt.key)}
              style={{
                paddingHorizontal: 16,
                paddingVertical: 7,
                borderRadius: 999,
                backgroundColor: active ? colors.primary : colors.card,
                borderWidth: 1,
                borderColor: active ? colors.primary : colors.border,
              }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? colors.primaryText : colors.textMuted }}>
                {_t(opt.label)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Row 2: Crisp Voice Search Bar (Left Search Icon + Input + Right Blue Mic) */}
      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder={_t("Search leads, deals, or accounts...")}
        speechFieldId="crm-dashboard-search"
      />

      {/* Card 1: Stitch WON REVENUE Hero Bento Card + Smooth Cobalt Curve + 2x2 Matrix */}
      <Card style={{ gap: 10, padding: 18, borderRadius: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.7, textTransform: 'uppercase', color: colors.textSubtle }}>
            {_t("WON REVENUE")}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingHorizontal: 9,
              paddingVertical: 3.5,
              borderRadius: 999,
              backgroundColor: colors.accentBg,
              borderWidth: 1,
              borderColor: colors.accentBorder,
            }}
          >
            <TrendingUp size={11} color={colors.accent} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.accent }}>
              {metrics.winRate}% {_t("Win Rate")}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Text style={{ fontSize: 32, fontWeight: '800', color: colors.text, letterSpacing: -1, fontVariant: ['tabular-nums'] }}>
            {formatMoney(metrics.wonRevenue, currency)}
          </Text>
          <Text style={{ fontSize: 12.5, color: colors.textMuted, fontWeight: '500' }}>
            {metrics.wonCount} {_t("Closed Deals")}
          </Text>
        </View>

        <Svg width="100%" height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
          <Defs>
            <LinearGradient id="crmChartGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={colors.accent} stopOpacity="0.22" />
              <Stop offset="100%" stopColor={colors.accent} stopOpacity="0.0" />
            </LinearGradient>
          </Defs>
          <Line x1={12} y1={chartH - 12} x2={chartW - 12} y2={chartH - 12} stroke={colors.borderSubtle} strokeDasharray="3 3" strokeWidth={1} />
          {chartAreaPath ? <Path d={chartAreaPath} fill="url(#crmChartGrad)" /> : null}
          {chartLinePath ? (
            <Path d={chartLinePath} fill="none" stroke={colors.accent} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          ) : null}
          {chartPoints.length > 0 ? (
            <Circle
              cx={chartPoints[chartPoints.length - 1].x}
              cy={chartPoints[chartPoints.length - 1].y}
              r="4.5"
              fill={colors.accent}
              stroke={colors.card}
              strokeWidth={1.8}
            />
          ) : null}
        </Svg>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }}>
          {chartPoints.map((p, idx) => {
            const isLatest = idx === chartPoints.length - 1;
            return (
              <Text
                key={idx}
                style={{
                  fontSize: 10.5,
                  fontWeight: isLatest ? '800' : '600',
                  color: isLatest ? colors.accent : colors.textSubtle,
                  textTransform: 'uppercase',
                  letterSpacing: 0.4,
                }}
              >
                {p.label}
              </Text>
            );
          })}
        </View>

        {/* Clean 2x2 Hairline Metric Matrix (matches Stitch 03) */}
        <View style={{ borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: 12, marginTop: 2 }}>
          <View style={{ flexDirection: 'row' }}>
            <TouchableOpacity
              onPress={() => router.push('/(app)/leads/leads')}
              style={{ flex: 1, paddingRight: 10, paddingBottom: 10, borderRightWidth: 1, borderRightColor: colors.borderSubtle }}
            >
              <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 0.65, textTransform: 'uppercase', color: colors.textSubtle }}>
                {_t("Total Pipeline")}
              </Text>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 3, fontVariant: ['tabular-nums'] }}>
                {formatMoney(metrics.totalPipeline, currency)}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(app)/leads/pipeline')}
              style={{ flex: 1, paddingLeft: 14, paddingBottom: 10 }}
            >
              <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 0.65, textTransform: 'uppercase', color: colors.textSubtle }}>
                {_t("Weighted Forecast")}
              </Text>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 3, fontVariant: ['tabular-nums'] }}>
                {formatMoney(metrics.weightedForecast, currency)}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.borderSubtle }}>
            <View style={{ flex: 1, paddingRight: 10, paddingTop: 10, borderRightWidth: 1, borderRightColor: colors.borderSubtle }}>
              <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 0.65, textTransform: 'uppercase', color: colors.textSubtle }}>
                {_t("Win Conversion")}
              </Text>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.accent, marginTop: 3, fontVariant: ['tabular-nums'] }}>
                {metrics.winRate}%
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => router.push('/(app)/leads/leads')}
              style={{ flex: 1, paddingLeft: 14, paddingTop: 10 }}
            >
              <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 0.65, textTransform: 'uppercase', color: colors.textSubtle }}>
                {_t("Active Deals")}
              </Text>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 3, fontVariant: ['tabular-nums'] }}>
                {metrics.totalLeads}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Card>

      {/* Card 2: Compact PIPELINE STAGES Bar + Dot Legend */}
      <Card style={{ gap: 10, padding: 16, borderRadius: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.7, textTransform: 'uppercase', color: colors.textSubtle }}>
            {_t("Pipeline Stages")}
          </Text>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] }}>
            {metrics.totalLeads} {_t("Deals")}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', height: 10, borderRadius: 6, overflow: 'hidden', backgroundColor: colors.cardMuted, gap: 2 }}>
          {stageFunnel.filter((s) => s.count > 0).map((s) => (
            <View key={s.stage} style={{ flex: Math.max(1, s.count), backgroundColor: stageColorMap[s.stage] || colors.accent }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingTop: 2 }}>
          {stageFunnel.slice(0, 5).map((s) => (
            <View key={s.stage} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: stageColorMap[s.stage] || colors.accent }} />
              <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}>
                {s.stage === 'Closed' ? _t('Won') : s.stage}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      {/* Section 3: HIGH-VALUE LEADS */}
      <View style={{ gap: 10, paddingTop: 2 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.7, textTransform: 'uppercase', color: colors.textMuted }}>
            {_t("High-Value Leads")}
          </Text>
          <TouchableOpacity onPress={() => router.push('/(app)/leads/leads')}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.accent }}>
              {_t("View all")}
            </Text>
          </TouchableOpacity>
        </View>

        {highValueLeads.length === 0 ? (
          <Card style={{ padding: 16 }}>
            <Text style={{ fontSize: 12.5, color: colors.textMuted }}>{_t("No matching leads.")}</Text>
          </Card>
        ) : (
          highValueLeads.map((l, idx) => {
            const ownerName = l.agent || 'Unassigned';
            const ownerInitials = ownerName
              .split(/\s+/)
              .slice(0, 2)
              .map((w: string) => w[0] || '')
              .join('')
              .toUpperCase() || 'U';
            const stage = normalizeStage(l.status);
            return (
              <Card key={l.id || idx} accentColor={idx === 0 ? colors.accent : undefined} style={{ gap: 10, padding: 15, borderRadius: 14 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text, letterSpacing: -0.2 }} numberOfLines={1}>
                        {l.name || l.company || 'Lead'}
                      </Text>
                      <Badge label={stage} tone={getStageTone(stage)} />
                    </View>
                    <Text style={{ fontSize: 12, color: colors.textMuted }} numberOfLines={1}>
                      {l.company || l.source || 'Direct'} • {l.status || stage}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] }}>
                    {formatMoney(getLeadValue(l), currency)}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.borderSubtle }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.cardMuted, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: colors.textMuted }}>{ownerInitials}</Text>
                    </View>
                    <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '500' }} numberOfLines={1}>
                      {ownerName} • {String(l.created_at || '').slice(0, 10) || _t('Recent')}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {l.phone ? (
                      <TouchableOpacity
                        onPress={() => void Linking.openURL(`tel:${l.phone}`)}
                        style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: colors.cardMuted, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Phone size={14} color={colors.text} />
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                      onPress={() => router.push('/(app)/leads/leads')}
                      style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: colors.cardMuted, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <SquarePen size={14} color={colors.text} />
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            );
          })
        )}
      </View>

      {/* Compact Tools Strip & Quota Toggle (below Stitch core fold) */}
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingTop: 4 }}>
        <Button
          title={_t("Quota Pacing")}
          variant={showQuota ? 'primary' : 'outline'}
          style={{ flex: 1, height: 36, paddingHorizontal: 10 }}
          icon={<Target size={14} color={showQuota ? colors.primaryText : colors.accent} />}
          onPress={() => setShowQuota((v) => !v)}
        />
        <Button
          title={_t("Export CSV")}
          variant="outline"
          style={{ height: 36, paddingHorizontal: 12 }}
          icon={<Download size={14} color={colors.text} />}
          onPress={() => exportCsvContent(`crm-dashboard-${timeRange}.csv`, buildLeadsCsv(scopedLeads))}
        />
        <TouchableOpacity
          onPress={loadData}
          activeOpacity={0.75}
          style={{
            height: 36,
            width: 36,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.card,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <RefreshCw size={15} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Collapsible Quota Pacing Widget */}
      {showQuota ? <QuotaWidget /> : null}

      {/* Source ROI Breakdown */}
      <Card style={{ gap: 8 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Lead Source Performance")}</Text>
        {sourcesBreakdown.slice(0, 6).map((src) => (
          <View
            key={src.source}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              paddingVertical: 6,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>
              {src.source} ({src.count})
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>
              {formatMoney(src.value, currency)}
            </Text>
          </View>
        ))}
      </Card>

      {/* Sales Reps Matrix */}
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Award size={16} color={colors.warning} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Rep Performance")}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {(
              [
                { k: 'revenue', l: 'Rev' },
                { k: 'winRate', l: 'Win%' },
                { k: 'deals', l: 'Deals' },
              ] as { k: RepSortKey; l: string }[]
            ).map((sk) => (
              <Button
                key={sk.k}
                title={sk.l}
                variant={repSort === sk.k ? 'primary' : 'outline'}
                style={{ height: 26, paddingHorizontal: 8 }}
                onPress={() => setRepSort(sk.k)}
              />
            ))}
          </View>
        </View>
        {repsMatrix.slice(0, 6).map((r, i) => (
          <View key={r.agent} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text, flex: 1 }}>
              #{i + 1} {r.agent} ({r.won}/{r.deals})
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, marginRight: 8 }}>{r.winRate}%</Text>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>
              {formatMoney(r.revenue, currency)}
            </Text>
          </View>
        ))}
      </Card>

      {/* Recent Closed-Won Spotlight */}
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Recent Closed-Won Deals")}</Text>
          <Button
            title={_t("View Closed")}
            variant="ghost"
            style={{ height: 28, paddingHorizontal: 8 }}
            icon={<ArrowRight size={13} color={colors.accent} />}
            onPress={() => router.push('/(app)/leads/sales')}
          />
        </View>
        {recentWon.length === 0 ? (
          <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("No closed-won contracts yet.")}</Text>
        ) : (
          recentWon.map((l) => (
            <View key={l.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{l.name}</Text>
                <Text style={{ fontSize: 11, color: colors.textSubtle }}>{l.agent || 'Unassigned'}</Text>
              </View>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.success }}>
                {formatMoney(getLeadValue(l), currency)}
              </Text>
            </View>
          ))
        )}
      </Card>

      {/* Live Interactions & Touchpoints */}
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Activity size={16} color={colors.info} />
          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Live Activity Stream")}</Text>
        </View>
        {activities.slice(0, 6).map((a, idx) => (
          <View key={a.id || idx} style={{ gap: 2, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Badge label={a.activity_type || 'Log'} tone="info" />
              <Text style={{ fontSize: 10, color: colors.textSubtle }}>{a.logged_at}</Text>
            </View>
            <Text style={{ fontSize: 12, color: colors.text }} numberOfLines={2}>{a.details}</Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}
