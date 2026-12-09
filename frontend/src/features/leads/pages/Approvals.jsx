import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, ShieldAlert, ShieldX, Clock, CheckCircle2, XCircle, 
  Filter, Plus, RefreshCw, Settings, AlertTriangle, ArrowRight, UserCheck,
  DollarSign, Percent, Calendar, FileText, ChevronRight, Layers, Trash2, Edit2
} from 'lucide-react';
import { useCRM } from '../context/CRMContext';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { cn } from '../../../utils/cn';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Input,
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const Approvals = () => {
  const { t: _t } = useI18n();
  const { toast, currencySymbol, user } = useCRM();

  const [activeTab, setActiveTab] = useState('pending'); // 'pending', 'approved', 'rejected', 'all', 'rules'
  const [requests, setRequests] = useState([]);
  const [rules, setRules] = useState([]);
  const [kpis, setKpis] = useState({
    total_requests: 0,
    pending_count: 0,
    approved_count: 0,
    rejected_count: 0,
    pending_value: 0
  });
  const [loading, setLoading] = useState(true);

  // Review Dialog State
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [reviewAction, setReviewAction] = useState('approve'); // 'approve' or 'reject'
  const [reviewNotes, setReviewNotes] = useState('');
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  // Rule Setup Dialog State
  const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [ruleForm, setRuleForm] = useState({
    name: '',
    trigger_type: 'deal_value',
    threshold_value: '',
    required_role: 'Manager',
    description: '',
    is_active: 1
  });
  const [savingRule, setSavingRule] = useState(false);

  const isManagerOrAdmin = user?.role === 'Manager' || user?.role === 'Admin' || user?.role === 'Superadmin';

  const fetchData = async () => {
    setLoading(true);
    try {
      const [reqRes, rulesRes] = await Promise.all([
        crmFetch(`${apiBaseUrl}/approvals`),
        crmFetch(`${apiBaseUrl}/approvals?action=rules`)
      ]);

      const reqData = await reqRes.json();
      if (reqData && reqData.success) {
        setRequests(reqData.data || []);
        if (reqData.kpis) setKpis(reqData.kpis);
      }

      const rulesData = await rulesRes.json();
      if (rulesData && rulesData.success) {
        setRules(rulesData.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch approval data:', err);
      toast.error(_t("Failed to load approvals."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenReview = (req, action) => {
    setSelectedRequest(req);
    setReviewAction(action);
    setReviewNotes('');
    setIsReviewModalOpen(true);
  };

  const submitReview = async () => {
    if (!selectedRequest) return;
    setSubmittingReview(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/approvals?action=review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id: selectedRequest.id,
          decision: reviewAction,
          notes: reviewNotes
        })
      });

      const data = await res.json();
      if (data.success) {
        toast.success(data.message || `The approval request has been processed.`);
        setIsReviewModalOpen(false);
        fetchData();
      } else {
        toast.error(data.error || 'Action could not be completed.');
      }
    } catch (err) {
      toast.error(_t("Network error submitting review."));
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleOpenRuleModal = (rule = null) => {
    if (rule) {
      setEditingRule(rule);
      setRuleForm({
        name: rule.name || '',
        trigger_type: rule.trigger_type || 'deal_value',
        threshold_value: rule.threshold_value || '',
        required_role: rule.required_role || 'Manager',
        description: rule.description || '',
        is_active: rule.is_active !== undefined ? rule.is_active : 1
      });
    } else {
      setEditingRule(null);
      setRuleForm({
        name: '',
        trigger_type: 'deal_value',
        threshold_value: '100000',
        required_role: 'Manager',
        description: '',
        is_active: 1
      });
    }
    setIsRuleModalOpen(true);
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    if (!ruleForm.name.trim()) {
      toast.warning(_t("Rule name is required."));
      return;
    }

    setSavingRule(true);
    try {
      const payload = {
        ...ruleForm,
        threshold_value: ruleForm.threshold_value ? parseFloat(ruleForm.threshold_value) : 0
      };
      if (editingRule?.id) payload.id = editingRule.id;

      const res = await crmFetch(`${apiBaseUrl}/approvals?action=rules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        toast.success(_t("Approval rule saved successfully."));
        setIsRuleModalOpen(false);
        fetchData();
      } else {
        toast.error(data.error || 'Could not save rule.');
      }
    } catch (err) {
      toast.error(_t("Failed to save approval rule."));
    } finally {
      setSavingRule(false);
    }
  };

  const handleDeleteRule = async (ruleId) => {
    if (!window.confirm('Are you sure you want to delete this approval rule?')) return;
    try {
      const res = await crmFetch(`${apiBaseUrl}/approvals?action=rules&id=${ruleId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        toast.success(_t("Approval rule removed."));
        fetchData();
      }
    } catch (err) {
      toast.error(_t("Could not delete rule."));
    }
  };

  const filteredRequests = requests.filter(req => {
    if (activeTab === 'pending') return req.status === 'Pending';
    if (activeTab === 'approved') return req.status === 'Approved';
    if (activeTab === 'rejected') return req.status === 'Rejected';
    return true; // 'all'
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
              {_t("Deal Approvals & Governance")}
            </h1>
            {kpis.pending_count > 0 && (
              <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                {kpis.pending_count} {_t("Action Required")}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            {_t("Managerial sign-off workflow for high-value deals, discounts, and payment credit terms")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            disabled={loading}
            className="h-9 gap-1.5 text-xs"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            <span>{_t("Refresh")}</span>
          </Button>

          {isManagerOrAdmin && (
            <Button
              onClick={() => handleOpenRuleModal()}
              className="gap-1.5 h-9 text-xs bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Plus className="h-4 w-4" />
              <span>{_t("Add Approval Rule")}</span>
            </Button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 border border-amber-200/80 bg-gradient-to-br from-amber-50/60 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-800 uppercase tracking-wider">{_t("Pending Sign-Off")}</span>
            <div className="h-8 w-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-600">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-amber-950">{kpis.pending_count}</div>
            <p className="text-xs text-amber-700 mt-0.5">{_t("Awaiting manager decision")}</p>
          </div>
        </Card>

        <Card className="p-4 border border-blue-200/80 bg-gradient-to-br from-blue-50/60 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-800 uppercase tracking-wider">{_t("Pending Exposure")}</span>
            <div className="h-8 w-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
              <DollarSign className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-blue-950">
              {currencySymbol}{kpis.pending_value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-blue-700 mt-0.5">{_t("Total pipeline value under review")}</p>
          </div>
        </Card>

        <Card className="p-4 border border-emerald-200/80 bg-gradient-to-br from-emerald-50/60 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">{_t("Approved Deals")}</span>
            <div className="h-8 w-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-emerald-950">{kpis.approved_count}</div>
            <p className="text-xs text-emerald-700 mt-0.5">{_t("Deals cleared for closing")}</p>
          </div>
        </Card>

        <Card className="p-4 border border-rose-200/80 bg-gradient-to-br from-rose-50/60 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-800 uppercase tracking-wider">{_t("Rejected Requests")}</span>
            <div className="h-8 w-8 rounded-lg bg-rose-100 flex items-center justify-center text-rose-600">
              <XCircle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-rose-950">{kpis.rejected_count}</div>
            <p className="text-xs text-rose-700 mt-0.5">{_t("Disallowed deals / discounts")}</p>
          </div>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2 overflow-x-auto">
        {[
          { id: 'pending', label: 'Pending Reviews', count: kpis.pending_count },
          { id: 'approved', label: 'Approved', count: kpis.approved_count },
          { id: 'rejected', label: 'Rejected', count: kpis.rejected_count },
          { id: 'all', label: 'All Requests', count: kpis.total_requests },
          { id: 'rules', label: 'Governance Rules', count: rules.length }
        ].map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer flex items-center gap-2",
              activeTab === tab.id
                ? "bg-neutral-900 text-white shadow-xs"
                : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
            )}
          >
            <span>{tab.label}</span>
            <span className={cn(
              "px-1.5 py-0.2 rounded-full text-[10px]",
              activeTab === tab.id ? "bg-white/20 text-white" : "bg-neutral-200 text-neutral-700"
            )}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Tab: Governance Rules */}
      {activeTab === 'rules' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-neutral-900">{_t("Configured Approval Triggers")}</h3>
              <p className="text-xs text-neutral-500">{_t("Deals exceeding these thresholds automatically require managerial review.")}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {rules.map(rule => (
              <Card key={rule.id} className="p-4 border border-neutral-200 bg-white relative">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                      {rule.trigger_type === 'deal_value' ? <DollarSign className="h-4 w-4" /> :
                       rule.trigger_type === 'discount_percent' ? <Percent className="h-4 w-4" /> :
                       <Calendar className="h-4 w-4" />}
                    </div>
                    <div>
                      <h4 className="font-bold text-neutral-900 text-sm">{rule.name}</h4>
                      <span className="text-[11px] text-neutral-500 capitalize">
                        {rule.trigger_type.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  {isManagerOrAdmin && (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleOpenRuleModal(rule)}
                        className="h-7 w-7 text-neutral-500 hover:text-blue-600"
                        title={_t("Edit Rule")}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteRule(rule.id)}
                        className="h-7 w-7 text-neutral-500 hover:text-rose-600"
                        title={_t("Delete Rule")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>

                <div className="mt-3 pt-3 border-t border-neutral-100 space-y-2 text-xs">
                  <div className="flex justify-between text-neutral-600">
                    <span>{_t("Threshold Trigger:")}</span>
                    <strong className="text-neutral-900">
                      {rule.trigger_type === 'deal_value' ? `${currencySymbol}${parseFloat(rule.threshold_value || 0).toLocaleString()}` :
                       rule.trigger_type === 'discount_percent' ? `${rule.threshold_value}%` :
                       `> ${rule.threshold_value} Days`}
                    </strong>
                  </div>
                  <div className="flex justify-between text-neutral-600">
                    <span>{_t("Required Sign-Off:")}</span>
                    <Badge variant="outline" className="text-[10px] bg-purple-50 text-purple-700 border-purple-200 font-medium">
                      {rule.required_role}
                    </Badge>
                  </div>
                  {rule.description && (
                    <p className="text-[11px] text-neutral-500 pt-1 border-t border-dashed border-neutral-100">
                      {rule.description}
                    </p>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      ) : (
        /* Requests List */
        <div className="space-y-3">
          {filteredRequests.length === 0 ? (
            <Card className="p-8 text-center bg-white border border-neutral-200">
              <ShieldCheck className="h-10 w-10 text-emerald-500 mx-auto mb-2 opacity-80" />
              <h3 className="font-semibold text-neutral-900 text-sm">{_t("No")} {activeTab} {_t("requests found")}</h3>
              <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                {activeTab === 'pending'
                  ? 'Great job! There are no high-value deals or discount overrides waiting for review.'
                  : `No approval records matched the '${activeTab}' filter.`}
              </p>
            </Card>
          ) : (
            filteredRequests.map(req => {
              const isPending = req.status === 'Pending';
              const isApproved = req.status === 'Approved';
              const isRejected = req.status === 'Rejected';

              return (
                <Card 
                  key={req.id} 
                  className={cn(
                    "p-4 border transition-all bg-white rounded-xl shadow-2xs hover:shadow-xs",
                    isPending && "border-amber-300 bg-amber-50/20",
                    isApproved && "border-emerald-200",
                    isRejected && "border-rose-200"
                  )}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Left: Lead details & Reason */}
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-neutral-900 text-sm hover:underline cursor-pointer">
                          {req.lead_name}
                        </span>
                        
                        {/* Status Badge */}
                        {isPending && (
                          <Badge variant="secondary" className="bg-amber-100 text-amber-800 border-amber-300 gap-1 text-[11px]">
                            <Clock className="h-3 w-3" /> {_t("Pending Sign-Off")}
                          </Badge>
                        )}
                        {isApproved && (
                          <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 border-emerald-300 gap-1 text-[11px]">
                            <CheckCircle2 className="h-3 w-3" /> {_t("Approved")}
                          </Badge>
                        )}
                        {isRejected && (
                          <Badge variant="destructive" className="bg-rose-100 text-rose-800 border-rose-300 gap-1 text-[11px]">
                            <XCircle className="h-3 w-3" /> {_t("Rejected")}
                          </Badge>
                        )}

                        {req.rule_name && (
                          <span className="text-[11px] text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded border border-neutral-200">
                            {_t("Rule:")} {req.rule_name}
                          </span>
                        )}
                      </div>

                      {/* Trigger Reason */}
                      <p className="text-xs text-amber-900 font-medium flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 flex-shrink-0" />
                        <span>{req.reason}</span>
                      </p>

                      {/* Metadata row */}
                      <div className="flex items-center gap-4 text-xs text-neutral-500 flex-wrap pt-0.5">
                        <span>{_t("Requested by:")} <strong className="text-neutral-700">{req.requested_by}</strong></span>
                        <span>•</span>
                        <span>{_t("Stage:")} <span className="text-neutral-700 font-medium">{req.lead_status || 'Under Review'}</span></span>
                        <span>•</span>
                        <span>{_t("Date:")} {new Date(req.created_at).toLocaleDateString()} {new Date(req.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    </div>

                    {/* Middle: Financial Terms Callout */}
                    <div className="flex items-center gap-3 bg-neutral-50 px-3.5 py-2 rounded-lg border border-neutral-200/80 text-xs">
                      <div>
                        <span className="text-[10px] text-neutral-500 uppercase tracking-wider block">{_t("Deal Value")}</span>
                        <strong className="text-neutral-900 font-bold text-sm">
                          {currencySymbol}{parseFloat(req.deal_value || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </strong>
                      </div>
                      <div className="h-7 w-[1px] bg-neutral-200" />
                      <div>
                        <span className="text-[10px] text-neutral-500 uppercase tracking-wider block">{_t("Discount")}</span>
                        <strong className={cn(
                          "font-bold text-sm",
                          parseFloat(req.discount_percent || 0) > 15 ? "text-rose-600" : "text-neutral-800"
                        )}>
                          {parseFloat(req.discount_percent || 0)}%
                        </strong>
                      </div>
                      <div className="h-7 w-[1px] bg-neutral-200" />
                      <div>
                        <span className="text-[10px] text-neutral-500 uppercase tracking-wider block">{_t("Credit Terms")}</span>
                        <span className="font-semibold text-neutral-800 text-xs">
                          {req.credit_terms || 'Standard (Net 30)'}
                        </span>
                      </div>
                    </div>

                    {/* Right: Actions or Approver info */}
                    <div className="flex items-center gap-2 justify-end">
                      {isPending ? (
                        isManagerOrAdmin ? (
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleOpenReview(req, 'approve')}
                              className="h-8 gap-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{_t("Approve")}</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleOpenReview(req, 'reject')}
                              className="h-8 gap-1 text-xs bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>{_t("Reject")}</span>
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-amber-700 italic">
                            {_t("Awaiting Manager Approval")}
                          </span>
                        )
                      ) : (
                        <div className="text-right text-xs">
                          <span className="text-neutral-400 block text-[10px] uppercase">
                            {req.status} {_t("by")} {req.approver_name || 'Management'}
                          </span>
                          {req.approver_notes && (
                            <span className="text-neutral-600 text-[11px] italic max-w-xs block truncate" title={req.approver_notes}>
                              "{req.approver_notes}"
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Review Modal (Approve / Reject) */}
      <Dialog open={isReviewModalOpen} onOpenChange={setIsReviewModalOpen}>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <Card className="w-full max-w-md bg-white border border-neutral-200 shadow-xl rounded-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <DialogHeader className="p-4 border-b border-neutral-100">
              <DialogTitle className="text-base font-bold text-neutral-900 flex items-center gap-2">
                {reviewAction === 'approve' ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    <span>{_t("Approve Deal Terms")}</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 text-rose-600" />
                    <span>{_t("Reject Deal Terms")}</span>
                  </>
                )}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500 mt-1">
                {selectedRequest && (
                  <span>
                    {_t("Deal:")} <strong>{selectedRequest.lead_name}</strong> ({currencySymbol}{parseFloat(selectedRequest.deal_value || 0).toLocaleString()}, {selectedRequest.discount_percent}{_t("% discount)")}
                  </span>
                )}
              </DialogDescription>
            </DialogHeader>

            <div className="p-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-neutral-700 block mb-1">
                  {_t("Manager Review Notes")} {reviewAction === 'reject' && <span className="text-rose-500">*</span>}
                </label>
                <textarea
                  className="w-full h-24 p-2.5 text-xs rounded-lg border border-neutral-300 focus:outline-none focus:ring-1 focus:ring-neutral-900 resize-none"
                  placeholder={reviewAction === 'approve' 
                    ? _t("e.g. Approved due to guaranteed 2-year contract term and quarterly upfront payment.")
                    : _t("e.g. Rejected: 20% discount is below gross margin threshold. Counter-offer max 12%.")}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter className="p-4 bg-neutral-50 border-t border-neutral-100 flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsReviewModalOpen(false)}
                disabled={submittingReview}
                className="text-xs"
              >
                {_t("Cancel")}
              </Button>
              <Button
                size="sm"
                onClick={submitReview}
                disabled={submittingReview || (reviewAction === 'reject' && !reviewNotes.trim())}
                className={cn(
                  "text-xs text-white",
                  reviewAction === 'approve' ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                )}
              >
                {submittingReview ? _t("Processing...") : (reviewAction === 'approve' ? 'Confirm Approval' : 'Reject Deal')}
              </Button>
            </DialogFooter>
          </Card>
        </div>
      </Dialog>

      {/* Rule Setup Modal */}
      <Dialog open={isRuleModalOpen} onOpenChange={setIsRuleModalOpen}>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <Card className="w-full max-w-lg bg-white border border-neutral-200 shadow-xl rounded-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <form onSubmit={handleSaveRule}>
              <DialogHeader className="p-4 border-b border-neutral-100">
                <DialogTitle className="text-base font-bold text-neutral-900">
                  {editingRule ? _t("Edit Approval Governance Rule") : _t("New Approval Governance Rule")}
                </DialogTitle>
                <DialogDescription className="text-xs text-neutral-500 mt-1">
                  {_t("Configure limits that trigger mandatory manager sign-off before closing.")}
                </DialogDescription>
              </DialogHeader>

              <div className="p-4 space-y-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">
                    {_t("Rule Name")} <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    placeholder={_t("e.g. High Value Deal Sign-Off")}
                    value={ruleForm.name}
                    onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                    className="h-9 text-xs"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      {_t("Trigger Type")}
                    </label>
                    <select
                      value={ruleForm.trigger_type}
                      onChange={(e) => setRuleForm({ ...ruleForm, trigger_type: e.target.value })}
                      className="w-full h-9 px-3 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-neutral-900 bg-white"
                    >
                      <option value="deal_value">{_t("Deal Value (")}{currencySymbol})</option>
                      <option value="discount_percent">{_t("Discount Percentage (%)")}</option>
                      <option value="credit_terms">{_t("Credit Terms (Days)")}</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      {_t("Threshold Limit")}
                    </label>
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      placeholder={ruleForm.trigger_type === 'deal_value' ? '100000' : '15'}
                      value={ruleForm.threshold_value}
                      onChange={(e) => setRuleForm({ ...ruleForm, threshold_value: e.target.value })}
                      className="h-9 text-xs"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      {_t("Required Sign-Off Role")}
                    </label>
                    <select
                      value={ruleForm.required_role}
                      onChange={(e) => setRuleForm({ ...ruleForm, required_role: e.target.value })}
                      className="w-full h-9 px-3 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-neutral-900 bg-white"
                    >
                      <option value="Manager">{_t("Sales Manager")}</option>
                      <option value="Admin">{_t("Administrator")}</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      {_t("Status")}
                    </label>
                    <select
                      value={ruleForm.is_active}
                      onChange={(e) => setRuleForm({ ...ruleForm, is_active: parseInt(e.target.value, 10) })}
                      className="w-full h-9 px-3 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-neutral-900 bg-white"
                    >
                      <option value={1}>{_t("Active & Enforced")}</option>
                      <option value={0}>{_t("Disabled")}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">
                    {_t("Description / Business Context")}
                  </label>
                  <textarea
                    rows={2}
                    placeholder={_t("Explain the commercial or margin policy behind this threshold...")}
                    value={ruleForm.description}
                    onChange={(e) => setRuleForm({ ...ruleForm, description: e.target.value })}
                    className="w-full p-2 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-neutral-900 resize-none"
                  />
                </div>
              </div>

              <DialogFooter className="p-4 bg-neutral-50 border-t border-neutral-100 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsRuleModalOpen(false)}
                  disabled={savingRule}
                  className="text-xs"
                >
                  {_t("Cancel")}
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingRule}
                  className="text-xs bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {savingRule ? _t("Saving...") : _t("Save Rule")}
                </Button>
              </DialogFooter>
            </form>
          </Card>
        </div>
      </Dialog>
    </div>
  );
};

export default Approvals;

