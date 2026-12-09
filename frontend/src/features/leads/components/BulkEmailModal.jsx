import React, { useState, useEffect } from 'react';
import { 
  Mail, 
  Send, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  FileText, 
  Users,
  Tag
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Button,
  Badge
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

export const BulkEmailModal = ({
  isOpen,
  onClose,
  selectedLeadIds = [],
  leads = [],
  onSuccess
}) => {
  const { t: _t } = useI18n();
  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');
  const [templates, setTemplates] = useState([]);
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendResult, setSendResult] = useState(null);

  // Filter selected leads and calculate email validity
  const selectedLeads = leads.filter(l => selectedLeadIds.includes(l.id));
  const validRecipients = selectedLeads.filter(l => l.email && l.email.includes('@'));
  const skippedCount = selectedLeads.length - validRecipients.length;

  // Fetch available email templates
  useEffect(() => {
    if (isOpen) {
      crmFetch(`${apiBaseUrl}/email-templates`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            setTemplates(data.data);
          }
        })
        .catch(err => console.warn('Could not load email templates:', err));
    }
  }, [isOpen]);

  // Set default email template or reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setSendResult(null);
      if (!subject) {
        setSubject('Update regarding your commercial inquiry with our team');
      }
      if (!bodyHtml) {
        setBodyHtml(
`<p>Hello <strong>{{name}}</strong>,</p>

<p>I hope this note finds you well. I am reaching out regarding your inquiry and interest in our services.</p>

<p>We would love to schedule a quick 15-minute call this week to review your project scope and share customized pricing options.</p>

<p>Please let me know what day and time works best for your schedule.</p>

<p>Best regards,<br />
<strong>{{agent}}</strong></p>`
        );
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Handle template selection
  const handleTemplateSelect = (templateId) => {
    setSelectedTemplateKey(templateId);
    if (!templateId) return;

    const tpl = templates.find(t => String(t.id) === String(templateId) || t.template_key === templateId);
    if (tpl) {
      setSubject(tpl.subject || '');
      setBodyHtml(tpl.body_html || '');
    }
  };

  // Insert token helper
  const insertToken = (token) => {
    setBodyHtml(prev => prev + ' ' + token);
  };

  // Submit Bulk Email Dispatch
  const handleSendEmails = async () => {
    if (validRecipients.length === 0) {
      alert('None of the selected leads have a valid email address.');
      return;
    }

    if (!subject.trim()) {
      alert('Please provide an email subject line.');
      return;
    }

    if (!bodyHtml.trim()) {
      alert('Please enter message content for the email body.');
      return;
    }

    const confirmed = window.confirm(`Confirm mass email delivery to ${validRecipients.length} lead(s)?`);
    if (!confirmed) return;

    setIsSending(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/leads?action=bulk_email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead_ids: validRecipients.map(l => l.id),
          subject: subject.trim(),
          body_html: bodyHtml
        })
      });
      const data = await res.json();

      if (data.success) {
        setSendResult(data);
        if (onSuccess) onSuccess();
      } else {
        alert(data.error || 'Failed to dispatch bulk email.');
      }
    } catch (err) {
      console.error('Bulk email dispatch error:', err);
      alert('Network error while dispatching mass email.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
        <div className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 bg-neutral-50/70">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-neutral-900 text-white rounded-lg shadow-xs">
                <Mail className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-neutral-900">{_t("Mass Email Outreach")}</h2>
                <p className="text-xs text-neutral-500">{_t("Send personalized emails to selected leads with token interpolation")}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-neutral-400 hover:text-neutral-700 p-1.5 rounded-md transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
            {sendResult ? (
              <div className="py-8 text-center space-y-4">
                <div className="h-12 w-12 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-neutral-900">{_t("Mass Email Delivered!")}</h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {sendResult.message || `Dispatched to ${sendResult.sent_count} leads successfully.`}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                    <div className="text-2xl font-bold text-emerald-700 font-mono">{sendResult.sent_count}</div>
                    <div className="text-[11px] text-emerald-800 font-semibold mt-0.5">{_t("Delivered")}</div>
                  </div>
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <div className="text-2xl font-bold text-amber-700 font-mono">{sendResult.skipped_count}</div>
                    <div className="text-[11px] text-amber-800 font-semibold mt-0.5">{_t("Skipped / Invalid")}</div>
                  </div>
                </div>

                <div className="pt-3">
                  <Button size="sm" onClick={onClose} className="px-6">{_t("Done")}</Button>
                </div>
              </div>
            ) : (
              <>
                {/* Recipients Banner */}
                <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-neutral-600" />
                    <span>
                      {_t("Recipients:")} <strong>{validRecipients.length} {_t("valid email")}{validRecipients.length === 1 ? '' : 's'}</strong>
                    </span>
                    {skippedCount > 0 && (
                      <span className="text-amber-700 text-[11px]">
                        ({skippedCount} {_t("selected lead")}{skippedCount === 1 ? '' : 's'} {_t("skipped without email)")}
                      </span>
                    )}
                  </div>
                  <Badge variant="outline" className="text-[10px] font-mono">
                    {selectedLeadIds.length} {_t("leads selected")}
                  </Badge>
                </div>

                {/* Template Selection */}
                {templates.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                      {_t("Load from Saved Email Template")}
                    </label>
                    <select
                      className="w-full h-8 px-2 bg-white border border-neutral-200 rounded-md text-xs font-medium focus:ring-1 focus:ring-neutral-900"
                      value={selectedTemplateKey}
                      onChange={(e) => handleTemplateSelect(e.target.value)}
                    >
                      <option value="">{_t("— Compose Custom Email —")}</option>
                      {templates.map(tpl => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.name} ({tpl.subject})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Subject Line */}
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                    {_t("Subject Line")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    className="w-full h-9 px-3 bg-white border border-neutral-200 rounded-md text-xs font-medium focus:ring-1 focus:ring-neutral-900"
                    placeholder={_t("e.g. Update regarding your inquiry with {{company}}")}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </div>

                {/* Tokens Bar */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-semibold text-neutral-600">{_t("Personalization Tokens:")}</span>
                    <span className="text-[10px] text-neutral-400">{_t("Click to insert at cursor")}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {['{{name}}', '{{email}}', '{{agent}}', '{{value}}', '{{date}}'].map(tok => (
                      <button
                        key={tok}
                        type="button"
                        onClick={() => insertToken(tok)}
                        className="px-2 py-0.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded text-[11px] font-mono border border-neutral-200 transition-colors cursor-pointer"
                      >
                        {tok}
                      </button>
                    ))}
                  </div>
                </div>

                {/* HTML Body Area */}
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                    {_t("Message Body (HTML Supported)")} <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={8}
                    className="w-full p-3 bg-white border border-neutral-200 rounded-md text-xs font-mono leading-relaxed focus:ring-1 focus:ring-neutral-900"
                    placeholder={_t("Enter message body with {{name}} tokens...")}
                    value={bodyHtml}
                    onChange={(e) => setBodyHtml(e.target.value)}
                  />
                  <div className="text-[11px] text-neutral-400 mt-1">
                    {_t("Includes automatic open-tracking pixel and responsive layout.")}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          {!sendResult && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-neutral-100 bg-neutral-50/70">
              <Button variant="outline" size="sm" onClick={onClose} disabled={isSending}>
                {_t("Cancel")}
              </Button>

              <Button
                size="sm"
                onClick={handleSendEmails}
                disabled={validRecipients.length === 0 || isSending || !subject.trim()}
                className="gap-1.5 text-xs bg-neutral-900 text-white hover:bg-neutral-800"
              >
                <Send className="h-3.5 w-3.5" />
                <span>
                  {isSending ? _t("Sending Mass Email...") : `Send to ${validRecipients.length} Leads`}
                </span>
              </Button>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
};

export default BulkEmailModal;

