import React, { useState, useEffect, useMemo } from 'react';
import { 
  Mail, 
  Settings, 
  Send, 
  Save, 
  RotateCw, 
  Check, 
  Copy, 
  Code, 
  Eye, 
  Smartphone, 
  Monitor, 
  Sparkles, 
  AlertCircle, 
  CheckCircle2, 
  ExternalLink,
  Tag,
  RefreshCcw,
  Sliders,
  DollarSign
} from 'lucide-react';
import { apiBaseUrl } from '../../../utils/env.js';
import { useCRM } from '../context/CRMContext';
import { cn } from '../../../utils/cn';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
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

const availableVariables = [
  { key: '{{client_name}}', label: 'Client Name', desc: 'Customer full name' },
  { key: '{{company_name}}', label: 'Company Name', desc: 'Your business name' },
  { key: '{{deal_title}}', label: 'Deal Title', desc: 'Inquiry / project title' },
  { key: '{{activity_type}}', label: 'Activity Type', desc: 'Call, Meeting, Note, etc.' },
  { key: '{{details}}', label: 'Details', desc: 'Note or log remarks' },
  { key: '{{new_status}}', label: 'New Status', desc: 'Updated pipeline stage' },
  { key: '{{old_status}}', label: 'Old Status', desc: 'Previous pipeline stage' },
  { key: '{{amount}}', label: 'Amount', desc: 'Payment amount' },
  { key: '{{currency_symbol}}', label: 'Currency', desc: 'Currency symbol (e.g. ₹, $)' },
  { key: '{{payment_method}}', label: 'Payment Method', desc: 'Bank Transfer, UPI, etc.' },
  { key: '{{transaction_ref}}', label: 'UTR / Ref ID', desc: 'Transaction reference code' },
  { key: '{{total_paid}}', label: 'Total Paid', desc: 'Aggregate collected amount' },
  { key: '{{balance}}', label: 'Outstanding Balance', desc: 'Remaining due amount' },
  { key: '{{sales_status}}', label: 'Sales Status', desc: 'Fulfillment milestone' },
  { key: '{{agent_name}}', label: 'Agent Name', desc: 'Sales representative name' },
  { key: '{{date}}', label: 'Timestamp', desc: 'Current date and time' }
];

const sampleData = {
  client_name: 'Prabir Dutta',
  company_name: 'SAR Software',
  deal_title: 'Enterprise CRM Implementation',
  activity_type: 'Meeting Follow-up',
  details: 'Completed requirements sign-off. The client confirmed delivery kickoff for next week.',
  remarks: 'Agreement finalized and passed to technical provisioning.',
  old_status: 'Contacted',
  new_status: 'Qualified',
  amount: '15,000.00',
  currency_symbol: '₹',
  payment_method: 'Bank Transfer',
  transaction_ref: 'UTR984128941',
  payment_date: '2026-10-30',
  deal_value: '40,000.00',
  total_paid: '15,000.00',
  balance: '25,000.00',
  payment_status: 'Partially Paid',
  sales_status: 'In Progress',
  agent_name: 'Emily Davis',
  date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
};

