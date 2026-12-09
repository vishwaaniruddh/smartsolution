import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import Svg, { Polyline, Circle } from 'react-native-svg';
import {
  BarChart3,
  TrendingUp,
  IndianRupee,
  Download,
  RefreshCw,
  Users,
  GitBranch,
  Activity,
  Wallet,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, KpiCard, Badge, Button } from '../../../src/components/ui/Primitives';
import {
  PIPELINE_STAGES,
  normalizeStage,
  getLeadValue,
  formatMoney,
  buildLeadsCsv,
} from '../../../src/constants/leads';
import { exportCsvContent } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type ReportTab = 'all' | 'velocity' | 'funnel' | 'agents' | 'sources' | 'collections' | 'heatmap';
type ReportRange = 'all' | '30d' | 'month' | 'quarter' | 'year';

export default function CRMReportsScreen() {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';

  const [leads, setLeads] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [range, setRange] = useState<ReportRange>('all');
  const [tab, setTab] = useState<ReportTab>('all');
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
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
    loadReports();
  }, [loadReports]);

  const scopedLeads = useMemo(() => {
    if (range === 'all') return leads;
    const now = new Date();
    let cutoff = new Date(0);
    if (range === '30d') cutoff = new Date(now.getTime() - 30 * 86400000);
    else if (range === 'month') cutoff = new Date(now.getFullYear(), now.getMonth(), 1);
    else if (range === 'quarter') {
      const qMonth = Math.floor(now.getMonth() / 3) * 3;
      cutoff = new Date(now.getFullYear(), qMonth, 1);
    } else if (range === 'year') cutoff = new Date(now.getFullYear(), 0, 1);

    return leads.filter((l) => {
      if (!l.created_at) return false;
      const d = new Date(String(l.created_at).replace(' ', 'T'));
      return !isNaN(d.getTime()) && d >= cutoff;
    });
  }, [leads, range]);

  const exec = useMemo(() => {
    let pipelineVol = 0;
    let wonRev = 0;
    let collected = 0;
    let wonCount = 0;
    let lostCount = 0;

    scopedLeads.forEach((l) => {
      const val = getLeadValue(l);
      const stage = normalizeStage(l.status);
      pipelineVol += val;
      if (stage === 'Closed') {
        wonRev += val;
        collected += parseFloat(String(l.received_payment ?? 0)) || 0;
        wonCount++;
      } else if (stage === 'Lost') {
        lostCount++;
      }
    });

    const outstanding = Math.max(0, wonRev - collected);
    const winRate = wonCount + lostCount > 0 ? Math.round((wonCount / (wonCount + lostCount)) * 100) : 0;
    const collRate = wonRev > 0 ? Math.round((collected / wonRev) * 100) : 0;
    const avgDeal = wonCount > 0 ? Math.round(wonRev / wonCount) : 0;

    return { pipelineVol, wonRev, collected, outstanding, winRate, collRate, avgDeal, wonCount };
  }, [scopedLeads]);

  const velocityRows = useMemo(() => {
    const map: Record<string, { label: string; leads: number; won: number; wonRev: number; pipelineVol: number }> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      map[key] = { label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }), leads: 0, won: 0, wonRev: 0, pipelineVol: 0 };
    }
    scopedLeads.forEach((l) => {
      const key = String(l.created_at || '').slice(0, 7);
      if (map[key]) {
        const val = getLeadValue(l);
        map[key].leads++;
        map[key].pipelineVol += val;
        if (normalizeStage(l.status) === 'Closed') {
          map[key].won++;
          map[key].wonRev += val;
        }
      }
    });
    return Object.values(map);
  }, [scopedLeads]);

  const funnelRows = useMemo(() => {
    const total = scopedLeads.length || 1;
    return PIPELINE_STAGES.map((st) => {
      const list = scopedLeads.filter((l) => normalizeStage(l.status) === st);
      const val = list.reduce((s, l) => s + getLeadValue(l), 0);
      return { stage: st, count: list.length, val, pct: Math.round((list.length / total) * 100) };
    });
  }, [scopedLeads]);

  const agentRows = useMemo(() => {
    const map: Record<string, { agent: string; won: number; open: number; lost: number; revenue: number }> = {};
    scopedLeads.forEach((l) => {
      const ag = l.agent || 'Unassigned';
      if (!map[ag]) map[ag] = { agent: ag, won: 0, open: 0, lost: 0, revenue: 0 };
      const st = normalizeStage(l.status);
      if (st === 'Closed') {
        map[ag].won++;
        map[ag].revenue += getLeadValue(l);
      } else if (st === 'Lost') {
        map[ag].lost++;
      } else {
        map[ag].open++;
      }
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue);
  }, [scopedLeads]);

  const sourceRows = useMemo(() => {
    const map: Record<string, { source: string; total: number; won: number; revenue: number }> = {};
    scopedLeads.forEach((l) => {
      const src = l.source || 'Direct';
      if (!map[src]) map[src] = { source: src, total: 0, won: 0, revenue: 0 };
      map[src].total++;
      if (normalizeStage(l.status) === 'Closed') {
        map[src].won++;
        map[src].revenue += getLeadValue(l);
      }
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue);
  }, [scopedLeads]);

  const closedDeals = useMemo(
    () => scopedLeads.filter((l) => normalizeStage(l.status) === 'Closed'),
    [scopedLeads]
  );

  const heatmapStats = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const counts: Record<string, number> = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0 };
    activities.forEach((a) => {
      if (!a.logged_at) return;
      const d = new Date(String(a.logged_at).replace(' ', 'T'));
      if (isNaN(d.getTime())) return;
      const name = d.toLocaleDateString('en-US', { weekday: 'short' });
      if (counts[name] !== undefined) counts[name]++;
    });
    const max = Math.max(1, ...Object.values(counts));
    return days.map((day) => ({ day, count: counts[day], ratio: counts[day] / max }));
  }, [activities]);

  const velPoints = useMemo(() => {
    const max = Math.max(1, ...velocityRows.map((v) => v.wonRev));
    return velocityRows.map((v, idx) => ({
      x: 15 + (idx * 250) / Math.max(1, velocityRows.length - 1),
      y: 80 - (v.wonRev / max) * 65,
    }));
  }, [velocityRows]);

  const showSection = (key: ReportTab) => tab === 'all' || tab === key;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadReports} />}
    >
      {/* Range & Export Bar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {(
          [
            { k: 'all', l: 'All Time' },
            { k: '30d', l: '30 Days' },
            { k: 'month', l: 'This Month' },
            { k: 'quarter', l: 'Quarter' },
            { k: 'year', l: 'This Year' },
          ] as { k: ReportRange; l: string }[]
        ).map((r) => (
          <Button
            key={r.k}
            title={r.l}
            variant={range === r.k ? 'primary' : 'outline'}
            style={{ height: 32, paddingHorizontal: 10 }}
            onPress={() => setRange(r.k)}
          />
        ))}
        <Button
          title={_t("Export Report")}
          variant="outline"
          style={{ height: 32, paddingHorizontal: 10 }}
          icon={<Download size={13} color={colors.text} />}
          onPress={() => exportCsvContent(`crm-report-${range}.csv`, buildLeadsCsv(scopedLeads))}
        />
        <TouchableOpacity
          onPress={loadReports}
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

      {/* 7 Segmented Report Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {(
          [
            { k: 'all', l: 'All Reports' },
            { k: 'velocity', l: '1. Velocity' },
            { k: 'funnel', l: '2. Funnel' },
            { k: 'agents', l: '3. Agents' },
            { k: 'sources', l: '4. Sources ROI' },
            { k: 'collections', l: '5. Collections' },
            { k: 'heatmap', l: '6. Heatmap' },
          ] as { k: ReportTab; l: string }[]
        ).map((t) => (
          <Button
            key={t.k}
            title={t.l}
            variant={tab === t.k ? 'primary' : 'outline'}
            style={{ height: 32, paddingHorizontal: 10 }}
            onPress={() => setTab(t.k)}
          />
        ))}
      </ScrollView>

      {/* 5 Executive KPI Cards */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <KpiCard label={_t("Pipeline Vol")} value={formatMoney(exec.pipelineVol, currency)} icon={<BarChart3 size={16} color={colors.accent} />} />
        <KpiCard label={_t("Won Revenue")} value={formatMoney(exec.wonRev, currency)} subtitle={`${exec.winRate}% Win`} icon={<TrendingUp size={16} color={colors.success} />} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <KpiCard label={_t("Collected")} value={formatMoney(exec.collected, currency)} subtitle={`${exec.collRate}% Rate`} icon={<Wallet size={16} color={colors.info} />} />
        <KpiCard label={_t("Outstanding")} value={formatMoney(exec.outstanding, currency)} subtitle={`Avg: ${formatMoney(exec.avgDeal, currency)}`} icon={<IndianRupee size={16} color={colors.warning} />} />
      </View>

      {/* 1. REVENUE VELOCITY */}
      {showSection('velocity') ? (
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{_t("1. Revenue Velocity (6 Months)")}</Text>
          <Svg width="100%" height={90} viewBox="0 0 280 90">
            <Polyline
              fill="none"
              stroke={colors.success}
              strokeWidth="2.5"
              points={velPoints.map((p) => `${p.x},${p.y}`).join(' ')}
            />
            {velPoints.map((p, i) => (
              <Circle key={i} cx={p.x} cy={p.y} r="3" fill={colors.success} />
            ))}
          </Svg>
          {velocityRows.map((v) => (
            <View key={v.label} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>{v.label}</Text>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Leads:")} {v.leads} {_t("• Won:")} {v.won}</Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>{formatMoney(v.wonRev, currency)}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {/* 2. PIPELINE FUNNEL */}
      {showSection('funnel') ? (
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <GitBranch size={16} color={colors.accent} />
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{_t("2. Pipeline Funnel Breakdown")}</Text>
          </View>
          {funnelRows.map((f) => (
            <View key={f.stage} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>{f.stage} ({f.count})</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{formatMoney(f.val, currency)} ({f.pct}%)</Text>
              </View>
              <View style={{ height: 7, borderRadius: 4, backgroundColor: colors.cardMuted, overflow: 'hidden' }}>
                <View style={{ width: `${f.pct}%`, height: '100%', backgroundColor: colors.info }} />
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      {/* 3. AGENT PERFORMANCE */}
      {showSection('agents') ? (
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Users size={16} color={colors.accent} />
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{_t("3. Agent Performance Matrix")}</Text>
          </View>
          {agentRows.map((a) => (
            <View key={a.agent} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <View>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{a.agent}</Text>
                <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Won")} {a.won} {_t("• Open")} {a.open} {_t("• Lost")} {a.lost}</Text>
              </View>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.success }}>{formatMoney(a.revenue, currency)}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {/* 4. LEAD SOURCES ROI */}
      {showSection('sources') ? (
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{_t("4. Lead Sources ROI Audit")}</Text>
          {sourceRows.map((s) => (
            <View key={s.source} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <View>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{s.source}</Text>
                <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                  {s.won}/{s.total} {_t("converted (")}{s.total > 0 ? Math.round((s.won / s.total) * 100) : 0}%)
                </Text>
              </View>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.accent }}>{formatMoney(s.revenue, currency)}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {/* 5. COLLECTIONS & DELIVERY */}
      {showSection('collections') ? (
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{_t("5. Collections & Delivery Registry")}</Text>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.cardMuted, overflow: 'hidden' }}>
            <View style={{ width: `${exec.collRate}%`, height: '100%', backgroundColor: colors.success }} />
          </View>
          <Text style={{ fontSize: 11, color: colors.textMuted }}>
            {_t("Cash Realization:")} {exec.collRate}% ({formatMoney(exec.collected, currency)} / {formatMoney(exec.wonRev, currency)})
          </Text>
          {closedDeals.slice(0, 12).map((d) => {
            const val = getLeadValue(d);
            const paid = parseFloat(String(d.received_payment ?? 0)) || 0;
            return (
              <View key={d.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>{d.name}</Text>
                  <Text style={{ fontSize: 10, color: colors.textSubtle }}>
                    {_t("Delivery:")} {d.sales_status || 'Pending'}
                  </Text>
                </View>
                <Text style={{ fontSize: 12, fontWeight: '700', color: paid >= val ? colors.success : colors.warning }}>
                  {formatMoney(paid, currency)} / {formatMoney(val, currency)}
                </Text>
              </View>
            );
          })}
        </Card>
      ) : null}

      {/* 6. ACTIVITY HEATMAP */}
      {showSection('heatmap') ? (
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Activity size={16} color={colors.info} />
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{_t("6. Weekly Activity Heatmap")}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {heatmapStats.map((h) => (
              <View
                key={h.day}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 8,
                  alignItems: 'center',
                  backgroundColor: `rgba(37, 99, 235, ${0.12 + h.ratio * 0.75})`,
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '700', color: h.ratio > 0.5 ? '#ffffff' : colors.text }}>
                  {h.day}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '800', color: h.ratio > 0.5 ? '#ffffff' : colors.accent }}>
                  {h.count}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
    </ScrollView>
  );
}
