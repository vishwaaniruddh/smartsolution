import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Trophy, 
  Award, 
  ArrowRight, 
  TrendingUp, 
  Users, 
  DollarSign, 
  Sparkles,
  RefreshCw
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { Card, Button } from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

export default function LeaderboardWidget({ currencySymbol = '₹' }) {
  const { t: _t } = useI18n();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [topReps, setTopReps] = useState([]);
  const [summary, setSummary] = useState(null);

  const fetchWidgetData = async () => {
    setLoading(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/leaderboard?period=all_time&sort_by=revenue`);
      const data = await res.json();
      if (data && data.success) {
        setTopReps((data.leaderboard || []).slice(0, 5));
        setSummary(data.summary || null);
      }
    } catch (err) {
      console.error('Failed to load leaderboard widget:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWidgetData();
  }, []);

  return (
    <Card className="p-5 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl shadow-xs animate-in fade-in duration-150">
      <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
            <Trophy className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
              <span>{_t("Sales Associates Leaderboard")}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                {_t("Top Performers")}
              </span>
            </h3>
            <p className="text-[11px] text-neutral-500">{_t("Live sales ranking by closed revenue & win rate")}</p>
          </div>
        </div>

        <button
          onClick={() => navigate('/feature/leads/leaderboard')}
          className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 flex items-center gap-1 transition-colors cursor-pointer"
        >
          <span>{_t("Full Leaderboard")}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {loading ? (
        <div className="py-8 text-center text-xs text-neutral-400 flex items-center justify-center gap-2">
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-blue-500" />
          <span>{_t("Loading associate rankings...")}</span>
        </div>
      ) : topReps.length === 0 ? (
        <div className="py-6 text-center text-xs text-neutral-400">
          {_t("No sales associates performance data recorded yet.")}
        </div>
      ) : (
        <div className="divide-y divide-neutral-100 dark:divide-neutral-800/60">
          {topReps.map((rep, idx) => {
            const isFirst = idx === 0;
            const isSecond = idx === 1;
            const isThird = idx === 2;

            return (
              <div 
                key={rep.name}
                onClick={() => navigate('/feature/leads/leaderboard')}
                className="py-2.5 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800/50 px-2 rounded-xl transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-6 text-center font-bold text-xs">
                    {isFirst ? (
                      <span className="w-5 h-5 rounded-full bg-amber-400 text-amber-950 inline-flex items-center justify-center text-[11px] font-black shadow-2xs">
                        1
                      </span>
                    ) : isSecond ? (
                      <span className="w-5 h-5 rounded-full bg-slate-300 text-slate-800 inline-flex items-center justify-center text-[11px] font-black shadow-2xs">
                        2
                      </span>
                    ) : isThird ? (
                      <span className="w-5 h-5 rounded-full bg-amber-700 text-white inline-flex items-center justify-center text-[11px] font-black shadow-2xs">
                        3
                      </span>
                    ) : (
                      <span className="text-neutral-400 font-semibold">#{idx + 1}</span>
                    )}
                  </div>

                  <div className="w-8 h-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 font-bold text-xs flex items-center justify-center text-neutral-700 dark:text-neutral-300">
                    {rep.name.split(' ').map(n => n[0]).join('')}
                  </div>

                  <div>
                    <span className="font-bold text-xs text-neutral-900 dark:text-neutral-100 block group-hover:text-blue-600 transition-colors">
                      {rep.name}
                    </span>
                    <span className="text-[10px] text-neutral-400">
                      {rep.deals_won} {_t("deals won •")} {rep.win_rate}{_t("% win rate")}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="font-bold text-xs text-neutral-900 dark:text-neutral-100 block">
                    {currencySymbol}{parseFloat(rep.won_revenue).toLocaleString()}
                  </span>
                  <span className="text-[10px] text-emerald-600 font-medium">
                    {rep.quota_target > 0 ? `${rep.quota_attainment_pct}% quota` : `${rep.open_deals_count} open deals`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

