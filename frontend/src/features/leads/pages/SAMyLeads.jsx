import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Search, Filter, Plus, Check, X, MessageSquare, Clock, 
  TrendingUp, Users, CheckCircle2, Phone, Mail, Building2, 
  History, ArrowRight, AlertCircle, FileText, Send, Calendar,
  MoreVertical, ShieldCheck
} from 'lucide-react';
import LeadFormResolver from '../components/LeadFormResolver';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { useCRM } from '../context/CRMContext';
import { useAuth } from '../../../context/AuthContext';
import { cn } from '../../../utils/cn';

// UI Primitive Components
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Badge } from '../../../components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { useI18n, translateStatic } from '../../../i18n/I18nContext';

const getStatusBadge = (status) => {
  switch (status) {
    case 'New': 
      return <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-200">{translateStatic("New")}</Badge>;
    case 'Contacted': 
      return <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">{translateStatic("Contacted")}</Badge>;
    case 'Qualified': 
      return <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200">{translateStatic("Qualified")}</Badge>;
    case 'Closed': 
    case 'Won': 
      return (
        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 inline-flex items-center gap-1">
          <Check size={11} /> {translateStatic("Converted")}
        </Badge>
      );
    case 'Lost': 
      return <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200">{translateStatic("Lost")}</Badge>;
    default: 
      return <Badge variant="outline">{status}</Badge>;
  }
};

const getDelegationBadge = (status) => {
  switch (status) {
    case 'Accepted':
      return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><Check size={11} /> {translateStatic("Accepted")}</span>;
    case 'Pending':
      return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 animate-pulse"><Clock size={11} /> {translateStatic("Pending")}</span>;
    case 'Rejected':
      return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200"><X size={11} /> {translateStatic("Declined")}</span>;
    default:
      return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-neutral-100 text-neutral-600">{translateStatic("Direct")}</span>;
  }
};

