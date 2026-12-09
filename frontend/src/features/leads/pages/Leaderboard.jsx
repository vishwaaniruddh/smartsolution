import React, { useState, useEffect } from 'react';
import { 
  Trophy, 
  Medal, 
  Award, 
  TrendingUp, 
  DollarSign, 
  CheckCircle2, 
  XCircle, 
  Target, 
  Flame, 
  Zap, 
  Users, 
  Calendar, 
  Clock, 
  Search, 
  Filter, 
  RefreshCw, 
  ArrowUpRight, 
  Eye, 
  Sparkles, 
  Layers, 
  Activity,
  Briefcase,
  ChevronRight,
  Shield,
  HelpCircle,
  BarChart2
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { useCRM } from '../context/CRMContext';
import { 
  Card, 
  Button, 
  Badge, 
  Dialog, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription 
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

export default function Leaderboard() {
  const { t: _t } = useI18n();
  const { currencySymbol = '₹', user } = useCRM();

  const [period, setPeriod] = useState('all_time'); // 'this_month' | 'this_quarter' | 'this_year' | 'all_time'
  const [sortBy, setSortBy] = useState('revenue'); // 'revenue' | 'win_rate' | 'deals_won' | 'quota_pct' | 'activities'
  const [loading, setLoading] = useState(true);
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [summary, setSummary] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Selected Rep for detailed scorecard modal
  const [selectedRep, setSelectedRep] = useState(null);

  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/leaderboard?period=${period}&sort_by=${sortBy}`);
      const data = await res.json();
      if (data && data.success) {
        setLeaderboardData(data.leaderboard || []);
        setSummary(data.summary || null);
      }
    } catch (err) {
      console.error('Failed to fetch sales leaderboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();
  }, [period, sortBy]);

  // Filtered leaderboard by search term
  const filteredList = leaderboardData.filter(rep => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (rep.name || '').toLowerCase().includes(q) || (rep.email || '').toLowerCase().includes(q);
  });

  const topThree = leaderboardData.slice(0, 3);

  const getAttainmentColor = (pct) => {
    if (pct === null || pct === undefined) return 'bg-neutral-200 text-neutral-600';
    if (pct >= 100) return 'bg-emerald-500 text-white';
    if (pct >= 75) return 'bg-blue-500 text-white';
    if (pct >= 50) return 'bg-amber-500 text-white';
    return 'bg-rose-500 text-white';
  };

  const getAttainmentBarClass = (pct) => {
    if (pct === null || pct === undefined) return 'bg-neutral-300';
    if (pct >= 100) return 'bg-emerald-500';
    if (pct >= 75) return 'bg-blue-500';
    if (pct >= 50) return 'bg-amber-500';
    return 'bg-rose-500';
  };

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-150">
      {/* ─── Top Page Header ─── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 shadow-xs">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <span>{_t("Sales Associates Leaderboard")}</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  {_t("Live Rankings")}
                </span>
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {_t("Track rep sales velocity, deal closing rankings, quota attainment, and customer conversion rates.")}
              </p>
            </div>
          </div>
        </div>

        {/* Filter Controls: Period & Refresh */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period Selector */}
          <div className="inline-flex rounded-xl p-1 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold">
            <button
              onClick={() => setPeriod('this_month')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                period === 'this_month'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
              }`}
            >
              {_t("This Month")}
            </button>
            <button
              onClick={() => setPeriod('this_quarter')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                period === 'this_quarter'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
              }`}
            >
              {_t("Quarter")}
            </button>
            <button
              onClick={() => setPeriod('this_year')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                period === 'this_year'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
              }`}
            >
              {_t("Year")}
            </button>
            <button
              onClick={() => setPeriod('all_time')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                period === 'all_time'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
              }`}
            >
              {_t("All Time")}
            </button>
          </div>

          <button
            onClick={fetchLeaderboard}
            title={_t("Refresh Leaderboard")}
            className="p-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* ─── Summary KPI Metrics Bar ─── */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">{_t("Total Revenue Closed")}</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
                <DollarSign className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-neutral-900 dark:text-white">
                {currencySymbol}{parseFloat(summary.total_team_revenue || 0).toLocaleString()}
              </span>
              <span className="text-xs text-neutral-500 font-medium">
                ({summary.total_deals_won} {_t("deals won)")}
              </span>
            </div>
          </Card>

          <Card className="p-4 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">{_t("Team Win Rate")}</span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 flex items-center justify-center">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-neutral-900 dark:text-white">
                {summary.team_win_rate}%
              </span>
              <span className="text-xs text-neutral-500 font-medium">
                {_t("across")} {summary.total_deals_won + summary.total_deals_lost} {_t("closed deals")}
              </span>
            </div>
          </Card>

          <Card className="p-4 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">{_t("Open Pipeline In Play")}</span>
              <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 flex items-center justify-center">
                <Briefcase className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-neutral-900 dark:text-white">
                {currencySymbol}{parseFloat(summary.total_pipeline_value || 0).toLocaleString()}
              </span>
              <span className="text-xs text-neutral-500 font-medium">{_t("active opportunity")}</span>
            </div>
          </Card>

          <Card className="p-4 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">{_t("Top Performer")}</span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center">
                <Award className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-lg font-bold text-neutral-900 dark:text-white truncate">
                {summary.top_performer ? summary.top_performer.name : _t("No deals yet")}
              </span>
              {summary.top_performer && (
                <span className="text-xs font-semibold text-amber-600">
                  {currencySymbol}{parseFloat(summary.top_performer.won_revenue).toLocaleString()}
                </span>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* ─── Podium Showcase: Top 3 Sales Reps ─── */}
      {topThree.length >= 2 && (
        <div className="p-6 bg-gradient-to-b from-neutral-50 to-white dark:from-neutral-900/60 dark:to-neutral-900 rounded-3xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm">
          <div className="text-center mb-6">
            <span className="text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
              {_t("Podium Champions")}
            </span>
            <h2 className="text-lg font-bold text-neutral-900 dark:text-white mt-0.5">
              {_t("Top Performing Sales Associates")}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end max-w-4xl mx-auto pt-4">
            {/* 🥈 #2 Silver (Left) */}
            {topThree[1] && (
              <div 
                onClick={() => setSelectedRep(topThree[1])}
                className="bg-white dark:bg-neutral-800 border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 text-center shadow-md hover:shadow-lg transition-all cursor-pointer relative group flex flex-col items-center"
              >
                <div className="absolute -top-4 w-8 h-8 rounded-full bg-slate-200 text-slate-700 font-black text-sm flex items-center justify-center shadow-sm">
                  2
                </div>
                <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-700 font-bold text-xl flex items-center justify-center mt-2 border border-slate-200">
                  {topThree[1].name.split(' ').map(n => n[0]).join('')}
                </div>
                <h3 className="font-bold text-sm text-neutral-900 dark:text-white mt-3 truncate max-w-[200px]">
                  {topThree[1].name}
                </h3>
                <span className="text-[11px] text-neutral-500">{topThree[1].role}</span>
                <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-700 w-full flex justify-around text-xs">
                  <div>
                    <span className="text-neutral-400 block text-[10px]">{_t("Closed Revenue")}</span>
                    <span className="font-bold text-neutral-900 dark:text-white">
                      {currencySymbol}{parseFloat(topThree[1].won_revenue).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block text-[10px]">{_t("Win Rate")}</span>
                    <span className="font-bold text-blue-600">{topThree[1].win_rate}%</span>
                  </div>
                </div>
              </div>
            )}

            {/* 🥇 #1 Gold Champion (Center - Elevated) */}
            {topThree[0] && (
              <div 
                onClick={() => setSelectedRep(topThree[0])}
                className="bg-gradient-to-b from-amber-50/70 to-white dark:from-amber-950/20 dark:to-neutral-800 border-2 border-amber-400 rounded-3xl p-6 text-center shadow-xl hover:shadow-2xl transition-all cursor-pointer relative group flex flex-col items-center -translate-y-2 md:-translate-y-4"
              >
                <div className="absolute -top-5 w-10 h-10 rounded-full bg-amber-400 text-amber-950 font-black text-base flex items-center justify-center shadow-md animate-pulse">
                  👑
                </div>
                <div className="w-20 h-20 rounded-2xl bg-amber-100 text-amber-800 font-black text-2xl flex items-center justify-center mt-2 border-2 border-amber-300 shadow-inner">
                  {topThree[0].name.split(' ').map(n => n[0]).join('')}
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-200 text-amber-900">
                    #1 TOP CLOSER
                  </span>
                </div>
                <h3 className="font-extrabold text-base text-neutral-900 dark:text-white mt-1 truncate max-w-[220px]">
                  {topThree[0].name}
                </h3>
                <span className="text-xs text-neutral-500">{topThree[0].role}</span>
                <div className="mt-4 pt-3.5 border-t border-amber-200/80 dark:border-neutral-700 w-full flex justify-around text-xs">
                  <div>
                    <span className="text-neutral-400 block text-[10.5px]">{_t("Won Revenue")}</span>
                    <span className="font-black text-emerald-600 text-sm">
                      {currencySymbol}{parseFloat(topThree[0].won_revenue).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block text-[10.5px]">{_t("Deals Won")}</span>
                    <span className="font-bold text-neutral-900 dark:text-white text-sm">
                      {topThree[0].deals_won}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block text-[10.5px]">{_t("Win Rate")}</span>
                    <span className="font-bold text-blue-600 text-sm">{topThree[0].win_rate}%</span>
                  </div>
                </div>
              </div>
            )}

            {/* 🥉 #3 Bronze (Right) */}
            {topThree[2] && (
              <div 
                onClick={() => setSelectedRep(topThree[2])}
                className="bg-white dark:bg-neutral-800 border-2 border-amber-700/30 rounded-2xl p-5 text-center shadow-md hover:shadow-lg transition-all cursor-pointer relative group flex flex-col items-center"
              >
                <div className="absolute -top-4 w-8 h-8 rounded-full bg-amber-700 text-white font-black text-sm flex items-center justify-center shadow-sm">
                  3
                </div>
                <div className="w-16 h-16 rounded-2xl bg-amber-100/50 text-amber-900 font-bold text-xl flex items-center justify-center mt-2 border border-amber-200">
                  {topThree[2].name.split(' ').map(n => n[0]).join('')}
                </div>
                <h3 className="font-bold text-sm text-neutral-900 dark:text-white mt-3 truncate max-w-[200px]">
                  {topThree[2].name}
                </h3>
                <span className="text-[11px] text-neutral-500">{topThree[2].role}</span>
                <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-700 w-full flex justify-around text-xs">
                  <div>
                    <span className="text-neutral-400 block text-[10px]">{_t("Closed Revenue")}</span>
                    <span className="font-bold text-neutral-900 dark:text-white">
                      {currencySymbol}{parseFloat(topThree[2].won_revenue).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block text-[10px]">{_t("Win Rate")}</span>
                    <span className="font-bold text-blue-600">{topThree[2].win_rate}%</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── Main Leaderboard Table Section ─── */}
      <Card className="p-6 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl shadow-xs space-y-4">
        {/* Table Controls (Search & Sort By) */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={_t("Search associate by name...")}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Sort By Selector */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-neutral-500 font-medium flex items-center gap-1">
              <Filter className="h-3.5 w-3.5" />
              <span>{_t("Rank By:")}</span>
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-white font-medium focus:outline-none cursor-pointer"
            >
              <option value="revenue">{_t("Highest Won Revenue (₹)")}</option>
              <option value="win_rate">{_t("Highest Win Rate (%)")}</option>
              <option value="deals_won">{_t("Most Deals Won")}</option>
              <option value="quota_pct">{_t("Quota Attainment (%)")}</option>
              <option value="activities">{_t("Touchpoint Volume")}</option>
            </select>
          </div>
        </div>

        {/* Reps Performance Table */}
        <div className="overflow-x-auto rounded-xl border border-neutral-100 dark:border-neutral-800">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-neutral-50/80 dark:bg-neutral-800/60 border-b border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 w-12 text-center">{_t("Rank")}</th>
                <th className="py-3 px-4">{_t("Sales Associate")}</th>
                <th className="py-3 px-4">{_t("Quota Pacing")}</th>
                <th className="py-3 px-4 text-center">{_t("Won / Lost")}</th>
                <th className="py-3 px-4 text-center">{_t("Win Rate")}</th>
                <th className="py-3 px-4 text-right">{_t("Revenue Won")}</th>
                <th className="py-3 px-4 text-right">{_t("Active Pipeline")}</th>
                <th className="py-3 px-4 text-center">{_t("Touchpoints")}</th>
                <th className="py-3 px-4 text-right">{_t("Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-neutral-500">
                    {_t("No sales associates found matching criteria.")}
                  </td>
                </tr>
              ) : (
                filteredList.map((rep) => {
                  const isTopOne = rep.rank === 1;
                  const isTopTwo = rep.rank === 2;
                  const isTopThree = rep.rank === 3;

                  return (
                    <tr 
                      key={rep.name}
                      onClick={() => setSelectedRep(rep)}
                      className="hover:bg-neutral-50/90 dark:hover:bg-neutral-800/50 transition-colors cursor-pointer group"
                    >
                      {/* Rank */}
                      <td className="py-3.5 px-4 text-center font-bold">
                        {isTopOne && (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-400 text-amber-950 text-xs shadow-xs">
                            1
                          </span>
                        )}
                        {isTopTwo && (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-300 text-slate-900 text-xs shadow-xs">
                            2
                          </span>
                        )}
                        {isTopThree && (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-700 text-white text-xs shadow-xs">
                            3
                          </span>
                        )}
                        {!isTopOne && !isTopTwo && !isTopThree && (
                          <span className="text-neutral-400 font-medium">#{rep.rank}</span>
                        )}
                      </td>

                      {/* Rep Name & Profile */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8.5 h-8.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 font-bold text-xs flex items-center justify-center text-neutral-800 dark:text-neutral-200">
                            {rep.name.split(' ').map(n => n[0]).join('')}
                          </div>
                          <div>
                            <span className="font-bold text-neutral-900 dark:text-neutral-100 block group-hover:text-blue-600 transition-colors">
                              {rep.name}
                            </span>
                            <span className="text-[11px] text-neutral-400">
                              {rep.role}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Quota Attainment */}
                      <td className="py-3.5 px-4 w-44">
                        {rep.quota_target > 0 ? (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                                {rep.quota_attainment_pct}%
                              </span>
                              <span className="text-neutral-400 text-[10px]">
                                {_t("Target:")} {currencySymbol}{Math.round(rep.quota_target / 1000)}k
                              </span>
                            </div>
                            <div className="w-full bg-neutral-100 dark:bg-neutral-800 rounded-full h-1.5 overflow-hidden">
                              <div 
                                className={`h-full rounded-full transition-all duration-500 ${getAttainmentBarClass(rep.quota_attainment_pct)}`} 
                                style={{ width: `${Math.min(100, rep.quota_attainment_pct || 0)}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] text-neutral-400 italic">{_t("No quota set")}</span>
                        )}
                      </td>

                      {/* Won vs Lost */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="font-bold text-emerald-600">{rep.deals_won}</span>
                        <span className="text-neutral-300 dark:text-neutral-600 mx-1">/</span>
                        <span className="font-medium text-rose-500">{rep.deals_lost}</span>
                      </td>

                      {/* Win Rate */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
                          {rep.win_rate}%
                        </span>
                      </td>

                      {/* Won Revenue */}
                      <td className="py-3.5 px-4 text-right">
                        <span className="font-extrabold text-neutral-900 dark:text-white text-sm">
                          {currencySymbol}{parseFloat(rep.won_revenue || 0).toLocaleString()}
                        </span>
                      </td>

                      {/* Pipeline Value */}
                      <td className="py-3.5 px-4 text-right">
                        <span className="font-medium text-neutral-600 dark:text-neutral-400">
                          {currencySymbol}{parseFloat(rep.pipeline_value || 0).toLocaleString()}
                        </span>
                        <span className="block text-[10px] text-neutral-400">
                          {rep.open_deals_count} {_t("open deals")}
                        </span>
                      </td>

                      {/* Touchpoints (Activities) */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center gap-1 font-semibold text-neutral-700 dark:text-neutral-300">
                          <Activity className="h-3 w-3 text-amber-500" />
                          <span>{rep.activities}</span>
                        </span>
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRep(rep);
                          }}
                          className="text-xs h-7 gap-1 text-blue-600 hover:text-blue-800 hover:bg-blue-50 cursor-pointer"
                        >
                          <span>{_t("Scorecard")}</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ─── Detailed Rep Scorecard Modal ─── */}
      {selectedRep && (
        <Dialog 
          open={!!selectedRep} 
          onClose={() => setSelectedRep(null)} 
          maxWidth="2xl"
          className="p-6"
        >
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-600 font-bold text-lg flex items-center justify-center border border-blue-200">
                  {selectedRep.name.split(' ').map(n => n[0]).join('')}
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-neutral-900 dark:text-white">
                    {selectedRep.name}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-neutral-500">
                    {selectedRep.role} • {selectedRep.email || 'Workspace Member'}
                  </DialogDescription>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-neutral-400 block font-semibold uppercase">{_t("Overall Rank")}</span>
                <span className="text-xl font-black text-amber-500">
                  #{selectedRep.rank}
                </span>
              </div>
            </div>
          </DialogHeader>

          {/* KPI Matrix Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-center">
              <span className="text-[10.5px] text-neutral-400 block font-semibold">{_t("Won Revenue")}</span>
              <span className="font-bold text-sm text-emerald-600">
                {currencySymbol}{parseFloat(selectedRep.won_revenue).toLocaleString()}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-center">
              <span className="text-[10.5px] text-neutral-400 block font-semibold">{_t("Win Rate")}</span>
              <span className="font-bold text-sm text-blue-600">
                {selectedRep.win_rate}%
              </span>
            </div>

            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-center">
              <span className="text-[10.5px] text-neutral-400 block font-semibold">{_t("Avg Deal Size")}</span>
              <span className="font-bold text-sm text-neutral-900 dark:text-white">
                {currencySymbol}{parseFloat(selectedRep.avg_deal_size).toLocaleString()}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-center">
              <span className="text-[10.5px] text-neutral-400 block font-semibold">{_t("Activities Logged")}</span>
              <span className="font-bold text-sm text-amber-600">
                {selectedRep.activities}
              </span>
            </div>
          </div>

          {/* Quota Progress */}
          {selectedRep.quota_target > 0 && (
            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700 mb-4">
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className="font-bold text-neutral-800 dark:text-neutral-200">
                  {_t("Target Quota Progress (")}{selectedRep.quota_attainment_pct}%)
                </span>
                <span className="text-neutral-500 font-medium">
                  {currencySymbol}{parseFloat(selectedRep.won_revenue).toLocaleString()} / {currencySymbol}{parseFloat(selectedRep.quota_target).toLocaleString()}
                </span>
              </div>
              <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-2 overflow-hidden">
                <div 
                  className={`h-full rounded-full ${getAttainmentBarClass(selectedRep.quota_attainment_pct)}`} 
                  style={{ width: `${Math.min(100, selectedRep.quota_attainment_pct || 0)}%` }}
                />
              </div>
            </div>
          )}

          {/* Top Closed Wins */}
          <div className="space-y-2 mt-4">
            <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">
              {_t("Recent Won Opportunities")}
            </h4>
            {selectedRep.recent_wins && selectedRep.recent_wins.length > 0 ? (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl overflow-hidden text-xs">
                {selectedRep.recent_wins.map(w => (
                  <div key={w.id} className="p-3 flex items-center justify-between bg-white dark:bg-neutral-900">
                    <div>
                      <span className="font-semibold text-neutral-900 dark:text-white block">
                        {w.name}
                      </span>
                      <span className="text-[10px] text-neutral-400">
                        {_t("Won on")} {w.date ? new Date(w.date.replace(' ', 'T')).toLocaleDateString() : 'Recent'}
                      </span>
                    </div>
                    <span className="font-bold text-emerald-600 text-xs">
                      {currencySymbol}{parseFloat(w.value).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-neutral-400 italic p-3 bg-neutral-50 rounded-xl border border-neutral-200/60">
                {_t("No closed won deals recorded yet for this sales associate.")}
              </p>
            )}
          </div>

          <div className="pt-5 flex justify-end">
            <Button onClick={() => setSelectedRep(null)} className="text-xs px-5">
              {_t("Close Scorecard")}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

