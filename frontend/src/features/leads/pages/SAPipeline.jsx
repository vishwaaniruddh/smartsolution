import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Kanban as KanbanIcon, 
  Table as TableIcon, 
  Search, 
  Filter, 
  ArrowRight, 
  CheckCircle2, 
  XCircle, 
  History, 
  MessageSquare, 
  DollarSign, 
  TrendingUp, 
  Users, 
  Phone, 
  Mail, 
  Plus, 
  ChevronDown, 
  ChevronRight, 
  Send, 
  Clock, 
  FileText, 
  Building2, 
  ShieldCheck, 
  Sparkles,
  AlertCircle,
  Flame,
  Zap,
  Snowflake,
  Tag,
  GripVertical
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { useCRM } from '../context/CRMContext';
import { useAuth } from '../../../context/AuthContext';
import { cn } from '../../../utils/cn';

// UI Primitive Components
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Badge } from '../../../components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Select } from '../../../components/ui/select';
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { useI18n } from '../../../i18n/I18nContext';

const stages = [
  { key: 'New', label: 'New Deals', bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200', dot: 'bg-sky-500' },
  { key: 'Contacted', label: 'Contacted', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', dot: 'bg-amber-500' },
  { key: 'Qualified', label: 'Qualified', bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', dot: 'bg-indigo-500' },
  { key: 'Closed', label: 'Closed-Won', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', dot: 'bg-emerald-500' },
  { key: 'Lost', label: 'Closed-Lost', bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', dot: 'bg-rose-500' }
];

const ALLOWED_STAGE_TRANSITIONS = {
  New: ['Contacted', 'Lost'],
  Contacted: ['Qualified', 'Lost', 'New'],
  Qualified: ['Closed', 'Lost', 'Contacted'],
  Closed: ['New'],
  Lost: ['New']
};

const getAllowedNextStages = (currentStatus) => {
  const normCurrent = (currentStatus === 'Won' || currentStatus === 'Closed-Won') ? 'Closed' : (currentStatus === 'Closed-Lost' ? 'Lost' : (currentStatus || 'New'));
  const nextKeys = ALLOWED_STAGE_TRANSITIONS[normCurrent] || [];
  return stages.filter(s => s.key === normCurrent || nextKeys.includes(s.key));
};

const getStageLabel = (status) => {
  if (status === 'Closed' || status === 'Won') return 'Closed-Won';
  if (status === 'Lost') return 'Closed-Lost';
  return status;
};

const SAPipeline = () => {
  const { t: _t } = useI18n();
  const { toast, currencySymbol, activeAgent } = useCRM();
  const { user } = useAuth();
  
  const currentUserName = user 
    ? `${user.first_name || ''} ${user.last_name || ''}`.trim() 
    : (activeAgent || 'Sales Associate');

  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [scoreFilter, setScoreFilter] = useState('all');
  const [staleOnlyFilter, setStaleOnlyFilter] = useState(false);
  const [viewMode, setViewMode] = useState('kanban'); // 'kanban' or 'table'
  
  // Drag and Drop state
  const [draggedLead, setDraggedLead] = useState(null);
  const [dragOverStage, setDragOverStage] = useState(null);

  // Collapsed stages in Table mode
  const [collapsedStages, setCollapsedStages] = useState({
    Lost: true
  });

  // Calculate age of a lead in days
  const getLeadAgeDays = (createdAt) => {
    if (!createdAt) return 0;
    const dateStr = typeof createdAt === 'string' ? createdAt.replace(' ', 'T') : createdAt;
    const created = new Date(dateStr);
    const diffTime = Math.abs(Date.now() - created.getTime());
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  };

  const isLeadStale = (lead) => {
    if (!lead) return false;
    if (lead.status === 'Closed' || lead.status === 'Won' || lead.status === 'Lost') return false;
    return getLeadAgeDays(lead.created_at) >= 7;
  };

  const renderScoreBadge = (score) => {
    const s = score !== null && score !== undefined ? score : 50;
    if (s >= 70) {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200" title={`Lead Score: ${s}/100 (Hot)`}>
          <Flame className="h-2.5 w-2.5 text-rose-500 fill-rose-500" />
          <span>{s}</span>
        </span>
      );
    }
    if (s >= 40) {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200" title={`Lead Score: ${s}/100 (Warm)`}>
          <Zap className="h-2.5 w-2.5 text-amber-500 fill-amber-500" />
          <span>{s}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200" title={`Lead Score: ${s}/100 (Cold)`}>
        <Snowflake className="h-2.5 w-2.5 text-sky-500" />
        <span>{s}</span>
      </span>
    );
  };

  const renderTags = (tagsStr) => {
    if (!tagsStr) return null;
    const tagsList = tagsStr.split(',').map(t => t.trim()).filter(Boolean);
    if (tagsList.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-1 mt-1">
        {tagsList.slice(0, 2).map((tag, idx) => (
          <span 
            key={idx} 
            className="inline-flex items-center text-[9px] font-semibold px-1.5 py-0.2 rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200/80"
          >
            #{tag}
          </span>
        ))}
        {tagsList.length > 2 && (
          <span className="text-[9px] text-neutral-400 font-medium">+{tagsList.length - 2}</span>
        )}
      </div>
    );
  };

  const getNextStage = (currentStage) => {
    const stageOrder = ['New', 'Contacted', 'Qualified', 'Closed'];
    const norm = currentStage === 'Won' ? 'Closed' : currentStage;
    const idx = stageOrder.indexOf(norm);
    if (idx >= 0 && idx < stageOrder.length - 1) {
      return stageOrder[idx + 1];
    }
    return null;
  };

  // Drag and Drop Event Handlers
  const handleDragStart = (e, lead) => {
    setDraggedLead(lead);
    e.dataTransfer.setData('text/plain', String(lead.id));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedLead(null);
    setDragOverStage(null);
  };

  const handleDragOver = (e, stageKey) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverStage !== stageKey) {
      setDragOverStage(stageKey);
    }
  };

  const handleDragLeave = (e, stageKey) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    if (dragOverStage === stageKey) {
      setDragOverStage(null);
    }
  };

  const handleDrop = (e, stageKey) => {
    e.preventDefault();
    setDragOverStage(null);
    if (draggedLead) {
      const currentNorm = (draggedLead.status === 'Won') ? 'Closed' : draggedLead.status;
      const targetNorm = (stageKey === 'Won') ? 'Closed' : stageKey;
      if (currentNorm !== targetNorm) {
        handleInitiateStageChange(draggedLead, stageKey);
      }
      setDraggedLead(null);
    }
  };

  // Stage Transition Interception Modal
  const [transitionModal, setTransitionModal] = useState({
    isOpen: false,
    lead: null,
    currentStatus: '',
    targetStatus: '',
    notes: '',
    lostReason: 'Budget / Pricing too high',
    wonAmount: 0,
    sendEmailToClient: false,
    submitting: false
  });

  // Selected Lead for Audit Timeline Drawer
  const [selectedAuditLead, setSelectedAuditLead] = useState(null);
  const [leadActivities, setLeadActivities] = useState([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  // Quick note logger in timeline drawer
  const [quickNoteText, setQuickNoteText] = useState('');
  const [quickNoteType, setQuickNoteType] = useState('Call');
  const [postingQuickNote, setPostingQuickNote] = useState(false);

  // Fetch leads assigned to this sales associate
  const fetchLeads = useCallback(() => {
    setLoading(true);
    crmFetch(`${apiBaseUrl}/leads`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          // Filter to leads assigned to this agent and accepted
          const agentLeads = data.data.filter(l => 
            (l.agent === activeAgent || l.agent === currentUserName || (!l.agent && activeAgent === 'Emily Davis')) &&
            (l.delegation_status === 'Accepted' || !l.delegation_status)
          );
          setLeads(agentLeads);
        }
      })
      .catch((err) => {
        console.warn('API error in SAPipeline, falling back to mock leads:', err);
        const mockLeads = [
          { id: 1, name: 'Acme Corp', email: 'alice@acme.com', contact_number: '+1 (555) 019-2834', status: 'New', source: 'Website', value: 5000, agent: activeAgent, delegation_status: 'Accepted' },
          { id: 2, name: 'TechFlow Solutions', email: 'bob@techflow.io', contact_number: '+1 (555) 019-5847', status: 'Contacted', source: 'Referral', value: 12500, agent: activeAgent, delegation_status: 'Accepted' },
          { id: 3, name: 'Apex Group', email: 'mbrown@apex.org', contact_number: '+1 (555) 019-0000', status: 'Qualified', source: 'LinkedIn', value: 8200, agent: activeAgent, delegation_status: 'Accepted' },
          { id: 5, name: 'Jessica Taylor', email: 'jtaylor@ventures.net', contact_number: '+1 (555) 019-1111', status: 'Qualified', source: 'Referral', value: 9400, agent: activeAgent, delegation_status: 'Accepted' },
          { id: 10, name: 'Greenfield Co', email: 'linda@greenfield.com', contact_number: '+1 (555) 019-2222', status: 'Closed', source: 'LinkedIn', value: 15000, agent: activeAgent, delegation_status: 'Accepted' },
        ];
        setLeads(mockLeads);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [activeAgent, currentUserName]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  // Fetch activities for audit timeline
  const fetchLeadActivities = (leadId) => {
    setLoadingActivities(true);
    crmFetch(`${apiBaseUrl}/activities?lead_id=${leadId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setLeadActivities(data.data);
        } else {
          setLeadActivities([]);
        }
      })
      .catch(() => {
        setLeadActivities([
          { id: 1, activity_type: 'Call', details: 'Initial introductory discovery call completed.', agent_name: currentUserName, created_at: new Date().toISOString() }
        ]);
      })
      .finally(() => setLoadingActivities(false));
  };

  const handleOpenAuditDrawer = (lead) => {
    setSelectedAuditLead(lead);
    fetchLeadActivities(lead.id);
  };

  const handlePostQuickNote = (e) => {
    e.preventDefault();
    if (!quickNoteText.trim() || !selectedAuditLead) return;

    setPostingQuickNote(true);
    crmFetch(`${apiBaseUrl}/activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lead_id: selectedAuditLead.id,
        agent_name: currentUserName,
        activity_type: quickNoteType,
        details: quickNoteText.trim()
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Activity logged to timeline."));
          setQuickNoteText('');
          fetchLeadActivities(selectedAuditLead.id);
        } else {
          toast.error(data.error || 'Failed to save note.');
        }
      })
      .catch(() => {
        toast.error(_t("Network error saving activity note."));
      })
      .finally(() => setPostingQuickNote(false));
  };

  // Stage change trigger
  const handleInitiateStageChange = (lead, targetStatus) => {
    const normCurrent = lead.status === 'Won' ? 'Closed' : lead.status;
    const normTarget = targetStatus === 'Won' ? 'Closed' : targetStatus;
    
    if (normCurrent === normTarget) return;

    if (ALLOWED_STAGE_TRANSITIONS[normCurrent] && !ALLOWED_STAGE_TRANSITIONS[normCurrent].includes(normTarget)) {
      const allowed = (ALLOWED_STAGE_TRANSITIONS[normCurrent] || []).map(s => getStageLabel(s)).join(', ') || 'None';
      toast.error(`Invalid Pipeline Stage Transition: Cannot move deal from "${getStageLabel(normCurrent)}" directly to "${getStageLabel(normTarget)}". Allowed next stages: ${allowed}.`);
      return;
    }

    setTransitionModal({
      isOpen: true,
      lead,
      currentStatus: normCurrent,
      targetStatus: normTarget,
      notes: '',
      lostReason: 'Budget / Pricing too high',
      wonAmount: lead.value || 0,
      sendEmailToClient: false,
      submitting: false
    });
  };

  // Confirm stage change with optional client email
  const handleConfirmStageChange = (e) => {
    e.preventDefault();
    const { lead, currentStatus, targetStatus, notes, lostReason, wonAmount, sendEmailToClient } = transitionModal;
    
    setTransitionModal(prev => ({ ...prev, submitting: true }));

    let detailText = `Stage changed from "${getStageLabel(currentStatus)}" to "${getStageLabel(targetStatus)}".`;
    if (targetStatus === 'Lost') {
      detailText += ` Reason for loss: ${lostReason}.`;
    }
    if (notes.trim()) {
      detailText += ` Note: ${notes.trim()}`;
    }

    const updatePayload = {
      id: lead.id,
      status: targetStatus
    };
    if (targetStatus === 'Closed' && wonAmount) {
      updatePayload.value = wonAmount;
    }

    crmFetch(`${apiBaseUrl}/leads`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatePayload)
    })
      .then(res => res.json())
      .then(data => {
        if (!data.success && data.error) throw new Error(data.error);

        return crmFetch(`${apiBaseUrl}/activities`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lead_id: lead.id,
            agent_name: currentUserName,
            activity_type: 'Stage Change',
            details: detailText
          })
        });
      })
      .then(() => {
        toast.success(`Deal moved to ${getStageLabel(targetStatus)}!`);

        // Send customer email if checked
        if (sendEmailToClient && lead.email) {
          crmFetch(`${apiBaseUrl}/send-lead-email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              lead_id: lead.id,
              template_key: 'lead_status_changed',
              old_status: getStageLabel(currentStatus),
              new_status: getStageLabel(targetStatus),
              remarks: detailText,
              agent_name: currentUserName,
              currency_symbol: currencySymbol
            })
          })
            .then(r => r.json())
            .then(emailRes => {
              if (emailRes.success) {
                toast.success(`Milestone notification email delivered to ${lead.email}!`);
              }
            })
            .catch(() => {});
        }

        setTransitionModal({
          isOpen: false,
          lead: null,
          currentStatus: '',
          targetStatus: '',
          notes: '',
          lostReason: 'Budget / Pricing too high',
          wonAmount: 0,
          sendEmailToClient: false,
          submitting: false
        });
        fetchLeads();
      })
      .catch(err => {
        toast.error('Failed to update stage: ' + err.message);
        setTransitionModal(prev => ({ ...prev, submitting: false }));
      });
  };

  // Count of stale deals across SA pipeline
  const staleDealsCount = useMemo(() => {
    return leads.filter(isLeadStale).length;
  }, [leads]);

  // Calculations & KPIs
  const filteredLeads = useMemo(() => {
    return leads.filter(l => {
      const term = searchTerm.toLowerCase();
      const name = (l.name || '').toLowerCase();
      const email = (l.email || '').toLowerCase();
      const phone = (l.contact_number || '').toLowerCase();
      const source = (l.source || '').toLowerCase();
      const tags = (l.tags || '').toLowerCase();

      const matchesSearch = name.includes(term) || email.includes(term) || phone.includes(term) || source.includes(term) || tags.includes(term);
      const matchesSource = sourceFilter === 'all' || l.source === sourceFilter;

      // Stale filter
      if (staleOnlyFilter && !isLeadStale(l)) return false;

      // Score filter
      if (scoreFilter !== 'all') {
        const s = l.lead_score !== null && l.lead_score !== undefined ? l.lead_score : 50;
        if (scoreFilter === 'hot' && s < 70) return false;
        if (scoreFilter === 'warm' && (s < 40 || s >= 70)) return false;
        if (scoreFilter === 'cold' && s >= 40) return false;
      }

      return matchesSearch && matchesSource;
    });
  }, [leads, searchTerm, sourceFilter, staleOnlyFilter, scoreFilter]);

  const stageGroups = useMemo(() => {
    const groups = { New: [], Contacted: [], Qualified: [], Closed: [], Lost: [] };
    filteredLeads.forEach(l => {
      const s = l.status === 'Won' ? 'Closed' : l.status;
      if (groups[s]) {
        groups[s].push(l);
      } else {
        groups.New.push(l);
      }
    });
    return groups;
  }, [filteredLeads]);

  const activePipelineValue = useMemo(() => {
    return (stageGroups.New.concat(stageGroups.Contacted, stageGroups.Qualified))
      .reduce((sum, l) => sum + (parseFloat(l.value) || 0), 0);
  }, [stageGroups]);

  const wonRevenueValue = useMemo(() => {
    return stageGroups.Closed.reduce((sum, l) => sum + (parseFloat(l.value) || 0), 0);
  }, [stageGroups]);

  const activeDealsCount = stageGroups.New.length + stageGroups.Contacted.length + stageGroups.Qualified.length;
  const totalConcluded = stageGroups.Closed.length + stageGroups.Lost.length;
  const winRate = totalConcluded > 0 ? Math.round((stageGroups.Closed.length / totalConcluded) * 100) : 0;

  return (
    <div className="space-y-6 pb-12">

      {/* TOP HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
              {_t("My Opportunity Pipeline")}
            </h1>
            <Badge variant="outline" className="font-semibold text-xs bg-neutral-100 text-neutral-800">
              {currentUserName}
            </Badge>
          </div>
          <p className="text-sm text-neutral-500 mt-1">
            {_t("Track active deals, manage stage milestones, and send real-time client updates.")}
          </p>
        </div>

        {/* View Mode Toggle: Kanban vs Table */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-neutral-100 p-1 rounded-lg border border-neutral-200">
            <button
              onClick={() => setViewMode('kanban')}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer",
                viewMode === 'kanban' 
                  ? "bg-white text-neutral-900 shadow-xs font-semibold" 
                  : "text-neutral-600 hover:text-neutral-900"
              )}
            >
              <KanbanIcon className="h-3.5 w-3.5" />
              <span>{_t("Kanban")}</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer",
                viewMode === 'table' 
                  ? "bg-white text-neutral-900 shadow-xs font-semibold" 
                  : "text-neutral-600 hover:text-neutral-900"
              )}
            >
              <TableIcon className="h-3.5 w-3.5" />
              <span>{_t("Table")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Active Pipeline Value */}
        <Card className="p-4 bg-white border border-neutral-200 shadow-xs rounded-xl flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">{_t("Active Pipeline")}</div>
            <div className="text-xl sm:text-2xl font-bold text-neutral-900 mt-0.5">
              {currencySymbol}{activePipelineValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">{activeDealsCount} {_t("active opportunities")}</div>
          </div>
        </Card>

        {/* Won Revenue */}
        <Card className="p-4 bg-white border border-neutral-200 shadow-xs rounded-xl flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">{_t("Closed-Won Value")}</div>
            <div className="text-xl sm:text-2xl font-bold text-emerald-600 mt-0.5">
              {currencySymbol}{wonRevenueValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">{stageGroups.Closed.length} {_t("deals won")}</div>
          </div>
        </Card>

        {/* Active Deals Count */}
        <Card className="p-4 bg-white border border-neutral-200 shadow-xs rounded-xl flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">{_t("My Opportunities")}</div>
            <div className="text-xl sm:text-2xl font-bold text-neutral-900 mt-0.5">
              {leads.length}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">{_t("Accepted deals")}</div>
          </div>
        </Card>

        {/* Win Conversion Rate */}
        <Card className="p-4 bg-white border border-neutral-200 shadow-xs rounded-xl flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">{_t("Conversion Rate")}</div>
            <div className="text-xl sm:text-2xl font-bold text-neutral-900 mt-0.5">
              {winRate}%
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">{_t("Won vs lost ratio")}</div>
          </div>
        </Card>
      </div>

      {/* SEARCH & FILTER CONTROLS */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-neutral-200 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <Input
            type="text"
            placeholder={_t("Search deals by name, email, phone, tags, or source...")}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-9 bg-neutral-50 focus:bg-white text-xs border-neutral-200"
          />
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {/* Filter: Source */}
          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
            <Filter className="h-3.5 w-3.5" />
            <span>{_t("Source:")}</span>
          </div>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-700 outline-none cursor-pointer"
          >
            <option value="all">{_t("All Sources")}</option>
            <option value="Website">{_t("Website")}</option>
            <option value="Referral">{_t("Referral")}</option>
            <option value="LinkedIn">{_t("LinkedIn")}</option>
            <option value="Cold Call">{_t("Cold Call")}</option>
          </select>

          {/* Filter: Score Tier */}
          <select
            value={scoreFilter}
            onChange={(e) => setScoreFilter(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-700 outline-none cursor-pointer"
          >
            <option value="all">{_t("All Scores")}</option>
            <option value="hot">{_t("🔥 Hot (≥ 70)")}</option>
            <option value="warm">{_t("⚡ Warm (40-69)")}</option>
            <option value="cold">{_t("❄️ Cold (< 40)")}</option>
          </select>

          {/* Filter: Stale Deals Toggle */}
          <button
            type="button"
            onClick={() => setStaleOnlyFilter(prev => !prev)}
            className={cn(
              "inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer",
              staleOnlyFilter 
                ? "bg-amber-500 text-white border-amber-600 shadow-xs" 
                : "bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100"
            )}
            title={_t("Filter deals that have not moved in 7+ days")}
          >
            <Clock className={cn("h-3.5 w-3.5", staleOnlyFilter ? "text-white" : "text-amber-500")} />
            <span>{_t("Stale Deals")}</span>
            {staleDealsCount > 0 && (
              <span className={cn(
                "px-1.5 py-0.2 rounded-full text-[10px] font-bold font-mono",
                staleOnlyFilter ? "bg-white/20 text-white" : "bg-amber-100 text-amber-800"
              )}>
                {staleDealsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* PIPELINE DISPLAY (KANBAN vs TABLE) */}
      {loading ? (
        <div className="p-16 text-center bg-white rounded-xl border border-neutral-200">
          <div className="inline-block animate-spin w-6 h-6 border-2 border-neutral-900 border-t-transparent rounded-full mb-3" />
          <div className="text-sm text-neutral-500">{_t("Loading opportunity pipeline...")}</div>
        </div>
      ) : (
        <div>
          {viewMode === 'kanban' ? (
            /* ========================================================= */
            /* VIEW MODE 1: RESPONSIVE KANBAN BOARD */
            /* ========================================================= */
            <div className="flex xl:grid xl:grid-cols-5 gap-4 items-start overflow-x-auto pb-4 pt-1 snap-x no-scrollbar">
              {stages.map((stage) => {
                const stageLeads = stageGroups[stage.key] || [];
                const stageValue = stageLeads.reduce((sum, l) => sum + (parseFloat(l.value) || 0), 0);
                const isOver = dragOverStage === stage.key;

                return (
                  <div 
                    key={stage.key}
                    onDragOver={(e) => handleDragOver(e, stage.key)}
                    onDragLeave={(e) => handleDragLeave(e, stage.key)}
                    onDrop={(e) => handleDrop(e, stage.key)}
                    className={cn(
                      "w-[290px] sm:w-[315px] xl:w-auto xl:min-w-0 flex-shrink-0 snap-start rounded-xl border p-3 flex flex-col min-h-[480px] transition-all duration-150",
                      isOver 
                        ? "bg-indigo-50/70 border-indigo-400 ring-2 ring-indigo-400/40 border-dashed" 
                        : "bg-neutral-100/70 border-neutral-200"
                    )}
                  >
                    {/* Column Header */}
                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-neutral-200">
                      <div className="flex items-center gap-1.5">
                        <span className={cn("w-2.5 h-2.5 rounded-full", stage.dot)} />
                        <span className="text-xs font-bold text-neutral-900">{stage.label}</span>
                        <span className="text-[11px] font-mono font-semibold px-1.5 py-0.2 rounded-full bg-neutral-200 text-neutral-700">
                          {stageLeads.length}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-neutral-700 font-mono">
                        {currencySymbol}{stageValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                      </span>
                    </div>

                    {/* Deal Cards Container */}
                    <div className="space-y-2.5 flex-1 overflow-y-auto pr-0.5">
                      {isOver && draggedLead && draggedLead.status !== stage.key && (
                        <div className="p-3 border-2 border-dashed border-indigo-400 bg-white/80 rounded-lg text-center text-xs text-indigo-700 font-semibold animate-pulse shadow-xs">
                          {_t("Drop to move deal to")} {stage.label}
                        </div>
                      )}

                      {stageLeads.length > 0 ? (
                        stageLeads.map((lead) => {
                          const ageDays = getLeadAgeDays(lead.created_at);
                          const stale = isLeadStale(lead);
                          const nextStage = getNextStage(lead.status);
                          const isBeingDragged = draggedLead?.id === lead.id;

                          return (
                            <div 
                              key={lead.id}
                              draggable={true}
                              onDragStart={(e) => handleDragStart(e, lead)}
                              onDragEnd={handleDragEnd}
                              className={cn(
                                "group relative bg-white rounded-lg p-3.5 border shadow-xs transition-all cursor-grab active:cursor-grabbing",
                                isBeingDragged ? "opacity-40 border-neutral-400 scale-[0.98]" : "border-neutral-200 hover:border-neutral-300 hover:shadow-sm",
                                stale && "border-l-4 border-l-amber-500"
                              )}
                            >
                              {/* Header: Grip + Name + Score + History */}
                              <div className="flex items-start justify-between gap-1 mb-1.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <GripVertical className="h-3.5 w-3.5 text-neutral-300 group-hover:text-neutral-500 shrink-0" />
                                  <span className="font-semibold text-neutral-900 text-xs truncate" title={lead.name}>
                                    {lead.name}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  {renderScoreBadge(lead.lead_score)}
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); handleOpenAuditDrawer(lead); }}
                                    className="text-neutral-400 hover:text-neutral-700 p-0.5 rounded transition-colors"
                                    title={_t("Timeline & Notes")}
                                  >
                                    <History className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Stale Warning Badge */}
                              {stale && (
                                <div className="flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 mb-2">
                                  <Clock className="h-2.5 w-2.5 text-amber-600" />
                                  <span>{_t("Stale (")}{ageDays}{_t("d without update)")}</span>
                                </div>
                              )}

                              {/* Deal Value */}
                              <div className="text-sm font-bold text-neutral-900 mb-2">
                                {currencySymbol}{parseFloat(lead.value || 0).toLocaleString()}
                              </div>

                              {/* Contact & Source Details */}
                              <div className="text-[11px] text-neutral-500 space-y-0.5 mb-2 pb-2 border-b border-neutral-100">
                                <div className="truncate flex items-center gap-1">
                                  <Mail className="h-3 w-3 text-neutral-400 shrink-0" />
                                  <span className="truncate">{lead.email || 'No email'}</span>
                                </div>
                                <div className="truncate flex items-center gap-1">
                                  <Building2 className="h-3 w-3 text-neutral-400 shrink-0" />
                                  <span>{_t("Source:")} {lead.source || 'Direct'}</span>
                                </div>
                              </div>

                              {/* Tags */}
                              {lead.tags && renderTags(lead.tags)}

                              {/* Action Footer: Contact Links + Advance / Dropdown */}
                              <div className="flex items-center justify-between gap-1.5 pt-2 mt-1">
                                <div className="flex items-center gap-1 text-neutral-400">
                                  {lead.contact_number && (
                                    <a 
                                      href={`tel:${lead.contact_number}`} 
                                      onClick={e => e.stopPropagation()} 
                                      className="p-1 hover:bg-neutral-100 rounded text-neutral-500 hover:text-emerald-600 transition-colors"
                                      title={`Call ${lead.contact_number}`}
                                    >
                                      <Phone className="h-3 w-3" />
                                    </a>
                                  )}
                                  {lead.email && (
                                    <a 
                                      href={`mailto:${lead.email}`} 
                                      onClick={e => e.stopPropagation()} 
                                      className="p-1 hover:bg-neutral-100 rounded text-neutral-500 hover:text-blue-600 transition-colors"
                                      title={`Email ${lead.email}`}
                                    >
                                      <Mail className="h-3 w-3" />
                                    </a>
                                  )}
                                  {lead.contact_number && (
                                    <a 
                                      href={`https://wa.me/${lead.contact_number.replace(/[^0-9]/g, '')}`} 
                                      target="_blank" 
                                      rel="noopener noreferrer"
                                      onClick={e => e.stopPropagation()} 
                                      className="p-1 hover:bg-neutral-100 rounded text-neutral-500 hover:text-emerald-500 transition-colors"
                                      title={_t("Chat on WhatsApp")}
                                    >
                                      <MessageSquare className="h-3 w-3" />
                                    </a>
                                  )}
                                </div>

                                <div className="flex items-center gap-1">
                                  {nextStage && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => handleInitiateStageChange(lead, nextStage)}
                                      className="h-6 px-1.5 text-[10.5px] font-semibold text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 gap-0.5"
                                      title={`Advance to ${getStageLabel(nextStage)}`}
                                    >
                                      <span>{_t("Advance")}</span>
                                      <ArrowRight className="h-3 w-3" />
                                    </Button>
                                  )}
                                  <select
                                    value={lead.status === 'Won' ? 'Closed' : lead.status}
                                    onChange={(e) => handleInitiateStageChange(lead, e.target.value)}
                                    className="h-6 w-24 text-[10px] bg-neutral-50 border border-neutral-200 rounded font-medium text-neutral-700 outline-none cursor-pointer"
                                  >
                                    {getAllowedNextStages(lead.status).map((st) => {
                                      const isCurrent = st.key === ((lead.status === 'Won' || lead.status === 'Closed-Won') ? 'Closed' : (lead.status === 'Closed-Lost' ? 'Lost' : lead.status));
                                      return (
                                        <option key={st.key} value={st.key}>
                                          {isCurrent ? st.label : `➜ ${st.label}`}
                                        </option>
                                      );
                                    })}
                                  </select>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="py-12 text-center text-xs text-neutral-400 border border-dashed border-neutral-200 rounded-lg">
                          {_t("No deals in stage")}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* ========================================================= */
            /* VIEW MODE 2: TABLE ACCORDIONS */
            /* ========================================================= */
            <div className="space-y-4">
              {stages.map((stage) => {
                const stageLeads = stageGroups[stage.key] || [];
                const stageValue = stageLeads.reduce((sum, l) => sum + (parseFloat(l.value) || 0), 0);
                const isCollapsed = collapsedStages[stage.key];

                return (
                  <Card key={stage.key} className="border-neutral-200 shadow-xs overflow-hidden">
                    <div 
                      onClick={() => setCollapsedStages(prev => ({ ...prev, [stage.key]: !prev[stage.key] }))}
                      className="p-3.5 bg-neutral-50 flex items-center justify-between cursor-pointer hover:bg-neutral-100/70 transition-colors select-none"
                    >
                      <div className="flex items-center gap-2">
                        {isCollapsed ? <ChevronRight className="h-4 w-4 text-neutral-400" /> : <ChevronDown className="h-4 w-4 text-neutral-400" />}
                        <span className={cn("w-2 h-2 rounded-full", stage.dot)} />
                        <span className="text-sm font-bold text-neutral-900">{stage.label}</span>
                        <Badge variant="outline" className="text-xs bg-white text-neutral-700 font-mono">
                          {stageLeads.length} {_t("deals")}
                        </Badge>
                      </div>

                      <div className="text-xs font-semibold text-neutral-700 font-mono">
                        {currencySymbol}{stageValue.toLocaleString()}
                      </div>
                    </div>

                    {!isCollapsed && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-neutral-100/50 border-b border-neutral-200 text-neutral-500 font-semibold uppercase tracking-wider text-[11px]">
                            <tr>
                              <th className="px-4 py-2.5">{_t("Deal Name")}</th>
                              <th className="px-4 py-2.5">{_t("Contact")}</th>
                              <th className="px-4 py-2.5">{_t("Source")}</th>
                              <th className="px-4 py-2.5">{_t("Deal Value")}</th>
                              <th className="px-4 py-2.5 text-right">{_t("Stage Action")}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-100">
                            {stageLeads.length > 0 ? (
                              stageLeads.map((lead) => (
                                <tr key={lead.id} className="hover:bg-neutral-50 transition-colors">
                                  <td className="px-4 py-3 font-semibold text-neutral-900">
                                    <div className="space-y-1">
                                      <div className="flex items-center gap-2">
                                        <span>{lead.name}</span>
                                        {renderScoreBadge(lead.lead_score)}
                                        {isLeadStale(lead) && (
                                          <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200" title={`Stale deal: ${getLeadAgeDays(lead.created_at)} days old`}>
                                            <Clock className="h-2.5 w-2.5 text-amber-600" />
                                            <span>{_t("Stale (")}{getLeadAgeDays(lead.created_at)}d)</span>
                                          </span>
                                        )}
                                        <button 
                                          onClick={() => handleOpenAuditDrawer(lead)}
                                          className="text-neutral-400 hover:text-neutral-700 p-0.5 rounded transition-colors"
                                          title={_t("View History")}
                                        >
                                          <History className="h-3 w-3" />
                                        </button>
                                      </div>
                                      {lead.tags && renderTags(lead.tags)}
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 text-neutral-500">
                                    {lead.email || lead.contact_number || 'None'}
                                  </td>
                                  <td className="px-4 py-3 text-neutral-500">
                                    {lead.source || 'Direct'}
                                  </td>
                                  <td className="px-4 py-3 font-bold text-neutral-900">
                                    {currencySymbol}{parseFloat(lead.value || 0).toLocaleString()}
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <select
                                      value={lead.status === 'Won' ? 'Closed' : lead.status}
                                      onChange={(e) => handleInitiateStageChange(lead, e.target.value)}
                                      className="h-7 px-2 bg-white border border-neutral-200 rounded text-xs font-medium text-neutral-700 outline-none cursor-pointer"
                                    >
                                      {getAllowedNextStages(lead.status).map((st) => {
                                        const isCurrent = st.key === ((lead.status === 'Won' || lead.status === 'Closed-Won') ? 'Closed' : (lead.status === 'Closed-Lost' ? 'Lost' : lead.status));
                                        return (
                                          <option key={st.key} value={st.key}>
                                            {isCurrent ? `• ${st.label}` : `➜ ${st.label}`}
                                          </option>
                                        );
                                      })}
                                    </select>
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan="5" className="p-6 text-center text-neutral-400">
                                  {_t("No opportunities currently in this stage.")}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* STAGE CHANGE CONFIRMATION & CLIENT EMAIL MODAL */}
      {/* ========================================================= */}
      {transitionModal.isOpen && (
        <Dialog 
          open={transitionModal.isOpen} 
          onOpenChange={() => setTransitionModal(prev => ({ ...prev, isOpen: false }))}
        >
          <div className="p-6 space-y-4">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                  <ArrowRight className="h-5 w-5" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-neutral-900">
                    {_t("Update Opportunity Stage")}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-neutral-500">
                    {_t("Moving")} <strong>{transitionModal.lead?.name}</strong> {_t("to")} <strong>{getStageLabel(transitionModal.targetStatus)}</strong>.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <form onSubmit={handleConfirmStageChange} className="space-y-4">
              {/* If Closed-Won, confirm final amount */}
              {transitionModal.targetStatus === 'Closed' && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {_t("Final Realized Deal Value (")}{currencySymbol})
                  </label>
                  <Input
                    type="number"
                    value={transitionModal.wonAmount}
                    onChange={(e) => setTransitionModal({ ...transitionModal, wonAmount: parseFloat(e.target.value) || 0 })}
                    className="h-9 text-xs"
                    required
                  />
                </div>
              )}

              {/* If Closed-Lost, require lost reason */}
              {transitionModal.targetStatus === 'Lost' && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {_t("Reason for Loss")} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={transitionModal.lostReason}
                    onChange={(e) => setTransitionModal({ ...transitionModal, lostReason: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-neutral-300 text-xs bg-white text-neutral-900 outline-none"
                    required
                  >
                    <option>{_t("Budget / Pricing too high")}</option>
                    <option>{_t("Competitor chosen")}</option>
                    <option>{_t("Timing / Project postponed")}</option>
                    <option>{_t("No decision / Unresponsive")}</option>
                    <option>{_t("Product feature mismatch")}</option>
                  </select>
                </div>
              )}

              {/* Transition Remarks */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {_t("Milestone Note or Remarks (Optional)")}
                </label>
                <textarea
                  rows={2}
                  placeholder={_t("e.g. Terms negotiated, client ready for kickoff...")}
                  value={transitionModal.notes}
                  onChange={(e) => setTransitionModal({ ...transitionModal, notes: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-neutral-300 text-xs text-neutral-900 outline-none resize-none"
                />
              </div>

              {/* Email Client Option */}
              {transitionModal.lead?.email && (
                <div className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={transitionModal.sendEmailToClient}
                      onChange={(e) => setTransitionModal({ ...transitionModal, sendEmailToClient: e.target.checked })}
                      className="mt-0.5 rounded border-neutral-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="text-xs">
                      <span className="font-semibold text-emerald-900 block">
                        {_t("Send this update via email to client as well")}
                      </span>
                      <span className="text-emerald-700 text-[11px]">
                        {_t("Dispatches automated template notification to")} <strong>{transitionModal.lead.email}</strong>.
                      </span>
                    </div>
                  </label>
                </div>
              )}

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setTransitionModal(prev => ({ ...prev, isOpen: false }))}
                >
                  {_t("Cancel")}
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={transitionModal.submitting}
                  className="bg-neutral-900 hover:bg-neutral-800 text-white"
                >
                  {transitionModal.submitting ? _t("Updating...") : _t("Confirm Move")}
                </Button>
              </DialogFooter>
            </form>
          </div>
        </Dialog>
      )}

      {/* ========================================================= */}
      {/* DEAL AUDIT TIMELINE & QUICK ACTIVITY LOGGER DRAWER */}
      {/* ========================================================= */}
      {selectedAuditLead && (
        <Dialog 
          open={!!selectedAuditLead} 
          onOpenChange={() => setSelectedAuditLead(null)}
        >
          <div className="p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-neutral-100 text-neutral-700">
                  <History className="h-5 w-5" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-neutral-900">
                    {_t("Deal Audit Timeline & History")}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-neutral-500">
                    {selectedAuditLead.name} • {currencySymbol}{parseFloat(selectedAuditLead.value || 0).toLocaleString()}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {/* Quick Log Form */}
            <form onSubmit={handlePostQuickNote} className="bg-neutral-50 p-3.5 rounded-lg border border-neutral-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-800">{_t("Log Interaction")}</span>
                <select
                  value={quickNoteType}
                  onChange={(e) => setQuickNoteType(e.target.value)}
                  className="h-7 px-2 text-xs rounded border border-neutral-200 bg-white"
                >
                  <option>{_t("Call")}</option>
                  <option>{_t("Email")}</option>
                  <option>{_t("Meeting")}</option>
                  <option>{_t("Note")}</option>
                </select>
              </div>

              <textarea
                rows={2}
                placeholder={_t("Log call outcome, meeting notes, or follow-up details...")}
                value={quickNoteText}
                onChange={(e) => setQuickNoteText(e.target.value)}
                className="w-full p-2 bg-white rounded border border-neutral-200 text-xs text-neutral-900 outline-none resize-none"
              />

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={postingQuickNote || !quickNoteText.trim()}
                  className="h-7 px-3 text-xs bg-neutral-900 text-white"
                >
                  <Plus className="h-3 w-3 mr-1" />
                  <span>{postingQuickNote ? _t("Saving...") : _t("Add Log")}</span>
                </Button>
              </div>
            </form>

            {/* Timeline Stream */}
            <div className="space-y-3 pt-2">
              <span className="text-xs font-semibold text-neutral-700 block">{_t("Activity History")}</span>
              {loadingActivities ? (
                <div className="py-6 text-center text-xs text-neutral-400">{_t("Loading timeline...")}</div>
              ) : leadActivities.length > 0 ? (
                <div className="space-y-2.5">
                  {leadActivities.map((act) => (
                    <div key={act.id} className="p-3 bg-white rounded-lg border border-neutral-200 text-xs shadow-2xs">
                      <div className="flex items-center justify-between text-neutral-500 mb-1">
                        <span className="font-semibold text-neutral-800">{act.activity_type}</span>
                        <span className="text-[10px]">{new Date(act.created_at).toLocaleString()}</span>
                      </div>
                      <p className="text-neutral-700 leading-relaxed">{act.details}</p>
                      <div className="text-[10px] text-neutral-400 mt-1 font-medium">{_t("Logged by")} {act.agent_name}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-neutral-400 border border-dashed border-neutral-200 rounded-lg">
                  {_t("No previous activity recorded for this deal.")}
                </div>
              )}
            </div>
          </div>
        </Dialog>
      )}

    </div>
  );
};

export default SAPipeline;
