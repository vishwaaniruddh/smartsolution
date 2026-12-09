import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import Svg, { Path, Circle, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  Users,
  IndianRupee,
  TrendingUp,
  Target,
  Award,
  Activity,
  Download,
  RefreshCw,
  ArrowRight,
  Percent,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, KpiCard, Badge, Button, SegmentedControl } from '../../../src/components/ui/Primitives';
import { QuotaWidget } from '../../../src/components/leads/QuotaWidget';
import {
  PIPELINE_STAGES,
  STAGE_WIN_PROBABILITY,
  normalizeStage,
  getLeadValue,
  formatMoney,
  buildLeadsCsv,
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
  const [showQuota, setShowQuota] = useState(false);
  const [chartMetric, setChartMetric] = useState<ChartMetric>('revenue');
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

  const scopedLeads = useMemo(() => {
    if (timeRange === 'all') return leads;
    const now = new Date();
    let cutoff = new Date(0);
    if (timeRange === '30d') cutoff = new Date(now.getTime() - 30 * 86400000);
    else if (timeRange === '90d') cutoff = new Date(now.getTime() - 90 * 86400000);
    else if (timeRange === '6m') cutoff = new Date(now.getTime() - 180 * 86400000);
    else if (timeRange === 'ytd') cutoff = new Date(now.getFullYear(), 0, 1);

    return leads.filter((l) => {
      if (!l.created_at) return false;
      const d = new Date(String(l.created_at).replace(' ', 'T'));
      return !isNaN(d.getTime()) && d >= cutoff;
    });
  }, [leads, timeRange]);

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

  const chartW = 300;
  const chartH = 108;

  // SVG chart coordinates
  const chartPoints = useMemo(() => {
    const vals = monthlySeries.map((m) => m[chartMetric]);
    const max = Math.max(1, ...vals);
    return vals
      .map((v, i) => {
        const x = 16 + (i * (chartW - 32)) / Math.max(1, vals.length - 1);
        const y = chartH - 14 - (v / max) * (chartH - 28);
        return { x, y, val: v, label: monthlySeries[i].label };
      });
  }, [monthlySeries, chartMetric]);

  const chartLinePath = chartPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const chartAreaPath =
    chartPoints.length > 0
      ? `${chartLinePath} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${chartH - 14} L ${chartPoints[0].x.toFixed(1)} ${chartH - 14} Z`
      : '';
  const chartStrokeColor =
    chartMetric === 'revenue' ? colors.success : chartMetric === 'pipeline' ? colors.accent : colors.purple;
  const stageColorMap: Record<string, string> = {
    New: colors.info,
    Contacted: colors.warning,
    Qualified: colors.purple,
    Proposal: colors.accent,
    Closed: colors.success,
    Lost: colors.danger,
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
    >
      {/* Executive Toolbar */}
      <View style={{ gap: 10 }}>
        <SegmentedControl
          value={timeRange}
          onChange={setTimeRange}
          options={[
            { key: '30d', label: '30D' },
            { key: '90d', label: '90D' },
            { key: '6m', label: '6M' },
            { key: 'ytd', label: 'YTD' },
            { key: 'all', label: 'All' },
          ]}
        />
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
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
      </View>

      {/* 6 Executive KPIs */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <KpiCard
          label={_t("Total Pipeline")}
          value={formatMoney(metrics.totalPipeline, currency)}
          subtitle={`${metrics.totalLeads} active leads →`}
          tone="accent"
          icon={<Users size={15} color={colors.accent} />}
          onPress={() => router.push('/(app)/leads/leads')}
        />
        <KpiCard
          label={_t("Closed Revenue")}
          value={formatMoney(metrics.wonRevenue, currency)}
          subtitle={`${metrics.wonCount} won deals →`}
          tone="success"
          icon={<IndianRupee size={15} color={colors.success} />}
          onPress={() => router.push('/(app)/leads/sales')}
        />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <KpiCard
          label={_t("Win Conversion")}
          value={`${metrics.winRate}%`}
          badge={metrics.winRate >= 40 ? _t("Healthy") : _t("Monitor")}
          progress={metrics.winRate}
          tone={metrics.winRate >= 40 ? 'success' : 'info'}
          icon={<Percent size={15} color={metrics.winRate >= 40 ? colors.success : colors.info} />}
        />
        <KpiCard
          label={_t("Weighted Forecast")}
          value={formatMoney(metrics.weightedForecast, currency)}
          subtitle={_t("Probability adjusted")}
          tone="warning"
          icon={<TrendingUp size={15} color={colors.warning} />}
          onPress={() => router.push('/(app)/leads/pipeline')}
        />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <KpiCard
          label={_t("Avg Deal (ACV)")}
          value={formatMoney(metrics.acv, currency)}
          subtitle={_t("Per closed contract")}
          tone="purple"
          icon={<Award size={15} color={colors.purple} />}
        />
        <KpiCard
          label={_t("In-Flight Cash")}
          value={formatMoney(metrics.openPipeline, currency)}
          subtitle={_t("Open opportunities")}
          tone="info"
          icon={<Activity size={15} color={colors.info} />}
        />
      </View>

      {/* Collapsible Quota Pacing Widget */}
      {showQuota ? <QuotaWidget /> : null}

      {/* Interactive Trend Chart */}
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{_t("6-Month Trajectory")}</Text>
            <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Monthly deal & revenue velocity")}</Text>
          </View>
          <Badge label={chartMetric === 'revenue' ? _t("Revenue") : chartMetric === 'pipeline' ? 'Pipeline' : 'Deals'} tone={chartMetric === 'revenue' ? 'success' : chartMetric === 'pipeline' ? 'accent' : 'purple'} />
        </View>
        <SegmentedControl
          value={chartMetric}
          onChange={setChartMetric}
          options={[
            { key: 'revenue', label: 'Won' },
            { key: 'pipeline', label: 'Volume' },
            { key: 'deals', label: 'Deals' },
          ]}
        />
        <Svg width="100%" height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
          <Defs>
            <LinearGradient id="crmChartGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={chartStrokeColor} stopOpacity="0.28" />
              <Stop offset="100%" stopColor={chartStrokeColor} stopOpacity="0.0" />
            </LinearGradient>
          </Defs>
          <Line x1={12} y1={chartH - 14} x2={chartW - 12} y2={chartH - 14} stroke={colors.border} strokeWidth={1} />
          <Line x1={12} y1={chartH / 2} x2={chartW - 12} y2={chartH / 2} stroke={colors.border} strokeDasharray="3 3" strokeWidth={0.9} />
          <Line x1={12} y1={14} x2={chartW - 12} y2={14} stroke={colors.border} strokeDasharray="3 3" strokeWidth={0.9} />
          {chartAreaPath ? <Path d={chartAreaPath} fill="url(#crmChartGrad)" /> : null}
          {chartLinePath ? (
            <Path d={chartLinePath} fill="none" stroke={chartStrokeColor} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          ) : null}
          {chartPoints.map((p, idx) => (
            <Circle key={idx} cx={p.x} cy={p.y} r="4" fill={colors.card} stroke={chartStrokeColor} strokeWidth={2.2} />
          ))}
        </Svg>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4, borderTopWidth: 1, borderTopColor: colors.borderSubtle }}>
          {chartPoints.map((p, idx) => (
            <View key={idx} style={{ alignItems: 'center', gap: 2 }}>
              <Text style={{ fontSize: 10, fontWeight: '600', color: colors.textSubtle }}>{p.label}</Text>
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] }}>
                {chartMetric === 'deals' ? p.val : formatMoney(p.val, currency)}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      {/* Pipeline Stage Funnel */}
      <Card style={{ gap: 12 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{_t("Pipeline Stage Funnel")}</Text>
        {stageFunnel.map((s) => {
          const barColor = stageColorMap[s.stage] || colors.accent;
          return (
            <View key={s.stage} style={{ gap: 5 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: barColor }} />
                  <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.text }}>
                    {s.stage} ({s.count})
                  </Text>
                </View>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted, fontVariant: ['tabular-nums'] }}>
                  {formatMoney(s.value, currency)} • {s.pct}%
                </Text>
              </View>
              <View style={{ height: 7, borderRadius: 999, backgroundColor: colors.cardMuted, overflow: 'hidden' }}>
                <View style={{ width: `${Math.max(4, s.pct)}%`, height: '100%', borderRadius: 999, backgroundColor: barColor }} />
              </View>
            </View>
          );
        })}
      </Card>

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