const EmailTemplates = () => {
  const { t: _t } = useI18n();
  const { toast } = useCRM();

  const [templates, setTemplates] = useState([]);
  const [tenantName, setTenantName] = useState('SAR Software');
  const [selectedKey, setSelectedKey] = useState('lead_activity_update');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewDevice, setPreviewDevice] = useState('desktop'); // desktop, mobile

  // Current active template form
  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Test send modal
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  // Fetch templates from API
  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('crm_token') || '';
      const res = await fetch(`${apiBaseUrl}/email-templates`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setTemplates(data.data);
        if (data.tenant_name) setTenantName(data.tenant_name);
        
        // Populate current selected template
        const cur = data.data.find(t => t.template_key === selectedKey) || data.data[0];
        if (cur) {
          setSelectedKey(cur.template_key);
          setSubject(cur.subject);
          setBodyHtml(cur.body_html);
          setIsActive(Boolean(cur.is_active));
        }
      }
    } catch (err) {
      console.warn('Error loading email templates:', err);
      toast.error(_t("Failed to load email templates."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  // When changing selected template key
  const handleSelectTemplate = (tKey) => {
    setSelectedKey(tKey);
    const found = templates.find(t => t.template_key === tKey);
    if (found) {
      setSubject(found.subject);
      setBodyHtml(found.body_html);
      setIsActive(Boolean(found.is_active));
    }
  };

  // Insert variable tag into body at cursor or end
  const handleInsertVariable = (varKey) => {
    setBodyHtml(prev => prev + ` ${varKey} `);
    toast.success(`Inserted ${varKey}`);
  };

  // Save current template
  const handleSaveTemplate = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem('crm_token') || '';
      const res = await fetch(`${apiBaseUrl}/email-templates`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          template_key: selectedKey,
          subject,
          body_html: bodyHtml,
          is_active: isActive ? 1 : 0
        })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(_t("Template design saved successfully!"));
        // Update local state list
        setTemplates(prev => prev.map(t => {
          if (t.template_key === selectedKey) {
            return { ...t, subject, body_html: bodyHtml, is_active: isActive ? 1 : 0 };
          }
          return t;
        }));
      } else {
        toast.error(data.error || 'Failed to save template.');
      }
    } catch (err) {
      console.error('Error saving template:', err);
      toast.error(_t("Failed to save template."));
    } finally {
      setSaving(false);
    }
  };

  // Reset template to default
  const handleResetDefault = async () => {
    if (!window.confirm('Reset this template back to the original factory default? Any custom HTML will be replaced.')) {
      return;
    }
    try {
      const token = localStorage.getItem('crm_token') || '';
      const res = await fetch(`${apiBaseUrl}/email-templates?action=reset_default`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ template_key: selectedKey })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(_t("Template reset to system default."));
        fetchTemplates();
      } else {
        toast.error(data.error || 'Failed to reset.');
      }
    } catch (err) {
      toast.error(_t("Reset failed."));
    }
  };

  // Send real test email
  const handleSendTestEmail = async (e) => {
    e.preventDefault();
    if (!testEmail) {
      toast.warning(_t("Please enter a recipient email address."));
      return;
    }
    setSendingTest(true);
    try {
      const token = localStorage.getItem('crm_token') || '';
      const res = await fetch(`${apiBaseUrl}/email-templates?action=send_test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          test_email: testEmail,
          template_key: selectedKey
        })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Test email delivered to ${testEmail}!`);
        setIsTestModalOpen(false);
        setTestEmail('');
      } else {
        toast.error(data.error || 'Failed to send test email.');
      }
    } catch (err) {
      toast.error(_t("Error sending test email."));
    } finally {
      setSendingTest(false);
    }
  };

  // Rendered subject & HTML for live preview
  const renderedSubject = useMemo(() => {
    let res = subject || '';
    Object.entries(sampleData).forEach(([k, v]) => {
      res = res.replaceAll(`{{${k}}}`, v);
    });
    return res;
  }, [subject]);

  const renderedHtml = useMemo(() => {
    let res = bodyHtml || '';
    Object.entries(sampleData).forEach(([k, v]) => {
      res = res.replaceAll(`{{${k}}}`, v);
    });
    return res;
  }, [bodyHtml]);

  const currentTemplateObj = templates.find(t => t.template_key === selectedKey);

  return (
    <div className="space-y-6 pb-16">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
              {_t("Customer Email Templates")}
            </h1>
            <Badge variant="outline" className="text-xs px-2.5 py-0.5 border-neutral-200 dark:border-neutral-800">
              {_t("Automated Mailer Engine")}
            </Badge>
          </div>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            {_t("Configure, brand, and preview automated client notifications sent during lead updates and payment receipts.")}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            asChild
            className="h-9 px-3.5 gap-2 text-xs font-medium border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <a href="/settings?tab=SMTP">
              <Settings className="h-3.5 w-3.5 text-neutral-500" />
              <span>{_t("Email Server Settings")}</span>
              <ExternalLink className="h-3 w-3 text-neutral-400 ml-0.5" />
            </a>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchTemplates}
            disabled={loading}
            className="h-9 px-3 gap-1.5 text-xs font-medium border-neutral-200 dark:border-neutral-800"
          >
            <RotateCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            <span>{_t("Reload")}</span>
          </Button>

          <Button
            onClick={() => setIsTestModalOpen(true)}
            size="sm"
            className="h-9 px-3.5 gap-2 text-xs font-medium bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-900 shadow-xs"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{_t("Send Test Email")}</span>
          </Button>
        </div>
      </div>

      {/* SMTP Connection Callout Card */}
      <Card className="border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-xs">
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <span className="font-semibold text-emerald-900 dark:text-emerald-200 block">
                {_t("Active Email Server Connected")}
              </span>
              <span className="text-emerald-700 dark:text-emerald-300 text-[11px]">
                {_t("Deliveries are routed through your configured organization SMTP (or universal SAR Master Fallback if unconfigured).")}
              </span>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="h-8 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 shrink-0"
          >
            <a href="/settings?tab=SMTP" className="inline-flex items-center gap-1.5">
              <span>{_t("Configure SMTP Credentials")}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </Button>
        </CardContent>
      </Card>

      {/* Template Selection Pills */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {templates.map((t) => {
          const isSelected = t.template_key === selectedKey;
          return (
            <button
              key={t.template_key}
              type="button"
              onClick={() => handleSelectTemplate(t.template_key)}
              className={cn(
                "p-3.5 rounded-xl border text-left transition-all relative overflow-hidden flex flex-col justify-between gap-2 shadow-xs",
                isSelected
                  ? "border-neutral-900 dark:border-white bg-white dark:bg-neutral-900 ring-2 ring-neutral-900/10 dark:ring-white/10"
                  : "border-neutral-200/80 dark:border-neutral-800 bg-white/70 dark:bg-neutral-900/50 hover:border-neutral-300 dark:hover:border-neutral-700"
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                    {t.name}
                  </span>
                  {t.is_active ? (
                    <span className="h-2 w-2 rounded-full bg-emerald-500" title={_t("Active")} />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-neutral-300" title={_t("Inactive")} />
                  )}
                </div>
                <p className="text-[11px] text-neutral-500 line-clamp-2">
                  {t.description}
                </p>
              </div>

              <div className="flex items-center justify-between text-[10px] text-neutral-400 font-mono pt-1 border-t border-neutral-100 dark:border-neutral-800">
                <span>{t.template_key}</span>
                {isSelected && <span className="font-semibold text-neutral-900 dark:text-neutral-100">{_t("Editing")}</span>}
              </div>
            </button>
          );
        })}
      </div>

      {/* 2-Column Workspace: Left Editor, Right Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Column (Editor & Settings) */}
        <div className="lg:col-span-6 space-y-4">
          <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs">
            <CardHeader className="p-4 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  {currentTemplateObj?.name || 'Template Editor'}
                </CardTitle>
                <CardDescription className="text-xs text-neutral-500 mt-0.5">
                  {_t("Customize subject line and responsive HTML message structure")}
                </CardDescription>
              </div>

              {/* Active Toggle */}
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-neutral-700 dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-neutral-300 text-neutral-900 focus:ring-0"
                />
                <span>{_t("Active")}</span>
              </label>
            </CardHeader>

            <CardContent className="p-4 space-y-4">
              
              {/* Subject Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                  {_t("Email Subject Line")}
                </label>
                <Input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={_t("e.g. Update regarding your inquiry with {{company_name}}")}
                  className="h-9 text-xs bg-white dark:bg-neutral-950 border-neutral-200 dark:border-neutral-800 rounded-lg"
                />
              </div>

              {/* Variable Chips Inserter */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                    <Tag className="h-3 w-3 text-neutral-400" />
                    <span>{_t("Dynamic Placeholders (Click to insert)")}</span>
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 rounded-lg bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/80 dark:border-neutral-800">
                  {availableVariables.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => handleInsertVariable(v.key)}
                      title={v.desc}
                      className="px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors shadow-2xs"
                    >
                      {v.key}
                    </button>
                  ))}
                </div>
              </div>

              {/* Body HTML Editor */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                    <Code className="h-3.5 w-3.5 text-neutral-400" />
                    <span>{_t("Responsive HTML Template Body")}</span>
                  </label>
                  <span className="text-[11px] text-neutral-400 font-mono">
                    {bodyHtml.length} {_t("characters")}
                  </span>
                </div>
                <textarea
                  rows={14}
                  value={bodyHtml}
                  onChange={(e) => setBodyHtml(e.target.value)}
                  className="w-full p-3 font-mono text-[11px] rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 transition-colors leading-relaxed"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetDefault}
                  className="h-8.5 px-3 text-xs font-medium text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/40"
                >
                  <RefreshCcw className="h-3 w-3 mr-1" />
                  <span>{_t("Reset Default")}</span>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveTemplate}
                  disabled={saving}
                  className="h-8.5 px-4 gap-1.5 text-xs font-medium bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-900 shadow-xs"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? _t("Saving...") : _t("Save Template")}</span>
                </Button>
              </div>

            </CardContent>
          </Card>
        </div>

        {/* Right Column (Live Email Client Mockup Preview) */}
        <div className="lg:col-span-6 space-y-4">
          <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs overflow-hidden">
            
            {/* Mockup Client Header */}
            <div className="p-3 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-100/80 dark:bg-neutral-900/80 flex items-center justify-between">
              
              {/* macOS Style Window Dots */}
              <div className="flex items-center gap-1.5">
                <div className="h-3 w-3 rounded-full bg-rose-400" />
                <div className="h-3 w-3 rounded-full bg-amber-400" />
                <div className="h-3 w-3 rounded-full bg-emerald-400" />
                <span className="text-[11px] text-neutral-400 ml-2 font-mono">{_t("Mail Client Preview")}</span>
              </div>

              {/* Device Viewport Toggle */}
              <div className="flex items-center gap-1 bg-white dark:bg-neutral-950 rounded-lg p-0.5 border border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={cn(
                    "h-6 px-2 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors",
                    previewDevice === 'desktop' ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900" : "text-neutral-500 hover:text-neutral-800"
                  )}
                >
                  <Monitor className="h-3 w-3" />
                  <span>{_t("Desktop")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={cn(
                    "h-6 px-2 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors",
                    previewDevice === 'mobile' ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900" : "text-neutral-500 hover:text-neutral-800"
                  )}
                >
                  <Smartphone className="h-3 w-3" />
                  <span>{_t("Mobile")}</span>
                </button>
              </div>

            </div>

            {/* Email Metadata Envelope */}
            <div className="p-4 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40 space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-neutral-400 w-14 shrink-0">{_t("From:")}</span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  {tenantName} {_t("Support <aniruddh@sarsspl.com>")}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-neutral-400 w-14 shrink-0">{_t("To:")}</span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  {sampleData.client_name} {_t("<prabir@gmail.com>")}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-neutral-400 w-14 shrink-0">{_t("Subject:")}</span>
                <span className="font-bold text-neutral-900 dark:text-neutral-100">
                  {renderedSubject || 'No Subject'}
                </span>
              </div>
            </div>

            {/* Rendered HTML Container */}
            <div className="p-4 sm:p-6 bg-neutral-100 dark:bg-neutral-950 min-h-[480px] flex justify-center items-start overflow-x-auto">
              <div 
                className={cn(
                  "bg-white rounded-xl shadow-md transition-all duration-300 overflow-hidden",
                  previewDevice === 'mobile' ? "w-[360px]" : "w-full max-w-[560px]"
                )}
              >
                <div 
                  dangerouslySetInnerHTML={{ __html: renderedHtml }}
                />
              </div>
            </div>

          </Card>
        </div>

      </div>

      {/* Send Test Email Modal */}
      {isTestModalOpen && (
        <Dialog open={isTestModalOpen} onOpenChange={setIsTestModalOpen}>
          <form onSubmit={handleSendTestEmail} className="space-y-4">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <Send className="h-4.5 w-4.5 text-blue-600" />
                <DialogTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {_t("Send Live Test Email")}
                </DialogTitle>
              </div>
              <DialogDescription className="text-xs text-neutral-500">
                {_t("Deliver a real test of")} <strong>{currentTemplateObj?.name}</strong> {_t("to your personal inbox to verify layout and font rendering.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                {_t("Recipient Email Address")} <span className="text-rose-500">*</span>
              </label>
              <Input
                type="email"
                required
                placeholder={_t("your.email@example.com")}
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                className="h-9 text-xs"
              />
              <p className="text-[11px] text-neutral-400">
                {_t("Sample customer data will be injected into all placeholder variables.")}
              </p>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsTestModalOpen(false)}
                className="h-8.5 px-3 text-xs"
              >
                {_t("Cancel")}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={sendingTest}
                className="h-8.5 px-4 gap-1.5 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-900"
              >
                <Send className="h-3 w-3" />
                <span>{sendingTest ? _t("Sending...") : _t("Deliver Test Email")}</span>
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}

    </div>
  );
};

export default EmailTemplates;

