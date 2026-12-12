import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { 
  Search, Filter, Plus, X, Check, Edit2, Trash2, UserPlus, 
  MessageSquare, Clock, PlusCircle, Mail, Phone, Tag, 
  Upload, Download, CheckSquare, Square, Flame, Zap, Snowflake, ArrowRight,
  Sparkles, FileText, RotateCcw, GitMerge, Sliders, Paperclip,
  ArrowRightLeft, Building2, CheckCircle2, Globe, ShieldAlert, ShieldCheck, ShieldX,
  Bot
} from 'lucide-react';
import { useCRM } from '../context/CRMContext';
import LeadFormResolver from '../components/LeadFormResolver';
import LeadImportModal from '../components/LeadImportModal';
import AIInsightsModal from '../components/AIInsightsModal';
import ProposalBuilderModal from '../components/ProposalBuilderModal';
import BulkEmailModal from '../components/BulkEmailModal';
import LeadAttachments from '../components/LeadAttachments';
import LeadConvertModal from '../components/LeadConvertModal';
import UnifiedLeadTimeline from '../components/UnifiedLeadTimeline';
import AdvancedFilterBuilder, { DEFAULT_FILTER_STATE, matchesAdvancedFilters } from '../components/AdvancedFilterBuilder';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { filterCrmRepUsers } from '../../../utils/roles.js';
import { cn } from '../../../utils/cn';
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
  DialogFooter
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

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

