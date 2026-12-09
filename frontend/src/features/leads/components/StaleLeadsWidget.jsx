import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Clock, AlertTriangle, CheckCircle2, ChevronRight, User, 
  Building2, Phone, Mail, ArrowUpRight, ShieldCheck, Flame, RotateCw
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { cn } from '../../../utils/cn';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  Badge
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

export const calculateDaysSinceActivity = (lead) => {
  if (!lead) return 0;
  if (lead.days_since_last_activity !== undefined && lead.days_since_last_activity !== null) {
    return parseInt(lead.days_since_last_activity, 10);
  }
  const dateStr = lead.last_activity_at || lead.updated_at || lead.created_at;
  if (!dateStr) return 0;
  const parsedStr = typeof dateStr === 'string' ? dateStr.replace(' ', 'T') : dateStr;
  const created = new Date(parsedStr);
  if (isNaN(created.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - created.getTime()) / (1000 * 60 * 60 * 24)));
};

export const getAgingTier = (lead) => {
  if (!lead) return 'completed';
  if (lead.status === 'Closed' || lead.status === 'Won' || lead.status === 'Lost') return 'completed';
  const days = calculateDaysSinceActivity(lead);
  if (days < 3) return 'fresh';
  if (days <= 7) return 'warning';
  return 'stale';
};