const SAMyLeads = () => {
  const { t: _t } = useI18n();
  const { toast, currencySymbol, activeAgent } = useCRM();
  const { user } = useAuth();
  
  const currentUserName = user 
    ? `${user.first_name || ''} ${user.last_name || ''}`.trim() 
    : (activeAgent || 'Sales Associate');

  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [delegationFilter, setDelegationFilter] = useState('All');

  // Create Lead modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Lead Details & Activity Log Modal
  const [selectedLead, setSelectedLead] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [newActivity, setNewActivity] = useState({
    type: 'Call',
    details: '',
    sendEmailToClient: false
  });
  const [loggingActivity, setLoggingActivity] = useState(false);

  // Fetch leads assigned to this agent
  const fetchLeads = useCallback(() => {
    setLoading(true);
    crmFetch(`${apiBaseUrl}/leads`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          const agentLeads = data.data.filter(l => 
            l.agent === activeAgent || l.agent === currentUserName || (!l.agent && activeAgent === 'Emily Davis')
          );
          setLeads(agentLeads);
        }
      })
      .catch((err) => {
        console.warn('API error, falling back to mock leads:', err);
        const mockLeads = [
          { id: 1, name: 'Acme Corp', email: 'alice@acme.com', contact_number: '+1 (555) 019-2834', status: 'New', source: 'Website', value: 5000, agent: activeAgent, delegation_status: 'Accepted' },
          { id: 2, name: 'TechFlow Solutions', email: 'bob@techflow.io', contact_number: '+1 (555) 019-5847', status: 'Contacted', source: 'Referral', value: 12500, agent: activeAgent, delegation_status: 'Pending' },
          { id: 3, name: 'Apex Group', email: 'mbrown@apex.org', contact_number: '+1 (555) 019-0000', status: 'Qualified', source: 'LinkedIn', value: 8200, agent: activeAgent, delegation_status: 'Accepted' },
          { id: 8, name: 'Sophia Garcia', email: 'sgarcia@innovate.co', contact_number: '+1 (555) 019-3333', status: 'Contacted', source: 'LinkedIn', value: 6400, agent: activeAgent, delegation_status: 'Pending' },
          { id: 10, name: 'Greenfield Co', email: 'linda@greenfield.com', contact_number: '+1 (555) 019-4444', status: 'Closed', source: 'LinkedIn', value: 15000, agent: activeAgent, delegation_status: 'Accepted' },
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

  // Fetch activities for a lead
  const fetchActivities = (leadId) => {
    setLoadingActivities(true);
    crmFetch(`${apiBaseUrl}/activities?lead_id=${leadId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setActivities(data.data);
        } else {
          setActivities([]);
        }
      })
      .catch(() => {
        setActivities([
          { id: 1, lead_id: leadId, agent_name: currentUserName, activity_type: 'Call', details: 'Introductory discussion completed.', created_at: new Date().toISOString() }
        ]);
      })
      .finally(() => setLoadingActivities(false));
  };

  const openLeadDetails = (lead) => {
    setSelectedLead(lead);
    fetchActivities(lead.id);
  };

  // Submit new lead
  const handleLeadSubmitDirect = (payload) => {
    setSaving(true);
    const completePayload = {
      ...payload,
      agent: currentUserName,
      delegation_status: 'Accepted'
    };

    crmFetch(`${apiBaseUrl}/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(completePayload)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Lead created successfully."));
          fetchLeads();
          setIsCreateModalOpen(false);
        } else {
          toast.error(data.error || 'Failed to create lead.');
        }
      })
      .catch(() => {
        const localLead = {
          id: Date.now(),
          ...completePayload,
          value: completePayload.value?.toString() || '0'
        };
        setLeads([localLead, ...leads]);
        setIsCreateModalOpen(false);
        toast.success(_t("Lead created locally."));
      })
      .finally(() => setSaving(false));
  };

  // Accept or Reject Delegation
  const updateDelegation = (leadId, newStatus) => {
    crmFetch(`${apiBaseUrl}/leads`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: leadId, delegation_status: newStatus })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(`Lead delegation ${newStatus.toLowerCase()}ed.`);
          fetchLeads();
        } else {
          toast.error(data.error || 'Failed to update delegation.');
        }
      })
      .catch(() => {
        setLeads(leads.map(l => l.id === leadId ? { ...l, delegation_status: newStatus } : l));
        toast.success(`Lead delegation ${newStatus.toLowerCase()}ed.`);
      });
  };

  // Log activity submit with optional client email
  const handleLogSubmit = (e) => {
    e.preventDefault();
    if (!newActivity.details.trim()) {
      toast.warning(_t("Please enter activity notes."));
      return;
    }

    setLoggingActivity(true);
    const logData = {
      lead_id: selectedLead.id,
      agent_name: currentUserName,
      activity_type: newActivity.type,
      details: newActivity.details.trim()
    };

    crmFetch(`${apiBaseUrl}/activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(logData)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Activity logged to timeline."));

          // Dispatch customer email if enabled
          if (newActivity.sendEmailToClient && selectedLead.email) {
            crmFetch(`${apiBaseUrl}/send-lead-email`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                lead_id: selectedLead.id,
                template_key: 'lead_activity_logged',
                activity_type: newActivity.type,
                remarks: newActivity.details.trim(),
                agent_name: currentUserName,
                currency_symbol: currencySymbol
              })
            })
              .then(r => r.json())
              .then(emailRes => {
                if (emailRes.success) {
                  toast.success(`Interaction summary emailed to ${selectedLead.email}!`);
                }
              })
              .catch(() => {});
          }

          fetchActivities(selectedLead.id);
          setNewActivity({ type: 'Call', details: '', sendEmailToClient: false });
        } else {
          toast.error(data.error || 'Failed to log activity.');
        }
      })
      .catch(() => {
        toast.error(_t("Network error logging activity."));
      })
      .finally(() => setLoggingActivity(false));
  };

  // Filtered Leads
  const filteredLeads = useMemo(() => {
    return leads.filter(l => {
      const term = searchTerm.toLowerCase();
      const name = (l.name || '').toLowerCase();
      const email = (l.email || '').toLowerCase();
      const phone = (l.contact_number || '').toLowerCase();
      const source = (l.source || '').toLowerCase();

      const matchesSearch = name.includes(term) || email.includes(term) || phone.includes(term) || source.includes(term);
      const matchesStatus = statusFilter === 'All' || l.status === statusFilter;
      const matchesDelegation = delegationFilter === 'All' || (l.delegation_status || 'Pending') === delegationFilter;

      return matchesSearch && matchesStatus && matchesDelegation;
    });
  }, [leads, searchTerm, statusFilter, delegationFilter]);

  // Metrics
  const pendingCount = leads.filter(l => l.delegation_status === 'Pending').length;
  const activeWorkingCount = leads.filter(l => l.delegation_status === 'Accepted' && l.status !== 'Closed' && l.status !== 'Won' && l.status !== 'Lost').length;
  const convertedCount = leads.filter(l => l.status === 'Closed' || l.status === 'Won').length;
  const totalValue = leads.reduce((sum, l) => sum + (parseFloat(l.value) || 0), 0);

  return (
    <div className="space-y-6 pb-12">

      {/* TOP HEADER & ACTIONS */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
              {_t("My Assigned Leads")}
            </h1>
            <Badge variant="outline" className="font-semibold text-xs bg-neutral-100 text-neutral-800">
              {currentUserName}
            </Badge>
          </div>
          <p className="text-sm text-neutral-500 mt-1">
            {_t("Accept delegated customer leads, log outreach interactions, and convert opportunities.")}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            onClick={() => setIsCreateModalOpen(true)}
            size="sm"
            className="bg-neutral-900 hover:bg-neutral-800 text-white font-medium shadow-xs"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            <span>{_t("+ Add New Lead")}</span>
          </Button>
        </div>
      </div>

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Total Assigned */}
        <Card className="p-4 bg-white border border-neutral-200 shadow-xs rounded-xl flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">{_t("Total Assigned")}</div>
            <div className="text-xl sm:text-2xl font-bold text-neutral-900 mt-0.5">{leads.length}</div>
            <div className="text-[11px] text-neutral-400 mt-0.5">{_t("Assigned to you")}</div>
          </div>
        </Card>

        {/* Pending Acceptance */}
        <Card className="p-4 bg-white border border-neutral-200 shadow-xs rounded-xl flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">{_t("Pending Acceptance")}</div>
            <div className="text-xl sm:text-2xl font-bold text-amber-600 mt-0.5 flex items-center gap-2">
              <span>{pendingCount}</span>
              {pendingCount > 0 && <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">{_t("Requires your response")}</div>
          </div>
        </Card>

        {/* Active Working Deals */}
        <Card className="p-4 bg-white border border-neutral-200 shadow-xs rounded-xl flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">{_t("Active In Pipeline")}</div>
            <div className="text-xl sm:text-2xl font-bold text-neutral-900 mt-0.5">{activeWorkingCount}</div>
            <div className="text-[11px] text-neutral-400 mt-0.5">{_t("Accepted & in-progress")}</div>
          </div>
        </Card>

        {/* Converted Leads */}
        <Card className="p-4 bg-white border border-neutral-200 shadow-xs rounded-xl flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">{_t("Converted (Won)")}</div>
            <div className="text-xl sm:text-2xl font-bold text-emerald-600 mt-0.5">{convertedCount}</div>
            <div className="text-[11px] text-neutral-400 mt-0.5">{currencySymbol}{totalValue.toLocaleString()} {_t("total volume")}</div>
          </div>
        </Card>
      </div>

      {/* SEARCH & FILTERS BAR */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-neutral-200 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <Input
            type="text"
            placeholder={_t("Search by name, email, phone, or company...")}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-9 bg-neutral-50 focus:bg-white text-xs border-neutral-200"
          />
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Status Filter */}
          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
            <Filter className="h-3.5 w-3.5" />
            <span>{_t("Status:")}</span>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 rounded-lg border border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-700 outline-none cursor-pointer"
          >
            <option value="All">{_t("All Stages")}</option>
            <option value="New">{_t("New")}</option>
            <option value="Contacted">{_t("Contacted")}</option>
            <option value="Qualified">{_t("Qualified")}</option>
            <option value="Closed">{_t("Closed-Won")}</option>
            <option value="Lost">{_t("Closed-Lost")}</option>
          </select>

          {/* Delegation Filter */}
          <select
            value={delegationFilter}
            onChange={(e) => setDelegationFilter(e.target.value)}
            className="h-9 px-3 rounded-lg border border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-700 outline-none cursor-pointer"
          >
            <option value="All">{_t("All Delegations")}</option>
            <option value="Pending">{_t("Pending Only")}</option>
            <option value="Accepted">{_t("Accepted Only")}</option>
            <option value="Rejected">{_t("Declined")}</option>
          </select>
        </div>
      </div>

      {/* SHADCN TABLE */}
      <Card className="border-neutral-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-600 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">#</th>
                <th className="px-5 py-3.5">{_t("Lead / Contact")}</th>
                <th className="px-5 py-3.5">{_t("Deal Value")}</th>
                <th className="px-5 py-3.5">{_t("Pipeline Stage")}</th>
                <th className="px-5 py-3.5">{_t("Delegation Status")}</th>
                <th className="px-5 py-3.5">{_t("Source")}</th>
                <th className="px-5 py-3.5 text-right">{_t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="p-12 text-center text-neutral-400 text-xs">
                    <div className="inline-block animate-spin w-5 h-5 border-2 border-neutral-900 border-t-transparent rounded-full mb-2" />
                    <div>{_t("Loading your assigned leads...")}</div>
                  </td>
                </tr>
              ) : filteredLeads.length > 0 ? (
                filteredLeads.map((lead, idx) => {
                  const isPending = lead.delegation_status === 'Pending';

                  return (
                    <tr 
                      key={lead.id}
                      onClick={() => openLeadDetails(lead)}
                      className={cn(
                        "hover:bg-neutral-50/70 transition-colors cursor-pointer",
                        isPending && "bg-amber-50/20"
                      )}
                    >
                      <td className="px-5 py-3.5 font-mono text-xs text-neutral-400">
                        {idx + 1}
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-neutral-900 text-xs">{lead.name}</div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">
                          {lead.email || lead.contact_number || 'No contact provided'}
                        </div>
                      </td>

                      <td className="px-5 py-3.5 font-bold text-neutral-900 text-xs font-mono">
                        {currencySymbol}{parseFloat(lead.value || 0).toLocaleString()}
                      </td>

                      <td className="px-5 py-3.5">
                        {getStatusBadge(lead.status)}
                      </td>

                      <td className="px-5 py-3.5">
                        {getDelegationBadge(lead.delegation_status)}
                      </td>

                      <td className="px-5 py-3.5 text-xs text-neutral-600">
                        {lead.source || 'Direct'}
                      </td>

                      <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        {isPending ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => updateDelegation(lead.id, 'Accepted')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium shadow-2xs transition-colors cursor-pointer"
                              title={_t("Accept Lead")}
                            >
                              <Check size={12} />
                              <span>{_t("Accept")}</span>
                            </button>
                            <button
                              onClick={() => updateDelegation(lead.id, 'Rejected')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-neutral-100 hover:bg-rose-50 text-neutral-700 hover:text-rose-700 text-xs font-medium border border-neutral-200 transition-colors cursor-pointer"
                              title={_t("Decline Lead")}
                            >
                              <X size={12} />
                              <span>{_t("Decline")}</span>
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => openLeadDetails(lead)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-medium transition-colors shadow-2xs cursor-pointer"
                          >
                            <MessageSquare size={12} className="text-neutral-500" />
                            <span>{_t("Log & Notes")}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="p-12 text-center text-neutral-400 text-xs">
                    {_t("No leads assigned to you match this filter.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ========================================================= */}
      {/* LEAD DETAILS & INTERACTION LOGGER DIALOG MODAL */}
      {/* ========================================================= */}
      {selectedLead && (
        <Dialog 
          open={!!selectedLead} 
          onOpenChange={() => setSelectedLead(null)}
        >
          <div className="p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <DialogTitle className="text-base font-bold text-neutral-900">
                    {_t("Lead Log:")} {selectedLead.name}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-neutral-500 mt-0.5">
                    {selectedLead.email && <span>{selectedLead.email} • </span>}
                    {selectedLead.contact_number && <span>{selectedLead.contact_number} • </span>}
                    <span>{_t("Value:")} {currencySymbol}{parseFloat(selectedLead.value || 0).toLocaleString()}</span>
                  </DialogDescription>
                </div>
                <div>{getStatusBadge(selectedLead.status)}</div>
              </div>
            </DialogHeader>

            {/* Quick Action Logger Form */}
            <form onSubmit={handleLogSubmit} className="bg-neutral-50 p-4 rounded-xl border border-neutral-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-800">{_t("Log New Interaction")}</span>
                <select
                  value={newActivity.type}
                  onChange={(e) => setNewActivity({ ...newActivity, type: e.target.value })}
                  className="h-7 px-2.5 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-700 outline-none"
                >
                  <option>{_t("Call")}</option>
                  <option>{_t("Email")}</option>
                  <option>{_t("Meeting")}</option>
                  <option>{_t("Note")}</option>
                </select>
              </div>

              <textarea
                rows={2}
                placeholder={_t("Log discussion summary, objections, next steps...")}
                value={newActivity.details}
                onChange={(e) => setNewActivity({ ...newActivity, details: e.target.value })}
                className="w-full p-2.5 bg-white rounded-lg border border-neutral-200 text-xs text-neutral-900 outline-none resize-none focus:border-neutral-900"
              />

              {/* Optional Client Notification */}
              {selectedLead.email && (
                <label className="flex items-center gap-2 cursor-pointer text-xs text-neutral-600">
                  <input
                    type="checkbox"
                    checked={newActivity.sendEmailToClient}
                    onChange={(e) => setNewActivity({ ...newActivity, sendEmailToClient: e.target.checked })}
                    className="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                  />
                  <span>{_t("Send this interaction update via email to")} {selectedLead.email}</span>
                </label>
              )}

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  size="sm"
                  disabled={loggingActivity || !newActivity.details.trim()}
                  className="h-8 px-4 text-xs bg-neutral-900 hover:bg-neutral-800 text-white shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  <span>{loggingActivity ? _t("Saving...") : _t("Add Activity")}</span>
                </Button>
              </div>
            </form>

            {/* Activity Stream */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between text-xs font-semibold text-neutral-700">
                <span>{_t("Interaction History")}</span>
                <span className="text-[11px] font-normal text-neutral-400">{activities.length} {_t("entries")}</span>
              </div>

              {loadingActivities ? (
                <div className="py-6 text-center text-xs text-neutral-400">{_t("Loading history...")}</div>
              ) : activities.length > 0 ? (
                <div className="space-y-2.5">
                  {activities.map((act) => (
                    <div key={act.id} className="p-3 bg-white rounded-lg border border-neutral-200 text-xs shadow-2xs">
                      <div className="flex items-center justify-between text-neutral-500 mb-1">
                        <span className="font-semibold text-neutral-800">{act.activity_type}</span>
                        <span className="text-[10px]">{new Date(act.created_at || act.logged_at).toLocaleString()}</span>
                      </div>
                      <p className="text-neutral-700 leading-relaxed">{act.details}</p>
                      <div className="text-[10px] text-neutral-400 mt-1 font-medium">{_t("Logged by")} {act.agent_name}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-neutral-400 border border-dashed border-neutral-200 rounded-lg">
                  {_t("No interactions recorded yet. Log your first call or meeting above.")}
                </div>
              )}
            </div>
          </div>
        </Dialog>
      )}

      {/* CREATE LEAD MODAL */}
      <LeadFormResolver
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleLeadSubmitDirect}
        saving={saving}
      />

    </div>
  );
};

export default SAMyLeads;
