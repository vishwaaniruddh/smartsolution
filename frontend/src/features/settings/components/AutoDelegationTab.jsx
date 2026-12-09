import React, { useState, useEffect } from 'react';
import { 
  Bot, 
  RotateCw, 
  Scale, 
  Globe, 
  Trophy, 
  Users, 
  Save, 
  CheckCircle2, 
  AlertCircle, 
  Sliders, 
  Sparkles, 
  Play, 
  Layers, 
  ShieldCheck,
  Check,
  HelpCircle,
  RefreshCw,
  Zap
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { useToast } from '../../../components/NotificationContext';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Button,
  Badge,
  Input
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

export default function AutoDelegationTab() {
  const { t: _t } = useI18n();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchResult, setBatchResult] = useState(null);

  // Settings state
  const [settings, setSettings] = useState({
    is_enabled: true,
    algorithm: 'round_robin',
    auto_delegate_leads: true,
    auto_delegate_sales: true,
    auto_accept: true,
    max_active_cap: 0,
    eligible_agents: []
  });

  const [allReps, setAllReps] = useState([]);
  const [stats, setStats] = useState({
    unassigned_leads: 0,
    total_active_leads: 0,
    rep_distribution: []
  });

  // Fetch settings & metadata
  const fetchDelegationData = async () => {
    setLoading(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/auto-delegation-settings`);
      const data = await res.json();
      if (data.success) {
        const s = data.settings || {};
        setSettings({
          is_enabled: !!Number(s.is_enabled ?? 1),
          algorithm: s.algorithm || 'round_robin',
          auto_delegate_leads: !!Number(s.auto_delegate_leads ?? 1),
          auto_delegate_sales: !!Number(s.auto_delegate_sales ?? 1),
          auto_accept: !!Number(s.auto_accept ?? 1),
          max_active_cap: Number(s.max_active_cap ?? 0),
          eligible_agents: s.eligible_agents_parsed || []
        });
        setAllReps(data.all_reps || []);
        if (data.stats) {
          setStats(data.stats);
        }
      } else {
        toast.error(data.error || 'Failed to load auto-delegation configuration.');
      }
    } catch (err) {
      console.error(err);
      toast.error(_t("Unable to connect to auto-delegation service."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDelegationData();
  }, []);

  // Save Settings
  const handleSaveSettings = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        is_enabled: settings.is_enabled ? 1 : 0,
        algorithm: settings.algorithm,
        auto_delegate_leads: settings.auto_delegate_leads ? 1 : 0,
        auto_delegate_sales: settings.auto_delegate_sales ? 1 : 0,
        auto_accept: settings.auto_accept ? 1 : 0,
        max_active_cap: Number(settings.max_active_cap) || 0,
        eligible_agents: settings.eligible_agents
      };

      const res = await crmFetch(`${apiBaseUrl}/auto-delegation-settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.success) {
        toast.success(data.message || 'Auto-delegation settings updated successfully.');
        fetchDelegationData();
      } else {
        toast.error(data.error || 'Failed to save settings.');
      }
    } catch (err) {
      console.error(err);
      toast.error(_t("Network error saving auto-delegation settings."));
    } finally {
      setSaving(false);
    }
  };

  // Run Batch Auto-Delegation on all unassigned leads
  const handleRunBatchDelegation = async () => {
    setBatchRunning(true);
    setBatchResult(null);
    try {
      const res = await crmFetch(`${apiBaseUrl}/auto-delegation-settings?action=batch_delegate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity_type: 'lead' })
      });
      const data = await res.json();

      if (data.success && data.data) {
        setBatchResult(data.data);
        toast.success(`Auto-delegation complete: ${data.data.delegated_count} of ${data.data.total_found} unassigned records allocated!`);
        fetchDelegationData();
      } else {
        toast.error(data.error || 'Failed to process batch delegation.');
      }
    } catch (err) {
      console.error(err);
      toast.error(_t("Network error executing batch delegation."));
    } finally {
      setBatchRunning(false);
    }
  };

  const toggleAgentEligibility = (agentId) => {
    setSettings(prev => {
      const current = prev.eligible_agents || [];
      if (current.includes(agentId)) {
        return { ...prev, eligible_agents: current.filter(id => id !== agentId) };
      } else {
        return { ...prev, eligible_agents: [...current, agentId] };
      }
    });
  };

  const selectAllReps = () => {
    setSettings(prev => ({ ...prev, eligible_agents: [] })); // Empty means all eligible
  };

  // Algorithm Definitions
  const algorithms = [
    {
      id: 'round_robin',
      title: 'Round Robin',
      icon: RotateCw,
      badge: 'Balanced & Fair',
      desc: 'Rotates inbound leads sequentially among all eligible reps in a continuous round-robin cycle.',
      pros: 'Ensures 100% equal opportunity across your sales team.'
    },
    {
      id: 'load_balanced',
      title: 'Load Balanced (Capacity)',
      icon: Scale,
      badge: 'Workload Optimized',
      desc: 'Routes leads dynamically to reps with the fewest open deals in their pipeline to prevent rep burnout.',
      pros: 'Maximizes customer response speed and prevents pipeline bottlenecks.'
    },
    {
      id: 'territory_based',
      title: 'Territory & Region Based',
      icon: Globe,
      badge: 'Geographic Rules',
      desc: 'Matches lead territory, country, or location keywords to designated regional agents, with Round Robin fallback.',
      pros: 'Ideal for multi-state or international sales teams with geographic specialization.'
    },
    {
      id: 'performance_weighted',
      title: 'Performance Weighted',
      icon: Trophy,
      badge: 'Revenue Maximizer',
      desc: 'Distributes leads proportionally based on win-rate and closed deals in the last 90 days. Top closers receive more leads.',
      pros: 'Prioritizes high-value opportunities with your most proven closers.'
    }
  ];

  if (loading) {
    return (
      <Card className="p-12 text-center border-neutral-200/80 shadow-xs">
        <RefreshCw className="h-8 w-8 animate-spin mx-auto text-blue-600 mb-4" />
        <p className="text-sm font-medium text-neutral-600">{_t("Loading auto-delegation engine configuration...")}</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Engine Status Banner */}
      <Card className="border-neutral-200/80 shadow-xs overflow-hidden">
        <div className={`p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b ${
          settings.is_enabled ? 'bg-gradient-to-r from-blue-50/60 via-indigo-50/40 to-white border-blue-100' : 'bg-neutral-50/80 border-neutral-200'
        }`}>
          <div className="flex items-start sm:items-center gap-3.5">
            <div className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${
              settings.is_enabled ? 'bg-blue-600 text-white' : 'bg-neutral-200 text-neutral-600'
            }`}>
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-neutral-900">{_t("Leads & Sales Auto-Delegation Engine")}</h3>
                <Badge variant={settings.is_enabled ? 'secondary' : 'outline'} className={
                  settings.is_enabled ? 'bg-blue-100/80 text-blue-800 border-blue-200' : 'text-neutral-500'
                }>
                  {settings.is_enabled ? _t("Engine Active") : _t("Engine Inactive")}
                </Badge>
              </div>
              <p className="text-xs text-neutral-500 mt-0.5">
                {_t("Automatically routes incoming leads, web submissions, and converted deals to sales representatives according to your chosen algorithm.")}
              </p>
            </div>
          </div>

          {/* Master Toggle */}
          <div className="flex items-center gap-3 self-end sm:self-auto">
            <span className="text-xs font-semibold text-neutral-700">
              {settings.is_enabled ? _t("Auto-Delegation ON") : _t("Auto-Delegation OFF")}
            </span>
            <button
              type="button"
              onClick={() => setSettings(prev => ({ ...prev, is_enabled: !prev.is_enabled }))}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                settings.is_enabled ? 'bg-blue-600' : 'bg-neutral-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.is_enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Live Workload Metrics */}
        <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white text-xs">
          <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/80 flex items-center justify-between">
            <div>
              <span className="text-neutral-500 block">{_t("Unassigned Leads Waiting")}</span>
              <span className="text-lg font-bold text-neutral-900">{stats.unassigned_leads}</span>
            </div>
            <div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
              !
            </div>
          </div>

          <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/80 flex items-center justify-between">
            <div>
              <span className="text-neutral-500 block">{_t("Total Active Pipeline Deals")}</span>
              <span className="text-lg font-bold text-neutral-900">{stats.total_active_leads}</span>
            </div>
            <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <Layers className="h-4 w-4" />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/80 flex items-center justify-between">
            <div>
              <span className="text-neutral-500 block">{_t("Active Sales Pool Reps")}</span>
              <span className="text-lg font-bold text-neutral-900">
                {settings.eligible_agents.length > 0 ? settings.eligible_agents.length : allReps.length} {_t("of")} {allReps.length}
              </span>
            </div>
            <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <Users className="h-4 w-4" />
            </div>
          </div>
        </div>
      </Card>

      {/* Algorithm Selection Section */}
      <Card className="border-neutral-200/80 shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-blue-600" />
            <CardTitle className="text-base font-bold text-neutral-900">{_t("1. Select Distribution Algorithm")}</CardTitle>
          </div>
          <CardDescription className="text-xs">
            {_t("Choose how leads and sales opportunities should be distributed among eligible representatives.")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {algorithms.map((algo) => {
              const Icon = algo.icon;
              const isSelected = settings.algorithm === algo.id;
              return (
                <div
                  key={algo.id}
                  onClick={() => setSettings(prev => ({ ...prev, algorithm: algo.id }))}
                  className={`p-4 rounded-xl border-2 transition-all cursor-pointer relative ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/40 shadow-xs'
                      : 'border-neutral-200/90 hover:border-neutral-300 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 rounded-lg ${
                        isSelected ? 'bg-blue-600 text-white' : 'bg-neutral-100 text-neutral-700'
                      }`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-neutral-900 flex items-center gap-2">
                          {algo.title}
                          {isSelected && (
                            <Badge className="bg-blue-600 text-white text-[10px] py-0 px-1.5 h-4">{_t("Active")}</Badge>
                          )}
                        </h4>
                        <span className="text-[11px] text-neutral-500 font-medium">{algo.badge}</span>
                      </div>
                    </div>

                    <div className={`h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      isSelected ? 'border-blue-600 bg-blue-600' : 'border-neutral-300'
                    }`}>
                      {isSelected && <div className="h-1.5 w-1.5 rounded-full bg-white" />}
                    </div>
                  </div>

                  <p className="text-xs text-neutral-600 mt-2.5 leading-relaxed">
                    {algo.desc}
                  </p>

                  <div className="mt-2.5 pt-2 border-t border-neutral-200/60 flex items-center gap-1.5 text-[11px] text-emerald-700 font-medium">
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                    <span>{algo.pros}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Scope & Workflow Execution Settings */}
      <Card className="border-neutral-200/80 shadow-xs">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-amber-600" />
            <CardTitle className="text-base font-bold text-neutral-900">{_t("2. Auto-Delegation Scope & Rules")}</CardTitle>
          </div>
          <CardDescription className="text-xs">
            {_t("Configure which events trigger delegation and whether manual confirmation is bypassed.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Auto delegate Leads */}
            <label className="p-3.5 rounded-xl border border-neutral-200/90 bg-white hover:bg-neutral-50/50 flex flex-col justify-between cursor-pointer space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-xs text-neutral-900">{_t("Delegate New Leads")}</span>
                <input
                  type="checkbox"
                  checked={settings.auto_delegate_leads}
                  onChange={(e) => setSettings(prev => ({ ...prev, auto_delegate_leads: e.target.checked }))}
                  className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
                />
              </div>
              <p className="text-[11px] text-neutral-500">
                {_t("Trigger algorithm whenever a lead is created via Web Form, CSV Bulk Import, or Manual Entry without an assigned agent.")}
              </p>
            </label>

            {/* Auto delegate Sales */}
            <label className="p-3.5 rounded-xl border border-neutral-200/90 bg-white hover:bg-neutral-50/50 flex flex-col justify-between cursor-pointer space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-xs text-neutral-900">{_t("Delegate Converted Sales")}</span>
                <input
                  type="checkbox"
                  checked={settings.auto_delegate_sales}
                  onChange={(e) => setSettings(prev => ({ ...prev, auto_delegate_sales: e.target.checked }))}
                  className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
                />
              </div>
              <p className="text-[11px] text-neutral-500">
                {_t("Automatically allocate converted deals or sales pipeline opportunities when unassigned.")}
              </p>
            </label>

            {/* Auto-Accept Status */}
            <label className="p-3.5 rounded-xl border border-neutral-200/90 bg-white hover:bg-neutral-50/50 flex flex-col justify-between cursor-pointer space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-xs text-neutral-900">{_t("Direct Auto-Acceptance")}</span>
                <input
                  type="checkbox"
                  checked={settings.auto_accept}
                  onChange={(e) => setSettings(prev => ({ ...prev, auto_accept: e.target.checked }))}
                  className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
                />
              </div>
              <p className="text-[11px] text-neutral-500">
                {_t("If checked, sets delegation status directly to")} <strong>{_t("Accepted")}</strong>. If unchecked, marks as <strong>{_t("Pending")}</strong> {_t("for rep review.")}
              </p>
            </label>
          </div>

          {/* Workload Capacity Limit */}
          <div className="p-4 rounded-xl bg-neutral-50/70 border border-neutral-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h5 className="text-xs font-bold text-neutral-900">{_t("Max Active Lead Capacity Cap per Representative")}</h5>
              <p className="text-[11px] text-neutral-500">
                {_t("Reps who reach this number of active, open deals will be skipped until they close or convert existing leads. Enter")} <strong>0</strong> {_t("for unlimited capacity.")}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Input
                type="number"
                min="0"
                max="500"
                value={settings.max_active_cap}
                onChange={(e) => setSettings(prev => ({ ...prev, max_active_cap: Math.max(0, parseInt(e.target.value) || 0) }))}
                className="w-24 h-9 text-xs font-semibold text-center bg-white"
              />
              <span className="text-xs text-neutral-500 font-medium">{_t("deals max")}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Eligible Sales Representatives Pool */}
      <Card className="border-neutral-200/80 shadow-xs">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-blue-600" />
              <CardTitle className="text-base font-bold text-neutral-900">{_t("3. Eligible Representatives Pool")}</CardTitle>
            </div>
            <CardDescription className="text-xs">
              {_t("Select which team members participate in the auto-delegation distribution.")}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={selectAllReps}
            className="text-xs h-8 border-neutral-200"
          >
            {settings.eligible_agents.length === 0 ? _t("All Reps Included") : _t("Include All Reps")}
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {allReps.map((rep) => {
              const isIncluded = settings.eligible_agents.length === 0 || settings.eligible_agents.includes(rep.id);
              const repStat = stats.rep_distribution?.find(r => r.id === rep.id);
              const activeCount = repStat?.active_leads ?? 0;

              return (
                <div
                  key={rep.id}
                  onClick={() => toggleAgentEligibility(rep.id)}
                  className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                    isIncluded
                      ? 'border-blue-200 bg-blue-50/20 text-neutral-900'
                      : 'border-neutral-200 bg-neutral-50/50 text-neutral-400 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`h-7 w-7 rounded-full flex items-center justify-center font-bold text-[11px] shrink-0 ${
                      isIncluded ? 'bg-blue-600 text-white' : 'bg-neutral-300 text-neutral-600'
                    }`}>
                      {rep.first_name ? rep.first_name.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <div className="truncate">
                      <span className="font-semibold block truncate">{rep.full_name}</span>
                      <span className="text-[10px] text-neutral-500 font-normal">{rep.role}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal bg-white">
                      {activeCount} {_t("active")}
                    </Badge>
                    <div className={`h-4 w-4 rounded border flex items-center justify-center ${
                      isIncluded ? 'border-blue-600 bg-blue-600 text-white' : 'border-neutral-300'
                    }`}>
                      {isIncluded && <Check className="h-3 w-3 stroke-[3]" />}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
        <CardFooter className="pt-2 border-t border-neutral-100 flex items-center justify-between">
          <p className="text-[11px] text-neutral-500">
            {_t("Note: Manual delegation and delete options remain fully operational for all managers and admins regardless of these settings.")}
          </p>
          <Button
            type="button"
            onClick={handleSaveSettings}
            disabled={saving}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-9 gap-1.5 cursor-pointer shadow-xs"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? _t("Saving...") : _t("Save Algorithm Settings")}</span>
          </Button>
        </CardFooter>
      </Card>

      {/* Instant Batch Auto-Delegation Tool */}
      <Card className="border-amber-200/80 bg-gradient-to-r from-amber-50/30 via-white to-white shadow-xs">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Play className="h-4 w-4 text-amber-600 fill-amber-600" />
            <CardTitle className="text-base font-bold text-neutral-900">
              {_t("Run Auto-Delegation Now on Existing Unassigned Leads")}
            </CardTitle>
          </div>
          <CardDescription className="text-xs">
            {_t("Have unassigned leads currently waiting in the pool? Run the auto-delegation algorithm right now in a single click without waiting for new submissions.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-amber-50/60 border border-amber-200/70">
            <div className="text-xs space-y-1">
              <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                <span>{_t("Current Unassigned Queue:")} {stats.unassigned_leads} {_t("leads")}</span>
              </div>
              <p className="text-neutral-600 text-[11px]">
                {_t("Active Algorithm:")} <strong>{algorithms.find(a => a.id === settings.algorithm)?.title}</strong> ({
                  settings.auto_accept ? _t("Auto-Accepted") : _t("Pending Review")
                })
              </p>
            </div>

            <Button
              type="button"
              onClick={handleRunBatchDelegation}
              disabled={batchRunning || stats.unassigned_leads === 0}
              className="bg-amber-600 hover:bg-amber-700 text-white text-xs h-9 gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
            >
              {batchRunning ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  <span>{_t("Delegating Queue...")}</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-white" />
                  <span>{_t("Auto-Delegate All")} {stats.unassigned_leads} {_t("Leads Now")}</span>
                </>
              )}
            </Button>
          </div>

          {batchResult && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1.5 animate-in fade-in">
              <div className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>{_t("Batch Delegation Finished")}</span>
              </div>
              <p className="text-[11px] text-emerald-800">
                {_t("Successfully delegated")} <strong>{batchResult.delegated_count}</strong> {_t("of")} <strong>{batchResult.total_found}</strong> {_t("leads into active sales pipelines.")}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