const LeadsTable = () => {
  const { t: _t } = useI18n();
  const navigate = useNavigate();
  const { toast, confirm, currencySymbol, user: currentUser } = useCRM();

  const [leads, setLeads] = useState([]);
  const [agentsList, setAgentsList] = useState(['Unassigned', 'Emily Davis', 'Alex Lee', 'Sarah Connor']);
  const [advancedFilters, setAdvancedFilters] = useState(DEFAULT_FILTER_STATE);
  const [availableTags, setAvailableTags] = useState([]);

  useEffect(() => {
    crmFetch(`${apiBaseUrl}/tags`)
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.data)) {
          setAvailableTags(data.data);
        }
      })
      .catch(err => console.error('Error fetching tags:', err));
  }, []);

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
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 text-neutral-500 border border-neutral-200" title={_t("Deal settled or closed")}>
          <CheckCircle2 className="h-3 w-3 text-neutral-400" />
          <span>{_t("Completed")}</span>
        </span>
      );
    }

    const days = lead.days_since_last_activity !== undefined && lead.days_since_last_activity !== null
      ? parseInt(lead.days_since_last_activity, 10)
      : getLeadAgeDays(lead.last_activity_at || lead.updated_at || lead.created_at);

    if (days < 3) {
      return (
        <div className="flex flex-col gap-0.5" title={`Active touch: ${days === 0 ? 'today' : `${days}d ago`}`}>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 w-fit">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
            <span>{days === 0 ? _t("Today") : `${days}d ago`}</span>
          </span>
          <span className="text-[10px] text-emerald-600 font-medium pl-1">{_t("<3d (Active)")}</span>
        </div>
      );
    } else if (days <= 7) {
      return (
        <div className="flex flex-col gap-0.5" title={`Needs Follow-up: untouched for ${days} days`}>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 w-fit">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
            <span>{days}{_t("d inactive")}</span>
          </span>
          <span className="text-[10px] text-amber-600 font-medium pl-1">{_t("3-7d (Follow-up)")}</span>
        </div>
      );
    } else {
      return (
        <div className="flex flex-col gap-0.5" title={`Stale Alert: ${days} days without any touchpoint!`}>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 w-fit">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-600 shrink-0 animate-ping" />
            <span>{days}{_t("d inactive")}</span>
          </span>
          <span className="text-[10px] text-rose-600 font-bold pl-1">{_t(">7d (Stale Alert)")}</span>
        </div>
      );
    }
  };

  // Bulk Selection & Operations State
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [bulkAgent, setBulkAgent] = useState('');
  const [bulkStatus, setBulkStatus] = useState('Contacted');
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);

  // Modals visibility
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isBulkEmailModalOpen, setIsBulkEmailModalOpen] = useState(false);
  const [isDelegateModalOpen, setIsDelegateModalOpen] = useState(false);
  const [aiInsightsLead, setAiInsightsLead] = useState(null);
  const [proposalLead, setProposalLead] = useState(null);
  const [editingLeadId, setEditingLeadId] = useState(null);
  const [convertModalLead, setConvertModalLead] = useState(null);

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
  
  // Lead Form State (Create or Edit)
  const [savingLead, setSavingLead] = useState(false);

  // Delegation Form State
  const [selectedLead, setSelectedLead] = useState(null);
  const [delegationAgent, setDelegationAgent] = useState('Unassigned');
  const [delegationStatus, setDelegationStatus] = useState('Pending');

  // Interaction drawer state
  const [selectedLogLead, setSelectedLogLead] = useState(null);
  const [drawerTab, setDrawerTab] = useState('timeline'); // 'timeline' or 'files'
  const [activities, setActivities] = useState([]);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [logModalLead, setLogModalLead] = useState(null);
  const [logForm, setLogForm] = useState({
    type: 'Note',
    details: ''
  });
  const [savingLog, setSavingLog] = useState(false);
  const [sendLogEmail, setSendLogEmail] = useState(false);

  // Fetch leads from backend API
  const fetchLeads = () => {
    crmFetch(`${apiBaseUrl}/leads`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setLeads(data.data);
        }
      })
      .catch((err) => {
        console.warn('API error fetching leads, falling back to mock state:', err);
      });
  };

  // Fetch agents list dynamically from active CRM-enabled users
  const fetchAgents = () => {
    crmFetch(`${apiBaseUrl}/users`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          const names = filterCrmRepUsers(data.data).map(u => `${u.first_name || ''} ${u.last_name || ''}`.trim()).filter(Boolean);
          setAgentsList(['Unassigned', ...new Set(names)]);
        }
      })
      .catch(err => {
        console.warn('Failed to load agents list:', err);
      });
  };

  useEffect(() => {
    fetchLeads();
    fetchAgents();
  }, []);

  const openCreateModal = () => {
    setEditingLeadId(null);
    setIsCreateModalOpen(true);
  };

  const openEditModal = (lead) => {
    setEditingLeadId(lead.id);
    setIsCreateModalOpen(true);
  };

  const openDelegateModal = (lead) => {
    setSelectedLead(lead);
    setDelegationAgent(lead.agent || 'Unassigned');
    setDelegationStatus(lead.delegation_status || 'Pending');
    setIsDelegateModalOpen(true);
  };

  const openLeadLog = (lead, defaultTab = 'timeline') => {
    if (selectedLogLead && selectedLogLead.id === lead.id && drawerTab === defaultTab) {
      setSelectedLogLead(null);
      return;
    }
    setSelectedLogLead(lead);
    setDrawerTab(defaultTab);
    fetchActivities(lead.id);
  };

  const fetchActivities = (leadId) => {
    crmFetch(`${apiBaseUrl}/lead-activities?lead_id=${leadId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setActivities(data.data);
        } else {
          setActivities([]);
        }
      })
      .catch(() => setActivities([]));
  };

  const openLogModal = (lead) => {
    setLogModalLead(lead);
    setLogForm({ type: 'Note', details: '' });
    setSendLogEmail(false);
    setIsLogModalOpen(true);
  };

  const handleLogModalSubmit = (e) => {
    e.preventDefault();
    if (!logForm.details.trim()) {
      toast.warning(_t("Please enter activity details."));
      return;
    }

    setSavingLog(true);
    crmFetch(`${apiBaseUrl}/lead-activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lead_id: logModalLead.id,
        activity_type: logForm.type,
        details: logForm.details.trim()
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Activity logged successfully."));
          
          // Optionally send email notification to customer
          if (sendLogEmail && logModalLead?.email) {
            crmFetch(`${apiBaseUrl}/send-lead-email`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                lead_id: logModalLead.id,
                template_key: 'lead_activity_update',
                activity_type: logForm.type,
                details: logForm.details.trim(),
                agent_name: activeAgent,
                currency_symbol: currencySymbol
              })
            })
              .then(r => r.json())
              .then(emailRes => {
                if (emailRes.success) {
                  toast.success(`Update email delivered to ${logModalLead.email}!`);
                }
              })
              .catch(() => {});
          }

          setIsLogModalOpen(false);
          if (selectedLogLead && selectedLogLead.id === logModalLead.id) {
            fetchActivities(logModalLead.id);
          }
        } else {
          toast.error(data.error || 'Failed to log activity.');
        }
      })
      .catch(() => toast.error(_t("Network error logging activity.")))
      .finally(() => setSavingLog(false));
  };

  const handleLeadSubmitDirect = (formData) => {
    setSavingLead(true);
    const method = editingLeadId !== null ? 'PUT' : 'POST';
    const payload = editingLeadId !== null ? { ...formData, id: editingLeadId } : formData;

    crmFetch(`${apiBaseUrl}/leads`, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(editingLeadId !== null ? 'Lead updated successfully!' : 'Lead created successfully!');
          setIsCreateModalOpen(false);
          fetchLeads();
        } else {
          toast.error(data.error || 'Failed to save lead.');
        }
      })
      .catch((err) => {
        console.error('Error saving lead:', err);
        toast.error(_t("Network error while saving lead."));
      })
      .finally(() => setSavingLead(false));
  };

  const handleDelegateSubmit = (e) => {
    e.preventDefault();
    if (!selectedLead) return;

    crmFetch(`${apiBaseUrl}/leads`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: selectedLead.id,
        agent: delegationAgent,
        delegation_status: delegationStatus
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(`Lead successfully delegated to ${delegationAgent}!`);
          setIsDelegateModalOpen(false);
          fetchLeads();
        } else {
          toast.error(data.error || 'Failed to delegate lead.');
        }
      })
      .catch(() => toast.error(_t("Network error during delegation.")));
  };

  const handleDeleteLead = async (leadId, leadName) => {
    const confirmed = await confirm(`Are you sure you want to delete lead "${leadName}"?`, 'Delete Lead');
    if (!confirmed) return;

    crmFetch(`${apiBaseUrl}/leads?id=${leadId}`, {
      method: 'DELETE'
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Lead deleted successfully."));
          fetchLeads();
          if (selectedLogLead && selectedLogLead.id === leadId) {
            setSelectedLogLead(null);
          }
        } else {
          toast.error(data.error || 'Failed to delete lead.');
        }
      })
      .catch(() => toast.error(_t("Network error deleting lead.")));
  };

  // Bulk Operations Handlers
  const toggleSelectLead = (id) => {
    setSelectedLeadIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = (visibleLeads) => {
    const visibleIds = visibleLeads.map(l => l.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every(id => selectedLeadIds.includes(id));
    if (allSelected) {
      setSelectedLeadIds(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      setSelectedLeadIds(prev => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleBulkAssign = async () => {
    if (!bulkAgent || selectedLeadIds.length === 0) {
      toast.warning(_t("Please select an agent for assignment."));
      return;
    }
    const ok = await confirm(`Are you sure you want to assign ${selectedLeadIds.length} selected leads to ${bulkAgent}?`, 'Confirm Bulk Assignment');
    if (!ok) return;

    setIsBulkProcessing(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/leads?action=bulk_assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lead_ids: selectedLeadIds, agent: bulkAgent })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Assigned ${data.affected || selectedLeadIds.length} leads to ${bulkAgent}!`);
        setSelectedLeadIds([]);
        fetchLeads();
      } else {
        toast.error(data.error || 'Bulk assignment failed.');
      }
    } catch {
      toast.error(_t("Network error during bulk assign."));
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleBulkStatus = async () => {
    if (!bulkStatus || selectedLeadIds.length === 0) return;
    const ok = await confirm(`Are you sure you want to update ${selectedLeadIds.length} selected leads to stage "${bulkStatus}"?`, 'Confirm Bulk Status Change');
    if (!ok) return;

    setIsBulkProcessing(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/leads?action=bulk_status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lead_ids: selectedLeadIds, status: bulkStatus })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Updated status of ${data.affected || selectedLeadIds.length} leads to ${bulkStatus}!`);
        setSelectedLeadIds([]);
        fetchLeads();
      } else {
        toast.error(data.error || 'Bulk status change failed.');
      }
    } catch {
      toast.error(_t("Network error during bulk status update."));
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedLeadIds.length === 0) return;
    const ok = await confirm(`Are you sure you want to delete ${selectedLeadIds.length} selected leads?`, 'Bulk Delete Leads');
    if (!ok) return;

    setIsBulkProcessing(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/leads?action=bulk_delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lead_ids: selectedLeadIds })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Deleted ${data.affected || selectedLeadIds.length} leads.`);
        setSelectedLeadIds([]);
        fetchLeads();
      } else {
        toast.error(data.error || 'Bulk deletion failed.');
      }
    } catch {
      toast.error(_t("Network error during bulk delete."));
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleBulkExport = () => {
    const selectedLeads = leads.filter(l => selectedLeadIds.includes(l.id));
    if (selectedLeads.length === 0) return;

    const headers = ['ID', 'Name', 'Email', 'Contact Number', 'Source', 'Status', 'Deal Value', 'Agent', 'Score', 'Tags', 'Remarks', 'Created At'];
    const rows = selectedLeads.map(l => [
      l.id,
      `"${(l.name || '').replace(/"/g, '""')}"`,
      `"${(l.email || '').replace(/"/g, '""')}"`,
      `"${(l.contact_number || '').replace(/"/g, '""')}"`,
      `"${(l.source || '').replace(/"/g, '""')}"`,
      l.status,
      l.value,
      `"${(l.agent || '').replace(/"/g, '""')}"`,
      l.lead_score || 50,
      `"${(l.tags || '').replace(/"/g, '""')}"`,
      `"${(l.remarks || '').replace(/"/g, '""')}"`,
      l.created_at
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `leads_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported ${selectedLeads.length} leads to CSV.`);
  };

  const renderScoreBadge = (score, showBar = true) => {
    const s = parseInt(score !== undefined && score !== null ? score : 50);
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
      <div className="flex flex-col gap-1 min-w-[75px]">
        <div className="flex items-center gap-1">
          <span className={cn("inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border", tierColor)} title={`Score: ${s}/100 (${label})`}>
            <Icon className="h-2.5 w-2.5 shrink-0" />
            <span>{s} {label}</span>
          </span>
        </div>
        {showBar && (
          <div className="w-16 h-1 rounded-full bg-neutral-200 overflow-hidden" title={`Score: ${s}/100`}>
            <div className={cn("h-full transition-all duration-300", barColor)} style={{ width: `${s}%` }} />
          </div>
        )}
      </div>
    );
  };

  const renderStatusBadge = (status) => {
    switch (status) {
      case 'New':
        return <Badge variant="secondary" className="bg-sky-50 text-sky-700 border border-sky-200/80 font-medium whitespace-nowrap">{_t("New")}</Badge>;
      case 'Contacted':
        return <Badge variant="secondary" className="bg-amber-50 text-amber-700 border border-amber-200/80 font-medium whitespace-nowrap">{_t("Contacted")}</Badge>;
      case 'Qualified':
        return <Badge variant="secondary" className="bg-emerald-50 text-emerald-700 border border-emerald-200/80 font-medium whitespace-nowrap">{_t("Qualified")}</Badge>;
      case 'Closed':
      case 'Won':
        return (
          <Badge variant="secondary" className="bg-emerald-100/70 text-emerald-800 border border-emerald-300/80 font-medium inline-flex items-center gap-1 whitespace-nowrap">
            <Check className="h-3 w-3" /> {_t("Converted")}
          </Badge>
        );
      case 'Lost':
        return <Badge variant="destructive" className="bg-red-50 text-red-700 border border-red-200/80 font-medium whitespace-nowrap">{_t("Lost")}</Badge>;
      default:
        return <Badge variant="outline" className="whitespace-nowrap">{status}</Badge>;
    }
  };

  const renderDelegationBadge = (status) => {
    switch (status) {
      case 'Accepted':
        return <Badge variant="secondary" className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium whitespace-nowrap">{_t("Accepted")}</Badge>;
      case 'Pending':
        return <Badge variant="secondary" className="bg-amber-50 text-amber-700 border border-amber-200 font-medium whitespace-nowrap">{_t("Pending")}</Badge>;
      case 'Rejected':
        return <Badge variant="destructive" className="bg-red-50 text-red-700 border border-red-200 font-medium whitespace-nowrap">{_t("Rejected")}</Badge>;
      case 'None':
      default:
        return <span className="text-xs text-neutral-400 italic whitespace-nowrap">{_t("None")}</span>;
    }
  };

  const staleDealsCount = leads.filter(isLeadStale).length;
  const hotLeadsCount = leads.filter(l => (parseInt(l.lead_score ?? 50) >= 70)).length;

  const filteredLeads = useMemo(() => {
    return leads.filter(lead => matchesAdvancedFilters(lead, advancedFilters));
  }, [leads, advancedFilters]);

  return (
    <div className="space-y-6">
      {/* Page Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900">{_t("Leads Management")}</h1>
            <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-neutral-100 text-neutral-700 border border-neutral-200">
              {filteredLeads.length} {_t("of")} {leads.length}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">{_t("Multi-criteria search, saved filter views, and pipeline operations")}</p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {/* Workflows Button */}
          <Button
            variant="outline"
            onClick={() => navigate('/feature/leads/workflows')}
            className="gap-1.5 h-9 text-xs bg-white hover:bg-neutral-50 shadow-2xs whitespace-nowrap text-amber-700 border-amber-200 hover:border-amber-300"
            title={_t("Automated Workflow Engine & Assignment Rules")}
          >
            <Zap className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
            <span>{_t("Workflows")}</span>
          </Button>

          {/* Auto-Delegation Button */}
          <Button
            variant="outline"
            onClick={() => navigate('/feature/leads/auto-delegation')}
            className="gap-1.5 h-9 text-xs bg-white hover:bg-neutral-50 shadow-2xs whitespace-nowrap text-blue-700 border-blue-200 hover:border-blue-300"
            title={_t("Configure Algorithm & Auto-Delegation Rules")}
          >
            <Bot className="h-3.5 w-3.5 text-blue-600" />
            <span>{_t("Auto-Delegation")}</span>
          </Button>

          {/* Deduplicate Button */}
          <Button
            variant="outline"
            onClick={() => navigate('/feature/leads/deduplicate')}
            className="gap-1.5 h-9 text-xs bg-white hover:bg-neutral-50 shadow-2xs whitespace-nowrap text-purple-700 border-purple-200 hover:border-purple-300"
            title={_t("Scan & Merge Duplicate Leads")}
          >
            <GitMerge className="h-3.5 w-3.5 text-purple-500" />
            <span>{_t("Deduplicate")}</span>
          </Button>

          {/* Custom Fields Button */}
          <Button
            variant="outline"
            onClick={() => navigate('/feature/leads/custom-fields')}
            className="gap-1.5 h-9 text-xs bg-white hover:bg-neutral-50 shadow-2xs whitespace-nowrap text-blue-700 border-blue-200 hover:border-blue-300"
            title={_t("Manage Tenant Custom Fields & Schema")}
          >
            <Sliders className="h-3.5 w-3.5 text-blue-500" />
            <span>{_t("Custom Fields")}</span>
          </Button>

          {/* Tags & Labels Button */}
          <Button
            variant="outline"
            onClick={() => navigate('/feature/leads/tags')}
            className="gap-1.5 h-9 text-xs bg-white hover:bg-neutral-50 shadow-2xs whitespace-nowrap text-indigo-700 border-indigo-200 hover:border-indigo-300"
            title={_t("Manage Lead Tags & Labels Directory")}
          >
            <Tag className="h-3.5 w-3.5 text-indigo-500" />
            <span>{_t("Tags")}</span>
          </Button>

          {/* Import CSV / Excel Button */}
          <Button 
            variant="outline" 
            onClick={() => setIsImportModalOpen(true)}
            className="gap-1.5 h-9 text-xs bg-white hover:bg-neutral-50 shadow-2xs whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{_t("Import")}</span>
          </Button>

          {/* Add Lead Button */}
          <Button onClick={openCreateModal} className="gap-1.5 h-9 shadow-xs whitespace-nowrap text-xs bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">
            <Plus className="h-4 w-4" />
            <span>{_t("Add Lead")}</span>
          </Button>
        </div>
      </div>

      {/* Advanced Filter Builder & Saved Presets Toolbar */}
      <Card className="p-4 bg-white border border-neutral-200/80 shadow-xs rounded-xl">
        <AdvancedFilterBuilder
          filters={advancedFilters}
          onChange={setAdvancedFilters}
          onReset={() => setAdvancedFilters(DEFAULT_FILTER_STATE)}
          availableTags={availableTags}
          availableAgents={agentsList}
          currencySymbol={currencySymbol}
        />
      </Card>

      {/* Bulk Operations Action Bar */}
      {selectedLeadIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-neutral-900 text-white rounded-xl shadow-lg border border-neutral-800 animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 text-xs font-bold rounded-md bg-white/20 text-white">
              {selectedLeadIds.length} {selectedLeadIds.length === 1 ? _t("lead") : _t("leads")} {_t("selected")}
            </span>
            <button
              onClick={() => setSelectedLeadIds([])}
              className="text-xs text-neutral-400 hover:text-white underline cursor-pointer"
            >
              {_t("Clear selection")}
            </button>
          </div>

          <div className="flex items-center flex-wrap gap-2 text-xs">
            {/* Quick Bulk Reassign */}
            <div className="flex items-center gap-1.5 bg-neutral-800/80 px-2 py-1 rounded-lg border border-neutral-700">
              <span className="text-neutral-400">{_t("Assign:")}</span>
              <select
                value={bulkAgent}
                onChange={(e) => setBulkAgent(e.target.value)}
                className="bg-neutral-900 text-white border-0 text-xs rounded px-1.5 py-0.5 focus:ring-1 focus:ring-white"
              >
                <option value="">{_t("Select agent...")}</option>
                {agentsList.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
              <Button
                size="sm"
                variant="outline"
                onClick={handleBulkAssign}
                disabled={!bulkAgent || isBulkProcessing}
                className="h-6 px-2 text-[11px] bg-white text-neutral-900 hover:bg-neutral-100 border-0"
              >
                {_t("Apply")}
              </Button>
            </div>

            {/* Quick Bulk Stage Update */}
            <div className="flex items-center gap-1.5 bg-neutral-800/80 px-2 py-1 rounded-lg border border-neutral-700">
              <span className="text-neutral-400">{_t("Status:")}</span>
              <select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value)}
                className="bg-neutral-900 text-white border-0 text-xs rounded px-1.5 py-0.5 focus:ring-1 focus:ring-white"
              >
                <option value="New">{_t("New")}</option>
                <option value="Contacted">{_t("Contacted")}</option>
                <option value="Qualified">{_t("Qualified")}</option>
                <option value="Closed">{_t("Closed")}</option>
                <option value="Lost">{_t("Lost")}</option>
              </select>
              <Button
                size="sm"
                variant="outline"
                onClick={handleBulkStatus}
                disabled={isBulkProcessing}
                className="h-6 px-2 text-[11px] bg-white text-neutral-900 hover:bg-neutral-100 border-0"
              >
                {_t("Update")}
              </Button>
            </div>

            {/* Export Selected */}
            <Button
              size="sm"
              variant="outline"
              onClick={handleBulkExport}
              className="h-8 gap-1.5 text-xs bg-neutral-800 text-white border-neutral-700 hover:bg-neutral-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{_t("Export")}</span>
            </Button>

            {/* Mass Email Selected */}
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsBulkEmailModalOpen(true)}
              className="h-8 gap-1.5 text-xs bg-neutral-800 text-white border-neutral-700 hover:bg-neutral-700 cursor-pointer"
              title={_t("Compose and send mass email to selected leads")}
            >
              <Mail className="h-3.5 w-3.5 text-sky-400" />
              <span>{_t("Send Email")}</span>
            </Button>

            {/* Delete Selected */}
            <Button
              size="sm"
              variant="destructive"
              onClick={handleBulkDelete}
              disabled={isBulkProcessing}
              className="h-8 gap-1.5 text-xs bg-rose-600 hover:bg-rose-700 text-white border-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{_t("Delete")}</span>
            </Button>
          </div>
        </div>
      )}

      {/* Main Layout Container */}
      <div className="w-full">
        {/* Main Table Card */}
        <Card className="w-full overflow-hidden border border-neutral-200/80 shadow-xs bg-white rounded-xl">
          <Table className="whitespace-nowrap">
            <TableHeader>
              <TableRow className="whitespace-nowrap">
                <TableHead className="w-10 text-center whitespace-nowrap p-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-0 cursor-pointer"
                    checked={filteredLeads.length > 0 && filteredLeads.every(l => selectedLeadIds.includes(l.id))}
                    onChange={() => toggleSelectAll(filteredLeads)}
                    title={_t("Select / Deselect all visible leads")}
                  />
                </TableHead>
                <TableHead className="w-10 text-center whitespace-nowrap">#</TableHead>
                <TableHead className="whitespace-nowrap w-[200px]">{_t("Lead Name & Tags")}</TableHead>
                <TableHead className="whitespace-nowrap w-[110px]">{_t("Score")}</TableHead>
                <TableHead className="whitespace-nowrap">{_t("Contact Info")}</TableHead>
                <TableHead className="whitespace-nowrap">{_t("Status")}</TableHead>
                <TableHead className="whitespace-nowrap w-[130px]">{_t("Aging & Activity")}</TableHead>
                <TableHead className="whitespace-nowrap">{_t("Source")}</TableHead>
                <TableHead className="whitespace-nowrap">{_t("Territory")}</TableHead>
                <TableHead className="whitespace-nowrap">{_t("Deal Value")}</TableHead>
                <TableHead className="whitespace-nowrap">{_t("Assigned Agent")}</TableHead>
                <TableHead className="whitespace-nowrap">{_t("Delegation")}</TableHead>
                <TableHead className="whitespace-nowrap">{_t("Remarks")}</TableHead>
                <TableHead className="text-right whitespace-nowrap w-[150px]">{_t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLeads.length > 0 ? (
                filteredLeads.map((lead, idx) => (
                  <TableRow 
                    key={lead.id || idx} 
                    className={cn(
                      "whitespace-nowrap transition-colors",
                      selectedLeadIds.includes(lead.id) && "bg-neutral-50/70",
                      selectedLogLead?.id === lead.id && "bg-neutral-100/80 font-medium"
                    )}
                  >
                    {/* Row Checkbox */}
                    <TableCell className="whitespace-nowrap text-center p-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-0 cursor-pointer"
                        checked={selectedLeadIds.includes(lead.id)}
                        onChange={() => toggleSelectLead(lead.id)}
                      />
                    </TableCell>

                    {/* # Serial Number */}
                    <TableCell className="whitespace-nowrap font-mono text-xs text-neutral-400 text-center w-10">
                      {idx + 1}
                    </TableCell>

                    {/* Lead Name & Tags */}
                    <TableCell className="whitespace-nowrap">
                      <div>
                        <div className="flex items-center gap-2 whitespace-nowrap">
                          <span className="font-semibold text-neutral-900 text-sm">
                            {lead.name}
                          </span>
                          {(lead.account_name || lead.company_name) && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200" title={`Account: ${lead.account_name || lead.company_name}`}>
                              <Building2 className="h-2.5 w-2.5 text-blue-600" />
                              <span>{lead.account_name || lead.company_name}</span>
                            </span>
                          )}
                          {lead.is_converted ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200" title={_t("Converted to Account & Contact")}>
                              <CheckCircle2 className="h-2.5 w-2.5 text-emerald-600" />
                              <span>{_t("Converted")}</span>
                            </span>
                          ) : null}
                          {lead.approval_status === 'Pending' && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300" title={_t("Manager approval is pending for this deal")}>
                              <ShieldAlert className="h-2.5 w-2.5 text-amber-600" />
                              <span>{_t("Approval Pending")}</span>
                            </span>
                          )}
                          {lead.approval_status === 'Approved' && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300" title={_t("Deal commercial terms approved by manager")}>
                              <ShieldCheck className="h-2.5 w-2.5 text-emerald-600" />
                              <span>{_t("Approved")}</span>
                            </span>
                          )}
                          {lead.approval_status === 'Rejected' && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-800 border border-rose-300" title={_t("Deal terms rejected by manager")}>
                              <ShieldX className="h-2.5 w-2.5 text-rose-600" />
                              <span>{_t("Approval Rejected")}</span>
                            </span>
                          )}
                          {isLeadStale(lead) && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200" title={`Stale deal: ${getLeadAgeDays(lead.created_at)} days old`}>
                              <Clock className="h-2.5 w-2.5 text-amber-600" />
                              <span>{_t("Stale (")}{getLeadAgeDays(lead.created_at)}d)</span>
                            </span>
                          )}
                        </div>
                        {lead.tags && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {lead.tags.split(',').map(t => t.trim()).filter(Boolean).map(tag => {
                              const found = availableTags.find(at => at.name.toLowerCase() === tag.toLowerCase()) || 
                                (lead.tags_list && lead.tags_list.find(tl => tl.name.toLowerCase() === tag.toLowerCase()));
                              const color = found?.color || '#3b82f6';
                              const bg = found?.bg_color || '#eff6ff';
                              return (
                                <button
                                  type="button"
                                  key={tag}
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
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full border transition-transform hover:scale-105 cursor-pointer shadow-2xs"
                                  style={{
                                    color: color,
                                    backgroundColor: bg,
                                    borderColor: `${color}40`
                                  }}
                                  title={`Click to filter leads by "${tag}"`}
                                >
                                  <Tag className="h-2.5 w-2.5" />
                                  <span>{tag}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </TableCell>

                    {/* Lead Score */}
                    <TableCell className="whitespace-nowrap">
                      {renderScoreBadge(lead.lead_score)}
                    </TableCell>

                    {/* Contact Info */}
                    <TableCell className="whitespace-nowrap">
                      <div className="flex flex-col gap-0.5 whitespace-nowrap text-xs">
                        {lead.email ? (
                          <div className="flex items-center gap-1.5 text-neutral-700 whitespace-nowrap">
                            <Mail className="h-3 w-3 text-neutral-400 flex-shrink-0" />
                            <span title={lead.email}>{lead.email}</span>
                          </div>
                        ) : null}
                        {lead.contact_number ? (
                          <div className="flex items-center gap-1.5 text-neutral-500 whitespace-nowrap">
                            <Phone className="h-3 w-3 text-neutral-400 flex-shrink-0" />
                            <span>{lead.contact_number}</span>
                          </div>
                        ) : null}
                        {!lead.email && !lead.contact_number && (
                          <span className="text-neutral-400 italic text-[11px] whitespace-nowrap">{_t("No contact details")}</span>
                        )}
                      </div>
                    </TableCell>

                    {/* Status Badge */}
                    <TableCell className="whitespace-nowrap">
                      {renderStatusBadge(lead.status)}
                    </TableCell>

                    {/* Aging & Activity Column */}
                    <TableCell className="whitespace-nowrap">
                      {renderAgingBadge(lead)}
                    </TableCell>

                    {/* Source */}
                    <TableCell className="whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-neutral-100 text-neutral-700 border border-neutral-200/60 whitespace-nowrap">
                        {lead.source || 'Direct'}
                      </span>
                    </TableCell>

                    {/* Territory */}
                    <TableCell className="whitespace-nowrap">
                      {lead.territory ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200/80 whitespace-nowrap" title={`Territory / Region: ${lead.territory}`}>
                          <Globe className="h-3 w-3 text-purple-600" />
                          <span>{lead.territory}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-neutral-400 italic whitespace-nowrap">{_t("Unassigned")}</span>
                      )}
                    </TableCell>

                    {/* Deal Value */}
                    <TableCell className="whitespace-nowrap font-semibold text-neutral-900 text-sm">
                      {currencySymbol}{parseFloat(lead.value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </TableCell>

                    {/* Assigned Agent */}
                    <TableCell className="whitespace-nowrap">
                      <span className={cn(
                        "text-xs font-medium whitespace-nowrap",
                        lead.agent === 'Unassigned' ? "text-neutral-400 italic" : "text-neutral-800"
                      )}>
                        {lead.agent || 'Unassigned'}
                      </span>
                    </TableCell>

                    {/* Delegation Status */}
                    <TableCell className="whitespace-nowrap">
                      {renderDelegationBadge(lead.delegation_status)}
                    </TableCell>

                    {/* Remarks */}
                    <TableCell className="whitespace-nowrap">
                      <div 
                        className="max-w-[160px] truncate text-xs text-neutral-500 whitespace-nowrap" 
                        title={formatRemarks(lead.remarks)}
                      >
                        {formatRemarks(lead.remarks) || <span className="italic text-neutral-400">{_t("None")}</span>}
                      </div>
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                        {/* AI Insights & Win Probability */}
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => setAiInsightsLead(lead)}
                          title={_t("AI Sales Intelligence & Win Probability")}
                          className="h-8 w-8 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 cursor-pointer"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                        </Button>

                        {/* Proposal & Quote Builder */}
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => setProposalLead(lead)}
                          title={_t("Generate Commercial Proposal / Quote")}
                          className="h-8 w-8 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5" />
                        </Button>

                        {/* Convert Lead to Account + Contact + Opportunity */}
                        {!lead.is_converted && (
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => setConvertModalLead(lead)}
                            title={_t("Convert Lead to Account, Contact & Opportunity")}
                            className="h-8 w-8 text-blue-600 hover:text-blue-800 hover:bg-blue-50 cursor-pointer"
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                          </Button>
                        )}

                        {/* Recycle Lost Lead */}
                        {lead.status === 'Lost' && (
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => handleRecycleLead(lead.id)}
                            title={_t("Recycle to Active Nurture Pool")}
                            className="h-8 w-8 text-amber-600 hover:text-amber-800 hover:bg-amber-50 cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        )}

                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => openLeadLog(lead, 'timeline')}
                          title={_t("View Interaction Log")}
                          className={cn(
                            "h-8 w-8 text-neutral-500 hover:text-cyan-700 hover:bg-cyan-50 cursor-pointer",
                            selectedLogLead?.id === lead.id && drawerTab === 'timeline' && "bg-cyan-50 text-cyan-700 border border-cyan-200/60"
                          )}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => openLeadLog(lead, 'files')}
                          title={_t("Lead Documents & Attachments")}
                          className={cn(
                            "h-8 w-8 text-neutral-500 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer",
                            selectedLogLead?.id === lead.id && drawerTab === 'files' && "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                          )}
                        >
                          <Paperclip className="h-3.5 w-3.5" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => openLogModal(lead)}
                          title={_t("Quick Log Action / Remark")}
                          className="h-8 w-8 text-neutral-500 hover:text-amber-700 hover:bg-amber-50 cursor-pointer"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => openDelegateModal(lead)}
                          title={_t("Delegate Lead")}
                          className="h-8 w-8 text-neutral-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => openEditModal(lead)}
                          title={_t("Edit Lead")}
                          className="h-8 w-8 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => handleDeleteLead(lead.id, lead.name)}
                          title={_t("Delete Lead")}
                          className="h-8 w-8 text-neutral-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={10} className="h-36 text-center text-neutral-500 text-sm whitespace-nowrap">
                    {_t("No leads found matching the filter criteria.")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      </div>

      {/* LEAD INTERACTION & ATTACHMENTS MODAL */}
      {selectedLogLead && (
        <Dialog 
          open={!!selectedLogLead} 
          onClose={() => setSelectedLogLead(null)} 
          maxWidth="5xl"
          className="p-0 overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-6 border-b border-neutral-200 bg-neutral-50/70">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-bold text-neutral-900 tracking-tight">
                    {selectedLogLead.name}
                  </h2>
                  <div className="flex items-center gap-2">
                    {renderStatusBadge(selectedLogLead.status)}
                    {selectedLogLead.territory && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                        {selectedLogLead.territory}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-600 mt-1.5">
                  {selectedLogLead.email && (
                    <span className="flex items-center gap-1 text-neutral-500">
                      <Mail className="h-3.5 w-3.5" />
                      <span>{selectedLogLead.email}</span>
                    </span>
                  )}
                  {selectedLogLead.contact_number && (
                    <span className="flex items-center gap-1 text-neutral-500">
                      <Phone className="h-3.5 w-3.5" />
                      <span>{selectedLogLead.contact_number}</span>
                    </span>
                  )}
                  {selectedLogLead.agent && (
                    <span className="text-neutral-700 font-medium">
                      {_t("Rep:")} <strong className="text-neutral-900">{selectedLogLead.agent}</strong>
                    </span>
                  )}
                  <span className="font-bold text-neutral-900 bg-white px-2 py-0.5 rounded border border-neutral-200 shadow-2xs">
                    {_t("Deal:")} {currencySymbol}{parseFloat(selectedLogLead.value || 0).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Conversion / Customer Badge */}
              <div className="flex items-center gap-2">
                {selectedLogLead.is_converted ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 shadow-2xs">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{_t("Converted Customer")}</span>
                  </span>
                ) : (
                  <Button
                    onClick={() => {
                      const l = selectedLogLead;
                      setSelectedLogLead(null);
                      setConvertModalLead(l);
                    }}
                    className="text-xs font-semibold gap-1.5 bg-blue-600 hover:bg-blue-700 text-white shadow-xs"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    <span>{_t("Convert to Account/Deal")}</span>
                  </Button>
                )}
              </div>
            </div>

            {/* Quick Details Chips (Tags, Account, Custom Fields) */}
            <div className="mt-4 pt-3 border-t border-neutral-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-neutral-400 font-medium text-[11px] uppercase tracking-wider">{_t("Account:")}</span>
                <span className="font-semibold text-neutral-800 bg-white px-2 py-0.5 rounded border border-neutral-200">
                  {selectedLogLead.account_name || selectedLogLead.company_name || 'Unassigned'}
                </span>

                {selectedLogLead.tags && (
                  <div className="flex flex-wrap gap-1.5 ml-2">
                    {selectedLogLead.tags.split(',').map(t => t.trim()).filter(Boolean).map(tag => {
                      const found = availableTags.find(at => at.name.toLowerCase() === tag.toLowerCase()) || 
                        (selectedLogLead.tags_list && selectedLogLead.tags_list.find(tl => tl.name.toLowerCase() === tag.toLowerCase()));
                      const color = found?.color || '#3b82f6';
                      const bg = found?.bg_color || '#eff6ff';
                      return (
                        <span 
                          key={tag}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border shadow-2xs"
                          style={{ color, backgroundColor: bg, borderColor: `${color}40` }}
                        >
                          <Tag className="h-2.5 w-2.5" />
                          <span>{tag}</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex gap-2 mt-4 border-b border-neutral-200 -mb-6 px-1 text-xs">
              <button
                type="button"
                onClick={() => setDrawerTab('timeline')}
                className={`pb-3 px-4 font-bold flex items-center gap-2 border-b-2 text-sm transition-all cursor-pointer ${
                  drawerTab === 'timeline'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800'
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>{_t("Unified Interaction Log & Activities")}</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('files')}
                className={`pb-3 px-4 font-bold flex items-center gap-2 border-b-2 text-sm transition-all cursor-pointer ${
                  drawerTab === 'files'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800'
                }`}
              >
                <Paperclip className="h-4 w-4" />
                <span>{_t("Lead Documents & Attachments")}</span>
              </button>
            </div>
          </div>

          {/* Modal Body */}
          <div className="p-6 overflow-y-auto flex-1 bg-white">
            {drawerTab === 'timeline' && (
              <UnifiedLeadTimeline 
                lead={selectedLogLead} 
                leadId={selectedLogLead.id} 
                currencySymbol={currencySymbol} 
              />
            )}
            {drawerTab === 'files' && (
              <LeadAttachments 
                leadId={selectedLogLead.id} 
                leadName={selectedLogLead.name} 
              />
            )}
          </div>
        </Dialog>
      )}

      {/* CREATE / EDIT LEAD MODAL */}
      {isCreateModalOpen && createPortal(
        <div className="modal-overlay" onClick={() => setIsCreateModalOpen(false)}>
          <div className="modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="text-base font-semibold text-neutral-900">
                {editingLeadId !== null ? _t("Edit Lead Account") : _t("Create New Lead")}
              </h3>
              <button className="modal-close-btn" onClick={() => setIsCreateModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <LeadFormResolver
              initialData={editingLeadId !== null ? leads.find(l => l.id === editingLeadId) : null}
              onSubmit={handleLeadSubmitDirect}
              onCancel={() => setIsCreateModalOpen(false)}
              agentsList={agentsList}
              showAgentAssignment={true}
              currencySymbol={currencySymbol}
              saving={savingLead}
            />
          </div>
        </div>
      , document.body)}

      {/* DELEGATE LEAD DIALOG */}
      <Dialog 
        open={isDelegateModalOpen && !!selectedLead} 
        onClose={() => setIsDelegateModalOpen(false)} 
        maxWidth="sm"
      >
        <DialogHeader>
          <DialogTitle>{_t("Delegate Lead:")} {selectedLead?.name}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleDelegateSubmit} className="space-y-4">
          <p className="text-xs text-neutral-500">
            {_t("Assign this lead to an agent and set their initial assignment/delegation status.")}
          </p>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-600">
              {_t("Select Agent")}
            </label>
            <Select
              value={delegationAgent}
              onChange={(e) => {
                const agent = e.target.value;
                setDelegationAgent(agent);
                if (agent === 'Unassigned') {
                  setDelegationStatus('None');
                } else if (delegationStatus === 'None') {
                  setDelegationStatus('Pending');
                }
              }}
              className="bg-white"
            >
              {agentsList.map(a => <option key={a}>{a}</option>)}
            </Select>
          </div>

          {delegationAgent !== 'Unassigned' && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-600">
                {_t("Delegation Status")}
              </label>
              <Select
                value={delegationStatus}
                onChange={(e) => setDelegationStatus(e.target.value)}
                className="bg-white"
              >
                <option>{_t("Pending")}</option>
                <option>{_t("Accepted")}</option>
                <option>{_t("Rejected")}</option>
              </Select>
            </div>
          )}

          {/* Optional Send to Customer Checkbox */}
          {logModalLead?.email && (
            <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 rounded-xl border border-blue-200/80 dark:border-blue-900/60 flex items-center justify-between">
              <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-neutral-800 dark:text-neutral-200">
                <input
                  type="checkbox"
                  checked={sendLogEmail}
                  onChange={(e) => setSendLogEmail(e.target.checked)}
                  className="rounded border-neutral-300 text-blue-600 focus:ring-0 h-4 w-4"
                />
                <div>
                  <span className="font-semibold block text-neutral-900 dark:text-neutral-100">
                    {_t("Send update email to client")}
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    {_t("Recipient:")} {logModalLead.email}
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
              onClick={() => setIsDelegateModalOpen(false)}
            >
              {_t("Cancel")}
            </Button>
            <Button type="submit">
              {_t("Save Changes")}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* QUICK LOG ACTION DIALOG */}
      <Dialog 
        open={isLogModalOpen && !!logModalLead} 
        onClose={() => setIsLogModalOpen(false)} 
        maxWidth="sm"
      >
        <DialogHeader>
          <DialogTitle>{_t("Log Action:")} {logModalLead?.name}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleLogModalSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-600">
              {_t("Activity Type")}
            </label>
            <Select
              value={logForm.type}
              onChange={(e) => setLogForm({ ...logForm, type: e.target.value })}
              className="bg-white"
            >
              <option>{_t("Note")}</option>
              <option>{_t("Call")}</option>
              <option>{_t("Email")}</option>
              <option>{_t("Meeting")}</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-600">
              {_t("Details / Remark")} <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={4}
              required
              placeholder={_t("Enter details of action, conversation, or remark...")}
              value={logForm.details}
              onChange={(e) => setLogForm({ ...logForm, details: e.target.value })}
              className="flex w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-sm text-neutral-900 shadow-sm transition-colors placeholder:text-neutral-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-900 focus-visible:border-neutral-900 resize-y"
            />
          </div>

          {/* Optional Send to Customer Checkbox */}
          {logModalLead?.email && (
            <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 rounded-xl border border-blue-200/80 dark:border-blue-900/60 flex items-center justify-between">
              <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-neutral-800 dark:text-neutral-200">
                <input
                  type="checkbox"
                  checked={sendLogEmail}
                  onChange={(e) => setSendLogEmail(e.target.checked)}
                  className="rounded border-neutral-300 text-blue-600 focus:ring-0 h-4 w-4"
                />
                <div>
                  <span className="font-semibold block text-neutral-900 dark:text-neutral-100">
                    {_t("Send update email to client")}
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    {_t("Recipient:")} {logModalLead.email}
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
              onClick={() => setIsLogModalOpen(false)}
            >
              {_t("Cancel")}
            </Button>
            <Button type="submit" disabled={savingLog}>
              {savingLog ? _t("Saving...") : _t("Add Log Entry")}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* CSV / Excel Lead Import Engine Modal */}
      <LeadImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={fetchLeads}
        agentsList={agentsList}
        currencySymbol={currencySymbol}
      />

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

      {/* Mass Email Outreach Modal */}
      <BulkEmailModal
        isOpen={isBulkEmailModalOpen}
        onClose={() => setIsBulkEmailModalOpen(false)}
        selectedLeadIds={selectedLeadIds}
        leads={leads}
        onSuccess={() => {
          setSelectedLeadIds([]);
          fetchLeads();
        }}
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

export default LeadsTable;
