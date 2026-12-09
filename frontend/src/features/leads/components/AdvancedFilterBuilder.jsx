import React, { useState, useEffect, useMemo } from 'react';
import { 
  Filter, Search, X, Check, Bookmark, BookmarkPlus, Trash2, RotateCcw, 
  Flame, Clock, DollarSign, Calendar, Tag, User, Sliders, ChevronDown, 
  Sparkles, Layers, ArrowUpRight, CheckCircle2, Star, Globe
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { useToast } from '../../../components/NotificationContext';
import { cn } from '../../../utils/cn';
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Button,
  Input,
  Badge
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

// Default initial filter state
export const DEFAULT_FILTER_STATE = {
  search: '',
  status: 'All',
  source: 'All',
  agent: 'All',
  territory: 'All',
  date_range_preset: 'all', // 'all', 'today', 'yesterday', 'this_week', 'this_month', 'last_30_days', 'last_90_days', 'custom'
  date_from: '',
  date_to: '',
  min_value: '',
  max_value: '',
  lead_score_filter: 'All', // 'All', 'Hot', 'Warm', 'Cold'
  tags: [],
  stale_only: false,
  conversion_filter: 'All' // 'All', 'only_converted', 'only_unconverted'
};

// Date calculation helper
export const matchesDatePreset = (dateStr, preset, customFrom, customTo) => {
  if (!dateStr || preset === 'all') return true;
  
  const dateObj = new Date(typeof dateStr === 'string' ? dateStr.replace(' ', 'T') : dateStr);
  if (isNaN(dateObj.getTime())) return true;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (preset) {
    case 'today':
      return dateObj >= startOfToday;
    case 'yesterday': {
      const startOfYesterday = new Date(startOfToday);
      startOfYesterday.setDate(startOfYesterday.getDate() - 1);
      return dateObj >= startOfYesterday && dateObj < startOfToday;
    }
    case 'this_week': {
      const day = startOfToday.getDay();
      const diff = startOfToday.getDate() - day + (day === 0 ? -6 : 1); // Monday
      const monday = new Date(startOfToday.setDate(diff));
      return dateObj >= monday;
    }
    case 'this_month': {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      return dateObj >= firstDay;
    }
    case 'last_30_days': {
      const thirtyDaysAgo = new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));
      return dateObj >= thirtyDaysAgo;
    }
    case 'last_90_days': {
      const ninetyDaysAgo = new Date(now.getTime() - (90 * 24 * 60 * 60 * 1000));
      return dateObj >= ninetyDaysAgo;
    }
    case 'custom': {
      if (customFrom) {
        const fromDate = new Date(`${customFrom}T00:00:00`);
        if (dateObj < fromDate) return false;
      }
      if (customTo) {
        const toDate = new Date(`${customTo}T23:59:59`);
        if (dateObj > toDate) return false;
      }
      return true;
    }
    default:
      return true;
  }
};

