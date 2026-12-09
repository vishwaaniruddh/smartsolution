import React, { useState, useEffect } from 'react';
import { 
  Globe, Code2, Copy, Check, ExternalLink, Plus, RefreshCw, 
  Trash2, Edit2, History, Layers, CheckCircle2, Shield, 
  Share2, Eye, Sparkles, Send, AlertCircle, FileCode, CheckSquare, Square
} from 'lucide-react';
import { useCRM } from '../context/CRMContext';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { cn } from '../../../utils/cn';
import {
  Card,
  Button,
  Input,
  Badge,
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const DEFAULT_FIELDS = [
  { field_key: 'name', label: 'Full Name', type: 'text', required: true, enabled: true },
  { field_key: 'email', label: 'Business Email', type: 'email', required: true, enabled: true },
  { field_key: 'contact_number', label: 'Phone / Mobile', type: 'tel', required: false, enabled: true },
  { field_key: 'company_name', label: 'Company / Organization', type: 'text', required: false, enabled: true },
  { field_key: 'remarks', label: 'Project Requirements / Message', type: 'textarea', required: false, enabled: true },
  { field_key: 'value', label: 'Estimated Budget / Deal Value', type: 'number', required: false, enabled: false }
];

const THEME_COLORS = [
  { name: 'Blue', hex: '#2563eb' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Purple', hex: '#7c3aed' },
  { name: 'Indigo', hex: '#4f46e5' },
  { name: 'Amber', hex: '#d97706' },
  { name: 'Rose', hex: '#e11d48' },
  { name: 'Slate', hex: '#0f172a' }
];

const WebToLead = () => {
  const { t: _t } = useI18n();
  const { toast, currencySymbol, user } = useCRM();

  const [forms, setForms] = useState([]);
  const [stats, setStats] = useState({ total_forms: 0, total_submissions: 0 });
  const [loading, setLoading] = useState(true);

  // Form Builder Modal State
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editingForm, setEditingForm] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    lead_source: 'Website Form',
    default_territory: '',
    assigned_agent: 'Unassigned',
    fields_config: DEFAULT_FIELDS,
    success_message: 'Thank you! Your inquiry has been received. Our team will contact you shortly.',
    redirect_url: '',
    submit_button_text: 'Submit Inquiry',
    theme_color: '#2563eb',
    is_active: 1
  });
  const [savingForm, setSavingForm] = useState(false);

  // Embed Modal State
  const [selectedEmbedForm, setSelectedEmbedForm] = useState(null);
  const [embedTab, setEmbedTab] = useState('iframe'); // 'iframe', 'html', 'link'
  const [isEmbedModalOpen, setIsEmbedModalOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);

  // Submissions Log Modal State
  const [submissionsForm, setSubmissionsForm] = useState(null);
  const [submissionsList, setSubmissionsList] = useState([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [isSubmissionsModalOpen, setIsSubmissionsModalOpen] = useState(false);

  // Fetch Available Territories & Agents for options
  const [territories, setTerritories] = useState([]);
  const [agents, setAgents] = useState(['Unassigned', 'Emily Davis', 'Alex Lee', 'Sarah Connor']);

  const fetchForms = async () => {
    setLoading(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/web-to-lead`);
      const data = await res.json();
      if (data && data.success) {
        setForms(data.data || []);
        if (data.stats) setStats(data.stats);
      }
    } catch (err) {
      console.error('Failed to load Web-to-Lead forms:', err);
      toast.error(_t("Could not fetch web-to-lead forms."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchForms();
    // Load territories
    crmFetch(`${apiBaseUrl}/territories`)
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.data)) {
          setTerritories(data.data);
        }
      })
      .catch(() => {});
  }, []);

  const handleOpenCreateModal = () => {
    setEditingForm(null);
    setFormData({
      name: '',
      lead_source: 'Website Form',
      default_territory: '',
      assigned_agent: 'Unassigned',
      fields_config: JSON.parse(JSON.stringify(DEFAULT_FIELDS)),
      success_message: 'Thank you! Your inquiry has been received. Our team will contact you shortly.',
      redirect_url: '',
      submit_button_text: 'Submit Inquiry',
      theme_color: '#2563eb',
      is_active: 1
    });
    setIsBuilderOpen(true);
  };

  const handleOpenEditModal = (form) => {
    setEditingForm(form);
    setFormData({
      name: form.name || '',
      lead_source: form.lead_source || 'Website Form',
      default_territory: form.default_territory || '',
      assigned_agent: form.assigned_agent || 'Unassigned',
      fields_config: form.fields_config && form.fields_config.length > 0 ? form.fields_config : DEFAULT_FIELDS,
      success_message: form.success_message || '',
      redirect_url: form.redirect_url || '',
      submit_button_text: form.submit_button_text || 'Submit Inquiry',
      theme_color: form.theme_color || '#2563eb',
      is_active: form.is_active !== undefined ? form.is_active : 1
    });
    setIsBuilderOpen(true);
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.warning(_t("Form Name is required."));
      return;
    }

    setSavingForm(true);
    try {
      const payload = { ...formData };
      if (editingForm?.id) payload.id = editingForm.id;

      const res = await crmFetch(`${apiBaseUrl}/web-to-lead?action=save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        toast.success(_t("Web-to-Lead form configured successfully."));
        setIsBuilderOpen(false);
        fetchForms();
      } else {
        toast.error(data.error || 'Failed to save form.');
      }
    } catch (err) {
      toast.error(_t("Network error saving form."));
    } finally {
      setSavingForm(false);
    }
  };

  const handleDeleteForm = async (formId) => {
    if (!window.confirm('Are you sure you want to delete this Web-to-Lead form? External submissions will stop working.')) return;
    try {
      const res = await crmFetch(`${apiBaseUrl}/web-to-lead?id=${formId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        toast.success(_t("Web-to-Lead form removed."));
        fetchForms();
      }
    } catch (err) {
      toast.error(_t("Could not delete form."));
    }
  };

  const handleOpenEmbed = (form) => {
    setSelectedEmbedForm(form);
    setEmbedTab('iframe');
    setIsEmbedModalOpen(true);
  };

  const handleOpenSubmissions = async (form) => {
    setSubmissionsForm(form);
    setIsSubmissionsModalOpen(true);
    setLoadingSubmissions(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/web-to-lead?action=submissions&form_id=${form.id}`);
      const data = await res.json();
      if (data.success) {
        setSubmissionsList(data.data || []);
      }
    } catch (err) {
      toast.error(_t("Failed to fetch submissions log."));
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(_t("Code copied to clipboard!"));
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Helper generators
  const origin = window.location.origin;
  const renderUrl = selectedEmbedForm 
    ? `${apiBaseUrl}/web-to-lead?action=render&key=${selectedEmbedForm.form_key}`
    : '';

  const iframeSnippet = `<iframe\n  src="${renderUrl}"\n  width="100%"\n  height="540"\n  frameborder="0"\n  style="border:none; border-radius:12px; overflow:hidden;"\n  title="${selectedEmbedForm?.name || 'Inquiry Form'}">\n</iframe>`;

  const htmlFormSnippet = selectedEmbedForm ? `<!-- Lead CRM Web-to-Lead Capture Form -->
<form action="${apiBaseUrl}/web-to-lead" method="POST">
  <input type="hidden" name="form_key" value="${selectedEmbedForm.form_key}">
  <!-- Honeypot anti-spam -->
  <input type="text" name="hp_check" style="display:none;" tabindex="-1" autocomplete="off">

${selectedEmbedForm.fields_config
  .filter(f => f.enabled)
  .map(f => `  <div style="margin-bottom:12px;">
    <label style="display:block; font-size:13px; font-weight:600; margin-bottom:4px;">${f.label}${f.required ? ' *' : ''}</label>
    <input type="${f.type}" name="${f.field_key}" ${f.required ? 'required' : ''} style="width:100%; padding:8px 12px; border:1px solid #ccc; border-radius:6px;">
  </div>`).join('\n')}

  <button type="submit" style="background-color:${selectedEmbedForm.theme_color || '#2563eb'}; color:#fff; border:none; padding:10px 16px; border-radius:6px; font-weight:600; cursor:pointer;">
    ${selectedEmbedForm.submit_button_text || 'Submit Inquiry'}
  </button>
</form>` : '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
              {_t("Web-to-Lead Forms")}
            </h1>
            <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-blue-50 text-blue-700 border border-blue-200">
              {stats.total_forms} {_t("Active Forms")}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            {_t("Embeddable website lead capture forms with public API keys, anti-spam honeypot, and automated routing")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchForms}
            disabled={loading}
            className="h-9 gap-1.5 text-xs"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            <span>{_t("Refresh")}</span>
          </Button>

          <Button
            onClick={handleOpenCreateModal}
            className="gap-1.5 h-9 text-xs bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{_t("Create Web-to-Lead Form")}</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 border border-blue-200/80 bg-gradient-to-br from-blue-50/60 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-800 uppercase tracking-wider">{_t("Active Web Forms")}</span>
            <div className="h-8 w-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
              <Globe className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-blue-950">{stats.total_forms}</div>
            <p className="text-xs text-blue-700 mt-0.5">{_t("Live embed endpoints configured")}</p>
          </div>
        </Card>

        <Card className="p-4 border border-emerald-200/80 bg-gradient-to-br from-emerald-50/60 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">{_t("Total Submissions")}</span>
            <div className="h-8 w-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-emerald-950">{stats.total_submissions}</div>
            <p className="text-xs text-emerald-700 mt-0.5">{_t("Inquiries automatically converted to leads")}</p>
          </div>
        </Card>

        <Card className="p-4 border border-purple-200/80 bg-gradient-to-br from-purple-50/60 to-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-purple-800 uppercase tracking-wider">{_t("Lead Source Channel")}</span>
            <div className="h-8 w-8 rounded-lg bg-purple-100 flex items-center justify-center text-purple-600">
              <Code2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-purple-950">{_t("Website Form")}</div>
            <p className="text-xs text-purple-700 mt-0.5">{_t("Automated attribution & territorial routing")}</p>
          </div>
        </Card>
      </div>

      {/* Forms Grid */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-neutral-900 tracking-tight">{_t("Active Embeddable Forms")}</h2>
        
        {forms.length === 0 ? (
          <Card className="p-8 text-center bg-white border border-neutral-200">
            <Globe className="h-10 w-10 text-neutral-400 mx-auto mb-2 opacity-60" />
            <h3 className="font-semibold text-neutral-900 text-sm">{_t("No Web-to-Lead Forms Configured")}</h3>
            <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
              {_t("Create your first embeddable form to start capturing inquiries from your marketing website, landing pages, or portals.")}
            </p>
            <Button onClick={handleOpenCreateModal} className="mt-4 gap-1.5 h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white">
              <Plus className="h-3.5 w-3.5" />
              <span>{_t("Create Web-to-Lead Form")}</span>
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {forms.map(form => {
              const enabledFields = (form.fields_config || []).filter(f => f.enabled);

              return (
                <Card key={form.id} className="p-5 border border-neutral-200/90 shadow-2xs hover:shadow-xs transition-all bg-white rounded-xl flex flex-col justify-between">
                  <div className="space-y-3">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <div 
                            className="w-3 h-3 rounded-full flex-shrink-0" 
                            style={{ backgroundColor: form.theme_color || '#2563eb' }}
                          />
                          <h3 className="font-bold text-neutral-900 text-sm">{form.name}</h3>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded border border-neutral-200">
                          {form.form_key}
                        </span>
                      </div>

                      <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
                        {_t("Active")}
                      </Badge>
                    </div>

                    {/* Metadata */}
                    <div className="space-y-1.5 text-xs text-neutral-600 pt-2 border-t border-neutral-100">
                      <div className="flex justify-between">
                        <span className="text-neutral-500">{_t("Lead Source:")}</span>
                        <strong className="text-neutral-800">{form.lead_source}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-500">{_t("Default Region:")}</span>
                        <span className="text-neutral-800 font-medium">{form.default_territory || 'Auto-Detect (Phone/IP)'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-500">{_t("Submissions Captured:")}</span>
                        <strong className="text-blue-600 font-bold">{form.submissions_count}</strong>
                      </div>
                    </div>

                    {/* Active Fields Pills */}
                    <div>
                      <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-400 block mb-1">
                        {_t("Form Fields (")}{enabledFields.length})
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {enabledFields.map(f => (
                          <span key={f.field_key} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-neutral-50 text-neutral-600 border border-neutral-200">
                            {f.label}{f.required ? '*' : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between gap-1">
                    <Button
                      size="sm"
                      onClick={() => handleOpenEmbed(form)}
                      className="h-8 gap-1.5 text-xs bg-neutral-900 hover:bg-neutral-800 text-white cursor-pointer"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      <span>{_t("Get Embed Code")}</span>
                    </Button>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleOpenSubmissions(form)}
                        className="h-8 w-8 text-neutral-500 hover:text-blue-600"
                        title={_t("View Submission Logs")}
                      >
                        <History className="h-3.5 w-3.5" />
                      </Button>

                      <a
                        href={`${apiBaseUrl}/web-to-lead?action=render&key=${form.form_key}`}
                        target="_blank"
                        rel="noreferrer"
                        className="h-8 w-8 inline-flex items-center justify-center text-neutral-500 hover:text-emerald-600 rounded-md hover:bg-neutral-100"
                        title={_t("Open Public Hosted Form")}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleOpenEditModal(form)}
                        className="h-8 w-8 text-neutral-500 hover:text-neutral-800"
                        title={_t("Edit Form Configuration")}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteForm(form.id)}
                        className="h-8 w-8 text-neutral-500 hover:text-rose-600"
                        title={_t("Delete Form")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Embed Code Modal */}
      <Dialog open={isEmbedModalOpen} onOpenChange={setIsEmbedModalOpen}>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <Card className="w-full max-w-3xl bg-white border border-neutral-200 shadow-2xl rounded-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
            <DialogHeader className="p-4 border-b border-neutral-100">
              <DialogTitle className="text-base font-bold text-neutral-900 flex items-center gap-2">
                <Code2 className="h-5 w-5 text-blue-600" />
                <span>{_t("Embed Snippet & Integration Code:")} {selectedEmbedForm?.name}</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500 mt-1">
                {_t("Copy the snippet below to embed this lead capture form on your WordPress, Webflow, React, Shopify, or custom website.")}
              </DialogDescription>
            </DialogHeader>

            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              {/* Tab selector */}
              <div className="flex items-center gap-2 border-b border-neutral-200 pb-2">
                {[
                  { id: 'iframe', label: '1. Embed iframe (Recommended)' },
                  { id: 'html', label: '2. Raw HTML Form' },
                  { id: 'link', label: '3. Direct Shareable Link' }
                ].map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setEmbedTab(t.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                      embedTab === t.id
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Snippet Code Box */}
              <div className="relative">
                <div className="flex items-center justify-between bg-neutral-900 text-neutral-300 px-3.5 py-1.5 rounded-t-lg text-xs font-mono">
                  <span>{embedTab === 'iframe' ? _t("iframe snippet") : embedTab === 'html' ? 'HTML snippet' : 'Public landing URL'}</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(
                      embedTab === 'iframe' ? iframeSnippet : embedTab === 'html' ? htmlFormSnippet : renderUrl,
                      embedTab
                    )}
                    className="flex items-center gap-1 text-white hover:text-blue-400 font-semibold cursor-pointer"
                  >
                    {copiedKey === embedTab ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === embedTab ? _t("Copied!") : _t("Copy Code")}</span>
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={embedTab === 'link' ? 2 : 7}
                  value={embedTab === 'iframe' ? iframeSnippet : embedTab === 'html' ? htmlFormSnippet : renderUrl}
                  className="w-full p-3 bg-neutral-950 text-emerald-400 font-mono text-xs rounded-b-lg border border-neutral-800 outline-none select-all resize-none"
                />
              </div>

              {/* Live Preview Accordion */}
              <div>
                <span className="text-xs font-bold text-neutral-800 block mb-2">{_t("Live Form Preview:")}</span>
                <div className="border border-neutral-200 rounded-xl overflow-hidden bg-neutral-50 h-[320px]">
                  {renderUrl && (
                    <iframe
                      src={renderUrl}
                      title={_t("Preview")}
                      className="w-full h-full border-0"
                    />
                  )}
                </div>
              </div>
            </div>

            <DialogFooter className="p-4 bg-neutral-50 border-t border-neutral-100 flex items-center justify-between">
              <span className="text-xs text-neutral-500">
                {_t("Public submissions auto-route with")} <strong>{_t("Anti-Spam Honeypot")}</strong> {_t("enabled.")}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEmbedModalOpen(false)}
                className="text-xs"
              >
                {_t("Close")}
              </Button>
            </DialogFooter>
          </Card>
        </div>
      </Dialog>

      {/* Form Builder Modal */}
      <Dialog open={isBuilderOpen} onOpenChange={setIsBuilderOpen}>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <Card className="w-full max-w-2xl bg-white border border-neutral-200 shadow-2xl rounded-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
            <form onSubmit={handleSaveForm} className="flex flex-col h-full overflow-hidden">
              <DialogHeader className="p-4 border-b border-neutral-100 flex-shrink-0">
                <DialogTitle className="text-base font-bold text-neutral-900">
                  {editingForm ? _t("Edit Web-to-Lead Form") : _t("New Web-to-Lead Form Builder")}
                </DialogTitle>
                <DialogDescription className="text-xs text-neutral-500 mt-1">
                  {_t("Design fields, styling, and post-submission actions for your embeddable lead capture form.")}
                </DialogDescription>
              </DialogHeader>

              <div className="p-4 space-y-4 overflow-y-auto flex-1">
                {/* Basic Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      {_t("Form Title / Name")} <span className="text-rose-500">*</span>
                    </label>
                    <Input
                      placeholder={_t("e.g. Website Contact Form")}
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="h-9 text-xs"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      {_t("Lead Source Attribution")}
                    </label>
                    <Input
                      placeholder={_t("e.g. Website Form")}
                      value={formData.lead_source}
                      onChange={(e) => setFormData({ ...formData, lead_source: e.target.value })}
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                {/* Routing & Assignment */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      {_t("Default Territory / Region")}
                    </label>
                    <select
                      value={formData.default_territory}
                      onChange={(e) => setFormData({ ...formData, default_territory: e.target.value })}
                      className="w-full h-9 px-3 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-neutral-900 bg-white"
                    >
                      <option value="">{_t("Auto-Detect (Phone Code / IP Keyword)")}</option>
                      {territories.map(t => (
                        <option key={t.id || t.code} value={t.code || t.name}>
                          {t.name} ({t.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      {_t("Assigned Sales Rep")}
                    </label>
                    <select
                      value={formData.assigned_agent}
                      onChange={(e) => setFormData({ ...formData, assigned_agent: e.target.value })}
                      className="w-full h-9 px-3 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-neutral-900 bg-white"
                    >
                      <option value="Unassigned">{_t("Auto-assign via Territory / Round-Robin")}</option>
                      {agents.map(a => (
                        <option key={a} value={a}>{a}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Field Matrix */}
                <div className="p-3.5 border border-neutral-200 rounded-xl bg-neutral-50/50 space-y-2">
                  <span className="text-xs font-bold text-neutral-800 block">
                    {_t("Form Fields & Validation:")}
                  </span>
                  <div className="space-y-1.5">
                    {formData.fields_config.map((field, idx) => (
                      <div key={field.field_key} className="flex items-center justify-between p-2 bg-white rounded-lg border border-neutral-200 text-xs">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={field.enabled}
                            disabled={field.field_key === 'name'}
                            onChange={(e) => {
                              const updated = [...formData.fields_config];
                              updated[idx].enabled = e.target.checked;
                              setFormData({ ...formData, fields_config: updated });
                            }}
                            className="rounded border-neutral-300 text-blue-600 focus:ring-0 cursor-pointer"
                          />
                          <span className="font-semibold text-neutral-800">{field.label}</span>
                          <span className="text-[10px] text-neutral-400 font-mono">({field.field_key})</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <label className="flex items-center gap-1 text-[11px] text-neutral-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={field.required}
                              disabled={field.field_key === 'name' || !field.enabled}
                              onChange={(e) => {
                                const updated = [...formData.fields_config];
                                updated[idx].required = e.target.checked;
                                setFormData({ ...formData, fields_config: updated });
                              }}
                              className="rounded border-neutral-300 text-rose-600 focus:ring-0 cursor-pointer"
                            />
                            <span>{_t("Required")}</span>
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Styling & Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      {_t("Submit Button Label")}
                    </label>
                    <Input
                      value={formData.submit_button_text}
                      onChange={(e) => setFormData({ ...formData, submit_button_text: e.target.value })}
                      placeholder={_t("e.g. Request Demo")}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">
                      {_t("Theme Primary Color")}
                    </label>
                    <div className="flex items-center gap-2 pt-1">
                      {THEME_COLORS.map(c => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setFormData({ ...formData, theme_color: c.hex })}
                          className={cn(
                            "w-6 h-6 rounded-full transition-transform cursor-pointer border border-black/10",
                            formData.theme_color === c.hex && "ring-2 ring-offset-2 ring-neutral-900 scale-110"
                          )}
                          style={{ backgroundColor: c.hex }}
                          title={c.name}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">
                    {_t("Custom Success Message")}
                  </label>
                  <textarea
                    rows={2}
                    value={formData.success_message}
                    onChange={(e) => setFormData({ ...formData, success_message: e.target.value })}
                    className="w-full p-2 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-neutral-900 resize-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">
                    {_t("Redirect URL on Submit (Optional)")}
                  </label>
                  <Input
                    type="url"
                    value={formData.redirect_url}
                    onChange={(e) => setFormData({ ...formData, redirect_url: e.target.value })}
                    placeholder="https://example.com/thank-you"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <DialogFooter className="p-4 bg-neutral-50 border-t border-neutral-100 flex items-center justify-end gap-2 flex-shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsBuilderOpen(false)}
                  disabled={savingForm}
                  className="text-xs"
                >
                  {_t("Cancel")}
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingForm}
                  className="text-xs bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                >
                  {savingForm ? _t("Saving...") : _t("Save & Generate Code")}
                </Button>
              </DialogFooter>
            </form>
          </Card>
        </div>
      </Dialog>

      {/* Submissions Log Modal */}
      <Dialog open={isSubmissionsModalOpen} onOpenChange={setIsSubmissionsModalOpen}>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <Card className="w-full max-w-4xl bg-white border border-neutral-200 shadow-2xl rounded-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[85vh]">
            <DialogHeader className="p-4 border-b border-neutral-100 flex-shrink-0">
              <DialogTitle className="text-base font-bold text-neutral-900 flex items-center gap-2">
                <History className="h-5 w-5 text-neutral-600" />
                <span>{_t("Submission History:")} {submissionsForm?.name}</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-500 mt-1">
                {_t("Recent inquiries captured through this form and registered in your sales pipeline.")}
              </DialogDescription>
            </DialogHeader>

            <div className="p-4 overflow-y-auto flex-1">
              {loadingSubmissions ? (
                <div className="p-8 text-center text-xs text-neutral-400">{_t("Loading submissions...")}</div>
              ) : submissionsList.length === 0 ? (
                <div className="p-8 text-center text-xs text-neutral-500">
                  {_t("No submissions have been recorded for this form yet.")}
                </div>
              ) : (
                <div className="border border-neutral-200 rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500 font-semibold">
                      <tr>
                        <th className="p-2.5">{_t("Date & Time")}</th>
                        <th className="p-2.5">{_t("Lead Name")}</th>
                        <th className="p-2.5">{_t("Contact Details")}</th>
                        <th className="p-2.5">{_t("Assigned Rep")}</th>
                        <th className="p-2.5">{_t("Status")}</th>
                        <th className="p-2.5">{_t("IP Address")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {submissionsList.map(sub => (
                        <tr key={sub.id} className="hover:bg-neutral-50/50">
                          <td className="p-2.5 whitespace-nowrap text-neutral-500">
                            {new Date(sub.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                          </td>
                          <td className="p-2.5 font-bold text-neutral-900">
                            {sub.lead_name || sub.submitted_data?.name || 'Inquiry'}
                          </td>
                          <td className="p-2.5 text-neutral-600">
                            {sub.submitted_data?.email || sub.submitted_data?.contact_number || '-'}
                          </td>
                          <td className="p-2.5 text-neutral-700">
                            {sub.lead_agent || 'Unassigned'}
                          </td>
                          <td className="p-2.5">
                            <Badge variant="outline" className={cn(
                              "text-[10px]",
                              sub.status === 'Success' ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"
                            )}>
                              {sub.status}
                            </Badge>
                          </td>
                          <td className="p-2.5 font-mono text-[11px] text-neutral-400">
                            {sub.ip_address || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <DialogFooter className="p-4 bg-neutral-50 border-t border-neutral-100 flex-shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsSubmissionsModalOpen(false)}
                className="text-xs"
              >
                {_t("Close")}
              </Button>
            </DialogFooter>
          </Card>
        </div>
      </Dialog>
    </div>
  );
};

export default WebToLead;

