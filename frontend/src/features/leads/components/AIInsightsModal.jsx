import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  TrendingUp, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  ArrowRight, 
  Award, 
  X,
  Target,
  Zap,
  HelpCircle,
  Building2
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { Dialog, DialogHeader, DialogTitle, DialogFooter, Button } from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const AIInsightsModal = ({ isOpen, onClose, lead, currencySymbol = '₹' }) => {
  const { t: _t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [insights, setInsights] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen && lead?.id) {
      setLoading(true);
      setError(null);
      crmFetch(`${apiBaseUrl}/leads?action=ai_insights&id=${lead.id}`)
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            setInsights(data);
          } else {
            setError(data.error || 'Failed to generate AI insights.');
          }
        })
        .catch(err => {
          setError(err.message || 'Error connecting to AI analysis engine.');
        })
        .finally(() => setLoading(false));
    } else {
      setInsights(null);
    }
  }, [isOpen, lead]);

  if (!isOpen) return null;

  const winProb = insights?.predictive_win_probability ?? 50;
  const getProbColor = (val) => {
    if (val >= 70) return 'text-emerald-600 bg-emerald-50 border-emerald-200';
    if (val >= 40) return 'text-amber-600 bg-amber-50 border-amber-200';
    return 'text-rose-600 bg-rose-50 border-rose-200';
  };

  return (
    <Dialog open={isOpen} onClose={onClose} maxWidth="2xl">
      <div className="space-y-4">
        {/* Header */}
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-neutral-900 flex items-center gap-2">
                <span>{_t("AI Sales Intelligence & Win Probability")}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                  {_t("ML Predictive")}
                </span>
              </DialogTitle>
              <p className="text-xs text-neutral-500 mt-0.5">
                {_t("Automated deal velocity insights for")} <strong className="text-neutral-800">{lead?.name}</strong>
              </p>
            </div>
          </div>
        </DialogHeader>

        {loading ? (
          <div className="py-14 text-center space-y-3">
            <div className="inline-block animate-spin w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full" />
            <div className="text-xs font-medium text-neutral-600">
              {_t("Evaluating deal engagement, touchpoint velocity, and conversion probability...")}
            </div>
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        ) : insights ? (
          <div className="space-y-4">
            {/* Top Score & Recommended Action Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* Win Probability Card */}
              <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-col justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  {_t("Predictive Win Probability")}
                </span>
                <div className="my-2 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-neutral-900">
                    {winProb}%
                  </span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${getProbColor(winProb)}`}>
                    {winProb >= 70 ? 'High Likelihood' : winProb >= 40 ? 'Moderate' : 'Low / At Risk'}
                  </span>
                </div>
                {/* Visual Progress Bar */}
                <div className="w-full bg-neutral-200 h-2 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-500 ${
                      winProb >= 70 ? 'bg-emerald-500' : winProb >= 40 ? 'bg-amber-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${winProb}%` }}
                  />
                </div>
              </div>

              {/* Next Best Action Card */}
              <div className="md:col-span-2 p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-900 mb-1">
                    <Target className="h-3.5 w-3.5 text-indigo-600" />
                    <span>{_t("Recommended Next Best Action")}</span>
                  </div>
                  <p className="text-xs font-semibold text-neutral-900 leading-snug">
                    {insights.best_next_action}
                  </p>
                </div>
                <div className="mt-2 pt-2 border-t border-indigo-200/50 flex items-center gap-1.5 text-[11px] text-indigo-800">
                  <Clock className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                  <span><strong>{_t("Optimal Contact Time:")}</strong> {insights.recommended_contact_window}</span>
                </div>
              </div>
            </div>

            {/* Positive Signals & Risk Factors */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              {/* Positive Signals */}
              <div className="p-3.5 rounded-xl bg-white border border-neutral-200 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>{_t("Positive Conversion Signals")}</span>
                </div>
                <ul className="space-y-1.5 pl-1">
                  {insights.positive_signals?.length > 0 ? (
                    insights.positive_signals.map((sig, idx) => (
                      <li key={idx} className="flex items-start gap-1.5 text-neutral-700">
                        <span className="text-emerald-500 mt-0.5">•</span>
                        <span>{sig}</span>
                      </li>
                    ))
                  ) : (
                    <li className="text-neutral-400 italic">{_t("No significant positive signals detected yet.")}</li>
                  )}
                </ul>
              </div>

              {/* Risk Factors */}
              <div className="p-3.5 rounded-xl bg-white border border-neutral-200 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-amber-800">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  <span>{_t("Deal Risk Factors")}</span>
                </div>
                <ul className="space-y-1.5 pl-1">
                  {insights.risk_factors?.length > 0 ? (
                    insights.risk_factors.map((risk, idx) => (
                      <li key={idx} className="flex items-start gap-1.5 text-neutral-700">
                        <span className="text-amber-500 mt-0.5">•</span>
                        <span>{risk}</span>
                      </li>
                    ))
                  ) : (
                    <li className="text-neutral-400 italic">{_t("No deal stall risks flagged. Deal velocity is healthy!")}</li>
                  )}
                </ul>
              </div>
            </div>

            {/* Similar Converted Deals */}
            {insights.similar_converted_deals?.length > 0 && (
              <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-800 uppercase tracking-wider">
                  <Award className="h-3.5 w-3.5 text-amber-500" />
                  <span>{_t("Historical Benchmarks: Similar Won Deals")}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  {insights.similar_converted_deals.map((deal) => (
                    <div key={deal.id} className="p-2.5 rounded-lg bg-white border border-neutral-200/80 shadow-2xs">
                      <div className="font-semibold text-neutral-900 truncate">{deal.name}</div>
                      <div className="text-[11px] font-bold text-emerald-600 mt-0.5">
                        {currencySymbol}{parseFloat(deal.value || 0).toLocaleString()}
                      </div>
                      <div className="text-[10px] text-neutral-400 mt-0.5">{_t("via")} {deal.source}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="text-xs">
            {_t("Close")}
          </Button>
        </DialogFooter>
      </div>
    </Dialog>
  );
};

export default AIInsightsModal;