// Helper: matches a lead against the complete active advanced filter state
export const matchesAdvancedFilters = (lead, filters) => {
  if (!lead || !filters) return true;

  // 1. Text Search
  if (filters.search) {
    const term = filters.search.toLowerCase().trim();
    const leadTags = (lead.tags || '').toLowerCase();
    const match = 
      (lead.name || '').toLowerCase().includes(term) ||
      (lead.email || '').toLowerCase().includes(term) ||
      (lead.contact_number || lead.phone || '').toLowerCase().includes(term) ||
      (lead.source || '').toLowerCase().includes(term) ||
      (lead.agent || '').toLowerCase().includes(term) ||
      (lead.account_name || lead.company_name || '').toLowerCase().includes(term) ||
      (lead.remarks || '').toLowerCase().includes(term) ||
      leadTags.includes(term);
    if (!match) return false;
  }

  // 2. Status
  if (filters.status && filters.status !== 'All') {
    if (lead.status !== filters.status) return false;
  }

  // 3. Source
  if (filters.source && filters.source !== 'All') {
    if (lead.source !== filters.source) return false;
  }

  // 4. Agent
  if (filters.agent && filters.agent !== 'All') {
    if (lead.agent !== filters.agent) return false;
  }

  // 4b. Territory
  if (filters.territory && filters.territory !== 'All') {
    if ((lead.territory || '').toLowerCase() !== filters.territory.toLowerCase()) return false;
  }

  // 5. Value Range
  const leadVal = parseFloat(lead.value || 0);
  if (filters.min_value !== '' && !isNaN(filters.min_value)) {
    if (leadVal < parseFloat(filters.min_value)) return false;
  }
  if (filters.max_value !== '' && !isNaN(filters.max_value)) {
    if (leadVal > parseFloat(filters.max_value)) return false;
  }

  // 6. Lead Score
  const score = parseInt(lead.lead_score ?? 50, 10);
  if (filters.lead_score_filter === 'Hot' && score < 70) return false;
  if (filters.lead_score_filter === 'Warm' && (score < 40 || score >= 70)) return false;
  if (filters.lead_score_filter === 'Cold' && score >= 40) return false;

  // 7. Date Range
  if (filters.date_range_preset && filters.date_range_preset !== 'all') {
    if (!matchesDatePreset(lead.created_at, filters.date_range_preset, filters.date_from, filters.date_to)) {
      return false;
    }
  }

  // 8. Tags filter (must match at least one selected tag if tags array not empty)
  if (Array.isArray(filters.tags) && filters.tags.length > 0) {
    const leadTags = (lead.tags || '')
      .split(',')
      .map(t => t.trim().toLowerCase())
      .filter(Boolean);
    const hasAnyTag = filters.tags.some(reqTag => leadTags.includes(reqTag.toLowerCase()));
    if (!hasAnyTag) return false;
  }

  // 9. Stale deals only
  if (filters.stale_only) {
    if (lead.status === 'Closed' || lead.status === 'Won' || lead.status === 'Lost') return false;
    if (lead.created_at) {
      const dateStr = typeof lead.created_at === 'string' ? lead.created_at.replace(' ', 'T') : lead.created_at;
      const created = new Date(dateStr);
      const diffDays = Math.floor(Math.abs(Date.now() - created.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays < 7) return false;
    }
  }

  // 10. Conversion status
  if (filters.conversion_filter === 'only_converted' && !lead.is_converted) return false;
  if (filters.conversion_filter === 'only_unconverted' && lead.is_converted) return false;

  return true;
};

// Count number of active non-default filters
export const countActiveFilters = (filters) => {
  let count = 0;
  if (filters.search) count++;
  if (filters.status !== 'All') count++;
  if (filters.source !== 'All') count++;
  if (filters.agent !== 'All') count++;
  if (filters.territory && filters.territory !== 'All') count++;
  if (filters.date_range_preset !== 'all') count++;
  if (filters.min_value !== '') count++;
  if (filters.max_value !== '') count++;
  if (filters.lead_score_filter !== 'All') count++;
  if (Array.isArray(filters.tags) && filters.tags.length > 0) count++;
  if (filters.stale_only) count++;
  if (filters.conversion_filter !== 'All') count++;
  return count;
};

const AdvancedFilterBuilder = ({
  filters,
  onChange,
  onReset,
  availableTags = [],
  availableAgents = [],
  availableSources = ['Website', 'Referral', 'LinkedIn', 'Cold Call', 'Partner Network', 'Email Campaign', 'Other'],
  availableStatuses = ['New', 'Contacted', 'Interested', 'Under Review', 'Negotiation', 'Closed', 'Lost'],
  availableTerritories = [],
  currencySymbol = '₹'
}) => {
  const { t: _t } = useI18n();
  const toast = useToast();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [isDefaultPreset, setIsDefaultPreset] = useState(false);
  const [territoriesList, setTerritoriesList] = useState(availableTerritories);

  useEffect(() => {
    if (availableTerritories && availableTerritories.length > 0) {
      setTerritoriesList(availableTerritories);
    } else {
      crmFetch(`${apiBaseUrl}/territories`)
        .then(r => r.json())
        .then(d => {
          if (d.success && Array.isArray(d.data)) {
            setTerritoriesList(d.data.map(t => t.code || t.name));
          }
        })
        .catch(() => {});
    }
  }, [availableTerritories]);

  // Saved Presets state
  const [savedPresets, setSavedPresets] = useState([]);
  const [activePresetId, setActivePresetId] = useState(null);
  const [loadingPresets, setLoadingPresets] = useState(false);
  const [savingPreset, setSavingPreset] = useState(false);

  // Fetch saved presets on mount
  const fetchPresets = async () => {
    setLoadingPresets(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/saved-filters?module=leads`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setSavedPresets(data.data);
        
        // If a preset is default and user hasn't modified filters yet, load default
        const defaultPreset = data.data.find(p => p.is_default);
        if (defaultPreset && countActiveFilters(filters) === 0 && !activePresetId) {
          applyPreset(defaultPreset, false);
        }
      }
    } catch (err) {
      console.warn('Could not load saved filter presets:', err);
    } finally {
      setLoadingPresets(false);
    }
  };

  useEffect(() => {
    fetchPresets();
  }, []);

  const activeCount = useMemo(() => countActiveFilters(filters), [filters]);

  // Apply a preset
  const applyPreset = (preset, showToast = true) => {
    if (!preset || !preset.filter_criteria) return;
    const criteria = preset.filter_criteria;
    const merged = {
      ...DEFAULT_FILTER_STATE,
      ...criteria
    };
    onChange(merged);
    setActivePresetId(preset.id);
    if (showToast) {
      toast.success(`Filter preset "${preset.name}" applied`);
    }
  };

  // Save current filter as preset
  const handleSavePresetSubmit = async (e) => {
    e.preventDefault();
    if (!newPresetName.trim()) {
      toast.warning(_t("Please enter a preset name"));
      return;
    }

    setSavingPreset(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/saved-filters?module=leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newPresetName.trim(),
          filter_criteria: filters,
          is_default: isDefaultPreset
        })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Preset "${newPresetName}" saved successfully`);
        setIsSaveModalOpen(false);
        setNewPresetName('');
        setIsDefaultPreset(false);
        fetchPresets();
      } else {
        toast.error(data.error || 'Failed to save filter preset');
      }
    } catch (err) {
      console.error('Error saving filter preset:', err);
      toast.error(_t("Network error saving preset"));
    } finally {
      setSavingPreset(false);
    }
  };

  // Delete a saved preset
  const handleDeletePreset = async (presetId, presetName, e) => {
    e.stopPropagation();
    if (!confirm(`Delete saved preset "${presetName}"?`)) return;

    try {
      const res = await crmFetch(`${apiBaseUrl}/saved-filters?id=${presetId}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Preset "${presetName}" removed`);
        if (activePresetId === presetId) setActivePresetId(null);
        fetchPresets();
      } else {
        toast.error(data.error || 'Failed to delete preset');
      }
    } catch (err) {
      console.error('Error deleting preset:', err);
      toast.error(_t("Network error deleting preset"));
    }
  };

  // Set preset as default
  const handleSetDefaultPreset = async (presetId, presetName, e) => {
    e.stopPropagation();
    try {
      const res = await crmFetch(`${apiBaseUrl}/saved-filters?action=set_default`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: presetId })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`"${presetName}" set as default filter view`);
        fetchPresets();
      }
    } catch (err) {
      console.error('Error setting default preset:', err);
    }
  };

  // Update a single filter key
  const setField = (key, value) => {
    setActivePresetId(null); // modified from preset
    onChange({
      ...filters,
      [key]: value
    });
  };

  // Toggle tag in filter array
  const toggleTag = (tagName) => {
    setActivePresetId(null);
    const currentTags = Array.isArray(filters.tags) ? [...filters.tags] : [];
    const exists = currentTags.some(t => t.toLowerCase() === tagName.toLowerCase());
    const nextTags = exists 
      ? currentTags.filter(t => t.toLowerCase() !== tagName.toLowerCase()) 
      : [...currentTags, tagName];
    setField('tags', nextTags);
  };

  // Reset to clean default
  const handleResetAll = () => {
    onReset();
    setActivePresetId(null);
    toast.info(_t("All filters reset to default"));
  };

  return (
    <div className="space-y-3">
      {/* Top Filter Bar Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        
        {/* Search Input with integrated icon */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <Input
            type="text"
            placeholder={_t("Search leads by name, email, phone, company, remarks...")}
            value={filters.search || ''}
            onChange={(e) => setField('search', e.target.value)}
            className="pl-9 pr-8 h-9 text-xs bg-white dark:bg-neutral-950 border-neutral-200 dark:border-neutral-800 rounded-lg shadow-2xs"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => setField('search', '')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Action Controls & Presets */}
        <div className="flex items-center gap-2 flex-wrap">
          
          {/* Presets Dropdown */}
          <div className="relative">
            <select
              value={activePresetId || ''}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) {
                  handleResetAll();
                } else {
                  const found = savedPresets.find(p => String(p.id) === String(val));
                  if (found) applyPreset(found);
                }
              }}
              className="h-9 pl-8 pr-7 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-xs font-medium text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-neutral-900 shadow-2xs appearance-none cursor-pointer"
            >
              <option value="">{_t("Presets:")} {activePresetId ? _t("Custom Filter") : _t("All Leads")}</option>
              {savedPresets.map(preset => (
                <option key={preset.id} value={preset.id}>
                  {preset.name} {preset.is_default ? _t("★ (Default)") : ''}
                </option>
              ))}
            </select>
            <Bookmark className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400 pointer-events-none" />
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400 pointer-events-none" />
          </div>

          {/* Save Preset Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsSaveModalOpen(true)}
            title={_t("Save current filters as custom preset")}
            className="h-9 px-2.5 text-xs font-medium border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <BookmarkPlus className="h-3.5 w-3.5 mr-1 text-blue-600" />
            <span>{_t("Save Preset")}</span>
          </Button>

          {/* Advanced Filter Builder Drawer Trigger */}
          <Button
            variant={activeCount > 0 ? "default" : "outline"}
            size="sm"
            onClick={() => setIsDrawerOpen(true)}
            className={cn(
              "h-9 px-3 text-xs font-semibold gap-1.5 transition-all cursor-pointer shadow-2xs",
              activeCount > 0 
                ? "bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900" 
                : "border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            )}
          >
            <Sliders className="h-3.5 w-3.5" />
            <span>{_t("Filters")}</span>
            {activeCount > 0 && (
              <span className={cn(
                "ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold",
                activeCount > 0 ? "bg-blue-500 text-white" : "bg-neutral-200 text-neutral-800"
              )}>
                {activeCount}
              </span>
            )}
          </Button>

          {/* Quick Clear Button */}
          {activeCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetAll}
              title={_t("Clear all active filters")}
              className="h-9 px-2 text-xs text-neutral-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 mr-1" />
              <span>{_t("Reset")}</span>
            </Button>
          )}

        </div>

      </div>

      {/* Active Filter Pills Bar */}
      {activeCount > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
          <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider mr-1">
            {_t("Active:")}
          </span>

          {filters.status !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
              <span>{_t("Status:")} <b>{filters.status}</b></span>
              <button type="button" onClick={() => setField('status', 'All')} className="hover:text-rose-500 cursor-pointer">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {filters.source !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
              <span>{_t("Source:")} <b>{filters.source}</b></span>
              <button type="button" onClick={() => setField('source', 'All')} className="hover:text-rose-500 cursor-pointer">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {filters.agent !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
              <span>{_t("Agent:")} <b>{filters.agent}</b></span>
              <button type="button" onClick={() => setField('agent', 'All')} className="hover:text-rose-500 cursor-pointer">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {filters.territory && filters.territory !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
              <Globe className="h-3 w-3 text-purple-500" />
              <span>{_t("Territory:")} <b>{filters.territory}</b></span>
              <button type="button" onClick={() => setField('territory', 'All')} className="hover:text-rose-500 cursor-pointer">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {filters.date_range_preset !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              <Calendar className="h-3 w-3 text-blue-500" />
              <span>
                {filters.date_range_preset === 'custom'
                  ? `${filters.date_from || 'Start'} to ${filters.date_to || 'Now'}`
                  : filters.date_range_preset.replace(/_/g, ' ')}
              </span>
              <button type="button" onClick={() => setField('date_range_preset', 'all')} className="hover:text-rose-500 cursor-pointer">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {(filters.min_value !== '' || filters.max_value !== '') && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              <span>
                {_t("Value:")} {currencySymbol}{filters.min_value || '0'} - {filters.max_value ? `${currencySymbol}${filters.max_value}` : '∞'}
              </span>
              <button type="button" onClick={() => { setField('min_value', ''); setField('max_value', ''); }} className="hover:text-rose-500 cursor-pointer">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {filters.lead_score_filter !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
              <Flame className="h-3 w-3 text-rose-500 fill-rose-500" />
              <span>{_t("Score:")} <b>{filters.lead_score_filter}</b></span>
              <button type="button" onClick={() => setField('lead_score_filter', 'All')} className="hover:text-rose-500 cursor-pointer">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {filters.stale_only && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
              <Clock className="h-3 w-3 text-amber-600" />
              <span>{_t("Stale Deals (7d+)")}</span>
              <button type="button" onClick={() => setField('stale_only', false)} className="hover:text-rose-500 cursor-pointer">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {filters.conversion_filter !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
              <CheckCircle2 className="h-3 w-3 text-purple-600" />
              <span>{filters.conversion_filter === 'only_converted' ? _t("Converted Only") : _t("Unconverted")}</span>
              <button type="button" onClick={() => setField('conversion_filter', 'All')} className="hover:text-rose-500 cursor-pointer">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {Array.isArray(filters.tags) && filters.tags.map(tag => (
            <span key={tag} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              <Tag className="h-2.5 w-2.5 text-indigo-600" />
              <span>{tag}</span>
              <button type="button" onClick={() => toggleTag(tag)} className="hover:text-rose-500 cursor-pointer">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* ADVANCED FILTER BUILDER DRAWER / MODAL */}
      <Dialog open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
        <div className="space-y-5 max-w-2xl">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-100 dark:border-blue-900">
                  <Sliders className="h-4 w-4" />
                </div>
                <div>
                  <DialogTitle className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
                    {_t("Advanced Multi-Criteria Filter")}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-neutral-500">
                    {_t("Narrow down pipeline deals with granular multi-field queries.")}
                  </DialogDescription>
                </div>
              </div>
              {activeCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetAll}
                  className="h-8 text-xs text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3 mr-1" />
                  {_t("Reset All")}
                </Button>
              )}
            </div>
          </DialogHeader>

          {/* Builder Form Sections */}
          <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
            
            {/* Section 1: Lifecycle & Status */}
            <div className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 block">
                {_t("Deal Stage & Status")}
              </span>
              
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setField('status', 'All')}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border",
                    filters.status === 'All' 
                      ? "bg-blue-600 text-white border-blue-600 shadow-2xs" 
                      : "bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100"
                  )}
                >
                  {_t("All Statuses")}
                </button>
                {availableStatuses.map(st => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setField('status', st)}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border",
                      filters.status === st 
                        ? "bg-blue-600 text-white border-blue-600 shadow-2xs" 
                        : "bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100"
                    )}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {/* Conversion state */}
              <div className="pt-2 flex items-center gap-2">
                <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">{_t("Conversion:")}</span>
                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'All', label: 'All' },
                    { id: 'only_converted', label: 'Converted Only' },
                    { id: 'only_unconverted', label: 'Unconverted' }
                  ].map(c => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setField('conversion_filter', c.id)}
                      className={cn(
                        "px-2.5 py-0.5 rounded-md text-[11px] font-medium border transition-all cursor-pointer",
                        filters.conversion_filter === c.id 
                          ? "bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 border-neutral-900" 
                          : "bg-white dark:bg-neutral-900 text-neutral-600 border-neutral-200 dark:border-neutral-800"
                      )}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Section 2: Attribution & Routing */}
            <div className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 block">
                {_t("Assignee & Acquisition Source")}
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Agent */}
                <div>
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                    {_t("Assigned Sales Agent")}
                  </label>
                  <select
                    value={filters.agent || 'All'}
                    onChange={(e) => setField('agent', e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-neutral-900 cursor-pointer"
                  >
                    <option value="All">{_t("All Team Members")}</option>
                    {availableAgents.map(ag => (
                      <option key={ag} value={ag}>{ag}</option>
                    ))}
                  </select>
                </div>

                {/* Source */}
                <div>
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                    {_t("Lead Source Channel")}
                  </label>
                  <select
                    value={filters.source || 'All'}
                    onChange={(e) => setField('source', e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-neutral-900 cursor-pointer"
                  >
                    <option value="All">{_t("All Channels")}</option>
                    {availableSources.map(src => (
                      <option key={src} value={src}>{src}</option>
                    ))}
                  </select>
                </div>

                {/* Territory */}
                <div>
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                    {_t("Territory / Region")}
                  </label>
                  <select
                    value={filters.territory || 'All'}
                    onChange={(e) => setField('territory', e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-neutral-900 cursor-pointer"
                  >
                    <option value="All">{_t("All Territories")}</option>
                    {territoriesList.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Section 3: Time Horizon / Date Range */}
            <div className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 block">
                {_t("Creation & Activity Timeframe")}
              </span>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {[
                  { id: 'all', label: 'All Time' },
                  { id: 'today', label: 'Today' },
                  { id: 'yesterday', label: 'Yesterday' },
                  { id: 'this_week', label: 'This Week' },
                  { id: 'this_month', label: 'This Month' },
                  { id: 'last_30_days', label: 'Last 30 Days' },
                  { id: 'last_90_days', label: 'Last 90 Days' },
                  { id: 'custom', label: 'Custom Range...' }
                ].map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setField('date_range_preset', p.id)}
                    className={cn(
                      "px-2.5 py-1.5 rounded-lg text-xs font-medium border text-center transition-all cursor-pointer",
                      filters.date_range_preset === p.id 
                        ? "bg-blue-600 text-white border-blue-600 shadow-2xs font-semibold" 
                        : "bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100"
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Custom Date Inputs */}
              {filters.date_range_preset === 'custom' && (
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">
                      {_t("From Date")}
                    </label>
                    <Input
                      type="date"
                      value={filters.date_from || ''}
                      onChange={(e) => setField('date_from', e.target.value)}
                      className="h-8.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">
                      {_t("To Date")}
                    </label>
                    <Input
                      type="date"
                      value={filters.date_to || ''}
                      onChange={(e) => setField('date_to', e.target.value)}
                      className="h-8.5 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Section 4: Deal Value & Economics */}
            <div className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 block">
                {_t("Deal Value Range (")}{currencySymbol})
              </span>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">
                    {_t("Minimum Value (")}{currencySymbol})
                  </label>
                  <Input
                    type="number"
                    placeholder="e.g. 10000"
                    value={filters.min_value || ''}
                    onChange={(e) => setField('min_value', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">
                    {_t("Maximum Value (")}{currencySymbol})
                  </label>
                  <Input
                    type="number"
                    placeholder="e.g. 100000"
                    value={filters.max_value || ''}
                    onChange={(e) => setField('max_value', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              {/* Quick Value Presets */}
              <div className="flex items-center gap-1.5 pt-1">
                <span className="text-[11px] text-neutral-400">{_t("Quick:")}</span>
                <button
                  type="button"
                  onClick={() => { setField('min_value', ''); setField('max_value', '25000'); }}
                  className="px-2 py-0.5 rounded text-[11px] font-medium bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 cursor-pointer"
                >
                  {_t("Under")} {currencySymbol}25K
                </button>
                <button
                  type="button"
                  onClick={() => { setField('min_value', '25000'); setField('max_value', '100000'); }}
                  className="px-2 py-0.5 rounded text-[11px] font-medium bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 cursor-pointer"
                >
                  {currencySymbol}25K - {currencySymbol}100K
                </button>
                <button
                  type="button"
                  onClick={() => { setField('min_value', '100000'); setField('max_value', ''); }}
                  className="px-2 py-0.5 rounded text-[11px] font-medium bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 cursor-pointer"
                >
                  {currencySymbol}100K+
                </button>
              </div>
            </div>

            {/* Section 5: AI Score & Health Toggles */}
            <div className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 block">
                {_t("Lead Intelligence & Health Flags")}
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Score Tier */}
                <div>
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                    {_t("AI Lead Score Tier")}
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {['All', 'Hot', 'Warm', 'Cold'].map(sc => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setField('lead_score_filter', sc)}
                        className={cn(
                          "py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer",
                          filters.lead_score_filter === sc
                            ? sc === 'Hot' ? "bg-rose-600 text-white border-rose-600"
                            : sc === 'Warm' ? "bg-amber-600 text-white border-amber-600"
                            : sc === 'Cold' ? "bg-cyan-600 text-white border-cyan-600"
                            : "bg-blue-600 text-white border-blue-600"
                            : "bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-800"
                        )}
                      >
                        {sc}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Stale Deals Toggle */}
                <div className="flex items-center gap-2 pt-5">
                  <input
                    type="checkbox"
                    id="filterStaleCheckbox"
                    checked={!!filters.stale_only}
                    onChange={(e) => setField('stale_only', e.target.checked)}
                    className="h-4 w-4 rounded border-neutral-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                  />
                  <label htmlFor="filterStaleCheckbox" className="text-xs font-medium text-neutral-800 dark:text-neutral-200 cursor-pointer">
                    {_t("Show only")} <b>{_t("Stale Deals")}</b> {_t("(Inactive for 7+ days)")}
                  </label>
                </div>
              </div>
            </div>

            {/* Section 6: Tags & Labels */}
            {availableTags.length > 0 && (
              <div className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-2.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 block">
                  {_t("Categorization Labels & Tags")}
                </span>

                <div className="flex flex-wrap gap-1.5">
                  {availableTags.map(t => {
                    const tagName = t.name || t;
                    const isSelected = Array.isArray(filters.tags) && filters.tags.some(x => x.toLowerCase() === tagName.toLowerCase());
                    const color = t.color || '#3b82f6';
                    return (
                      <button
                        key={tagName}
                        type="button"
                        onClick={() => toggleTag(tagName)}
                        className={cn(
                          "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer shadow-2xs",
                          isSelected ? "ring-2 ring-offset-1" : "opacity-80 hover:opacity-100"
                        )}
                        style={{
                          backgroundColor: isSelected ? (t.bg_color || '#eff6ff') : '#ffffff',
                          color: color,
                          borderColor: color
                        }}
                      >
                        <Tag className="h-2.5 w-2.5" />
                        <span>{tagName}</span>
                        {isSelected && <Check className="h-3 w-3 ml-0.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

          </div>

          <DialogFooter className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setIsDrawerOpen(false);
                setIsSaveModalOpen(true);
              }}
              className="text-xs border-blue-200 text-blue-700 hover:bg-blue-50 cursor-pointer"
            >
              <BookmarkPlus className="h-3.5 w-3.5 mr-1 text-blue-600" />
              <span>{_t("Save As Preset")}</span>
            </Button>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsDrawerOpen(false)}
                className="h-8.5 px-4 text-xs font-medium border-neutral-200 dark:border-neutral-800 cursor-pointer"
              >
                {_t("Close")}
              </Button>
              <Button
                size="sm"
                onClick={() => setIsDrawerOpen(false)}
                className="h-8.5 px-5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-xs"
              >
                {_t("Apply Filters (")}{activeCount})
              </Button>
            </div>
          </DialogFooter>
        </div>
      </Dialog>

      {/* SAVE PRESET MODAL */}
      <Dialog open={isSaveModalOpen} onOpenChange={setIsSaveModalOpen}>
        <div className="space-y-4">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              <BookmarkPlus className="h-5 w-5 text-blue-600" />
              <span>{_t("Save Filter Preset")}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-500">
              {_t("Save your current combination of filters as a reusable named preset.")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSavePresetSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                {_t("Preset Name")} <span className="text-rose-500">*</span>
              </label>
              <Input
                required
                placeholder={_t("e.g. Q4 High-Value Inbound, Cold Pipeline Deals")}
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="defaultPresetCheckbox"
                checked={isDefaultPreset}
                onChange={(e) => setIsDefaultPreset(e.target.checked)}
                className="h-4 w-4 rounded border-neutral-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <label htmlFor="defaultPresetCheckbox" className="text-xs font-medium text-neutral-800 dark:text-neutral-200 cursor-pointer">
                {_t("Set as my")} <b>{_t("default filter view")}</b> {_t("when opening Leads & Pipeline")}
              </label>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsSaveModalOpen(false)}
                className="h-8.5 px-4 text-xs font-medium border-neutral-200 dark:border-neutral-800 cursor-pointer"
              >
                {_t("Cancel")}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={savingPreset}
                className="h-8.5 px-4 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              >
                {savingPreset ? _t("Saving...") : _t("Save Preset")}
              </Button>
            </DialogFooter>
          </form>
        </div>
      </Dialog>
    </div>
  );
};

export default AdvancedFilterBuilder;

