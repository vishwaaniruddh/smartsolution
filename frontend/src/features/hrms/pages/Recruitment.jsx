import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { useHRMS } from '../context/HRMSContext';
import { isManagementRole, isStaffRole, ERP_ROLE_OPTIONS, APP_OPTIONS } from '../../../utils/roles.js';
import {
  Briefcase, Users, Calendar, Plus, Edit3, X, Check, FileText,
  Mail, Phone, Clock, Star, ExternalLink, ChevronRight, UserCheck, Trash2,
  Printer, FileCheck, RefreshCw, Eye
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Select } from '../../../components/ui/select';
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { useI18n } from '../../../i18n/I18nContext';

const stages = ['Applied', 'Screening', 'Interviewing', 'Offered', 'Hired', 'Rejected'];
const stageColors = {
  'Applied': '#38bdf8', // light blue
  'Screening': '#fbbf24', // yellow
  'Interviewing': '#a78bfa', // purple
  'Offered': '#f472b6', // pink
  'Hired': '#34d399', // emerald
  'Rejected': '#f87171' // red
};

const Recruitment = () => {
  const { t: _t } = useI18n();
  const { toast, tenantId, activeRole } = useHRMS();

  const [activeTab, setActiveTab] = useState('jobs');
  
  // Data States
  const [jobs, setJobs] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals / Drawer States
  const [showJobModal, setShowJobModal] = useState(false);
  const [showCandidateModal, setShowCandidateModal] = useState(false);
  const [showInterviewModal, setShowInterviewModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showOnboardModal, setShowOnboardModal] = useState(false);
  const [showOfferModal, setShowOfferModal] = useState(false);
  const [offerPreviewMode, setOfferPreviewMode] = useState(false);
  const [offerForm, setOfferForm] = useState({
    candidate_id: '', job_title: '', department_id: '', designation_id: '',
    joining_date: '', annual_ctc: '', basic_monthly: '', hra_monthly: '',
    allowances_monthly: '', deductions_monthly: '', net_monthly: '',
    work_location: 'Headquarters',
    terms: '1. Probation period will be for 3 months from the date of joining.\n2. Notice period is 30 days during probation and 60 days post confirmation.\n3. Working hours: Monday to Friday, 9:30 AM to 6:30 PM.\n4. You will be bound by company policies, confidentiality and non-disclosure standards.',
    status: 'Issued'
  });
  const [editingJob, setEditingJob] = useState(null);
  
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [showCandidateDrawer, setShowCandidateDrawer] = useState(false);
  const [selectedInterview, setSelectedInterview] = useState(null);

  // Forms
  const [jobForm, setJobForm] = useState({
    title: '', department_id: '', designation_id: '', description: '',
    requirements: '', experience_required: '', vacancies: 1, status: 'Open'
  });

  const [candidateForm, setCandidateForm] = useState({
    job_opening_id: '', first_name: '', last_name: '', email: '',
    phone: '', source: 'Direct', experience_years: 0.0, resume: null
  });

  const [interviewForm, setInterviewForm] = useState({
    candidate_id: '', interviewer_employee_id: '', interview_date: '',
    round_name: '', status: 'Scheduled'
  });

  const [feedbackForm, setFeedbackForm] = useState({
    rating: 0, feedback: '', status: 'Completed'
  });

  const [onboardForm, setOnboardForm] = useState({
    first_name: '', last_name: '', email: '', phone: '', gender: '', dob: '',
    blood_group: '', address: '', department_id: '', designation_id: '',
    date_of_joining: '', employment_type: 'Full-time', status: 'Active',
    bank_name: '', account_number: '', ifsc_code: '', pan_number: '',
    create_login: true, user_role: 'Employee', user_password: '', assigned_apps: ['hrms']
  });

  // Fetch functions
  const fetchData = useCallback(() => {
    setLoading(true);
    const params = `?tenant_id=${tenantId}`;
    Promise.all([
      fetch(`${apiBaseUrl}/hrms/jobs${params}`).then(r => r.json()),
      fetch(`${apiBaseUrl}/hrms/candidates${params}`).then(r => r.json()),
      fetch(`${apiBaseUrl}/hrms/interviews${params}`).then(r => r.json()),
      fetch(`${apiBaseUrl}/hrms/employees${params}`).then(r => r.json()),
      fetch(`${apiBaseUrl}/hrms/departments${params}`).then(r => r.json()),
      fetch(`${apiBaseUrl}/hrms/designations${params}`).then(r => r.json())
    ]).then(([jobsRes, candRes, intRes, empRes, deptRes, desgRes]) => {
      if (jobsRes.success) setJobs(jobsRes.data || []);
      if (candRes.success) setCandidates(candRes.data || []);
      if (intRes.success) setInterviews(intRes.data || []);
      if (empRes.success) setEmployees(empRes.data || []);
      if (deptRes.success) setDepartments(deptRes.data || []);
      if (desgRes.success) setDesignations(desgRes.data || []);
    }).catch(err => {
      console.error("Error fetching recruitment data:", err);
    }).finally(() => setLoading(false));
  }, [tenantId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Job Handlers
  const handleJobSubmit = (e) => {
    e.preventDefault();
    if (!jobForm.title) {
      toast.error(_t("Job title is required."));
      return;
    }
    const isEdit = !!editingJob;
    const payload = { ...jobForm, tenant_id: tenantId };
    if (isEdit) payload.id = editingJob.id;

    fetch(`${apiBaseUrl}/hrms/jobs`, {
      method: isEdit ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(isEdit ? "Job opening updated!" : "Job opening created!");
          setShowJobModal(false);
          fetchData();
        } else {
          toast.error(data.error || "Save failed.");
        }
      });
  };

  const openEditJob = (job) => {
    setEditingJob(job);
    setJobForm({
      title: job.title || '',
      department_id: job.department_id || '',
      designation_id: job.designation_id || '',
      description: job.description || '',
      requirements: job.requirements || '',
      experience_required: job.experience_required || '',
      vacancies: job.vacancies || 1,
      status: job.status || 'Open'
    });
    setShowJobModal(true);
  };

  const handleDeleteJob = (jobId) => {
    if (!window.confirm("Are you sure you want to delete this job opening? This will delete associated candidates and schedules.")) return;
    fetch(`${apiBaseUrl}/hrms/jobs?id=${jobId}&tenant_id=${tenantId}`, { method: 'DELETE' })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Job opening deleted."));
          fetchData();
        } else {
          toast.error(data.error);
        }
      });
  };

  // Candidate Handlers
  const handleCandidateSubmit = (e) => {
    e.preventDefault();
    if (!candidateForm.job_opening_id || !candidateForm.first_name || !candidateForm.last_name || !candidateForm.email) {
      toast.error(_t("Missing required candidate parameters."));
      return;
    }

    const formData = new FormData();
    formData.append('tenant_id', tenantId);
    Object.keys(candidateForm).forEach(k => {
      if (k === 'resume' && candidateForm.resume) {
        formData.append('resume', candidateForm.resume);
      } else {
        formData.append(k, candidateForm[k]);
      }
    });

    fetch(`${apiBaseUrl}/hrms/candidates`, {
      method: 'POST',
      body: formData
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Candidate application submitted successfully!"));
          setShowCandidateModal(false);
          setCandidateForm({ job_opening_id: '', first_name: '', last_name: '', email: '', phone: '', source: 'Direct', experience_years: 0.0, resume: null });
          fetchData();
        } else {
          toast.error(data.error || "Save failed.");
        }
      });
  };

  const handleUpdateStage = (candId, newStage) => {
    fetch(`${apiBaseUrl}/hrms/candidates`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: candId, stage: newStage, tenant_id: tenantId })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(`Candidate stage advanced to ${newStage}.`);
          fetchData();
          if (selectedCandidate && selectedCandidate.id === candId) {
            setSelectedCandidate(prev => ({ ...prev, stage: newStage }));
          }
        } else {
          toast.error(data.error);
        }
      });
  };

  // Interview Handlers
  const handleInterviewSubmit = (e) => {
    e.preventDefault();
    if (!interviewForm.candidate_id || !interviewForm.interviewer_employee_id || !interviewForm.interview_date || !interviewForm.round_name) {
      toast.error(_t("All interview parameters are required."));
      return;
    }

    fetch(`${apiBaseUrl}/hrms/interviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...interviewForm, tenant_id: tenantId })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Interview schedule booked successfully!"));
          setShowInterviewModal(false);
          fetchData();
        } else {
          toast.error(data.error);
        }
      });
  };

  const handleFeedbackSubmit = (e) => {
    e.preventDefault();
    fetch(`${apiBaseUrl}/hrms/interviews`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: selectedInterview.id, ...feedbackForm, tenant_id: tenantId })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Interview round feedback captured!"));
          setShowFeedbackModal(false);
          fetchData();
        } else {
          toast.error(data.error);
        }
      });
  };

  // Onboard Flow
  const launchOnboard = (candidate) => {
    // Look up job details to populate department/designation
    const job = jobs.find(j => j.id === candidate.job_opening_id) || {};
    
    setOnboardForm({
      first_name: candidate.first_name || '',
      last_name: candidate.last_name || '',
      email: candidate.email || '',
      phone: candidate.phone || '',
      gender: '',
      dob: '',
      blood_group: '',
      address: '',
      department_id: job.department_id || '',
      designation_id: job.designation_id || '',
      date_of_joining: new Date().toISOString().split('T')[0],
      employment_type: 'Full-time',
      status: 'Active',
      bank_name: '',
      account_number: '',
      ifsc_code: '',
      pan_number: '',
      create_login: true,
      user_role: 'Employee',
      user_password: '',
      assigned_apps: ['hrms']
    });
    
    setSelectedCandidate(candidate);
    setShowOnboardModal(true);
  };

  const handleOnboardSubmit = (e) => {
    e.preventDefault();
    if (!onboardForm.first_name || !onboardForm.last_name || !onboardForm.email) {
      toast.error(_t("First name, last name, and email are required for onboarding."));
      return;
    }
    if (onboardForm.user_password && onboardForm.user_password.length < 6) {
      toast.error(_t("Login password must be at least 6 characters long."));
      return;
    }

    crmFetch(`${apiBaseUrl}/hrms/employees`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...onboardForm,
        assigned_apps: onboardForm.assigned_apps?.length ? onboardForm.assigned_apps : ['hrms'],
        tenant_id: tenantId
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          const ua = data.user_account;
          const pwdHint = ua?.generated_password ? ` | Temp Password: ${ua.generated_password}` : '';
          toast.success(
            ua?.created
              ? `Employee ${data.emp_code} onboarded & Login active (${ua.role})${pwdHint}`
              : `Employee created! Code: ${data.emp_code}`
          );
          setShowOnboardModal(false);
          // Update Candidate stage to Hired
          handleUpdateStage(selectedCandidate.id, 'Hired');
          setShowCandidateDrawer(false);
          fetchData();
        } else {
          toast.error(data.error || "Onboarding failed.");
        }
      });
  };

  const handleCTCChange = (ctcVal) => {
    const ctc = parseFloat(ctcVal) || 0;
    const monthlyGross = Math.round(ctc / 12);
    const basic = Math.round(monthlyGross * 0.5);
    const hra = Math.round(monthlyGross * 0.3);
    const allowances = Math.max(0, monthlyGross - basic - hra);
    const deductions = 1800 + 200;
    const net = Math.max(0, monthlyGross - deductions);

    setOfferForm(prev => ({
      ...prev,
      annual_ctc: ctcVal,
      basic_monthly: basic,
      hra_monthly: hra,
      allowances_monthly: allowances,
      deductions_monthly: deductions,
      net_monthly: net
    }));
  };

  const openOfferModal = (cand) => {
    setSelectedCandidate(cand);
    fetch(`${apiBaseUrl}/hrms/offer_letters?candidate_id=${cand.id}&tenant_id=${tenantId}`)
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data) {
          const d = res.data;
          setOfferForm({
            candidate_id: cand.id,
            job_title: d.job_title || cand.job_title || '',
            department_id: d.department_id || cand.department_id || '',
            designation_id: d.designation_id || cand.designation_id || '',
            joining_date: d.joining_date || '',
            annual_ctc: d.annual_ctc || '',
            basic_monthly: d.basic_monthly || '',
            hra_monthly: d.hra_monthly || '',
            allowances_monthly: d.allowances_monthly || '',
            deductions_monthly: d.deductions_monthly || '',
            net_monthly: d.net_monthly || '',
            work_location: d.work_location || 'Headquarters',
            terms: d.terms || '1. Probation period will be for 3 months from the date of joining.\n2. Notice period is 30 days during probation and 60 days post confirmation.\n3. Working hours: Monday to Friday, 9:30 AM to 6:30 PM.\n4. You will be bound by company policies, confidentiality and non-disclosure standards.',
            status: d.status || 'Issued'
          });
        } else {
          setOfferForm({
            candidate_id: cand.id,
            job_title: cand.job_title || '',
            department_id: cand.department_id || '',
            designation_id: cand.designation_id || '',
            joining_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
            annual_ctc: '',
            basic_monthly: '',
            hra_monthly: '',
            allowances_monthly: '',
            deductions_monthly: '',
            net_monthly: '',
            work_location: 'Headquarters',
            terms: '1. Probation period will be for 3 months from the date of joining.\n2. Notice period is 30 days during probation and 60 days post confirmation.\n3. Working hours: Monday to Friday, 9:30 AM to 6:30 PM.\n4. You will be bound by company policies, confidentiality and non-disclosure standards.',
            status: 'Issued'
          });
        }
        setOfferPreviewMode(false);
        setShowOfferModal(true);
      });
  };

  const handleSaveOffer = (e) => {
    if (e) e.preventDefault();
    if (!offerForm.joining_date) {
      toast.error(_t("Please enter a projected joining date."));
      return;
    }
    fetch(`${apiBaseUrl}/hrms/offer_letters`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...offerForm, candidate_id: selectedCandidate.id, tenant_id: tenantId })
    })
      .then(r => r.json())
      .then(res => {
        if (res.success) {
          toast.success(_t("Offer letter generated successfully!"));
          fetchData();
          setOfferPreviewMode(true);
        } else {
          toast.error(res.error || "Failed to generate offer letter.");
        }
      });
  };

  const handlePrintOffer = () => {
    window.print();
  };

  const openCandidateDrawer = (candidate) => {
    // Get full details
    fetch(`${apiBaseUrl}/hrms/candidates?id=${candidate.id}&tenant_id=${tenantId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setSelectedCandidate(data.data);
          setShowCandidateDrawer(true);
        }
      });
  };

  const filteredDesignations = jobForm.department_id
    ? designations.filter(d => String(d.department_id) === String(jobForm.department_id))
    : designations;

  const filteredOnboardDesignations = onboardForm.department_id
    ? designations.filter(d => String(d.department_id) === String(onboardForm.department_id))
    : designations;

  const inputStyle = {
    width: '100%', padding: '10px 12px', background: 'var(--bg-input)',
    border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
    color: 'var(--text-primary)', fontSize: '13px', outline: 'none'
  };
  const labelStyle = { fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 flex items-center gap-2.5">
              <Briefcase className="h-6 w-6 text-neutral-500" />
              {_t("Recruitment & Candidate Tracking")}
            </h1>
            <Badge variant="outline" className="font-mono text-xs text-neutral-600 dark:text-neutral-300">
              {jobs.length} {_t("jobs •")} {candidates.length} {_t("candidates")}
            </Badge>
          </div>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {_t("Post job openings, manage candidate stages in Kanban view, schedule interview rounds, and disburse offer letters.")}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            className="gap-1.5 border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-xs h-9"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> {_t("Refresh")}
          </Button>

          {isManagementRole(activeRole) && (
            <div>
              {activeTab === 'jobs' && (
                <Button 
                  onClick={() => { setEditingJob(null); setJobForm({ title: '', department_id: '', designation_id: '', description: '', requirements: '', experience_required: '', vacancies: 1, status: 'Open' }); setShowJobModal(true); }}
                  className="gap-1.5 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 text-xs h-9 font-medium shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> {_t("Post Job Opening")}
                </Button>
              )}
              {activeTab === 'pipeline' && (
                <Button 
                  onClick={() => { setCandidateForm({ job_opening_id: '', first_name: '', last_name: '', email: '', phone: '', source: 'Direct', experience_years: 0.0, resume: null }); setShowCandidateModal(true); }}
                  className="gap-1.5 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 text-xs h-9 font-medium shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> {_t("Add Candidate")}
                </Button>
              )}
              {activeTab === 'interviews' && (
                <Button 
                  onClick={() => { setInterviewForm({ candidate_id: '', interviewer_employee_id: '', interview_date: '', round_name: '', status: 'Scheduled' }); setShowInterviewModal(true); }}
                  className="gap-1.5 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 text-xs h-9 font-medium shadow-xs"
                >
                  <Calendar className="h-3.5 w-3.5" /> {_t("Schedule Interview")}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* View Switcher Tabs Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-neutral-900 p-2.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-2xs">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200/60 dark:border-neutral-700/60">
          {[
            { id: 'jobs', label: 'Job Openings', icon: Briefcase, count: jobs.length },
            { id: 'pipeline', label: 'Candidate Pipeline', icon: Users, count: candidates.length },
            { id: 'interviews', label: 'Interviews & Schedules', icon: Calendar, count: interviews.length }
          ].map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-2xs font-semibold'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                <tab.icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  isActive ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100' : 'bg-neutral-200/70 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400'
                }`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <Card className="border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-12 text-center shadow-2xs">
          <div className="flex flex-col items-center gap-3">
            <RefreshCw className="h-6 w-6 animate-spin text-neutral-400" />
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">{_t("Loading recruitment details...")}</p>
          </div>
        </Card>
      ) : (
        <>
          {/* TAB 1: JOB OPENINGS BOARD */}
          {activeTab === 'jobs' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {jobs.length === 0 ? (
                <div className="col-span-full border border-dashed border-neutral-300 dark:border-neutral-700 rounded-xl bg-white dark:bg-neutral-900 p-12 text-center">
                  <div className="flex flex-col items-center gap-3 max-w-sm mx-auto">
                    <div className="h-12 w-12 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-500 border border-neutral-200 dark:border-neutral-700">
                      <Briefcase className="h-6 w-6" />
                    </div>
                    <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">{_t("No Job Vacancies Cataloged")}</h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {_t("Create job positions to begin accepting candidates and scheduling rounds.")}
                    </p>
                    {isManagementRole(activeRole) && (
                      <Button
                        onClick={() => { setEditingJob(null); setJobForm({ title: '', department_id: '', designation_id: '', description: '', requirements: '', experience_required: '', vacancies: 1, status: 'Open' }); setShowJobModal(true); }}
                        className="mt-2 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 text-xs font-medium"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" /> {_t("Post Job Opening")}
                      </Button>
                    )}
                  </div>
                </div>
              ) : jobs.map(job => (
                <Card key={job.id} className="border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:shadow-xs transition-all flex flex-col justify-between shadow-2xs">
                  <CardHeader className="p-4 pb-3 flex flex-row items-start justify-between space-y-0 border-b border-neutral-100 dark:border-neutral-800">
                    <div>
                      <h4 className="font-semibold text-neutral-900 dark:text-neutral-100 text-sm leading-snug">{job.title}</h4>
                      <span className="text-xs text-neutral-500 block mt-0.5">
                        {job.department_name || 'General'} • {job.designation_name || 'Staff'}
                      </span>
                    </div>
                    <Badge variant={job.status === 'Open' ? 'success' : 'secondary'} className="text-[10px]">
                      {job.status}
                    </Badge>
                  </CardHeader>

                  <CardContent className="p-4 pt-3 space-y-3 flex-1">
                    <div className="grid grid-cols-3 gap-2 py-2 border-y border-neutral-100 dark:border-neutral-800 text-xs">
                      <div>
                        <span className="text-[10px] text-neutral-500 uppercase font-medium block">{_t("Exp")}</span>
                        <strong className="text-neutral-800 dark:text-neutral-200 text-xs">{job.experience_required || 'Any'}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-500 uppercase font-medium block">{_t("Vacancies")}</span>
                        <strong className="text-neutral-800 dark:text-neutral-200 text-xs">{job.vacancies}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-500 uppercase font-medium block">{_t("Applied")}</span>
                        <strong className="text-sky-600 dark:text-sky-400 text-xs">{job.candidates_count}</strong>
                      </div>
                    </div>

                    <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-3 leading-relaxed">
                      {job.description || 'No description cataloged.'}
                    </p>
                  </CardContent>

                  {isManagementRole(activeRole) && (
                    <div className="p-3 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 flex items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditJob(job)}
                        className="text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white gap-1 h-8"
                      >
                        <Edit3 className="h-3 w-3" /> {_t("Edit")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteJob(job.id)}
                        className="text-xs text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 gap-1 h-8"
                      >
                        <Trash2 className="h-3 w-3" /> {_t("Delete")}
                      </Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}

          {/* TAB 2: CANDIDATE KANBAN BOARD */}
          {activeTab === 'pipeline' && (
            <div className="flex gap-4 overflow-x-auto pb-4 items-start">
              {stages.map(stage => {
                const stageCandidates = candidates.filter(c => c.stage === stage);
                return (
                  <div key={stage} className="flex-none w-72 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-100/60 dark:bg-neutral-900/40 p-3.5 flex flex-col max-h-[75vh]">
                    {/* Header */}
                    <div className="flex justify-between items-center mb-3">
                      <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full" style={{ background: stageColors[stage] }} />
                        {stage}
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold border border-neutral-200/60 dark:border-neutral-700">
                        {stageCandidates.length}
                      </span>
                    </div>

                    {/* Cards Scroll */}
                    <div className="flex flex-col gap-2.5 overflow-y-auto flex-1 min-h-[220px]">
                      {stageCandidates.length === 0 ? (
                        <div className="text-center py-8 text-neutral-400 text-xs border border-dashed border-neutral-300 dark:border-neutral-800 rounded-lg bg-white/40 dark:bg-neutral-900/30">
                          {_t("No candidates")}
                        </div>
                      ) : stageCandidates.map(cand => (
                        <div 
                          key={cand.id} 
                          onClick={() => openCandidateDrawer(cand)}
                          className="bg-white dark:bg-neutral-800/90 border border-neutral-200/80 dark:border-neutral-700/80 rounded-lg p-3 cursor-pointer transition-all shadow-2xs hover:border-neutral-400 dark:hover:border-neutral-500 flex flex-col gap-2"
                        >
                          <div>
                            <span className="font-semibold text-neutral-900 dark:text-neutral-100 text-xs block">
                              {cand.first_name} {cand.last_name}
                            </span>
                            <span className="text-[11px] text-sky-600 dark:text-sky-400 block font-medium mt-0.5">
                              {cand.job_title}
                            </span>
                          </div>

                          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex flex-col gap-1">
                            <span className="flex items-center gap-1.5 truncate"><Mail className="h-3 w-3 shrink-0" /> {cand.email}</span>
                            <span className="flex items-center gap-1.5"><Briefcase className="h-3 w-3 shrink-0" /> {_t("Exp:")} {cand.experience_years} {_t("Years")}</span>
                          </div>

                          {cand.resume_path && (
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1 pt-1 border-t border-neutral-100 dark:border-neutral-700/60">
                              <FileText className="h-3 w-3" /> {_t("Resume Attached")}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: INTERVIEW TIMELINE */}
          {activeTab === 'interviews' && (
            <Card className="border border-neutral-200/80 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900 overflow-hidden shadow-2xs">
              <div className="p-4 border-b border-neutral-200/80 dark:border-neutral-800 flex items-center justify-between">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-sky-500" />
                  {_t("Scheduled Interviews Dashboard")}
                </h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-neutral-800 dark:text-neutral-200">
                  <thead className="bg-neutral-50/70 dark:bg-neutral-800/50 text-[11px] uppercase tracking-wider text-neutral-600 dark:text-neutral-400 border-b border-neutral-200/80 dark:border-neutral-800 font-mono">
                    <tr>
                      <th className="px-4 py-3">{_t("Candidate")}</th>
                      <th className="px-4 py-3">{_t("Job Opening")}</th>
                      <th className="px-4 py-3">{_t("Scheduled Date & Time")}</th>
                      <th className="px-4 py-3">{_t("Round Name")}</th>
                      <th className="px-4 py-3">{_t("Assigned Interviewer")}</th>
                      <th className="px-4 py-3">{_t("Status")}</th>
                      <th className="px-4 py-3">{_t("Rating & Feedback")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200/60 dark:divide-neutral-800/60">
                    {interviews.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="text-center py-10 text-neutral-500">
                          {_t("No interviews scheduled. Book a round to start.")}
                        </td>
                      </tr>
                    ) : interviews.map(int => {
                      const dateObj = new Date(int.interview_date);
                      return (
                        <tr key={int.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40 transition-colors">
                          <td 
                            onClick={() => openCandidateDrawer({ id: int.candidate_id })} 
                            className="px-4 py-3 cursor-pointer"
                            title={_t("Click to view candidate info & resume")}
                          >
                            <span className="font-semibold text-sky-600 dark:text-sky-400 block hover:underline">
                              {int.candidate_first_name} {int.candidate_last_name}
                            </span>
                            <span className="text-[11px] text-neutral-500 block">{int.candidate_email}</span>
                          </td>
                          <td className="px-4 py-3">{int.job_title}</td>
                          <td className="px-4 py-3">
                            <strong className="text-neutral-900 dark:text-neutral-100 block">{dateObj.toLocaleDateString()}</strong>
                            <span className="text-[11px] text-neutral-500">{dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          </td>
                          <td className="px-4 py-3 font-semibold">{int.round_name}</td>
                          <td className="px-4 py-3">{int.interviewer_name}</td>
                          <td className="px-4 py-3">
                            <Badge variant={int.status === 'Completed' ? 'success' : int.status === 'Cancelled' ? 'destructive' : 'secondary'}>
                              {int.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            {int.status === 'Completed' ? (
                              <div className="flex flex-col gap-1">
                                <div className="flex gap-0.5 text-amber-500">
                                  {[1, 2, 3, 4, 5].map(star => (
                                    <Star key={star} className="h-3 w-3" fill={star <= int.rating ? 'currentColor' : 'none'} />
                                  ))}
                                </div>
                                <span className="text-[11px] text-neutral-500 max-w-[180px] truncate block">
                                  {int.feedback || '—'}
                                </span>
                              </div>
                            ) : (
                              isManagementRole(activeRole) && (
                                <Button 
                                  size="sm"
                                  onClick={() => { setSelectedInterview(int); setFeedbackForm({ rating: 3, feedback: '', status: 'Completed' }); setShowFeedbackModal(true); }}
                                  className="h-7 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 font-medium px-2.5 shadow-2xs"
                                >
                                  {_t("Submit Feedback")}
                                </Button>
                              )
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {/* JOB POST/EDIT MODAL */}
      <Dialog open={showJobModal} onClose={() => setShowJobModal(false)} maxWidth="lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-neutral-500" />
            {editingJob ? _t("Edit Job Opening") : _t("Post New Job Opening")}
          </DialogTitle>
          <DialogDescription>
            {_t("Specify role title, target department, required experience, and vacancy quota.")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleJobSubmit} className="space-y-4 text-xs mt-2">
          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Job Title *")}</label>
            <Input 
              value={jobForm.title} 
              onChange={e => setJobForm({ ...jobForm, title: e.target.value })} 
              required 
              placeholder={_t("e.g. Senior Frontend Developer")}
              className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
            />
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Department")}</label>
              <Select 
                value={jobForm.department_id} 
                onChange={e => setJobForm({ ...jobForm, department_id: e.target.value, designation_id: '' })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              >
                <option value="">{_t("Select Department")}</option>
                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </div>
            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Designation")}</label>
              <Select 
                value={jobForm.designation_id} 
                onChange={e => setJobForm({ ...jobForm, designation_id: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              >
                <option value="">{_t("Select Designation")}</option>
                {filteredDesignations.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Experience Required")}</label>
              <Input 
                value={jobForm.experience_required} 
                onChange={e => setJobForm({ ...jobForm, experience_required: e.target.value })} 
                placeholder={_t("e.g. 2-5 Years")} 
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>
            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Vacancies")}</label>
              <Input 
                type="number" 
                min="1" 
                value={jobForm.vacancies} 
                onChange={e => setJobForm({ ...jobForm, vacancies: e.target.value })} 
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Job Description")}</label>
            <textarea 
              className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/50 px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100 min-h-[70px] resize-y" 
              value={jobForm.description} 
              onChange={e => setJobForm({ ...jobForm, description: e.target.value })} 
              placeholder={_t("Overview of duties and team culture...")}
            />
          </div>

          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Requirements")}</label>
            <textarea 
              className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/50 px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100 min-h-[60px] resize-y" 
              value={jobForm.requirements} 
              onChange={e => setJobForm({ ...jobForm, requirements: e.target.value })} 
              placeholder={_t("Key skills, qualifications, certifications...")} 
            />
          </div>
          
          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Status")}</label>
            <Select 
              value={jobForm.status} 
              onChange={e => setJobForm({ ...jobForm, status: e.target.value })}
              className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
            >
              <option value="Open">{_t("Open")}</option>
              <option value="Closed">{_t("Closed")}</option>
              <option value="Draft">{_t("Draft")}</option>
            </Select>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowJobModal(false)} className="border-neutral-200 dark:border-neutral-800">
              {_t("Cancel")}
            </Button>
            <Button type="submit" className="bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 font-medium">
              {editingJob ? _t("Update Job") : _t("Post Job")}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* CANDIDATE POST MODAL */}
      <Dialog open={showCandidateModal} onClose={() => setShowCandidateModal(false)} maxWidth="lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-neutral-500" />
            {_t("Add New Candidate")}
          </DialogTitle>
          <DialogDescription>
            {_t("Enter applicant details, map to an open vacancy, and attach their resume.")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleCandidateSubmit} className="space-y-4 text-xs mt-2">
          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Target Job Opening *")}</label>
            <Select 
              value={candidateForm.job_opening_id} 
              onChange={e => setCandidateForm({ ...candidateForm, job_opening_id: e.target.value })} 
              required
              className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
            >
              <option value="">{_t("Select Opening")}</option>
              {jobs.filter(j => j.status === 'Open').map(j => <option key={j.id} value={j.id}>{j.title}</option>)}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("First Name *")}</label>
              <Input 
                value={candidateForm.first_name} 
                onChange={e => setCandidateForm({ ...candidateForm, first_name: e.target.value })} 
                required 
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>
            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Last Name *")}</label>
              <Input 
                value={candidateForm.last_name} 
                onChange={e => setCandidateForm({ ...candidateForm, last_name: e.target.value })} 
                required 
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Email Address *")}</label>
              <Input 
                type="email" 
                value={candidateForm.email} 
                onChange={e => setCandidateForm({ ...candidateForm, email: e.target.value })} 
                required 
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>
            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Phone Number")}</label>
              <Input 
                value={candidateForm.phone} 
                onChange={e => setCandidateForm({ ...candidateForm, phone: e.target.value })} 
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Experience (Years)")}</label>
              <Input 
                type="number" 
                step="0.5" 
                min="0" 
                value={candidateForm.experience_years} 
                onChange={e => setCandidateForm({ ...candidateForm, experience_years: e.target.value })} 
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              />
            </div>
            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Application Source")}</label>
              <Select 
                value={candidateForm.source} 
                onChange={e => setCandidateForm({ ...candidateForm, source: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              >
                <option value="Direct">{_t("Direct Applicant")}</option>
                <option value="LinkedIn">{_t("LinkedIn Job Post")}</option>
                <option value="Referral">{_t("Employee Referral")}</option>
                <option value="Careers Website">{_t("Company Careers Page")}</option>
                <option value="Recruitment Agency">{_t("External Headhunter")}</option>
              </Select>
            </div>
          </div>

          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Resume File (PDF/Word)")}</label>
            <input 
              type="file" 
              accept=".pdf, .doc, .docx" 
              onChange={e => setCandidateForm({ ...candidateForm, resume: e.target.files[0] })} 
              className="text-xs text-neutral-600 dark:text-neutral-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-medium file:bg-neutral-100 dark:file:bg-neutral-800 file:text-neutral-800 dark:file:text-neutral-200 hover:file:bg-neutral-200 cursor-pointer"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowCandidateModal(false)} className="border-neutral-200 dark:border-neutral-800">
              {_t("Cancel")}
            </Button>
            <Button type="submit" className="bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 font-medium">
              {_t("Add Candidate")}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* SCHEDULE INTERVIEW MODAL */}
      <Dialog open={showInterviewModal} onClose={() => setShowInterviewModal(false)} maxWidth="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-neutral-500" />
            {_t("Schedule Interview Round")}
          </DialogTitle>
          <DialogDescription>
            {_t("Assign an internal interviewer and book a date and time slot for evaluation.")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleInterviewSubmit} className="space-y-4 text-xs mt-2">
          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Select Candidate *")}</label>
            <Select 
              value={interviewForm.candidate_id} 
              onChange={e => setInterviewForm({ ...interviewForm, candidate_id: e.target.value })} 
              required
              className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
            >
              <option value="">{_t("Select Candidate")}</option>
              {candidates.filter(c => c.stage !== 'Hired' && c.stage !== 'Rejected').map(c => <option key={c.id} value={c.id}>{c.first_name} {c.last_name} ({c.job_title})</option>)}
            </Select>
          </div>

          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Assign Interviewer *")}</label>
            <Select 
              value={interviewForm.interviewer_employee_id} 
              onChange={e => setInterviewForm({ ...interviewForm, interviewer_employee_id: e.target.value })} 
              required
              className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
            >
              <option value="">{_t("Select Employee")}</option>
              {employees.map(emp => <option key={emp.id} value={emp.id}>{emp.first_name} {emp.last_name} ({emp.designation_name || 'Staff'})</option>)}
            </Select>
          </div>

          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Interview Date & Time *")}</label>
            <Input 
              type="datetime-local" 
              value={interviewForm.interview_date} 
              onChange={e => setInterviewForm({ ...interviewForm, interview_date: e.target.value })} 
              required 
              className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
            />
          </div>

          <div>
            <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Round Name *")}</label>
            <Input 
              value={interviewForm.round_name} 
              onChange={e => setInterviewForm({ ...interviewForm, round_name: e.target.value })} 
              placeholder={_t("e.g. Technical Round 1 / System Architecture")} 
              required 
              className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowInterviewModal(false)} className="border-neutral-200 dark:border-neutral-800">
              {_t("Cancel")}
            </Button>
            <Button type="submit" className="bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 font-medium">
              {_t("Schedule Round")}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* SUBMIT FEEDBACK MODAL */}
      {selectedInterview && (
        <Dialog open={showFeedbackModal} onClose={() => setShowFeedbackModal(false)} maxWidth="md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Star className="h-5 w-5 text-amber-500" />
              {_t("Record Interview Feedback")}
            </DialogTitle>
            <DialogDescription>
              {_t("Score the candidate performance and log detailed technical observations.")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleFeedbackSubmit} className="space-y-4 text-xs mt-2">
            <div className="flex flex-col items-center gap-2 py-3 bg-neutral-50 dark:bg-neutral-800/40 rounded-xl border border-neutral-200/80 dark:border-neutral-700/80">
              <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">{_t("Overall Score Rating")}</span>
              <div className="flex gap-2 text-amber-500">
                {[1, 2, 3, 4, 5].map(star => (
                  <button key={star} type="button" onClick={() => setFeedbackForm({ ...feedbackForm, rating: star })} className="focus:outline-hidden hover:scale-110 transition-transform">
                    <Star className="h-7 w-7" fill={star <= feedbackForm.rating ? _t("currentColor") : _t("none")} />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Feedback Comments & Assessment")}</label>
              <textarea 
                className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/50 px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100 min-h-[90px] resize-y" 
                value={feedbackForm.feedback} 
                onChange={e => setFeedbackForm({ ...feedbackForm, feedback: e.target.value })} 
                placeholder={_t("Detail candidate performance, problem-solving skills, culture fit...")} 
                required 
              />
            </div>
            
            <div>
              <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">{_t("Interview Status")}</label>
              <Select 
                value={feedbackForm.status} 
                onChange={e => setFeedbackForm({ ...feedbackForm, status: e.target.value })}
                className="bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-800"
              >
                <option value="Completed">{_t("Completed / Passed")}</option>
                <option value="Cancelled">{_t("Cancelled")}</option>
              </Select>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowFeedbackModal(false)} className="border-neutral-200 dark:border-neutral-800">
                {_t("Cancel")}
              </Button>
              <Button type="submit" className="bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-white dark:text-neutral-900 font-medium">
                {_t("Record Feedback")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}

      {/* CANDIDATE DETAIL DRAWER */}
      {showCandidateDrawer && selectedCandidate && createPortal(
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity">
          <div className="fixed inset-0" onClick={() => setShowCandidateDrawer(false)} />
          <div className="relative z-10 w-full max-w-md h-full bg-white dark:bg-neutral-900 border-l border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col">
            {/* Header */}
            <div className="p-4 px-5 border-b border-neutral-200 dark:border-neutral-800 flex justify-between items-center bg-neutral-50/50 dark:bg-neutral-900">
              <div>
                <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {selectedCandidate.first_name} {selectedCandidate.last_name}
                </h3>
                <span className="text-xs text-neutral-500">{_t("Candidate Application Details")}</span>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setShowCandidateDrawer(false)} className="h-8 w-8 text-neutral-500 hover:text-neutral-900 dark:hover:text-white">
                <X size={18} />
              </Button>
            </div>

            {/* Details */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Job Apply Card */}
              <div className="p-4 bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700/80 rounded-lg">
                <span className="text-[11px] text-neutral-500 uppercase font-semibold tracking-wider block">{_t("Applying For")}</span>
                <span className="text-sm font-semibold text-neutral-900 dark:text-white block mt-1">{selectedCandidate.job_title}</span>
                <div className="flex justify-between items-center mt-3 pt-3 border-t border-neutral-200 dark:border-neutral-700">
                  <span className="text-xs text-neutral-500 font-medium">{_t("Stage Status:")}</span>
                  <Select 
                    value={selectedCandidate.stage} 
                    onChange={e => handleUpdateStage(selectedCandidate.id, e.target.value)}
                    className="w-auto h-8 text-xs font-medium"
                    disabled={isStaffRole(activeRole)}
                  >
                    {stages.map(st => <option key={st} value={st}>{st}</option>)}
                  </Select>
                </div>
              </div>

              {/* Personal Details */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-300 shrink-0">
                    <Mail size={15} />
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-500 block">{_t("Email Address")}</span>
                    <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">{selectedCandidate.email}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-300 shrink-0">
                    <Phone size={15} />
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-500 block">{_t("Phone Number")}</span>
                    <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">{selectedCandidate.phone || '—'}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-300 shrink-0">
                    <Briefcase size={15} />
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-500 block">{_t("Experience & Source")}</span>
                    <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">{selectedCandidate.experience_years} {_t("Years ·")} {selectedCandidate.source}</span>
                  </div>
                </div>
              </div>

              {/* Resume File */}
              {selectedCandidate.resume_path ? (
                <a 
                  href={`${apiBaseUrl}/${selectedCandidate.resume_path}`}
                  target="_blank" 
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-lg text-emerald-700 dark:text-emerald-400 text-xs font-medium hover:bg-emerald-100/60 dark:hover:bg-emerald-950/40 transition-colors"
                >
                  <FileText size={15} />
                  {_t("Download / View Candidate Resume")}
                  <ExternalLink size={12} />
                </a>
              ) : (
                <div className="text-center p-3 bg-neutral-50 dark:bg-neutral-800/40 border border-dashed border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-400 text-xs">
                  {_t("No resume file uploaded for applicant.")}
                </div>
              )}

              {/* Candidate Interviews Timeline */}
              <div className="border-t border-neutral-200 dark:border-neutral-800 pt-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-3">{_t("Interview History Logs")}</h4>
                
                {interviews.filter(i => i.candidate_id === selectedCandidate.id).length === 0 ? (
                  <span className="text-xs text-neutral-400">{_t("No interview rounds logged yet.")}</span>
                ) : (
                  <div className="space-y-2.5">
                    {interviews.filter(i => i.candidate_id === selectedCandidate.id).map(int => (
                      <div key={int.id} className="p-3 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs space-y-1">
                        <div className="flex justify-between items-center">
                          <strong className="text-neutral-900 dark:text-white font-medium">{int.round_name}</strong>
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${int.status === 'Completed' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'}`}>
                            {int.status}
                          </span>
                        </div>
                        <div className="text-neutral-500 text-[11px]">
                          {_t("Interviewer:")} {int.interviewer_name} · {new Date(int.interview_date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                        </div>
                        {int.status === 'Completed' && (
                          <div className="border-t border-neutral-200 dark:border-neutral-700/80 mt-2 pt-2">
                            <div className="flex gap-1 text-amber-500 mb-1">
                              {[1,2,3,4,5].map(s => <Star key={s} size={11} fill={s <= int.rating ? 'currentColor' : 'none'} />)}
                            </div>
                            <span className="text-neutral-600 dark:text-neutral-300 italic text-[11px]">"{int.feedback}"</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Actions Footer */}
            {isManagementRole(activeRole) && (
              <div className="p-4 border-t border-neutral-200 dark:border-neutral-800 flex gap-2 bg-neutral-50/50 dark:bg-neutral-900">
                <Button 
                  variant="outline"
                  size="sm"
                  onClick={() => { setInterviewForm(prev => ({ ...prev, candidate_id: selectedCandidate.id, round_name: '', interview_date: '' })); setShowInterviewModal(true); }}
                  className="flex-1 text-xs"
                >
                  {_t("Schedule Round")}
                </Button>

                <Button 
                  variant="outline"
                  size="sm"
                  onClick={() => openOfferModal(selectedCandidate)}
                  className="flex-1 text-xs gap-1.5"
                >
                  <FileText size={13} />
                  {selectedCandidate.stage === 'Offered' ? _t("View Offer") : _t("Make Offer")}
                </Button>
                
                {selectedCandidate.stage === 'Offered' && (
                  <Button 
                    size="sm"
                    onClick={() => launchOnboard(selectedCandidate)}
                    className="flex-1 text-xs gap-1.5 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900 font-medium"
                  >
                    <UserCheck size={13} />
                    {_t("Hire & Onboard")}
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* HIRE & ONBOARD MODAL */}
      {showOnboardModal && selectedCandidate && (
        <Dialog isOpen={showOnboardModal} onClose={() => setShowOnboardModal(false)} maxWidth="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{_t("Employee Onboarding Creation")}</DialogTitle>
            <DialogDescription>
              {_t("Onboarding candidate")} <span className="font-semibold text-neutral-900 dark:text-white">{selectedCandidate.first_name} {selectedCandidate.last_name}</span>. Position and applicant parameters are pre-filled.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleOnboardSubmit} className="space-y-4 pt-2">
            {/* Personal Info */}
            <div>
              <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider mb-2">{_t("Personal Details")}</h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("First Name *")}</label>
                  <Input value={onboardForm.first_name} onChange={e => setOnboardForm({ ...onboardForm, first_name: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Last Name *")}</label>
                  <Input value={onboardForm.last_name} onChange={e => setOnboardForm({ ...onboardForm, last_name: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Email Address *")}</label>
                  <Input type="email" value={onboardForm.email} onChange={e => setOnboardForm({ ...onboardForm, email: e.target.value })} required />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Phone Number")}</label>
                  <Input value={onboardForm.phone} onChange={e => setOnboardForm({ ...onboardForm, phone: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Gender")}</label>
                  <Select value={onboardForm.gender} onChange={e => setOnboardForm({ ...onboardForm, gender: e.target.value })}>
                    <option value="">{_t("Select")}</option>
                    <option value="Male">{_t("Male")}</option>
                    <option value="Female">{_t("Female")}</option>
                    <option value="Other">{_t("Other")}</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Date of Birth")}</label>
                  <Input type="date" value={onboardForm.dob} onChange={e => setOnboardForm({ ...onboardForm, dob: e.target.value })} />
                </div>
                <div className="col-span-2 space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Blood Group")}</label>
                  <Input value={onboardForm.blood_group} onChange={e => setOnboardForm({ ...onboardForm, blood_group: e.target.value })} placeholder="e.g. B+" />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Residential Address")}</label>
              <textarea 
                className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-400 min-h-[50px]"
                value={onboardForm.address} 
                onChange={e => setOnboardForm({ ...onboardForm, address: e.target.value })} 
              />
            </div>

            {/* Job Info */}
            <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3">
              <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider mb-2">{_t("Job Configurations")}</h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Department")}</label>
                  <Select value={onboardForm.department_id} onChange={e => setOnboardForm({ ...onboardForm, department_id: e.target.value, designation_id: '' })}>
                    <option value="">{_t("Select Department")}</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Designation")}</label>
                  <Select value={onboardForm.designation_id} onChange={e => setOnboardForm({ ...onboardForm, designation_id: e.target.value })}>
                    <option value="">{_t("Select Designation")}</option>
                    {filteredOnboardDesignations.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Date of Joining")}</label>
                  <Input type="date" value={onboardForm.date_of_joining} onChange={e => setOnboardForm({ ...onboardForm, date_of_joining: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Employment Type")}</label>
                  <Select value={onboardForm.employment_type} onChange={e => setOnboardForm({ ...onboardForm, employment_type: e.target.value })}>
                    <option value="Full-time">{_t("Full-time")}</option>
                    <option value="Part-time">{_t("Part-time")}</option>
                    <option value="Contract">{_t("Contract")}</option>
                    <option value="Intern">{_t("Intern")}</option>
                  </Select>
                </div>
              </div>
            </div>

            {/* Bank Info */}
            <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3">
              <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider mb-2">{_t("Bank Account Details")}</h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Bank Name")}</label>
                  <Input value={onboardForm.bank_name} onChange={e => setOnboardForm({ ...onboardForm, bank_name: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Account Number")}</label>
                  <Input value={onboardForm.account_number} onChange={e => setOnboardForm({ ...onboardForm, account_number: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("IFSC Code")}</label>
                  <Input value={onboardForm.ifsc_code} onChange={e => setOnboardForm({ ...onboardForm, ifsc_code: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("PAN Number")}</label>
                  <Input value={onboardForm.pan_number} onChange={e => setOnboardForm({ ...onboardForm, pan_number: e.target.value })} />
                </div>
              </div>
            </div>

            {/* System Login Access */}
            <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">{_t("System Login Access")}</h4>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(onboardForm.create_login)}
                    onChange={e => setOnboardForm({ ...onboardForm, create_login: e.target.checked })}
                    className="h-4 w-4 rounded border-neutral-300"
                  />
                  <span>{_t("Create User Account")}</span>
                </label>
              </div>
              {onboardForm.create_login && (
                <div className="space-y-2.5 p-3 rounded-lg bg-neutral-50 dark:bg-neutral-900/40 border border-neutral-200 dark:border-neutral-800">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Login Role")}</label>
                      <Select value={onboardForm.user_role} onChange={e => setOnboardForm({ ...onboardForm, user_role: e.target.value })}>
                        {ERP_ROLE_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Initial Password")}</label>
                      <Input
                        type="password"
                        value={onboardForm.user_password}
                        onChange={e => setOnboardForm({ ...onboardForm, user_password: e.target.value })}
                        placeholder={_t("Blank = auto-generate")}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {APP_OPTIONS.map(app => {
                      const active = (onboardForm.assigned_apps || []).includes(app.id);
                      return (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() => setOnboardForm(prev => {
                            const curr = prev.assigned_apps || ['hrms'];
                            return { ...prev, assigned_apps: active ? curr.filter(a => a !== app.id) : [...curr, app.id] };
                          })}
                          className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                            active
                              ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900 dark:border-white'
                              : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 border-neutral-300 dark:border-neutral-700'
                          }`}
                        >
                          {app.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter className="pt-3">
              <Button type="button" variant="outline" onClick={() => setShowOnboardModal(false)}>{_t("Cancel")}</Button>
              <Button type="submit" className="bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900">{_t("Confirm Hire & Onboard")}</Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}

      {/* OFFER LETTER MODAL & PRINTABLE TEMPLATE */}
      {showOfferModal && selectedCandidate && (
        <Dialog isOpen={showOfferModal} onClose={() => setShowOfferModal(false)} maxWidth={offerPreviewMode ? 'max-w-4xl' : 'max-w-2xl'}>
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle>{offerPreviewMode ? _t("Official Offer Letter Preview") : _t("Configure Offer Letter")}</DialogTitle>
                <DialogDescription>
                  {_t("Candidate:")} {selectedCandidate.first_name} {selectedCandidate.last_name} ({selectedCandidate.email})
                </DialogDescription>
              </div>
              <div className="flex items-center gap-2 mr-6">
                <Button 
                  type="button" 
                  variant="outline"
                  size="sm"
                  onClick={() => setOfferPreviewMode(!offerPreviewMode)} 
                  className="text-xs font-medium"
                >
                  {offerPreviewMode ? _t("⚙️ Edit Parameters") : _t("👁️ View Document Preview")}
                </Button>
                {offerPreviewMode && (
                  <Button 
                    size="sm"
                    onClick={handlePrintOffer} 
                    className="text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <Printer size={13} /> {_t("Print / Save PDF")}
                  </Button>
                )}
              </div>
            </div>
          </DialogHeader>

          {!offerPreviewMode ? (
            <form onSubmit={handleSaveOffer} className="space-y-4 pt-2">
              {/* Position Details */}
              <div>
                <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider mb-2">{_t("Position & Role")}</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Job Title / Role *")}</label>
                    <Input value={offerForm.job_title} onChange={e => setOfferForm({ ...offerForm, job_title: e.target.value })} required />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Work Location")}</label>
                    <Input value={offerForm.work_location} onChange={e => setOfferForm({ ...offerForm, work_location: e.target.value })} placeholder={_t("e.g. Corporate Office / Remote")} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Department")}</label>
                    <Select value={offerForm.department_id} onChange={e => setOfferForm({ ...offerForm, department_id: e.target.value })}>
                      <option value="">{_t("Select Department")}</option>
                      {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Designation")}</label>
                    <Select value={offerForm.designation_id} onChange={e => setOfferForm({ ...offerForm, designation_id: e.target.value })}>
                      <option value="">{_t("Select Designation")}</option>
                      {designations.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Projected Date of Joining *")}</label>
                    <Input type="date" value={offerForm.joining_date} onChange={e => setOfferForm({ ...offerForm, joining_date: e.target.value })} required />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Offer Status")}</label>
                    <Select value={offerForm.status} onChange={e => setOfferForm({ ...offerForm, status: e.target.value })}>
                      <option value="Draft">{_t("Draft")}</option>
                      <option value="Issued">{_t("Issued (Move to Offered)")}</option>
                      <option value="Accepted">{_t("Accepted by Candidate")}</option>
                      <option value="Declined">{_t("Declined")}</option>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Compensation & Structure */}
              <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3">
                <h4 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider mb-2">{_t("Compensation Structure (₹)")}</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Annual CTC (₹) *")}</label>
                    <Input 
                      type="number" 
                      value={offerForm.annual_ctc} 
                      onChange={e => handleCTCChange(e.target.value)} 
                      placeholder="e.g. 600000" 
                      required 
                      className="font-medium"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Estimated Monthly Gross")}</label>
                    <Input value={offerForm.annual_ctc ? Math.round(offerForm.annual_ctc / 12) : 0} disabled className="bg-neutral-50 dark:bg-neutral-800" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Basic Salary (Monthly)")}</label>
                    <Input type="number" value={offerForm.basic_monthly} onChange={e => setOfferForm({ ...offerForm, basic_monthly: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("HRA (Monthly)")}</label>
                    <Input type="number" value={offerForm.hra_monthly} onChange={e => setOfferForm({ ...offerForm, hra_monthly: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Special / Other Allowances")}</label>
                    <Input type="number" value={offerForm.allowances_monthly} onChange={e => setOfferForm({ ...offerForm, allowances_monthly: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Monthly Deductions (PF, PT)")}</label>
                    <Input type="number" value={offerForm.deductions_monthly} onChange={e => setOfferForm({ ...offerForm, deductions_monthly: e.target.value })} />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Estimated Net In-Hand Monthly Pay")}</label>
                    <Input value={offerForm.net_monthly} onChange={e => setOfferForm({ ...offerForm, net_monthly: e.target.value })} className="font-semibold text-emerald-600 dark:text-emerald-400" />
                  </div>
                </div>
              </div>

              {/* Terms & Conditions */}
              <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{_t("Offer Terms & Conditions")}</label>
                <textarea 
                  className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-400 min-h-[70px]"
                  value={offerForm.terms} 
                  onChange={e => setOfferForm({ ...offerForm, terms: e.target.value })} 
                />
              </div>

              <DialogFooter className="pt-3">
                <Button type="button" variant="outline" onClick={() => setShowOfferModal(false)}>{_t("Close")}</Button>
                <Button type="button" variant="outline" onClick={() => setOfferPreviewMode(true)}>{_t("Preview Letter")}</Button>
                <Button type="submit" className="bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900">{_t("Save & Issue Offer Letter")}</Button>
              </DialogFooter>
            </form>
          ) : (
            /* CLEAN PRINTABLE OFFER LETTER DOCUMENT */
            <div className="space-y-4 pt-2">
              <div id="printable-offer-letter" className="bg-white text-neutral-900 p-8 rounded-lg border border-neutral-200 shadow-sm leading-relaxed text-xs">
                {/* Company Header */}
                <div className="border-b-2 border-neutral-800 pb-4 mb-5 flex justify-between items-start">
                  <div>
                    <h1 className="text-xl font-bold tracking-tight text-neutral-900">{_t("SAR SOFTWARE SOLUTIONS")}</h1>
                    <div className="text-[11px] text-neutral-500 mt-0.5">{_t("Human Resources & Talent Acquisition Operations")}</div>
                  </div>
                  <div className="text-right text-[11px] text-neutral-600 space-y-0.5">
                    <div><span className="font-semibold">{_t("Ref:")}</span> {_t("SAR/OFF/")}{new Date().getFullYear()}/{String(selectedCandidate.id).padStart(4, '0')}</div>
                    <div><span className="font-semibold">{_t("Date:")}</span> {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
                  </div>
                </div>

                {/* Candidate Addressee */}
                <div className="mb-4 text-xs text-neutral-700 space-y-0.5">
                  <div>{_t("To,")}</div>
                  <div className="font-bold text-sm text-neutral-900">{selectedCandidate.first_name} {selectedCandidate.last_name}</div>
                  <div>{_t("Email:")} {selectedCandidate.email}</div>
                  <div>{_t("Contact:")} {selectedCandidate.phone || 'N/A'}</div>
                </div>

                {/* Subject */}
                <div className="font-semibold text-xs text-neutral-900 mb-3 bg-neutral-100 p-2 rounded">
                  {_t("Subject: Offer of Employment for the position of")} {offerForm.job_title || 'Team Member'}
                </div>

                {/* Opening Paragraph */}
                <p className="text-xs text-neutral-700 mb-4">
                  {_t("Dear")} <strong>{selectedCandidate.first_name}</strong>,<br/>
                  {_t("We are pleased to offer you the position of")} <strong>{offerForm.job_title}</strong> {_t("at")} <strong>{_t("SAR Software Solutions")}</strong>. We were very impressed by your qualifications and believe your skills will be a valuable addition to our team.
                </p>

                {/* Key Details Table */}
                <table className="w-full border-collapse mb-5 text-xs">
                  <tbody>
                    <tr className="bg-neutral-50 border border-neutral-200">
                      <td className="p-2 px-3 font-semibold w-1/3 text-neutral-600">{_t("Designation")}</td>
                      <td className="p-2 px-3 font-bold text-neutral-900">{offerForm.job_title}</td>
                    </tr>
                    <tr className="border border-neutral-200">
                      <td className="p-2 px-3 font-semibold text-neutral-600">{_t("Department")}</td>
                      <td className="p-2 px-3 text-neutral-900">
                        {departments.find(d => String(d.id) === String(offerForm.department_id))?.name || 'General Operations'}
                      </td>
                    </tr>
                    <tr className="bg-neutral-50 border border-neutral-200">
                      <td className="p-2 px-3 font-semibold text-neutral-600">{_t("Work Location")}</td>
                      <td className="p-2 px-3 text-neutral-900">{offerForm.work_location || 'Headquarters'}</td>
                    </tr>
                    <tr className="border border-neutral-200">
                      <td className="p-2 px-3 font-semibold text-neutral-600">{_t("Date of Joining")}</td>
                      <td className="p-2 px-3 font-bold text-neutral-900">
                        {offerForm.joining_date ? new Date(offerForm.joining_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'To be mutually agreed'}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Salary Structure Annexure */}
                <h4 className="text-xs font-bold text-neutral-900 uppercase tracking-wide mb-2">{_t("Annexure A: Compensation & Benefits Structure")}</h4>
                <table className="w-full border-collapse mb-5 text-xs">
                  <thead>
                    <tr className="bg-neutral-900 text-white">
                      <th className="p-2 px-3 text-left font-semibold">{_t("Salary Component")}</th>
                      <th className="p-2 px-3 text-right font-semibold">{_t("Monthly (₹)")}</th>
                      <th className="p-2 px-3 text-right font-semibold">{_t("Annual (₹)")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-neutral-200">
                      <td className="p-2 px-3">{_t("Basic Salary")}</td>
                      <td className="p-2 px-3 text-right font-medium">₹{Number(offerForm.basic_monthly || 0).toLocaleString('en-IN')}</td>
                      <td className="p-2 px-3 text-right font-medium">₹{(Number(offerForm.basic_monthly || 0) * 12).toLocaleString('en-IN')}</td>
                    </tr>
                    <tr className="border-b border-neutral-200 bg-neutral-50">
                      <td className="p-2 px-3">{_t("House Rent Allowance (HRA)")}</td>
                      <td className="p-2 px-3 text-right font-medium">₹{Number(offerForm.hra_monthly || 0).toLocaleString('en-IN')}</td>
                      <td className="p-2 px-3 text-right font-medium">₹{(Number(offerForm.hra_monthly || 0) * 12).toLocaleString('en-IN')}</td>
                    </tr>
                    <tr className="border-b border-neutral-200">
                      <td className="p-2 px-3">{_t("Special & Flexi Allowances")}</td>
                      <td className="p-2 px-3 text-right font-medium">₹{Number(offerForm.allowances_monthly || 0).toLocaleString('en-IN')}</td>
                      <td className="p-2 px-3 text-right font-medium">₹{(Number(offerForm.allowances_monthly || 0) * 12).toLocaleString('en-IN')}</td>
                    </tr>
                    <tr className="border-b-2 border-neutral-300 bg-neutral-100 font-bold">
                      <td className="p-2 px-3 text-neutral-900">{_t("Total Gross Emoluments")}</td>
                      <td className="p-2 px-3 text-right text-neutral-900">₹{Math.round((offerForm.annual_ctc || 0) / 12).toLocaleString('en-IN')}</td>
                      <td className="p-2 px-3 text-right text-neutral-900">₹{Number(offerForm.annual_ctc || 0).toLocaleString('en-IN')}</td>
                    </tr>
                    <tr className="border-b border-neutral-200">
                      <td className="p-2 px-3 text-neutral-500">{_t("Standard Deductions (PF, PT)")}</td>
                      <td className="p-2 px-3 text-right text-rose-600">-₹{Number(offerForm.deductions_monthly || 0).toLocaleString('en-IN')}</td>
                      <td className="p-2 px-3 text-right text-rose-600">-₹{(Number(offerForm.deductions_monthly || 0) * 12).toLocaleString('en-IN')}</td>
                    </tr>
                    <tr className="bg-emerald-50 font-bold border-t-2 border-emerald-300">
                      <td className="p-2 px-3 text-emerald-800">{_t("Net Take-Home Salary (Approx)")}</td>
                      <td className="p-2 px-3 text-right text-emerald-800">₹{Number(offerForm.net_monthly || 0).toLocaleString('en-IN')}</td>
                      <td className="p-2 px-3 text-right text-emerald-800">₹{(Number(offerForm.net_monthly || 0) * 12).toLocaleString('en-IN')}</td>
                    </tr>
                  </tbody>
                </table>

                {/* Terms text */}
                <h4 className="text-xs font-bold text-neutral-900 mb-1">{_t("Terms of Appointment:")}</h4>
                <div className="text-neutral-600 whitespace-pre-line mb-8 text-[11px] leading-relaxed">
                  {offerForm.terms}
                </div>

                {/* Signatures */}
                <div className="flex justify-between pt-6 border-t border-neutral-200">
                  <div>
                    <div className="font-semibold text-xs text-neutral-900">{_t("For SAR Software Solutions")}</div>
                    <div className="mt-8 border-t border-dashed border-neutral-400 w-44 pt-1 text-[11px] text-neutral-500">
                      {_t("Authorized HR Signatory")}
                    </div>
                  </div>
                  <div>
                    <div className="font-semibold text-xs text-neutral-900">{_t("Accepted By")}</div>
                    <div className="mt-8 border-t border-dashed border-neutral-400 w-44 pt-1 text-[11px] text-neutral-500">
                      {selectedCandidate.first_name} {selectedCandidate.last_name}
                    </div>
                  </div>
                </div>
              </div>

              <DialogFooter className="pt-2">
                <Button variant="outline" onClick={() => setOfferPreviewMode(false)}>{_t("Back to Edit")}</Button>
                <Button onClick={handlePrintOffer} className="gap-1.5 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900">
                  <Printer size={14} /> {_t("Print / Save PDF")}
                </Button>
              </DialogFooter>
            </div>
          )}
        </Dialog>
      )}

    </div>
  );
};

export default Recruitment;
