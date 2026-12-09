import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ChevronDown, 
  ChevronRight, 
  LayoutList, 
  Kanban as KanbanIcon, 
  Search, 
  Mail, 
  Phone, 
  DollarSign, 
  TrendingUp, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  User, 
  ArrowRight,
  History,
  X,
  PlusCircle,
  AlertTriangle,
  Award,
  Calendar,
  FileText,
  Download,
  Upload,
  Filter,
  Send,
  PieChart,
  Target,
  Flame,
  Zap,
  Snowflake,
  Tag,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  GripVertical,
  Sparkles,
  RotateCcw,
  GitMerge,
  Sliders,
  Paperclip,
  ArrowRightLeft,
  Building2
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { useCRM } from '../context/CRMContext';
import { cn } from '../../../utils/cn';
import AIInsightsModal from '../components/AIInsightsModal';
import ProposalBuilderModal from '../components/ProposalBuilderModal';
import AuditLogViewerModal from '../components/AuditLogViewerModal';
import LeadImportModal from '../components/LeadImportModal';
import LeadAttachments from '../components/LeadAttachments';
import LeadConvertModal from '../components/LeadConvertModal';
import UnifiedLeadTimeline from '../components/UnifiedLeadTimeline';
import QuotaProgressWidget from '../components/QuotaProgressWidget';
import AdvancedFilterBuilder, { DEFAULT_FILTER_STATE, matchesAdvancedFilters } from '../components/AdvancedFilterBuilder';
import {
  Card,
  Button,
  Input,
  Select,
  Badge,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const stages = [
  { key: 'New', label: 'New Leads', color: 'sky', border: 'border-sky-300', bg: 'bg-sky-50', text: 'text-sky-700', probability: 0.10, probLabel: '10%' },
  { key: 'Contacted', label: 'Contacted', color: 'amber', border: 'border-amber-300', bg: 'bg-amber-50', text: 'text-amber-700', probability: 0.30, probLabel: '30%' },
  { key: 'Qualified', label: 'Qualified', color: 'indigo', border: 'border-indigo-300', bg: 'bg-indigo-50', text: 'text-indigo-700', probability: 0.60, probLabel: '60%' },
  { key: 'Closed', label: 'Closed-Won', color: 'emerald', border: 'border-emerald-300', bg: 'bg-emerald-50', text: 'text-emerald-700', probability: 1.00, probLabel: '100%' },
  { key: 'Lost', label: 'Closed-Lost', color: 'rose', border: 'border-rose-300', bg: 'bg-rose-50', text: 'text-rose-700', probability: 0.00, probLabel: '0%' }
];

// Pipeline Stage State Machine Rules
export const ALLOWED_STAGE_TRANSITIONS = {
  New: ['Contacted', 'Lost'],
  Contacted: ['Qualified', 'Lost', 'New'],
  Qualified: ['Closed', 'Lost', 'Contacted'],
  Closed: ['New'],
  Lost: ['New']
};

export function isAllowedStageTransition(current, target) {
  const normCurrent = (current === 'Won' || current === 'Closed-Won') ? 'Closed' : (current === 'Closed-Lost' ? 'Lost' : current);
  const normTarget = (target === 'Won' || target === 'Closed-Won') ? 'Closed' : (target === 'Closed-Lost' ? 'Lost' : target);
  if (normCurrent === normTarget) return true;
  const allowed = ALLOWED_STAGE_TRANSITIONS[normCurrent] || [];
  return allowed.includes(normTarget);
}

export function getAllowedNextStages(currentStatus) {
  const normCurrent = (currentStatus === 'Won' || currentStatus === 'Closed-Won') ? 'Closed' : (currentStatus === 'Closed-Lost' ? 'Lost' : (currentStatus || 'New'));
  const nextKeys = ALLOWED_STAGE_TRANSITIONS[normCurrent] || [];
  return stages.filter(s => s.key === normCurrent || nextKeys.includes(s.key));
}

const lostReasonOptions = [
  'Budget / Pricing too high',
  'Chose competitor',
  'Feature / Product gap',
  'Project postponed / Delayed',
  'No response / Ghosted',
  'Internal reorganization',
  'Other'
];

const formatRemarks = (remarks) => {
  if (!remarks) return '';
  const trimmed = remarks.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const json = JSON.parse(trimmed);
      const parts = [];
      if (json.industry_sector) parts.push(json.industry_sector);
      if (json.company_size) parts.push(`Size: ${json.company_size}`);
      if (json.text_remarks) parts.push(json.text_remarks);
      return parts.join(' | ');
    } catch {
      return remarks;
    }
  }
  return remarks;
};

