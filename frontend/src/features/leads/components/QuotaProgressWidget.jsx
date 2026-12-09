import React, { useState, useEffect } from 'react';
import { 
  Target, 
  TrendingUp, 
  Award, 
  AlertTriangle, 
  Sparkles, 
  ChevronRight, 
  Calendar, 
  Settings2, 
  ArrowUpRight, 
  RefreshCw,
  Zap,
  Users
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { useCRM } from '../context/CRMContext';
import QuotaManagerModal from './QuotaManagerModal';
import { useI18n } from '../../../i18n/I18nContext';

export default function QuotaProgressWidget({ userRole = 'Admin', activeAgentName = null, currencySymbol = '₹' }) {
  const { t: _t } = useI18n();
  const { user } = useCRM();
  const isAdminOrManager = userRole === 'Superadmin' || userRole === 'Admin' || userRole === 'Manager';

  const [periodType, setPeriodType] = useState('monthly'); // 'monthly' | 'quarterly'
  const [periodLabel, setPeriodLabel] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  });

  const [quotaData, setQuotaData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchQuotaData = async () => {
    setLoading(true);
    try {
      const qParams = new URLSearchParams({
        period_type: periodType,
        period_label: periodLabel
      });
      if (!isAdminOrManager && activeAgentName) {
        qParams.append('agent_name', activeAgentName);
      }

      const res = await crmFetch(`${apiBaseUrl}/quotas?${qParams.toString()}`);
      const data = await res.json();
      if (data && data.success) {
        setQuotaData(data);
      } else {
        setQuotaData(null);
      }
    } catch (err) {
      console.error('Failed to load quotas:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuotaData();
  }, [periodType, periodLabel]);

  const summary = quotaData?.summary || {
    team_target: 0,
    team_won: 0,
    team_gap: 0,
    team_attainment_percentage: 0,
    team_weighted_pipeline: 0,
    team_projected_percentage: 0,
    total_agents: 0,
    agents_on_track: 0
  };

  const agents = quotaData?.agents || [];

  const getStatusBadge = (status, pct) => {
    if (status === 'exceeded' || pct >= 100) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1 shrink-0">
          <Sparkles className="h-2.5 w-2.5 text-emerald-600" />
          <span>{_t("Exceeded")}</span>
        </span>
      );
    }
    if (status === 'on_track' || pct >= 75) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200 flex items-center gap-1 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
          <span>{_t("On Track")}</span>
        </span>
      );
    }
    if (status === 'at_risk' || pct >= 40) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1 shrink-0">
          <AlertTriangle className="h-2.5 w-2.5 text-amber-600" />
          <span>{_t("At Risk")}</span>
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200 flex items-center gap-1 shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        <span>{_t("Behind")}</span>
      </span>
    );
  };

  const getProgressBarColor = (pct) => {
    if (pct >= 100) return 'bg-gradient-to-r from-emerald-500 to-teal-400';
    if (pct >= 75) return 'bg-gradient-to-r from-blue-600 to-indigo-500';
    if (pct >= 40) return 'bg-gradient-to-r from-amber-500 to-yellow-400';
    return 'bg-gradient-to-r from-rose-500 to-red-400';
  };

  // SVG Semi-Circular Radial Gauge Calculation
  const strokeDashoffset = Math.max(0, 283 - (283 * Math.min(100, summary.team_attainment_percentage)) / 100);

  return (
    <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
      {/* Widget Header */}
      <div className="p-4 sm:p-5 border-b border-neutral-100 flex flex-wrap items-center justify-between gap-3 bg-neutral-50/50">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200/60 shadow-2xs">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm sm:text-base text-neutral-900">
                {_t("Sales Quota & Forecast Pacing")}
              </h3>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-neutral-200 text-neutral-700">
                {periodType === 'quarterly' ? _t("Quarterly Target") : _t("Monthly Target")}
              </span>
            </div>
            <p className="text-xs text-neutral-500">
              {_t("Real-time revenue closed-won vs quota targets & projected pipeline")}
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex bg-neutral-200/80 p-0.5 rounded-lg text-xs font-semibold">
            <button
              onClick={() => {
                setPeriodType('monthly');
                const now = new Date();
                setPeriodLabel(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
              }}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                periodType === 'monthly' ? 'bg-white text-neutral-900 shadow-2xs' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {_t("Monthly")}
            </button>
            <button
              onClick={() => {
                setPeriodType('quarterly');
                const now = new Date();
                setPeriodLabel(`${now.getFullYear()}-Q${ceil(now.getMonth() + 1 / 3)}`);
              }}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                periodType === 'quarterly' ? 'bg-white text-neutral-900 shadow-2xs' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {_t("Quarterly")}
            </button>
          </div>

          {/* Month / Quarter Selector */}
          <select
            value={periodLabel}
            onChange={(e) => setPeriodLabel(e.target.value)}
            className="text-xs font-semibold py-1.5 px-3 rounded-lg border border-neutral-300 bg-white text-neutral-800 cursor-pointer shadow-2xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            {periodType === 'monthly' ? (
              <>
                <option value="2026-10">{_t("October 2026")}</option>
                <option value="2026-11">{_t("November 2026")}</option>
                <option value="2026-12">{_t("December 2026")}</option>
                <option value="2026-06">{_t("June 2026")}</option>
              </>
            ) : (
              <>
                <option value="2026-Q4">{_t("Q4 2026 (Oct - Dec)")}</option>
                <option value="2026-Q3">{_t("Q3 2026 (Jul - Sep)")}</option>
                <option value="2026-Q2">{_t("Q2 2026 (Apr - Jun)")}</option>
                <option value="2026-Q1">{_t("Q1 2026 (Jan - Mar)")}</option>
              </>
            )}
          </select>

          {isAdminOrManager && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold transition-all shadow-2xs cursor-pointer"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>{_t("Set Quotas")}</span>
            </button>
          )}

          <button
            onClick={fetchQuotaData}
            title={_t("Refresh Quotas")}
            className="p-1.5 rounded-lg border border-neutral-200 text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-indigo-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* Widget Content Grid */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Visual Gauge & KPI Overview */}
        <div className="lg:col-span-4 flex flex-col items-center justify-center p-4 bg-gradient-to-b from-neutral-50 to-white rounded-xl border border-neutral-200/70 text-center">
          <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">
            {_t("Target Attainment")}
          </span>

          {/* Semi-circular Radial SVG Gauge */}
          <div className="relative w-44 h-26 flex items-end justify-center overflow-hidden mb-2">
            <svg viewBox="0 0 100 50" className="w-full h-full transform">
              <path
                d="M 10 50 A 40 40 0 0 1 90 50"
                fill="none"
                stroke="#e5e7eb"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d="M 10 50 A 40 40 0 0 1 90 50"
                fill="none"
                stroke={summary.team_attainment_percentage >= 100 ? '#10b981' : (summary.team_attainment_percentage >= 75 ? '#4f46e5' : (summary.team_attainment_percentage >= 40 ? '#f59e0b' : '#f43f5e'))}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray="126"
                strokeDashoffset={126 - (126 * Math.min(100, summary.team_attainment_percentage)) / 100}
                className="transition-all duration-1000 ease-out"
              />
            </svg>
            <div className="absolute bottom-0 inset-x-0 flex flex-col items-center">
              <span className="text-2xl font-extrabold text-neutral-900 tracking-tight leading-none">
                {summary.team_attainment_percentage}%
              </span>
              <span className="text-[10px] text-neutral-400 font-medium mt-0.5">{_t("Attained")}</span>
            </div>
          </div>

          <div className="space-y-1 mt-1 text-xs">
            <div className="font-semibold text-neutral-900">
              {currencySymbol}{summary.team_won.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              <span className="font-normal text-neutral-500"> {_t("of")} </span>
              {currencySymbol}{summary.team_target.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </div>
            <p className="text-[11px] text-neutral-500">
              {summary.team_gap > 0 ? (
                <span>{_t("Remaining Gap:")} <strong className="text-rose-600 font-semibold">{currencySymbol}{summary.team_gap.toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong></span>
              ) : (
                <span className="text-emerald-600 font-semibold">{_t("Goal fully achieved! 🎉")}</span>
              )}
            </p>
          </div>

          {/* Projected Pacing Callout */}
          <div className="mt-4 w-full p-2.5 bg-indigo-50/70 border border-indigo-200/60 rounded-lg text-left text-xs">
            <div className="flex items-center justify-between font-semibold text-indigo-900 text-[11px] mb-1">
              <span className="flex items-center gap-1">
                <TrendingUp className="h-3 w-3 text-indigo-600" />
                <span>{_t("Projected with Pipeline")}</span>
              </span>
              <span>{summary.team_projected_percentage}%</span>
            </div>
            <p className="text-[10.5px] text-indigo-700 leading-tight">
              {_t("Weighted open pipeline adds")} {currencySymbol}{summary.team_weighted_pipeline.toLocaleString(undefined, { maximumFractionDigits: 0 })} {_t("in expected closes.")}
            </p>
          </div>
        </div>

        {/* Right: Agent Quota Leaderboard with Progress Bars */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between text-xs text-neutral-500 px-1 font-semibold">
            <span className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-neutral-400" />
              <span>{_t("Sales Representative Breakdown (")}{agents.length})</span>
            </span>
            <span>{_t("Progress / Pacing")}</span>
          </div>

          {agents.length === 0 ? (
            <div className="py-8 text-center text-xs text-neutral-400 border border-dashed border-neutral-200 rounded-xl">
              {_t("No quotas configured for this period. Click \"Set Quotas\" to assign targets.")}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
              {agents.map((ag) => (
                <div 
                  key={ag.agent_name}
                  className="p-3 bg-neutral-50/70 hover:bg-neutral-100/70 transition-colors border border-neutral-200/70 rounded-xl text-xs space-y-2"
                >
                  {/* Top Row: Agent Name, Status Badge, and Numbers */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-neutral-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                        {ag.agent_name.charAt(0)}
                      </div>
                      <span className="font-bold text-neutral-900 truncate">
                        {ag.agent_name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {getStatusBadge(ag.status, ag.attainment_percentage)}
                      <span className="font-extrabold text-neutral-900 text-xs w-12 text-right">
                        {ag.attainment_percentage}%
                      </span>
                    </div>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="space-y-1">
                    <div className="h-2 w-full bg-neutral-200/90 rounded-full overflow-hidden relative">
                      <div 
                        className={`h-full rounded-full transition-all duration-700 ease-out ${getProgressBarColor(ag.attainment_percentage)}`}
                        style={{ width: `${Math.min(100, ag.attainment_percentage)}%` }}
                      />
                    </div>

                    {/* Stats Subtext */}
                    <div className="flex items-center justify-between text-[11px] text-neutral-500 pt-0.5">
                      <span>
                        {_t("Won:")} <strong className="text-neutral-900">{currencySymbol}{ag.actual_won_amount.toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong>
                        {ag.actual_deals_count > 0 && ` (${ag.actual_deals_count} deals)`}
                      </span>
                      <span>
                        {_t("Target:")} <strong className="text-neutral-700">{currencySymbol}{ag.target_amount.toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong>
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Admin Quota Manager Modal */}
      {isModalOpen && (
        <QuotaManagerModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          periodLabel={periodLabel}
          periodType={periodType}
          agents={agents}
          onSaved={fetchQuotaData}
          currencySymbol={currencySymbol}
        />
      )}
    </div>
  );
}

