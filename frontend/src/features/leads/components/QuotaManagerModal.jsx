import React, { useState, useEffect } from 'react';
import { Target, X, Check, DollarSign, Calendar, Save, AlertCircle } from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { useCRM } from '../context/CRMContext';
import { useI18n } from '../../../i18n/I18nContext';

export default function QuotaManagerModal({ isOpen, onClose, periodLabel, periodType = 'monthly', agents = [], onSaved, currencySymbol = '₹' }) {
  const { t: _t } = useI18n();
  const { toast } = useCRM();
  const [quotasData, setQuotasData] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && agents.length > 0) {
      setQuotasData(agents.map(a => ({
        agent_name: a.agent_name,
        target_amount: a.target_amount || 0,
        target_deals_count: a.target_deals_count || 0,
        notes: a.notes || ''
      })));
    }
  }, [isOpen, agents]);

  if (!isOpen) return null;

  const handleAmountChange = (index, value) => {
    const updated = [...quotasData];
    updated[index].target_amount = value;
    setQuotasData(updated);
  };

  const handleDealsChange = (index, value) => {
    const updated = [...quotasData];
    updated[index].target_deals_count = value;
    setQuotasData(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/quotas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_type: periodType,
          period_label: periodLabel,
          quotas: quotasData
        })
      });
      const data = await res.json();
      if (data && data.success) {
        toast.success(`Successfully saved sales targets for ${periodLabel}!`);
        if (onSaved) onSaved();
        onClose();
      } else {
        toast.error(data.error || 'Failed to save quotas.');
      }
    } catch (err) {
      console.error('Error saving quotas:', err);
      toast.error(_t("Network error saving quotas."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="bg-white rounded-2xl shadow-2xl border border-neutral-200 w-full max-w-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
        style={{ maxHeight: '90vh' }}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/70">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200/60">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-neutral-900">{_t("Manage Sales Quotas & Targets")}</h3>
              <p className="text-xs text-neutral-500">
                {_t("Period:")} <span className="font-semibold text-neutral-800">{periodLabel}</span> ({periodType})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-200/70 text-xs text-blue-800 flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-blue-600 mt-0.5" />
            <p>
              {_t("Set revenue targets and deal volume goals per sales representative. Progress and pacing will reflect live on the executive dashboard.")}
            </p>
          </div>

          <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-xl overflow-hidden bg-white">
            <div className="grid grid-cols-12 gap-3 px-4 py-2.5 bg-neutral-50 text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
              <span className="col-span-5">{_t("Representative")}</span>
              <span className="col-span-4">{_t("Revenue Goal (")}{currencySymbol})</span>
              <span className="col-span-3">{_t("Target Deals")}</span>
            </div>

            {quotasData.length === 0 ? (
              <div className="py-8 text-center text-xs text-neutral-400">
                {_t("No active sales representatives found.")}
              </div>
            ) : (
              quotasData.map((item, idx) => (
                <div key={item.agent_name} className="grid grid-cols-12 gap-3 px-4 py-3 items-center hover:bg-neutral-50/50 transition-colors">
                  <div className="col-span-5 flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-neutral-800 text-white font-bold text-xs flex items-center justify-center shrink-0">
                      {item.agent_name.charAt(0)}
                    </div>
                    <span className="font-semibold text-xs text-neutral-900 truncate">
                      {item.agent_name}
                    </span>
                  </div>

                  <div className="col-span-4 relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400 text-xs font-bold">
                      {currencySymbol}
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={item.target_amount}
                      onChange={(e) => handleAmountChange(idx, e.target.value)}
                      placeholder="e.g. 100000"
                      className="w-full text-xs font-semibold pl-7 pr-2.5 py-1.5 rounded-lg border border-neutral-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-neutral-900"
                    />
                  </div>

                  <div className="col-span-3">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={item.target_deals_count}
                      onChange={(e) => handleDealsChange(idx, e.target.value)}
                      placeholder={_t("Deals")}
                      className="w-full text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-neutral-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-neutral-900"
                    />
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-neutral-200 text-neutral-600 hover:bg-neutral-50 text-xs font-semibold transition-colors cursor-pointer"
            >
              {_t("Cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? _t("Saving...") : _t("Save All Quotas")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