const Pipeline = () => {
  const { t: _t } = useI18n();
  const navigate = useNavigate();
  const { toast, currencySymbol, user, activeAgent } = useCRM();
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [advancedFilters, setAdvancedFilters] = useState(DEFAULT_FILTER_STATE);
  const [availableTags, setAvailableTags] = useState([]);
  const [viewMode, setViewMode] = useState('table'); // 'table' (unified paginated), 'kanban', or 'accordion'
  const [activeStageFilter, setActiveStageFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [attachmentModalLead, setAttachmentModalLead] = useState(null);
  const [showQuotaWidget, setShowQuotaWidget] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);
  const toolsMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target)) {
        setIsToolsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    crmFetch(`${apiBaseUrl}/tags`)
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.data)) {
          setAvailableTags(data.data);
        }
      })
      .catch(err => console.error('Error fetching tags in pipeline:', err));
  }, []);

  // Drag and Drop State for Kanban
  const [draggedLead, setDraggedLead] = useState(null);
  const [dragOverStage, setDragOverStage] = useState(null);
  
  // Track open/collapsed state of stage accordion sections
  const [collapsedStages, setCollapsedStages] = useState({
    Lost: true // Closed-Lost collapsed by default to focus on active deals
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
    const days = lead.days_since_last_activity !== undefined && lead.days_since_last_activity !== null
      ? parseInt(lead.days_since_last_activity, 10)
      : getLeadAgeDays(lead.last_activity_at || lead.updated_at || lead.created_at);
    return days >= 7;
  };

  const renderAgingBadge = (lead) => {
    if (!lead) return null;
    if (lead.status === 'Closed' || lead.status === 'Won' || lead.status === 'Lost') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-neutral-400 bg-neutral-100 px-1.5 py-0.5 rounded-full border border-neutral-200">
          <CheckCircle2 className="h-2.5 w-2.5 text-neutral-400" />
          <span>{_t("Settled")}</span>
        </span>
      );
    }

    const days = lead.days_since_last_activity !== undefined && lead.days_since_last_activity !== null
      ? parseInt(lead.days_since_last_activity, 10)
      : getLeadAgeDays(lead.last_activity_at || lead.updated_at || lead.created_at);

    if (days < 3) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200" title={`Active deal: touched ${days === 0 ? 'today' : `${days}d ago`}`}>
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span>{days === 0 ? _t("Today") : `${days}d ago`}</span>
        </span>
      );
    } else if (days <= 7) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200" title={`Follow-up recommended: ${days}d untouched`}>
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
          <span>{days}{_t("d inactive")}</span>
        </span>
      );
    } else {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200" title={`Stale alert: ${days} days without any touchpoint!`}>
          <Clock className="h-2.5 w-2.5 text-rose-600 animate-pulse" />
          <span>{days}{_t("d stale")}</span>
        </span>
      );
    }
  };

  const renderScoreBadge = (score, showBar = true) => {
    const s = parseInt(score !== null && score !== undefined ? score : 50);
    let tierColor = 'text-rose-700 bg-rose-50 border-rose-200';
    let barColor = 'bg-rose-500';
    let Icon = Flame;
    let label = 'Hot';

    if (s < 40) {
      tierColor = 'text-sky-700 bg-sky-50 border-sky-200';
      barColor = 'bg-sky-500';
      Icon = Snowflake;
      label = 'Cold';
    } else if (s < 70) {
      tierColor = 'text-amber-700 bg-amber-50 border-amber-200';
      barColor = 'bg-amber-500';
      Icon = Zap;
      label = 'Warm';
    }

    return (
      <div className="flex flex-col gap-1 min-w-[55px]">
        <div className="flex items-center gap-1">
          <span className={cn("inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border", tierColor)} title={`Score: ${s}/100 (${label})`}>
            <Icon className="h-2.5 w-2.5 shrink-0" />
            <span>{s}</span>
          </span>
        </div>
        {showBar && (
          <div className="w-12 h-1 rounded-full bg-neutral-200 overflow-hidden" title={`Score: ${s}/100`}>
            <div className={cn("h-full transition-all duration-300", barColor)} style={{ width: `${s}%` }} />
          </div>
        )}
      </div>
    );
  };

  const renderTags = (tagsStr, leadObj = null) => {
    if (!tagsStr) return null;
    const tagsList = tagsStr.split(',').map(t => t.trim()).filter(Boolean);
    if (tagsList.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-1 mt-1">
        {tagsList.slice(0, 3).map((tag, idx) => {
          const found = availableTags.find(at => at.name.toLowerCase() === tag.toLowerCase()) || 
            (leadObj?.tags_list && leadObj.tags_list.find(tl => tl.name.toLowerCase() === tag.toLowerCase()));
          const color = found?.color || '#3b82f6';
          const bg = found?.bg_color || '#eff6ff';
          return (
            <button
              type="button"
              key={idx} 
              onClick={(e) => {
                e.stopPropagation();
                setAdvancedFilters(prev => {
                  const current = Array.isArray(prev.tags) ? [...prev.tags] : [];
                  const exists = current.some(t => t.toLowerCase() === tag.toLowerCase());
                  return {
                    ...prev,
                    tags: exists ? current.filter(t => t.toLowerCase() !== tag.toLowerCase()) : [...current, tag]
                  };
                });
              }}
              className="inline-flex items-center gap-1 text-[9px] font-semibold px-2 py-0.5 rounded-full border transition-transform hover:scale-105 cursor-pointer shadow-2xs"
              style={{
                color: color,
                backgroundColor: bg,
                borderColor: `${color}40`
              }}
              title={`Click to filter by "${tag}"`}
            >
              <Tag className="h-2 w-2" />
              <span>{tag}</span>
            </button>
          );
        })}
        {tagsList.length > 3 && (
          <span className="text-[9px] text-neutral-400 font-medium self-center">+{tagsList.length - 3}</span>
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

  const renderStageBadge = (status) => {
    const s = stages.find(st => st.key === status || (status === 'Won' && st.key === 'Closed')) || stages[0];
    return (
      <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap", s.bg, s.text, s.border)}>
        {s.label}
      </span>
    );
  };

  const renderStageActionCell = (lead) => {
    const normCurrent = (lead.status === 'Won' || lead.status === 'Closed-Won') ? 'Closed' : (lead.status === 'Closed-Lost' ? 'Lost' : lead.status);
    
    return (
      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
        {normCurrent === 'New' && (
          <Button
            size="sm"
            onClick={() => handleInitiateStageChange(lead, 'Contacted')}
            className="h-7 px-2.5 text-xs bg-amber-600 hover:bg-amber-700 text-white font-medium shadow-2xs gap-1 cursor-pointer"
            title={_t("Advance deal to Contacted stage")}
          >
            <span>{_t("➜ Contacted")}</span>
          </Button>
        )}

        {normCurrent === 'Contacted' && (
          <Button
            size="sm"
            onClick={() => handleInitiateStageChange(lead, 'Qualified')}
            className="h-7 px-2.5 text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-medium shadow-2xs gap-1 cursor-pointer"
            title={_t("Advance deal to Qualified stage")}
          >
            <span>{_t("➜ Qualified")}</span>
          </Button>
        )}

        {normCurrent === 'Qualified' && (
          <Button
            size="sm"
            onClick={() => handleInitiateStageChange(lead, 'Closed')}
            className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-2xs gap-1 cursor-pointer"
            title={_t("Convert and Close-Won deal")}
          >
            <span>{_t("🏆 Close-Won")}</span>
          </Button>
        )}

        {normCurrent === 'Closed' && (
          <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold px-2 py-0.5 text-xs">
            {_t("✓ Closed-Won")}
          </Badge>
        )}

        {normCurrent === 'Lost' && (
          <Badge variant="destructive" className="bg-rose-50 text-rose-700 border-rose-200 font-semibold px-2 py-0.5 text-xs">
            {_t("✕ Closed-Lost")}
          </Badge>
        )}

        {/* Secondary Transition Actions */}
        <select
          value=""
          onChange={(e) => {
            if (e.target.value) handleInitiateStageChange(lead, e.target.value);
          }}
          className="h-7 w-20 text-[11px] bg-neutral-50 hover:bg-white border border-neutral-200 rounded px-1 font-medium text-neutral-600 cursor-pointer outline-none"
          title={_t("Alternative Stage Actions")}
        >
          <option value="" disabled>{_t("More...")}</option>
          {getAllowedNextStages(lead.status)
            .filter(st => {
              if (st.key === normCurrent) return false;
              if (normCurrent === 'New' && st.key === 'Contacted') return false;
              if (normCurrent === 'Contacted' && st.key === 'Qualified') return false;
              if (normCurrent === 'Qualified' && st.key === 'Closed') return false;
              return true;
            })
            .map(st => (
              <option key={st.key} value={st.key}>
                {st.key === 'Lost' ? _t("✕ Mark Lost") : (st.key === 'New' ? '↩ Revert to New' : `➜ ${st.label}`)}
              </option>
            ))
          }
        </select>

        {/* Documents */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setAttachmentModalLead(lead)}
          title={_t("View & Attach Documents")}
          className="h-7 w-7 text-neutral-400 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
        >
          <Paperclip className="h-3.5 w-3.5" />
        </Button>

        {/* Audit History */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => handleOpenAuditDrawer(lead)}
          title={_t("View Audit History & Notes")}
          className={cn(
            "h-7 w-7 text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer",
            selectedAuditLead?.id === lead.id && "bg-neutral-100 text-neutral-900"
          )}
        >
          <History className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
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
    submitting: false
  });

  // Selected Lead for Audit History Drawer
  const [selectedAuditLead, setSelectedAuditLead] = useState(null);
  const [leadActivities, setLeadActivities] = useState([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  // Quick Note Composer inside the Audit Drawer
  const [quickNoteText, setQuickNoteText] = useState('');
  const [quickNoteType, setQuickNoteType] = useState('Call Log');
  const [postingQuickNote, setPostingQuickNote] = useState(false);

  // Modals for AI Intelligence and Proposal Builder
  const [aiInsightsLead, setAiInsightsLead] = useState(null);
  const [proposalLead, setProposalLead] = useState(null);
  const [convertModalLead, setConvertModalLead] = useState(null);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);

  const handleRecycleLead = async (leadId) => {
    if (!confirm('Recycle this lead back to the active nurture pool? Its status will be reset to New.')) return;
    try {
      const res = await crmFetch(`${apiBaseUrl}/leads?action=recycle_lead`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lead_id: leadId })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message || 'Lead recycled successfully');
        fetchLeads();
      } else {
        toast.error(data.error || 'Failed to recycle lead');
      }
    } catch (err) {
      toast.error(_t("Network error recycling lead"));
    }
  };

  const currentUserName = user 
    ? `${user.first_name} ${user.last_name}`.trim() 
    : (activeAgent || 'Admin');

  // Fetch all leads
  const fetchLeads = () => {
    setLoading(true);
    crmFetch(`${apiBaseUrl}/leads`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setLeads(data.data);
        }
      })
      .catch((err) => {
        console.warn('API error in Pipeline, falling back to mock deals:', err);
        const mockLeads = [
          { id: 1, name: 'Acme Corp', contact_number: '+1 (555) 019-2834', email: 'alice@acme.com', status: 'New', source: 'Website', value: 5000, agent: 'Emily Davis', created_at: '2026-06-15' },
          { id: 2, name: 'TechFlow Software', contact_number: '+1 (555) 019-5847', email: 'bob@techflow.io', status: 'Contacted', source: 'Referral', value: 12500, agent: 'Emily Davis', created_at: '2026-06-16' },
          { id: 3, name: 'Apex Org Systems', contact_number: '+1 (555) 019-0000', email: 'mbrown@apex.org', status: 'Qualified', source: 'LinkedIn', value: 8200, agent: 'Alex Lee', created_at: '2026-06-17' },
          { id: 4, name: 'Global Tech Enterprises', contact_number: '+1 (555) 019-1234', email: 'gtech@global.com', status: 'Closed', source: 'Website', value: 15000, agent: 'Emily Davis', created_at: '2026-06-12' },
          { id: 5, name: 'Delta Dynamics', contact_number: '+1 (555) 019-9999', email: 'delta@delta.org', status: 'Lost', source: 'Referral', value: 3400, agent: 'Alex Lee', created_at: '2026-06-10' }
        ];
        setLeads(mockLeads);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchLeads();
  }, []);

  // Fetch audit history for a specific lead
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
      .catch(() => setLeadActivities([]))
      .finally(() => setLoadingActivities(false));
  };

  const handleOpenAuditDrawer = (lead) => {
    if (selectedAuditLead?.id === lead.id) {
      setSelectedAuditLead(null);
      return;
    }
    setSelectedAuditLead(lead);
    setQuickNoteText('');
    fetchLeadActivities(lead.id);
  };

  // Submit quick note or call log directly from drawer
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
          toast.success(`${quickNoteType} logged by ${currentUserName}!`);
          setQuickNoteText('');
          fetchLeadActivities(selectedAuditLead.id);
        } else {
          toast.error(data.error || 'Failed to record activity');
        }
      })
      .catch(err => {
        console.error('Error logging activity:', err);
        toast.error(_t("Network error recording activity"));
      })
      .finally(() => setPostingQuickNote(false));
  };

  // Triggered when user selects a different stage in dropdown or drops a card
  const handleInitiateStageChange = (lead, targetStatus) => {
    const normCurrent = (lead.status === 'Won' || lead.status === 'Closed-Won') ? 'Closed' : (lead.status === 'Closed-Lost' ? 'Lost' : lead.status);
    const normTarget = (targetStatus === 'Won' || targetStatus === 'Closed-Won') ? 'Closed' : (targetStatus === 'Closed-Lost' ? 'Lost' : targetStatus);
    
    if (normCurrent === normTarget) {
      return;
    }

    // Client-side State Machine Validation
    if (!isAllowedStageTransition(normCurrent, normTarget)) {
      const allowed = (ALLOWED_STAGE_TRANSITIONS[normCurrent] || []).map(s => getStageLabel(s)).join(', ') || 'None';
      toast.error(`Invalid Pipeline Stage Transition: Cannot move deal from "${getStageLabel(normCurrent)}" directly to "${getStageLabel(normTarget)}". Allowed next stages: ${allowed}.`);
      return;
    }

    // Approval Governance Policy Check: Block closing if deal is pending manager approval
    if (normTarget === 'Closed') {
      if (lead.approval_status === 'Pending') {
        toast.error(`Approval Required: Deal "${lead.name}" is pending manager review. A Manager or Admin must approve it before closing.`);
        return;
      }
      if (lead.approval_status === 'Rejected') {
        toast.error(`Approval Rejected: Commercial terms for "${lead.name}" were rejected by management. Please revise deal terms.`);
        return;
      }
      if (lead.approval_status !== 'Approved' && (parseFloat(lead.value || 0) > 100000 || parseFloat(lead.discount_percent || 0) > 15)) {
        toast.error(`Governance Policy: Deal "${lead.name}" exceeds manager approval threshold (Value > ${currencySymbol}1,00,000 or Discount > 15%). Submit for approval under Deal Approvals first.`);
        return;
      }
    }

    setTransitionModal({
      isOpen: true,
      lead,
      currentStatus: normCurrent,
      targetStatus: normTarget,
      notes: '',
      lostReason: 'Budget / Pricing too high',
      wonAmount: lead.value || 0,
      submitting: false
    });
  };

  // Confirm and persist stage transition with user attribution and notes
  const handleConfirmStageChange = (e) => {
    e.preventDefault();
    const { lead, currentStatus, targetStatus, notes, lostReason, wonAmount } = transitionModal;
    
    setTransitionModal(prev => ({ ...prev, submitting: true }));

    // Prepare audit note string
    let detailText = `Stage changed from "${getStageLabel(currentStatus)}" to "${getStageLabel(targetStatus)}".`;
    if (targetStatus === 'Lost') {
      detailText += ` Reason for loss: ${lostReason}.`;
      if (transitionModal.competitor) {
        detailText += ` Competitor: ${transitionModal.competitor}.`;
      }
    }
    if (notes.trim()) {
      detailText += ` Note: ${notes.trim()}`;
    }

    // 1. Update lead status in backend
    const updatePayload = {
      id: lead.id,
      status: targetStatus
    };
    if (targetStatus === 'Lost') {
      updatePayload.lost_reason = lostReason;
      if (transitionModal.competitor) {
        updatePayload.competitor = transitionModal.competitor;
      }
    }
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
        if (!data.success && data.error) {
          throw new Error(data.error);
        }
        // 2. Log activity with User Attribution and Note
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
        toast.success(`Deal moved to ${getStageLabel(targetStatus)} by ${currentUserName}!`);

        // Send customer email if checked
        if (transitionModal.sendEmailToClient && lead.email) {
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
                toast.success(`Milestone update email delivered to ${lead.email}!`);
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
          submitting: false
        });
        fetchLeads();
        if (selectedAuditLead?.id === lead.id) {
          fetchLeadActivities(lead.id);
        }
      })
      .catch((err) => {
        console.error('Error during stage transition:', err);
        toast.error(_t("Failed to update deal stage."));
      })
      .finally(() => {
        setTransitionModal(prev => ({ ...prev, submitting: false }));
      });
  };

  const getStageLabel = (key) => {
    switch (key) {
      case 'Closed': return 'Closed-Won';
      case 'Lost': return 'Closed-Lost';
      case 'New': return 'New Leads';
      default: return key;
    }
  };

  const toggleStage = (stageKey) => {
    setCollapsedStages(prev => ({
      ...prev,
      [stageKey]: !prev[stageKey]
    }));
  };

  const collapseAll = () => {
    const allCollapsed = stages.reduce((acc, s) => ({ ...acc, [s.key]: true }), {});
    setCollapsedStages(allCollapsed);
  };

  const expandAll = () => {
    setCollapsedStages({});
  };

  // Extract unique agents and sources for filter options
  const uniqueAgents = useMemo(() => {
    const set = new Set();
    leads.forEach(l => { if (l.agent) set.add(l.agent); });
    return Array.from(set).sort();
  }, [leads]);

  const uniqueSources = useMemo(() => {
    const set = new Set();
    leads.forEach(l => { if (l.source) set.add(l.source); });
    return Array.from(set).sort();
  }, [leads]);

  // Count of stale deals across entire pipeline
  const staleDealsCount = useMemo(() => {
    return leads.filter(isLeadStale).length;
  }, [leads]);

  // Count of hot leads across entire pipeline
  const hotLeadsCount = useMemo(() => {
    return leads.filter(l => (parseInt(l.lead_score ?? 50) >= 70)).length;
  }, [leads]);

  // Filter leads using unified multi-criteria advanced filter state
  const filteredLeads = useMemo(() => {
    return leads.filter(l => matchesAdvancedFilters(l, advancedFilters));
  }, [leads, advancedFilters]);

  // Calculate funnel & executive metrics
  const totalPipelineValue = useMemo(() => {
    return leads.reduce((acc, l) => acc + (parseFloat(l.value) || 0), 0);
  }, [leads]);

  const wonDeals = useMemo(() => {
    return leads.filter(l => l.status === 'Closed' || l.status === 'Won');
  }, [leads]);

  const wonValue = useMemo(() => {
    return wonDeals.reduce((acc, l) => acc + (parseFloat(l.value) || 0), 0);
  }, [wonDeals]);

  // Weighted Pipeline: (deal value * stage win probability)
  const weightedForecast = useMemo(() => {
    const probMap = {
      New: 0.10,
      Contacted: 0.30,
      Qualified: 0.60,
      Closed: 1.00,
      Won: 1.00,
      Lost: 0.00
    };
    return leads.reduce((sum, l) => {
      const prob = probMap[l.status] ?? 0;
      return sum + ((parseFloat(l.value) || 0) * prob);
    }, 0);
  }, [leads]);

  const activeDealsCount = leads.filter(l => l.status !== 'Closed' && l.status !== 'Won' && l.status !== 'Lost').length;
  const winRate = totalPipelineValue > 0 ? ((wonValue / totalPipelineValue) * 100).toFixed(1) : '0';

  // Group filtered deals by stage
  const stageGroups = useMemo(() => ({
    New: filteredLeads.filter(l => l.status === 'New'),
    Contacted: filteredLeads.filter(l => l.status === 'Contacted'),
    Qualified: filteredLeads.filter(l => l.status === 'Qualified'),
    Closed: filteredLeads.filter(l => l.status === 'Closed' || l.status === 'Won'),
    Lost: filteredLeads.filter(l => l.status === 'Lost')
  }), [filteredLeads]);

  // Filtered leads according to active stage tab filter
  const displayedLeads = useMemo(() => {
    let list = filteredLeads;
    if (activeStageFilter !== 'all') {
      if (activeStageFilter === 'Closed') {
        list = list.filter(l => l.status === 'Closed' || l.status === 'Won');
      } else {
        list = list.filter(l => l.status === activeStageFilter);
      }
    }
    return list;
  }, [filteredLeads, activeStageFilter]);

  const totalPages = Math.max(1, Math.ceil(displayedLeads.length / pageSize));
  
  const paginatedLeads = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return displayedLeads.slice(start, start + pageSize);
  }, [displayedLeads, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
    setSelectedLeadIds([]);
  }, [activeStageFilter, advancedFilters]);

  const handleToggleSelectAll = () => {
    const pageIds = paginatedLeads.map(l => l.id);
    const allSelected = pageIds.length > 0 && pageIds.every(id => selectedLeadIds.includes(id));
    if (allSelected) {
      setSelectedLeadIds(prev => prev.filter(id => !pageIds.includes(id)));
    } else {
      setSelectedLeadIds(prev => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleToggleSelectOne = (id) => {
    setSelectedLeadIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleBulkStageChange = async (targetStatus) => {
    if (selectedLeadIds.length === 0) return;
    try {
      const res = await crmFetch(`${apiBaseUrl}/leads?action=bulk_status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lead_ids: selectedLeadIds, status: targetStatus })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Successfully moved ${selectedLeadIds.length} deals to ${getStageLabel(targetStatus)}!`);
        setSelectedLeadIds([]);
        fetchPipelineLeads();
      } else {
        toast.error(data.error || 'Failed to update stage for selected deals.');
      }
    } catch {
      toast.error(_t("Network error during bulk stage update."));
    }
  };

  // Export pipeline to CSV
  const handleExportCSV = () => {
    if (filteredLeads.length === 0) {
      toast.error(_t("No deals to export"));
      return;
    }
    const headers = ['#', 'Deal / Client', 'Email', 'Phone', 'Stage', 'Deal Value', 'Assigned Agent', 'Lead Source', 'Created At'];
    const rows = filteredLeads.map((lead, idx) => [
      idx + 1,
      `"${(lead.name || '').replace(/"/g, '""')}"`,
      `"${(lead.email || '').replace(/"/g, '""')}"`,
      `"${(lead.contact_number || '').replace(/"/g, '""')}"`,
      `"${getStageLabel(lead.status)}"`,
      parseFloat(lead.value || 0).toFixed(2),
      `"${(lead.agent || 'Unassigned').replace(/"/g, '""')}"`,
      `"${(lead.source || 'Website').replace(/"/g, '""')}"`,
      `"${lead.created_at || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `sales_pipeline_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(_t("Pipeline CSV report exported successfully!"));
  };

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (advancedFilters.search) count++;
    if (advancedFilters.agent && advancedFilters.agent !== 'all') count++;
    if (advancedFilters.source && advancedFilters.source !== 'all') count++;
    if (advancedFilters.stage && advancedFilters.stage !== 'all') count++;
    if (advancedFilters.scoreTier && advancedFilters.scoreTier !== 'all') count++;
    if (advancedFilters.staleOnly) count++;
    if (advancedFilters.minValue || advancedFilters.maxValue) count++;
    if (advancedFilters.tags && advancedFilters.tags.length > 0) count++;
    return count;
  }, [advancedFilters]);

  return (
    <div className="space-y-4">
      {/* Streamlined Header & Controls Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900">{_t("Sales Pipeline")}</h1>
            <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-neutral-100 text-neutral-700 border border-neutral-200">
              {filteredLeads.length} {_t("Deals")}
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            {_t("Stage progression, attribution, and deal velocity tracking")}
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {/* View Mode Switcher */}
          <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-100 p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer",
                viewMode === 'table' 
                  ? "bg-white text-neutral-900 shadow-xs font-semibold" 
                  : "text-neutral-600 hover:text-neutral-900"
              )}
              title={_t("Unified Paginated Table (High Scalability for 500+ records)")}
            >
              <LayoutList className="h-3.5 w-3.5" />
              <span>{_t("Unified Table")}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer",
                viewMode === 'kanban' 
                  ? "bg-white text-neutral-900 shadow-xs font-semibold" 
                  : "text-neutral-600 hover:text-neutral-900"
              )}
              title={_t("Visual Kanban Drag & Drop Board")}
            >
              <KanbanIcon className="h-3.5 w-3.5" />
              <span>{_t("Kanban")}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('accordion')}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer",
                viewMode === 'accordion' 
                  ? "bg-white text-neutral-900 shadow-xs font-semibold" 
                  : "text-neutral-600 hover:text-neutral-900"
              )}
              title={_t("Grouped Collapsible Stage Sections")}
            >
              <ChevronDown className="h-3.5 w-3.5" />
              <span>{_t("Grouped")}</span>
            </button>
          </div>

          {/* Quota Pacing Toggle */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowQuotaWidget(prev => !prev)}
            className={cn(
              "h-8 text-xs gap-1.5 cursor-pointer shadow-2xs transition-colors",
              showQuotaWidget 
                ? "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600" 
                : "bg-white text-neutral-700 hover:text-neutral-900 border-neutral-200"
            )}
            title={_t("Toggle Quota Attainment & Pacing Analytics Widget")}
          >
            <Target className="h-3.5 w-3.5" />
            <span>{_t("Quota Pacing")}</span>
          </Button>

          {/* Advanced Filter Toggle */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAdvancedFilters(prev => !prev)}
            className={cn(
              "h-8 text-xs gap-1.5 cursor-pointer shadow-2xs transition-colors",
              showAdvancedFilters 
                ? "bg-blue-600 hover:bg-blue-700 text-white border-blue-600" 
                : "bg-white text-neutral-700 hover:text-neutral-900 border-neutral-200"
            )}
            title={_t("Toggle Advanced Pipeline Search & Criteria Filters")}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>{_t("Filters")}</span>
            {activeFiltersCount > 0 && (
              <span className={cn(
                "px-1.5 py-0.2 rounded-full text-[10px] font-bold font-mono",
                showAdvancedFilters ? "bg-white text-blue-700" : "bg-blue-600 text-white"
              )}>
                {activeFiltersCount}
              </span>
            )}
          </Button>

          {/* Export CSV Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="h-8 text-xs gap-1.5 bg-white text-neutral-700 hover:text-neutral-900 border-neutral-200 cursor-pointer shadow-2xs"
            title={_t("Download CSV report of current pipeline")}
          >
            <Download className="h-3.5 w-3.5 text-neutral-500" />
            <span className="hidden sm:inline">{_t("Export")}</span>
          </Button>

          {/* Consolidated Tools Menu */}
          <div className="relative" ref={toolsMenuRef}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsToolsMenuOpen(prev => !prev)}
              className={cn(
                "h-8 text-xs gap-1.5 bg-white text-neutral-700 hover:text-neutral-900 border-neutral-200 cursor-pointer shadow-2xs",
                isToolsMenuOpen && "bg-neutral-100 border-neutral-300 ring-2 ring-neutral-200"
              )}
              title={_t("More Pipeline Configuration and Management Tools")}
            >
              <Sliders className="h-3.5 w-3.5 text-neutral-500" />
              <span>{_t("Tools")}</span>
              <ChevronDown className={cn("h-3 w-3 text-neutral-400 transition-transform", isToolsMenuOpen && "rotate-180")} />
            </Button>

            {isToolsMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-56 bg-white border border-neutral-200 rounded-xl shadow-lg z-50 py-1.5 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-3 py-1.5 text-[10px] font-bold text-neutral-400 uppercase tracking-wider">
                  {_t("Configuration & Rules")}
                </div>

                <button
                  type="button"
                  onClick={() => { setIsToolsMenuOpen(false); navigate('/feature/leads/workflows'); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-neutral-700 hover:bg-neutral-50 text-left cursor-pointer"
                >
                  <Zap className="h-3.5 w-3.5 text-amber-500 flex-shrink-0" />
                  <div>
                    <div className="font-medium text-neutral-900">{_t("Workflows")}</div>
                    <div className="text-[10px] text-neutral-400">{_t("Assignment & stage rules")}</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => { setIsToolsMenuOpen(false); navigate('/feature/leads/deduplicate'); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-neutral-700 hover:bg-neutral-50 text-left cursor-pointer"
                >
                  <GitMerge className="h-3.5 w-3.5 text-purple-500 flex-shrink-0" />
                  <div>
                    <div className="font-medium text-neutral-900">{_t("Deduplicate")}</div>
                    <div className="text-[10px] text-neutral-400">{_t("Scan & merge duplicate leads")}</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => { setIsToolsMenuOpen(false); navigate('/feature/leads/custom-fields'); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-neutral-700 hover:bg-neutral-50 text-left cursor-pointer"
                >
                  <Sliders className="h-3.5 w-3.5 text-blue-500 flex-shrink-0" />
                  <div>
                    <div className="font-medium text-neutral-900">{_t("Custom Fields")}</div>
                    <div className="text-[10px] text-neutral-400">{_t("Schema & custom attributes")}</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => { setIsToolsMenuOpen(false); navigate('/feature/leads/tags'); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-neutral-700 hover:bg-neutral-50 text-left cursor-pointer"
                >
                  <Tag className="h-3.5 w-3.5 text-indigo-500 flex-shrink-0" />
                  <div>
                    <div className="font-medium text-neutral-900">{_t("Tags Directory")}</div>
                    <div className="text-[10px] text-neutral-400">{_t("Labels & badge color picker")}</div>
                  </div>
                </button>

                <div className="my-1 border-t border-neutral-100" />
                <div className="px-3 py-1 text-[10px] font-bold text-neutral-400 uppercase tracking-wider">
                  {_t("Audit & Data")}
                </div>

                <button
                  type="button"
                  onClick={() => { setIsToolsMenuOpen(false); setIsAuditModalOpen(true); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-neutral-700 hover:bg-neutral-50 text-left cursor-pointer"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 flex-shrink-0" />
                  <span className="font-medium text-neutral-900">{_t("Audit Trail History")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setIsToolsMenuOpen(false); setIsImportModalOpen(true); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-neutral-700 hover:bg-neutral-50 text-left cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 text-neutral-500 flex-shrink-0" />
                  <span className="font-medium text-neutral-900">{_t("Import CSV / Excel")}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compact Executive Forecast Summary Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="p-3 bg-white border border-neutral-200/80 shadow-2xs rounded-xl flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-neutral-500">{_t("Total Pipeline")}</div>
            <div className="text-lg font-bold text-neutral-900">
              {currencySymbol}{totalPipelineValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            <div className="text-[10px] text-neutral-400">{leads.length} {_t("opportunities")}</div>
          </div>
          <div className="h-8 w-8 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-600">
            <DollarSign className="h-4 w-4" />
          </div>
        </div>

        <div className="p-3 bg-white border border-neutral-200/80 shadow-2xs rounded-xl flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-neutral-500">{_t("Weighted Forecast")}</div>
            <div className="text-lg font-bold text-indigo-600">
              {currencySymbol}{weightedForecast.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            <div className="text-[10px] text-indigo-600/70">{_t("Probability-adjusted")}</div>
          </div>
          <div className="h-8 w-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
            <Target className="h-4 w-4" />
          </div>
        </div>

        <div className="p-3 bg-white border border-neutral-200/80 shadow-2xs rounded-xl flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-neutral-500">{_t("Closed-Won Revenue")}</div>
            <div className="text-lg font-bold text-emerald-600">
              {currencySymbol}{wonValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            <div className="text-[10px] text-emerald-600/80">{winRate}{_t("% conversion")}</div>
          </div>
          <div className="h-8 w-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
            <Award className="h-4 w-4" />
          </div>
        </div>

        <div className="p-3 bg-white border border-neutral-200/80 shadow-2xs rounded-xl flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-neutral-500">{_t("In-Flight Deals")}</div>
            <div className="text-lg font-bold text-neutral-900">
              {activeDealsCount}
            </div>
            <div className="text-[10px] text-neutral-400">{_t("Excludes won/lost")}</div>
          </div>
          <div className="h-8 w-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600">
            <TrendingUp className="h-4 w-4" />
          </div>
        </div>
      </div>

      {/* Target Quota & Sales Forecast Pacing Widget (Collapsible on Demand) */}
      {showQuotaWidget && (
        <div className="animate-in fade-in slide-in-from-top-2 duration-150">
          <QuotaProgressWidget 
            userRole={user?.role} 
            activeAgentName={activeAgent} 
            currencySymbol={currencySymbol} 
          />
        </div>
      )}

      {/* Advanced Filter Builder & Saved Presets Toolbar (Collapsible on Demand) */}
      {showAdvancedFilters && (
        <Card className="p-4 bg-white border border-neutral-200/80 shadow-xs rounded-xl animate-in fade-in slide-in-from-top-2 duration-150">
          <AdvancedFilterBuilder
            filters={advancedFilters}
            onChange={setAdvancedFilters}
            onReset={() => setAdvancedFilters(DEFAULT_FILTER_STATE)}
            availableTags={availableTags}
            availableAgents={uniqueAgents}
            availableSources={uniqueSources}
            currencySymbol={currencySymbol}
          />
        </Card>
      )}

      {/* Stage Funnel Breakdown (Visible only in Kanban / Grouped views to prevent duplication in Table view) */}
      {viewMode !== 'table' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {stages.map((stage) => {
            const stageLeads = stageGroups[stage.key] || [];
            const stageValue = stageLeads.reduce((sum, l) => sum + (parseFloat(l.value) || 0), 0);
            const isSelected = activeStageFilter === stage.key;

            return (
              <div
                key={stage.key}
                onClick={() => {
                  setActiveStageFilter(prev => prev === stage.key ? 'all' : stage.key);
                  setCurrentPage(1);
                }}
                className={cn(
                  "p-3 rounded-xl border bg-white transition-all cursor-pointer shadow-2xs hover:shadow-xs relative select-none",
                  stage.border,
                  isSelected ? "ring-2 ring-blue-600 bg-blue-50/20 shadow-xs border-blue-400" : "hover:border-neutral-300"
                )}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={cn("text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5", stage.text)}>
                    {isSelected && <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse" />}
                    {stage.label}
                  </span>
                  <span className={cn(
                    "text-xs font-mono font-semibold px-2 py-0.5 rounded-full",
                    isSelected ? "bg-blue-600 text-white" : "bg-neutral-100 text-neutral-700"
                  )}>
                    {stageLeads.length}
                  </span>
                </div>
                <div className="text-base font-bold text-neutral-900">
                  {currencySymbol}{stageValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                </div>
                <div className="text-[11px] text-neutral-400 mt-0.5 flex items-center justify-between">
                  <span>{stageLeads.length > 0 ? `${((stageValue / (totalPipelineValue || 1)) * 100).toFixed(0)}% of pipeline` : _t("Empty")}</span>
                  <span className="text-[10px] text-blue-600 font-semibold">{isSelected ? _t("Active ✓") : _t("Filter →")}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Main Container: Pipeline Content */}
      <div className="space-y-4">
        {viewMode === 'accordion' && (
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium text-neutral-500">
              {_t("Showing pipeline grouped into progressive stage cards")}
            </span>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={expandAll} className="h-7 text-xs text-neutral-600 hover:text-neutral-900 cursor-pointer">
                {_t("Expand All")}
              </Button>
              <span className="text-neutral-300">·</span>
              <Button variant="ghost" size="sm" onClick={collapseAll} className="h-7 text-xs text-neutral-600 hover:text-neutral-900 cursor-pointer">
                {_t("Collapse All")}
              </Button>
            </div>
          </div>
        )}

        {viewMode === 'table' ? (
          /* VIEW MODE 1: UNIFIED PAGINATED TABLE (Scalable for 500+ records) */
          <Card className="p-4 sm:p-5 bg-white border border-neutral-200/80 shadow-xs rounded-xl space-y-4">
            {/* Quick Stage Filter Tabs Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between border-b border-neutral-200 pb-3 gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => { setActiveStageFilter('all'); setCurrentPage(1); }}
                  className={cn(
                    "px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 select-none",
                    activeStageFilter === 'all'
                      ? "bg-neutral-900 text-white shadow-xs"
                      : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                  )}
                >
                  <span>{_t("All Deals")}</span>
                  <span className={cn(
                    "px-1.5 py-0.2 rounded-full text-[10px] font-mono",
                    activeStageFilter === 'all' ? "bg-neutral-800 text-white" : "bg-neutral-200 text-neutral-700"
                  )}>
                    {filteredLeads.length}
                  </span>
                </button>

                {stages.map((st) => {
                  const count = (stageGroups[st.key] || []).length;
                  const isActive = activeStageFilter === st.key;
                  return (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => { setActiveStageFilter(st.key); setCurrentPage(1); }}
                      className={cn(
                        "px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 select-none",
                        isActive
                          ? cn(st.bg, st.text, "border", st.border, "shadow-xs ring-2 ring-neutral-400/20")
                          : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                      )}
                    >
                      <span>{st.label}</span>
                      <span className={cn(
                        "px-1.5 py-0.2 rounded-full text-[10px] font-mono",
                        isActive ? "bg-white/90 text-neutral-900 font-bold" : "bg-neutral-200 text-neutral-700"
                      )}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="text-xs text-neutral-500 font-medium">
                {_t("Showing")} {displayedLeads.length === 0 ? 0 : ((currentPage - 1) * pageSize) + 1} - {Math.min(currentPage * pageSize, displayedLeads.length)} {_t("of")} {displayedLeads.length} {_t("deals")}
              </div>
            </div>

            {/* Bulk Action Toolbar */}
            {selectedLeadIds.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 py-2.5 bg-blue-50 border border-blue-200 rounded-lg gap-2 animate-in fade-in duration-150">
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-900">
                  <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
                  <span>{selectedLeadIds.length} {_t("deal")}{selectedLeadIds.length > 1 ? 's' : ''} {_t("selected")}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedLeadIds([])}
                    className="text-xs text-blue-600 hover:underline ml-2 cursor-pointer font-medium"
                  >
                    {_t("Clear selection")}
                  </button>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-medium text-blue-700 mr-1">{_t("Bulk Move:")}</span>
                  <Button
                    size="sm"
                    onClick={() => handleBulkStageChange('Contacted')}
                    className="h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white cursor-pointer shadow-2xs"
                  >
                    {_t("➜ Contacted")}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleBulkStageChange('Qualified')}
                    className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-2xs"
                  >
                    {_t("➜ Qualified")}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleBulkStageChange('Closed')}
                    className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-2xs"
                  >
                    {_t("🏆 Close-Won")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleBulkStageChange('Lost')}
                    className="h-7 text-xs text-rose-700 border-rose-300 hover:bg-rose-50 cursor-pointer shadow-2xs"
                  >
                    {_t("✕ Closed-Lost")}
                  </Button>
                </div>
              </div>
            )}

            {/* Unified Table */}
            <div className="overflow-x-auto rounded-lg border border-neutral-200/80">
              <Table className="whitespace-nowrap">
                <TableHeader className="bg-neutral-50/70">
                  <TableRow className="whitespace-nowrap">
                    <TableHead className="w-10 text-center whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={paginatedLeads.length > 0 && paginatedLeads.every(l => selectedLeadIds.includes(l.id))}
                        onChange={handleToggleSelectAll}
                        className="rounded border-neutral-300 text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
                        title={_t("Select/Deselect all on this page")}
                      />
                    </TableHead>
                    <TableHead className="w-12 text-center whitespace-nowrap font-mono text-xs">#</TableHead>
                    <TableHead className="whitespace-nowrap w-[240px]">{_t("Deal / Client")}</TableHead>
                    <TableHead className="whitespace-nowrap">{_t("Contact Details")}</TableHead>
                    <TableHead className="whitespace-nowrap">{_t("Current Stage")}</TableHead>
                    <TableHead className="whitespace-nowrap">{_t("Lead Source")}</TableHead>
                    <TableHead className="whitespace-nowrap">{_t("Deal Value")}</TableHead>
                    <TableHead className="whitespace-nowrap">{_t("Aging / Touch")}</TableHead>
                    <TableHead className="whitespace-nowrap">{_t("Assigned Agent")}</TableHead>
                    <TableHead className="whitespace-nowrap text-right pr-4">{_t("Stage Action")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedLeads.length > 0 ? (
                    paginatedLeads.map((lead, idx) => {
                      const serialNum = ((currentPage - 1) * pageSize) + idx + 1;
                      const isSelected = selectedLeadIds.includes(lead.id);
                      const normStatus = (lead.status === 'Won' || lead.status === 'Closed-Won') ? 'Closed' : (lead.status === 'Closed-Lost' ? 'Lost' : lead.status);
                      const stageCfg = stages.find(s => s.key === normStatus) || stages[0];

                      return (
                        <TableRow 
                          key={lead.id || idx} 
                          className={cn(
                            "whitespace-nowrap hover:bg-neutral-50/70 transition-colors",
                            isSelected && "bg-blue-50/40",
                            selectedAuditLead?.id === lead.id && "bg-neutral-50"
                          )}
                        >
                          {/* Selection Checkbox */}
                          <TableCell className="text-center whitespace-nowrap">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectOne(lead.id)}
                              className="rounded border-neutral-300 text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
                            />
                          </TableCell>

                          {/* # Serial Number */}
                          <TableCell className="whitespace-nowrap font-mono text-xs text-neutral-400 text-center w-12">
                            {serialNum}
                          </TableCell>

                          {/* Deal / Client Name */}
                          <TableCell className="whitespace-nowrap">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-neutral-900 text-sm">
                                  {lead.name}
                                </span>
                                {renderScoreBadge(lead.lead_score)}
                                {isLeadStale(lead) && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200" title={`Stale deal: ${getLeadAgeDays(lead.created_at)} days old`}>
                                    <Clock className="h-2.5 w-2.5 text-amber-600" />
                                    <span>{_t("Stale (")}{getLeadAgeDays(lead.created_at)}d)</span>
                                  </span>
                                )}
                              </div>
                              {lead.tags && renderTags(lead.tags, lead)}
                            </div>
                          </TableCell>

                          {/* Contact Details */}
                          <TableCell className="whitespace-nowrap">
                            <div className="flex flex-col gap-0.5 text-xs text-neutral-600 whitespace-nowrap">
                              {lead.email && (
                                <div className="flex items-center gap-1.5 whitespace-nowrap">
                                  <Mail className="h-3 w-3 text-neutral-400 flex-shrink-0" />
                                  <span>{lead.email}</span>
                                </div>
                              )}
                              {lead.contact_number && (
                                <div className="flex items-center gap-1.5 whitespace-nowrap">
                                  <Phone className="h-3 w-3 text-neutral-400 flex-shrink-0" />
                                  <span>{lead.contact_number}</span>
                                </div>
                              )}
                              {!lead.email && !lead.contact_number && (
                                <span className="text-neutral-400 italic text-[11px]">{_t("No contact details")}</span>
                              )}
                            </div>
                          </TableCell>

                          {/* Current Stage Badge */}
                          <TableCell className="whitespace-nowrap">
                            <span className={cn(
                              "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border",
                              stageCfg.bg, stageCfg.text, stageCfg.border
                            )}>
                              {stageCfg.label}
                            </span>
                          </TableCell>

                          {/* Lead Source */}
                          <TableCell className="whitespace-nowrap">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-neutral-100 text-neutral-700 border border-neutral-200/60 whitespace-nowrap">
                              {lead.source || 'Website'}
                            </span>
                          </TableCell>

                          {/* Deal Value */}
                          <TableCell className="whitespace-nowrap font-bold text-neutral-900 text-sm">
                            {currencySymbol}{parseFloat(lead.value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </TableCell>

                          {/* Aging / Touch Column */}
                          <TableCell className="whitespace-nowrap">
                            {renderAgingBadge(lead)}
                          </TableCell>

                          {/* Assigned Agent */}
                          <TableCell className="whitespace-nowrap">
                            <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-700 whitespace-nowrap">
                              <User className="h-3 w-3 text-neutral-400" />
                              <span>{lead.agent || 'Unassigned'}</span>
                            </div>
                          </TableCell>

                          {/* Stage Action Cell */}
                          <TableCell className="text-right whitespace-nowrap pr-4">
                            {renderStageActionCell(lead)}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow>
                      <TableCell colSpan={10} className="h-32 text-center text-xs text-neutral-400 italic whitespace-nowrap">
                        {_t("No deals match the selected stage or filters.")}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination Controls Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 text-xs text-neutral-500">
                <span>{_t("Rows per page:")}</span>
                <Select
                  value={pageSize.toString()}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="h-8 w-20 bg-white text-xs border-neutral-200 cursor-pointer shadow-2xs"
                >
                  <option value="10">10</option>
                  <option value="25">25</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </Select>
                <span className="text-neutral-400">|</span>
                <span>
                  {_t("Showing")} {displayedLeads.length === 0 ? 0 : ((currentPage - 1) * pageSize) + 1} - {Math.min(currentPage * pageSize, displayedLeads.length)} {_t("of")} {displayedLeads.length} {_t("deals")}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage(1)}
                  className="h-8 px-2.5 text-xs cursor-pointer disabled:opacity-40"
                >
                  {_t("First")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  className="h-8 px-2.5 text-xs cursor-pointer disabled:opacity-40"
                >
                  {_t("Previous")}
                </Button>
                <span className="text-xs font-semibold px-2.5 py-1 rounded bg-neutral-100 text-neutral-700">
                  {_t("Page")} {currentPage} {_t("of")} {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  className="h-8 px-2.5 text-xs cursor-pointer disabled:opacity-40"
                >
                  {_t("Next")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  className="h-8 px-2.5 text-xs cursor-pointer disabled:opacity-40"
                >
                  {_t("Last")}
                </Button>
              </div>
            </div>
          </Card>
        ) : viewMode === 'accordion' ? (
          /* VIEW MODE 2: GROUPED COLLAPSIBLE STAGE ACCORDIONS */
          stages.map((stage) => {
            const stageLeads = stageGroups[stage.key] || [];
            const stageValue = stageLeads.reduce((sum, l) => sum + (parseFloat(l.value) || 0), 0);
            const isCollapsed = collapsedStages[stage.key];

            return (
              <Card 
                key={stage.key} 
                className="overflow-hidden border border-neutral-200/80 shadow-xs bg-white rounded-xl transition-all"
              >
                {/* Accordion Stage Header */}
                <div 
                  onClick={() => toggleStage(stage.key)}
                  className="flex items-center justify-between px-5 py-3.5 bg-neutral-50/60 hover:bg-neutral-50 border-b border-neutral-200/80 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <button type="button" className="text-neutral-400 hover:text-neutral-700">
                      {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                    
                    <span className={cn("text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border", stage.bg, stage.text, stage.border)}>
                      {stage.label}
                    </span>

                    <span className="text-xs font-medium text-neutral-500">
                      {stageLeads.length} {stageLeads.length === 1 ? 'deal' : 'deals'}
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="text-xs text-neutral-400 mr-2">{_t("Stage Total:")}</span>
                      <span className="text-sm font-bold text-neutral-900">
                        {currencySymbol}{stageValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Table Content */}
                {!isCollapsed && (
                  <Table className="whitespace-nowrap">
                    <TableHeader>
                      <TableRow className="whitespace-nowrap">
                        <TableHead className="w-12 text-center whitespace-nowrap">#</TableHead>
                        <TableHead className="whitespace-nowrap w-[240px]">{_t("Deal / Client")}</TableHead>
                        <TableHead className="whitespace-nowrap">{_t("Contact Details")}</TableHead>
                        <TableHead className="whitespace-nowrap">{_t("Lead Source")}</TableHead>
                        <TableHead className="whitespace-nowrap">{_t("Deal Value")}</TableHead>
                        <TableHead className="whitespace-nowrap">{_t("Aging / Touch")}</TableHead>
                        <TableHead className="whitespace-nowrap">{_t("Assigned Agent")}</TableHead>
                        <TableHead className="whitespace-nowrap text-right pr-4">{_t("Move Stage")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {stageLeads.length > 0 ? (
                        stageLeads.map((lead, idx) => (
                          <TableRow 
                            key={lead.id || idx} 
                            className={cn(
                              "whitespace-nowrap hover:bg-neutral-50/70 transition-colors",
                              selectedAuditLead?.id === lead.id && "bg-neutral-50"
                            )}
                          >
                            <TableCell className="whitespace-nowrap font-mono text-xs text-neutral-400 text-center w-12">
                              {idx + 1}
                            </TableCell>

                            <TableCell className="whitespace-nowrap">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-neutral-900 text-sm">
                                    {lead.name}
                                  </span>
                                  {renderScoreBadge(lead.lead_score)}
                                  {isLeadStale(lead) && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200" title={`Stale deal: ${getLeadAgeDays(lead.created_at)} days old`}>
                                      <Clock className="h-2.5 w-2.5 text-amber-600" />
                                      <span>{_t("Stale (")}{getLeadAgeDays(lead.created_at)}d)</span>
                                    </span>
                                  )}
                                </div>
                                {lead.tags && renderTags(lead.tags, lead)}
                              </div>
                            </TableCell>

                            <TableCell className="whitespace-nowrap">
                              <div className="flex flex-col gap-0.5 text-xs text-neutral-600 whitespace-nowrap">
                                {lead.email && (
                                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                                    <Mail className="h-3 w-3 text-neutral-400 flex-shrink-0" />
                                    <span>{lead.email}</span>
                                  </div>
                                )}
                                {lead.contact_number && (
                                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                                    <Phone className="h-3 w-3 text-neutral-400 flex-shrink-0" />
                                    <span>{lead.contact_number}</span>
                                  </div>
                                )}
                                {!lead.email && !lead.contact_number && (
                                  <span className="text-neutral-400 italic text-[11px]">{_t("No contact details")}</span>
                                )}
                              </div>
                            </TableCell>

                            <TableCell className="whitespace-nowrap">
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-neutral-100 text-neutral-700 border border-neutral-200/60 whitespace-nowrap">
                                {lead.source || 'Website'}
                              </span>
                            </TableCell>

                            <TableCell className="whitespace-nowrap font-bold text-neutral-900 text-sm">
                              {currencySymbol}{parseFloat(lead.value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </TableCell>

                            <TableCell className="whitespace-nowrap">
                              {renderAgingBadge(lead)}
                            </TableCell>

                            <TableCell className="whitespace-nowrap">
                              <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-700 whitespace-nowrap">
                                <User className="h-3 w-3 text-neutral-400" />
                                <span>{lead.agent || 'Unassigned'}</span>
                              </div>
                            </TableCell>

                            <TableCell className="text-right whitespace-nowrap pr-4">
                              {renderStageActionCell(lead)}
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={8} className="h-20 text-center text-xs text-neutral-400 italic whitespace-nowrap">
                            {_t("No deals currently in")} {stage.label.toLowerCase()}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </Card>
            );
          })
        ) : (
            /* VIEW MODE 2: KANBAN WITH DRAG & DROP */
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
                      "w-[290px] sm:w-[320px] xl:w-auto xl:min-w-0 flex-shrink-0 snap-start rounded-xl border p-3 flex flex-col min-h-[480px] transition-all duration-150",
                      isOver 
                        ? "bg-indigo-50/70 border-indigo-400 ring-2 ring-indigo-400/40 border-dashed" 
                        : "bg-neutral-100/60 border-neutral-200/80"
                    )}
                  >
                    {/* Stage Header */}
                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-neutral-200">
                      <div className="flex items-center gap-1.5">
                        <span className={cn("w-2.5 h-2.5 rounded-full", stage.bg === 'bg-sky-50' ? 'bg-sky-500' : stage.bg === 'bg-amber-50' ? 'bg-amber-500' : stage.bg === 'bg-indigo-50' ? 'bg-indigo-500' : stage.bg === 'bg-emerald-50' ? 'bg-emerald-500' : 'bg-rose-500')} />
                        <span className="text-xs font-bold text-neutral-900">{stage.label}</span>
                        <span className="text-[11px] font-mono font-semibold px-1.5 py-0.2 rounded-full bg-neutral-200 text-neutral-700">
                          {stageLeads.length}
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-bold text-neutral-900 font-mono">
                          {currencySymbol}{stageValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                        </div>
                        <span className="text-[10px] font-medium text-neutral-500">
                          {stage.probLabel} {_t("prob.")}
                        </span>
                      </div>
                    </div>

                    {/* Cards Container */}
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
                                "group relative bg-white rounded-lg border p-3 shadow-2xs hover:shadow-xs transition-all cursor-grab active:cursor-grabbing",
                                isBeingDragged ? "opacity-40 border-neutral-400 scale-[0.98]" : "border-neutral-200/90 hover:border-neutral-300",
                                stale && "border-l-4 border-l-amber-500"
                              )}
                            >
                              {/* Header: Grip + Name + Score + History */}
                              <div className="flex items-start justify-between gap-1 mb-1.5">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <GripVertical className="h-3.5 w-3.5 text-neutral-300 group-hover:text-neutral-500 shrink-0" />
                                    <span className="font-semibold text-neutral-900 text-xs truncate" title={lead.name}>
                                      {lead.name}
                                    </span>
                                  </div>
                                  {(lead.account_name || lead.company_name) && (
                                    <div className="text-[10px] text-blue-600 font-medium truncate flex items-center gap-1 ml-5 mt-0.5">
                                      <Building2 className="h-2.5 w-2.5 shrink-0" />
                                      <span>{lead.account_name || lead.company_name}</span>
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  {renderScoreBadge(lead.lead_score)}
                                  {!lead.is_converted && (
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); setConvertModalLead(lead); }} 
                                      className="text-blue-500 hover:text-blue-700 p-0.5 rounded transition-colors"
                                      title={_t("Convert to Account + Contact + Deal")}
                                    >
                                      <ArrowRightLeft className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); setAiInsightsLead(lead); }} 
                                    className="text-indigo-500 hover:text-indigo-700 p-0.5 rounded transition-colors"
                                    title={_t("AI Sales Intelligence & Win Probability")}
                                  >
                                    <Sparkles className="h-3.5 w-3.5" />
                                  </button>
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); setProposalLead(lead); }} 
                                    className="text-neutral-500 hover:text-neutral-800 p-0.5 rounded transition-colors"
                                    title={_t("Commercial Proposal & Quotes")}
                                  >
                                    <FileText className="h-3.5 w-3.5" />
                                  </button>
                                  {lead.status === 'Lost' && (
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); handleRecycleLead(lead.id); }} 
                                      className="text-amber-600 hover:text-amber-800 p-0.5 rounded transition-colors"
                                      title={_t("Recycle to Active Nurture Pool")}
                                    >
                                      <RotateCcw className="h-3 w-3" />
                                    </button>
                                  )}
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); handleOpenAuditDrawer(lead); }} 
                                    className="text-neutral-400 hover:text-neutral-700 p-0.5 rounded transition-colors"
                                    title={_t("View Timeline & Log Interaction")}
                                  >
                                    <History className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Lead Aging & Freshness Badge */}
                              <div className="mb-2">
                                {renderAgingBadge(lead)}
                              </div>

                              {/* Approval Status Badge */}
                              {lead.approval_status === 'Pending' && (
                                <div className="mb-1.5">
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300" title={_t("Manager approval is pending for this deal")}>
                                    <ShieldAlert className="h-3 w-3 text-amber-600" />
                                    <span>{_t("Approval Pending")}</span>
                                  </span>
                                </div>
                              )}
                              {lead.approval_status === 'Approved' && (
                                <div className="mb-1.5">
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300" title={_t("Deal commercial terms approved by manager")}>
                                    <ShieldCheck className="h-3 w-3 text-emerald-600" />
                                    <span>{_t("Approved")}</span>
                                  </span>
                                </div>
                              )}
                              {lead.approval_status === 'Rejected' && (
                                <div className="mb-1.5">
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-800 border border-rose-300" title={_t("Deal terms rejected by manager")}>
                                    <ShieldX className="h-3 w-3 text-rose-600" />
                                    <span>{_t("Approval Rejected")}</span>
                                  </span>
                                </div>
                              )}

                              {/* Deal Value */}
                              <div className="text-sm font-bold text-neutral-900 mb-1.5">
                                {currencySymbol}{parseFloat(lead.value || 0).toLocaleString()}
                              </div>

                              {/* Contact & Agent Row */}
                              <div className="text-[11px] text-neutral-500 flex items-center justify-between mb-2 pb-2 border-b border-neutral-100">
                                <span className="truncate max-w-[140px]" title={lead.email || lead.contact_number || 'No contact'}>
                                  {lead.email || lead.contact_number || 'No contact'}
                                </span>
                                <span className="font-medium text-neutral-700 truncate max-w-[90px]" title={lead.agent || 'Unassigned'}>
                                  {lead.agent || 'Unassigned'}
                                </span>
                              </div>

                              {/* Tags */}
                              {lead.tags && renderTags(lead.tags, lead)}

                              {/* Action Footer: Quick Links + Advance / Move Dropdown */}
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
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setAttachmentModalLead(lead);
                                    }}
                                    className="p-1 hover:bg-neutral-100 rounded text-neutral-500 hover:text-emerald-700 transition-colors cursor-pointer"
                                    title={_t("Files & Attachments")}
                                  >
                                    <Paperclip className="h-3 w-3" />
                                  </button>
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
                                  <Select
                                    value={lead.status === 'Won' ? 'Closed' : lead.status}
                                    onChange={(e) => handleInitiateStageChange(lead, e.target.value)}
                                    className="h-6 w-24 text-[10px] bg-neutral-50 cursor-pointer px-1 py-0 font-medium"
                                  >
                                    {getAllowedNextStages(lead.status).map((st) => {
                                      const isCurrent = st.key === ((lead.status === 'Won' || lead.status === 'Closed-Won') ? 'Closed' : (lead.status === 'Closed-Lost' ? 'Lost' : lead.status));
                                      return (
                                        <option key={st.key} value={st.key}>
                                          {isCurrent ? st.label : `➜ ${st.label}`}
                                        </option>
                                      );
                                    })}
                                  </Select>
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
          )}
        </div>

      {/* AUDIT HISTORY & NOTES MODAL DIALOG */}
      <Dialog 
        open={!!selectedAuditLead} 
        onClose={() => setSelectedAuditLead(null)} 
        maxWidth="2xl"
      >
        {selectedAuditLead && (
          <div className="space-y-4">
            <DialogHeader>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-neutral-100 text-neutral-800">
                  <History className="h-5 w-5" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-neutral-900">
                    {_t("Deal Audit Timeline & Activity Log")}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-neutral-500">
                    {selectedAuditLead.name} {selectedAuditLead.email ? `• ${selectedAuditLead.email}` : ''}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {/* Quick Deal Status Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-neutral-50 rounded-xl border border-neutral-200/70 text-xs">
              <div>
                <span className="text-neutral-400 text-[10.5px] uppercase font-semibold block mb-0.5">{_t("Current Stage")}</span>
                <span className="font-semibold text-neutral-900">{getStageLabel(selectedAuditLead.status)}</span>
              </div>
              <div>
                <span className="text-neutral-400 text-[10.5px] uppercase font-semibold block mb-0.5">{_t("Deal Value")}</span>
                <span className="font-bold text-neutral-900">{currencySymbol}{parseFloat(selectedAuditLead.value || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
              <div>
                <span className="text-neutral-400 text-[10.5px] uppercase font-semibold block mb-0.5">{_t("Assigned Agent")}</span>
                <span className="font-medium text-neutral-700">{selectedAuditLead.agent || 'Unassigned'}</span>
              </div>
              <div>
                <span className="text-neutral-400 text-[10.5px] uppercase font-semibold block mb-0.5">{_t("Lead Source")}</span>
                <span className="font-medium text-neutral-700">{selectedAuditLead.source || 'Website'}</span>
              </div>
            </div>

            {/* Unified Chronological Activity Timeline */}
            <div className="rounded-xl border border-neutral-200 overflow-hidden min-h-[380px] max-h-[500px] flex flex-col bg-white">
              <UnifiedLeadTimeline 
                lead={selectedAuditLead} 
                leadId={selectedAuditLead.id} 
                currencySymbol={currencySymbol} 
              />
            </div>

            {/* Optional Customer Notification Checkbox */}
            {transitionModal.lead?.email && (
              <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-200/80 flex items-center justify-between">
                <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-neutral-800">
                  <input
                    type="checkbox"
                    checked={transitionModal.sendEmailToClient || false}
                    onChange={(e) => setTransitionModal(prev => ({ ...prev, sendEmailToClient: e.target.checked }))}
                    className="rounded border-neutral-300 text-blue-600 focus:ring-0 h-4 w-4"
                  />
                  <div>
                    <span className="font-semibold block text-neutral-900">
                      {_t("Send status update email to client")}
                    </span>
                    <span className="text-[11px] text-neutral-500">
                      {_t("Recipient:")} {transitionModal.lead.email}
                    </span>
                  </div>
                </label>
                <Mail className="h-4 w-4 text-blue-500 shrink-0" />
              </div>
            )}

            <DialogFooter>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedAuditLead(null)}
                className="text-xs cursor-pointer"
              >
                {_t("Close")}
              </Button>
            </DialogFooter>
          </div>
        )}
      </Dialog>

      {/* STAGE TRANSITION & NOTE INTERCEPTION DIALOG */}
      <Dialog 
        open={transitionModal.isOpen} 
        onClose={() => setTransitionModal(prev => ({ ...prev, isOpen: false }))} 
        maxWidth="md"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>{_t("Update Deal Stage")}</span>
          </DialogTitle>
        </DialogHeader>

        {transitionModal.lead && (
          <form onSubmit={handleConfirmStageChange} className="space-y-4">
            {/* Stage Transition Visual Flow */}
            <div className="p-3.5 bg-neutral-50 rounded-xl border border-neutral-200/80 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-semibold text-neutral-400 block mb-0.5">{_t("Current Stage")}</span>
                <Badge variant="outline" className="font-semibold text-xs bg-white text-neutral-700">
                  {getStageLabel(transitionModal.currentStatus)}
                </Badge>
              </div>

              <div className="flex flex-col items-center">
                <ArrowRight className="h-4 w-4 text-neutral-400" />
                <span className="text-[9px] uppercase font-bold text-neutral-400 tracking-wider mt-0.5">{_t("Moving to")}</span>
              </div>

              <div className="text-right">
                <span className="text-[10px] uppercase font-semibold text-neutral-400 block mb-0.5">{_t("New Target Stage")}</span>
                <Badge 
                  variant="default" 
                  className={cn(
                    "font-bold text-xs text-white",
                    transitionModal.targetStatus === 'Closed' ? "bg-emerald-600" : transitionModal.targetStatus === 'Lost' ? "bg-rose-600" : "bg-neutral-900"
                  )}
                >
                  {getStageLabel(transitionModal.targetStatus)}
                </Badge>
              </div>
            </div>

            {/* User Attribution Banner */}
            <div className="flex items-center justify-between px-3 py-2 bg-neutral-50/80 rounded-lg border border-neutral-200/60 text-xs text-neutral-600">
              <div className="flex items-center gap-2">
                <User className="h-3.5 w-3.5 text-neutral-400" />
                <span>{_t("Action will be logged by:")} <strong className="text-neutral-900 font-semibold">{currentUserName}</strong></span>
              </div>
              <span className="text-[10px] text-neutral-400 font-mono">{_t("Today")}</span>
            </div>

            {/* Special Context: Closed-Won */}
            {transitionModal.targetStatus === 'Closed' && (
              <div className="space-y-1.5 p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-200">
                <div className="flex items-center gap-2 text-emerald-800 text-xs font-semibold">
                  <Award className="h-4 w-4 text-emerald-600" />
                  <span>{_t("Closing this deal as Won!")}</span>
                </div>
                <div className="mt-2 space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-emerald-900">
                    {_t("Final Won Value (")}{currencySymbol})
                  </label>
                  <Input
                    type="number"
                    value={transitionModal.wonAmount}
                    onChange={(e) => setTransitionModal({ ...transitionModal, wonAmount: parseFloat(e.target.value) || 0 })}
                    className="bg-white border-emerald-300 font-semibold"
                    required
                  />
                </div>
              </div>
            )}

            {/* Special Context: Closed-Lost */}
            {transitionModal.targetStatus === 'Lost' && (
              <div className="space-y-2 p-3.5 bg-rose-50/60 rounded-xl border border-rose-200">
                <div className="flex items-center gap-2 text-rose-800 text-xs font-semibold">
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                  <span>{_t("Reason for Loss *")}</span>
                </div>
                <Select
                  value={transitionModal.lostReason}
                  onChange={(e) => setTransitionModal({ ...transitionModal, lostReason: e.target.value })}
                  className="bg-white border-rose-300 text-xs font-medium"
                >
                  {lostReasonOptions.map(opt => <option key={opt}>{opt}</option>)}
                </Select>
                <Input
                  type="text"
                  placeholder={_t("Competitor name (if deal lost to competitor)...")}
                  value={transitionModal.competitor || ''}
                  onChange={(e) => setTransitionModal({ ...transitionModal, competitor: e.target.value })}
                  className="bg-white text-xs border-rose-300 mt-1.5"
                />
              </div>
            )}

            {/* Transition Note / Remarks (Mandatory or Recommended) */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-700 flex items-center justify-between">
                <span>{_t("Transition Note / Handover Remarks")}</span>
                <span className="text-[11px] text-neutral-400 font-normal">
                  {transitionModal.targetStatus === 'Lost' || transitionModal.targetStatus === 'Closed' ? _t("(Required)") : _t("(Recommended)")}
                </span>
              </label>
              <textarea
                rows={3}
                required={transitionModal.targetStatus === 'Lost' || transitionModal.targetStatus === 'Closed'}
                placeholder={`e.g. Spoke with client regarding requirements, scheduled demo for next Tuesday...`}
                value={transitionModal.notes}
                onChange={(e) => setTransitionModal({ ...transitionModal, notes: e.target.value })}
                className="flex w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-sm text-neutral-900 shadow-sm transition-colors placeholder:text-neutral-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-900 resize-y"
                autoFocus
              />
            </div>

            {/* Optional Customer Notification Checkbox */}
            {transitionModal.lead?.email && (
              <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-200/80 flex items-center justify-between">
                <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-neutral-800">
                  <input
                    type="checkbox"
                    checked={transitionModal.sendEmailToClient || false}
                    onChange={(e) => setTransitionModal(prev => ({ ...prev, sendEmailToClient: e.target.checked }))}
                    className="rounded border-neutral-300 text-blue-600 focus:ring-0 h-4 w-4"
                  />
                  <div>
                    <span className="font-semibold block text-neutral-900">
                      {_t("Send status update email to client")}
                    </span>
                    <span className="text-[11px] text-neutral-500">
                      {_t("Recipient:")} {transitionModal.lead.email}
                    </span>
                  </div>
                </label>
                <Mail className="h-4 w-4 text-blue-500 shrink-0" />
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setTransitionModal(prev => ({ ...prev, isOpen: false }))}
                disabled={transitionModal.submitting}
              >
                {_t("Cancel")}
              </Button>
              <Button
                type="submit"
                disabled={transitionModal.submitting}
                className={cn(
                  transitionModal.targetStatus === 'Closed' && "bg-emerald-600 hover:bg-emerald-700 text-white",
                  transitionModal.targetStatus === 'Lost' && "bg-rose-600 hover:bg-rose-700 text-white"
                )}
              >
                {transitionModal.submitting ? _t("Updating...") : `Confirm & Move to ${getStageLabel(transitionModal.targetStatus)}`}
              </Button>
            </DialogFooter>
          </form>
        )}
      </Dialog>

      {/* Lead Documents & File Attachments Modal */}
      <Dialog 
        open={!!attachmentModalLead} 
        onClose={() => setAttachmentModalLead(null)} 
        maxWidth="md"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-neutral-900">
            <Paperclip className="h-4 w-4 text-emerald-600" />
            <span>{_t("Files & Attachments:")} {attachmentModalLead?.name}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-neutral-500">
            {_t("Upload proposals, agreements, quotations, and briefs for this deal.")}
          </DialogDescription>
        </DialogHeader>

        {attachmentModalLead && (
          <div className="pt-2">
            <LeadAttachments 
              leadId={attachmentModalLead.id} 
              leadName={attachmentModalLead.name} 
            />
          </div>
        )}
      </Dialog>

      {/* AI Sales Intelligence & Win Probability Modal */}
      <AIInsightsModal
        isOpen={!!aiInsightsLead}
        onClose={() => setAiInsightsLead(null)}
        lead={aiInsightsLead}
        currencySymbol={currencySymbol}
      />

      {/* Quote & Commercial Proposal Builder Modal */}
      <ProposalBuilderModal
        isOpen={!!proposalLead}
        onClose={() => setProposalLead(null)}
        lead={proposalLead}
        currencySymbol={currencySymbol}
      />

      {/* Workspace Audit Log & Activity Trail Modal */}
      <AuditLogViewerModal
        isOpen={isAuditModalOpen}
        onClose={() => setIsAuditModalOpen(false)}
      />

      {/* Lead Bulk Import (CSV / Excel) Modal */}
      <LeadImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={fetchLeads}
        agentsList={uniqueAgents}
        currencySymbol={currencySymbol}
      />

      {/* Lead Conversion Wizard (Lead -> Account + Contact + Deal) */}
      <LeadConvertModal
        isOpen={!!convertModalLead}
        onClose={() => setConvertModalLead(null)}
        lead={convertModalLead}
        onConversionSuccess={() => {
          setConvertModalLead(null);
          fetchLeads();
        }}
        currencySymbol={currencySymbol}
      />
    </div>
  );
};

export default Pipeline;