const StaleLeadsWidget = ({ leads: propLeads, currencySymbol = '₹', onOpenLeadTimeline }) => {
  const { t: _t } = useI18n();
  const navigate = useNavigate();
  const [summaryData, setSummaryData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Fetch server-aggregated stale summary or compute from propLeads
  const loadSummary = async () => {
    setLoading(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/leads?action=stale_summary`);
      const data = await res.json();
      if (data.success && data.data) {
        setSummaryData(data.data);
      }
    } catch (err) {
      console.warn('Could not fetch server stale summary, falling back to local computation:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary();
  }, []);

  // Local fallback computation if propLeads is passed or server data unavailable
  const localStats = useMemo(() => {
    if (!propLeads || !Array.isArray(propLeads)) return null;

    const openLeads = propLeads.filter(l => l.status !== 'Closed' && l.status !== 'Won' && l.status !== 'Lost');
    let freshCount = 0;
    let warningCount = 0;
    let staleCount = 0;
    let staleValue = 0;
    const staleList = [];

    openLeads.forEach(lead => {
      const days = calculateDaysSinceActivity(lead);
      const val = parseFloat(lead.value || 0);

      if (days < 3) {
        freshCount++;
      } else if (days <= 7) {
        warningCount++;
      } else {
        staleCount++;
        staleValue += val;
        staleList.push({
          id: lead.id,
          name: lead.name,
          account_name: lead.account_name || lead.company_name,
          value: val,
          status: lead.status,
          agent: lead.agent,
          days_since_last_activity: days
        });
      }
    });

    staleList.sort((a, b) => b.days_since_last_activity - a.days_since_last_activity);

    return {
      total_open: openLeads.length,
      fresh_count: freshCount,
      warning_count: warningCount,
      stale_count: staleCount,
      stale_pipeline_value: staleValue,
      top_stale_leads: staleList.slice(0, 5)
    };
  }, [propLeads]);

  const stats = summaryData || localStats || {
    total_open: 0,
    fresh_count: 0,
    warning_count: 0,
    stale_count: 0,
    stale_pipeline_value: 0,
    top_stale_leads: []
  };

  const totalOpen = Math.max(1, stats.total_open || 1);
  const freshPct = Math.round((stats.fresh_count / totalOpen) * 100);
  const warningPct = Math.round((stats.warning_count / totalOpen) * 100);
  const stalePct = Math.max(0, 100 - freshPct - warningPct);

  return (
    <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-xs bg-white dark:bg-neutral-900 rounded-xl overflow-hidden">
      
      {/* Widget Header */}
      <div className="p-4 sm:p-5 border-b border-neutral-200/70 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-neutral-50/50 dark:bg-neutral-900/30">
        <div className="flex items-center gap-3">
          <div className={cn(
            "h-10 w-10 rounded-xl flex items-center justify-center border shadow-xs shrink-0",
            stats.stale_count > 0 
              ? "bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900" 
              : "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900"
          )}>
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                {_t("Lead Aging & Stale Deals Alert")}
              </h3>
              {stats.stale_count > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-ping" />
                  {stats.stale_count} {_t("At Risk")}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  {_t("Healthy")}
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              {_t("Live tracking of days since last sales interaction with automated 3-tier SLA thresholds.")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadSummary}
            disabled={loading}
            className="h-8 px-2.5 text-xs border-neutral-200 dark:border-neutral-800 cursor-pointer"
            title={_t("Refresh Aging Stats")}
          >
            <RotateCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/feature/leads/table')}
            className="h-8 px-3 text-xs font-semibold text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900 hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer gap-1"
          >
            <span>{_t("View Leads Table")}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <CardContent className="p-4 sm:p-5 space-y-5">
        
        {/* Tier KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          
          {/* Green Tier: < 3 Days */}
          <div className="p-3.5 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {_t("Active (< 3 Days)")}
              </span>
              <span className="text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                {freshPct}%
              </span>
            </div>
            <div className="text-2xl font-black text-emerald-900 dark:text-emerald-100">
              {stats.fresh_count}
            </div>
            <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5">
              {_t("Engaged within last 72 hours")}
            </p>
          </div>

          {/* Yellow Tier: 3 - 7 Days */}
          <div className="p-3.5 rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                {_t("Needs Follow-up (3-7 Days)")}
              </span>
              <span className="text-[11px] font-mono font-semibold text-amber-600 dark:text-amber-400">
                {warningPct}%
              </span>
            </div>
            <div className="text-2xl font-black text-amber-900 dark:text-amber-100">
              {stats.warning_count}
            </div>
            <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80 mt-0.5">
              {_t("Approaching stale threshold")}
            </p>
          </div>

          {/* Red Tier: > 7 Days */}
          <div className="p-3.5 rounded-xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                {_t("Stale Alert (> 7 Days)")}
              </span>
              <span className="text-[11px] font-mono font-semibold text-rose-600 dark:text-rose-400">
                {stalePct}%
              </span>
            </div>
            <div className="text-2xl font-black text-rose-900 dark:text-rose-100 flex items-baseline gap-2">
              <span>{stats.stale_count}</span>
              {stats.stale_pipeline_value > 0 && (
                <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                  ({currencySymbol}{parseFloat(stats.stale_pipeline_value).toLocaleString()} {_t("at risk)")}
                </span>
              )}
            </div>
            <p className="text-[11px] text-rose-700/80 dark:text-rose-400/80 mt-0.5">
              {_t("No recorded activity for 7+ days")}
            </p>
          </div>

        </div>

        {/* Visual Multi-Segment Pipeline Health Distribution Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-neutral-500 font-medium">
            <span>{_t("Pipeline Activity Freshness Distribution")}</span>
            <span>{stats.total_open} {_t("Active Opportunities")}</span>
          </div>
          <div className="h-3 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 flex overflow-hidden p-0.5 gap-0.5">
            {stats.fresh_count > 0 && (
              <div 
                style={{ width: `${freshPct}%` }}
                className="h-full bg-emerald-500 rounded-sm transition-all"
                title={`Active: ${stats.fresh_count} leads (${freshPct}%)`}
              />
            )}
            {stats.warning_count > 0 && (
              <div 
                style={{ width: `${warningPct}%` }}
                className="h-full bg-amber-500 rounded-sm transition-all"
                title={`Warning: ${stats.warning_count} leads (${warningPct}%)`}
              />
            )}
            {stats.stale_count > 0 && (
              <div 
                style={{ width: `${stalePct}%` }}
                className="h-full bg-rose-500 rounded-sm transition-all"
                title={`Stale: ${stats.stale_count} leads (${stalePct}%)`}
              />
            )}
          </div>
        </div>

        {/* Stale Deals Action Queue Table */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
              {_t("Priority Stale Deals Needing Immediate Re-engagement")}
            </span>
            <span className="text-[11px] text-neutral-400">{_t("Sorted by days untouched")}</span>
          </div>

          {stats.top_stale_leads && stats.top_stale_leads.length > 0 ? (
            <div className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-neutral-50/75 dark:bg-neutral-900/50 text-neutral-500 font-semibold border-b border-neutral-200/70 dark:border-neutral-800">
                  <tr>
                    <th className="py-2.5 px-3">{_t("Lead / Company")}</th>
                    <th className="py-2.5 px-3">{_t("Deal Value")}</th>
                    <th className="py-2.5 px-3">{_t("Assigned Agent")}</th>
                    <th className="py-2.5 px-3">{_t("Days Inactive")}</th>
                    <th className="py-2.5 px-3 text-right">{_t("Action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {stats.top_stale_leads.map((staleLead, idx) => (
                    <tr key={staleLead.id || idx} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-900/40 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                          {staleLead.name}
                        </div>
                        {staleLead.account_name && (
                          <div className="text-[11px] text-neutral-500 flex items-center gap-1 mt-0.5">
                            <Building2 className="h-3 w-3 text-blue-500" />
                            <span>{staleLead.account_name}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-neutral-900 dark:text-neutral-100">
                        {currencySymbol}{parseFloat(staleLead.value || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-neutral-600 dark:text-neutral-400">
                        <div className="inline-flex items-center gap-1">
                          <User className="h-3 w-3 text-neutral-400" />
                          <span>{staleLead.agent || 'Unassigned'}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900">
                          <Clock className="h-2.5 w-2.5 text-rose-500" />
                          <span>{staleLead.days_since_last_activity} {_t("days inactive")}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (onOpenLeadTimeline) {
                              onOpenLeadTimeline(staleLead);
                            } else {
                              navigate('/feature/leads/table');
                            }
                          }}
                          className="h-7 px-2.5 text-xs text-blue-600 hover:text-blue-700 border-blue-200 hover:bg-blue-50 cursor-pointer shadow-2xs"
                        >
                          {_t("Follow Up")}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 rounded-xl border border-dashed border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/10 text-center space-y-1.5">
              <ShieldCheck className="h-8 w-8 text-emerald-500 mx-auto" />
              <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-100">
                {_t("All Leads are Actively Maintained!")}
              </p>
              <p className="text-xs text-emerald-700/80 dark:text-emerald-400/80 max-w-md mx-auto">
                {_t("No active leads exceed the 7-day inactivity threshold. Great job maintaining customer touchpoints!")}
              </p>
            </div>
          )}
        </div>

      </CardContent>
    </Card>
  );
};

export default StaleLeadsWidget;

