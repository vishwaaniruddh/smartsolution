import { useState, useEffect } from 'react';
import { useMessaging } from '../context/MessagingContext';
import { apiBaseUrl } from '../../../utils/env.js';
import { Mail, Settings, Send, RefreshCw, X, CheckCircle2, XCircle, Clock, Upload, Users } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';

export default function MailPage() {
  const { t: _t } = useI18n();
  const { tenantId, toast } = useMessaging();
  const [config, setConfig] = useState(null);
  const [showConfig, setShowConfig] = useState(false);
  const [configForm, setConfigForm] = useState({ smtp_host: '', smtp_port: 465, encryption: 'ssl', username: '', password: '', from_name: '', from_email: '' });
  const [saving, setSaving] = useState(false);
  const [logs, setLogs] = useState([]);
  
  // Campaign Mode State
  const [sendMode, setSendMode] = useState('single'); // 'single' | 'bulk'
  const [bulkType, setBulkType] = useState('group'); // 'group' | 'paste' | 'csv'
  const [targetGroup, setTargetGroup] = useState('leads'); // 'leads' | 'users' | 'leads_New' | 'leads_Contacted' | 'leads_Qualified' | 'leads_Closed' | 'leads_Lost'
  const [rawPaste, setRawPaste] = useState('');
  const [csvRecipients, setCsvRecipients] = useState([]); // Array of parsed emails
  const [groupRecipients, setGroupRecipients] = useState([]); // Fetched group recipients
  const [loadingRecipients, setLoadingRecipients] = useState(false);

  const [compose, setCompose] = useState({ recipient: '', subject: '', body: '' });
  const [sending, setSending] = useState(false);

  const fetchConfig = () => {
    fetch(`${apiBaseUrl}/messaging?action=config&type=mail`)
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data) {
          setConfig(res.data);
          setConfigForm({
            smtp_host: res.data.smtp_host || '',
            smtp_port: res.data.smtp_port || 465,
            encryption: res.data.encryption || 'ssl',
            username: res.data.username || '',
            password: '',
            from_name: res.data.from_name || '',
            from_email: res.data.from_email || ''
          });
        }
      });
  };

  const fetchLogs = () => {
    fetch(`${apiBaseUrl}/messaging?action=logs&type=mail`)
      .then(r => r.json())
      .then(res => { if (res.success) setLogs(res.data || []); });
  };

  // Fetch recipients for the selected group
  const fetchGroupRecipients = () => {
    if (sendMode !== 'bulk' || bulkType !== 'group') return;
    setLoadingRecipients(true);
    fetch(`${apiBaseUrl}/messaging?action=recipients&group=${targetGroup}`)
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data) {
          // Filter out rows without email addresses
          const valid = res.data.filter(r => r.email && r.email.trim() !== '');
          setGroupRecipients(valid);
        }
      })
      .catch(() => toast.showError('Error loading group recipients.'))
      .finally(() => setLoadingRecipients(false));
  };

  useEffect(() => { fetchConfig(); fetchLogs(); }, [tenantId]);
  useEffect(() => { fetchGroupRecipients(); }, [sendMode, bulkType, targetGroup, tenantId]);

  const handleSaveConfig = () => {
    setSaving(true);
    fetch(`${apiBaseUrl}/messaging`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'save_config', type: 'mail', ...configForm })
    })
      .then(r => r.json())
      .then(res => {
        if (res.success) { toast.showSuccess('Mail configuration saved.'); setShowConfig(false); fetchConfig(); }
        else toast.showError(res.error || 'Failed to save.');
      })
      .catch(() => toast.showError('Connection error.'))
      .finally(() => setSaving(false));
  };

  // CSV parsing logic
  const handleCsvUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      // Extract all email addresses
      const emails = text.match(/[\w.-]+@[\w.-]+\.\w+/g) || [];
      const formatted = [...new Set(emails)].map(email => ({ email, name: email.split('@')[0] }));
      setCsvRecipients(formatted);
      toast.showSuccess(`Parsed ${formatted.length} unique emails from CSV.`);
    };
    reader.readAsText(file);
  };

  const handleSend = () => {
    if (!compose.body) { toast.showError('Message body is required.'); return; }
    if (!compose.subject) { toast.showError('Email subject is required.'); return; }

    let payload = {
      action: 'send',
      type: 'mail',
      subject: compose.subject,
      body: compose.body
    };

    if (sendMode === 'single') {
      if (!compose.recipient) { toast.showError('Recipient email is required.'); return; }
      payload.recipient = compose.recipient;
    } else {
      // Bulk Mode resolver
      let list = [];
      if (bulkType === 'group') {
        list = groupRecipients;
      } else if (bulkType === 'paste') {
        const emails = rawPaste.match(/[\w.-]+@[\w.-]+\.\w+/g) || [];
        list = [...new Set(emails)].map(email => ({ email, name: email.split('@')[0] }));
      } else if (bulkType === 'csv') {
        list = csvRecipients;
      }

      if (list.length === 0) {
        toast.showError('No valid recipients resolved.');
        return;
      }
      payload.recipients = list;
    }

    setSending(true);
    fetch(`${apiBaseUrl}/messaging`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(r => r.json())
      .then(res => {
        if (res.success) {
          toast.showSuccess(res.message || 'Campaign processed.');
          setCompose({ recipient: '', subject: '', body: '' });
          setRawPaste('');
          setCsvRecipients([]);
          fetchLogs();
        } else {
          toast.showError(res.error || 'Failed to dispatch outreach.');
        }
      })
      .catch(() => toast.showError('Connection error.'))
      .finally(() => setSending(false));
  };

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: 40, height: 40, borderRadius: '10px', background: 'rgba(59,130,246,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Mail size={20} style={{ color: '#3b82f6' }} />
          </div>
          <div>
            <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>{_t("Mail Channel")}</div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{config ? _t("● Configured") : _t("○ Not configured")}</div>
          </div>
        </div>
        <button className="modal-btn secondary" onClick={() => setShowConfig(true)} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Settings size={14} /> {_t("Configuration")}
        </button>
      </div>

      {/* Compose outreach */}
      <div className="leads-table-card">
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>{_t("Outreach Composer")}</h2>
          
          {/* Mode Switcher */}
          <div style={{ display: 'flex', background: 'var(--bg-input)', padding: '4px', borderRadius: '8px', border: '1px solid var(--border)' }}>
            <button 
              onClick={() => setSendMode('single')} 
              style={{
                padding: '6px 12px', fontSize: '12px', fontWeight: 600, border: 'none', borderRadius: '6px',
                background: sendMode === 'single' ? 'var(--accent-blue)' : 'transparent',
                color: sendMode === 'single' ? 'white' : 'var(--text-secondary)',
                transition: 'all 0.2s'
              }}
            >
              {_t("Individual Send")}
            </button>
            <button 
              onClick={() => setSendMode('bulk')} 
              style={{
                padding: '6px 12px', fontSize: '12px', fontWeight: 600, border: 'none', borderRadius: '6px',
                background: sendMode === 'bulk' ? 'var(--accent-blue)' : 'transparent',
                color: sendMode === 'bulk' ? 'white' : 'var(--text-secondary)',
                transition: 'all 0.2s'
              }}
            >
              {_t("Bulk Campaign")}
            </button>
          </div>
        </div>

        <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {sendMode === 'single' ? (
            <div className="form-group">
              <label className="form-label">{_t("To (Email Address)")}</label>
              <input className="form-control" type="email" placeholder={_t("recipient@example.com")} value={compose.recipient} onChange={e => setCompose({ ...compose, recipient: e.target.value })} />
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', background: 'rgba(255,255,255,0.01)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid var(--border)', paddingBottom: '12px' }}>
                <button 
                  onClick={() => setBulkType('group')} 
                  style={{
                    background: 'none', border: 'none', padding: '4px 8px', fontSize: '13px', fontWeight: 600,
                    color: bulkType === 'group' ? 'var(--accent-cyan)' : 'var(--text-muted)',
                    borderBottom: bulkType === 'group' ? '2px solid var(--accent-cyan)' : 'none', cursor: 'pointer'
                  }}
                >
                  {_t("Target Segments")}
                </button>
                <button 
                  onClick={() => setBulkType('paste')} 
                  style={{
                    background: 'none', border: 'none', padding: '4px 8px', fontSize: '13px', fontWeight: 600,
                    color: bulkType === 'paste' ? 'var(--accent-cyan)' : 'var(--text-muted)',
                    borderBottom: bulkType === 'paste' ? '2px solid var(--accent-cyan)' : 'none', cursor: 'pointer'
                  }}
                >
                  {_t("Paste Recipients")}
                </button>
                <button 
                  onClick={() => setBulkType('csv')} 
                  style={{
                    background: 'none', border: 'none', padding: '4px 8px', fontSize: '13px', fontWeight: 600,
                    color: bulkType === 'csv' ? 'var(--accent-cyan)' : 'var(--text-muted)',
                    borderBottom: bulkType === 'csv' ? '2px solid var(--accent-cyan)' : 'none', cursor: 'pointer'
                  }}
                >
                  {_t("Upload List (CSV)")}
                </button>
              </div>

              {bulkType === 'group' && (
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{_t("Select Recipient Segment")}</label>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <select className="form-control" style={{ maxWidth: '280px' }} value={targetGroup} onChange={e => setTargetGroup(e.target.value)}>
                      <option value="leads">{_t("All Leads (CRM)")}</option>
                      <option value="leads_New">{_t("Leads: New")}</option>
                      <option value="leads_Contacted">{_t("Leads: Contacted")}</option>
                      <option value="leads_Qualified">{_t("Leads: Qualified")}</option>
                      <option value="leads_Closed">{_t("Leads: Closed / Won")}</option>
                      <option value="leads_Lost">{_t("Leads: Lost")}</option>
                      <option value="users">{_t("All Active Users / Employees")}</option>
                    </select>
                    {loadingRecipients ? (
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{_t("Calculating list size...")}</span>
                    ) : (
                      <span style={{ fontSize: '12px', color: 'var(--accent-cyan)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Users size={14} /> {_t("Resolves to")} {groupRecipients.length} {_t("recipients")}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {bulkType === 'paste' && (
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{_t("Paste Comma or Line Separated Emails")}</label>
                  <textarea 
                    className="form-control" 
                    placeholder={_t("email1@domain.com, email2@domain.com, email3@domain.com")}
                    style={{ minHeight: '80px', fontSize: '12px' }}
                    value={rawPaste}
                    onChange={e => setRawPaste(e.target.value)}
                  />
                  <div style={{ marginTop: '4px', fontSize: '11px', color: 'var(--text-muted)' }}>
                    {_t("Resolved:")} {(rawPaste.match(/[\w.-]+@[\w.-]+\.\w+/g) || []).length} {_t("emails")}
                  </div>
                </div>
              )}

              {bulkType === 'csv' && (
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{_t("Upload Outreach CSV File")}</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <label style={{
                      display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px', background: 'var(--bg-hover)',
                      border: '1px dashed var(--border)', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-primary)'
                    }}>
                      <Upload size={16} /> {_t("Choose CSV File")}
                      <input type="file" accept=".csv,.txt" onChange={handleCsvUpload} style={{ display: 'none' }} />
                    </label>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      {csvRecipients.length > 0 ? `${csvRecipients.length} emails loaded successfully` : 'Upload file with an "email" column.'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">{_t("Subject")}</label>
            <input className="form-control" type="text" placeholder={_t("Email subject line")} value={compose.subject} onChange={e => setCompose({ ...compose, subject: e.target.value })} />
          </div>

          <div className="form-group">
            <label className="form-label">{_t("Body Message")}</label>
            <textarea className="form-control" style={{ minHeight: '140px', resize: 'vertical' }} placeholder={_t("Write your message...")} value={compose.body} onChange={e => setCompose({ ...compose, body: e.target.value })} />
            {sendMode === 'bulk' && (
              <div style={{ marginTop: '6px', fontSize: '11px', color: 'var(--accent-cyan)' }}>
                {_t("💡 Tip: Use")} <code>{"{{name}}"}</code> {_t("in the body text (e.g. \"Hi")} {"{{name}}"},") to personalize each output dynamically.
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="modal-btn primary" onClick={handleSend} disabled={sending} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Send size={14} /> {sending ? _t("Sending Campaign...") : (sendMode === 'single' ? 'Send Email' : 'Dispatch Campaign')}
            </button>
          </div>
        </div>
      </div>

      {/* Sent Log */}
      <div className="leads-table-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid var(--border)' }}>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>{_t("Outbound Logs")}</h2>
          <button className="modal-btn secondary" onClick={fetchLogs} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '6px 12px' }}>
            <RefreshCw size={14} /> {_t("Refresh")}
          </button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="leads-table">
            <thead>
              <tr>
                <th>{_t("Recipient")}</th>
                <th>{_t("Subject")}</th>
                <th>{_t("Status")}</th>
                <th>{_t("Sent At")}</th>
              </tr>
            </thead>
            <tbody>
              {logs.length > 0 ? logs.map(log => (
                <tr key={log.id}>
                  <td style={{ fontSize: '12px' }}>{log.recipient}</td>
                  <td style={{ fontSize: '12px', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.subject || '—'}</td>
                  <td>
                    <span style={{
                      padding: '3px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
                      background: log.status === 'sent' || log.status === 'delivered' ? 'rgba(16,185,129,0.1)' : log.status === 'failed' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)',
                      color: log.status === 'sent' || log.status === 'delivered' ? 'var(--accent-green)' : log.status === 'failed' ? 'var(--accent-red)' : 'var(--accent-yellow)',
                    }}>
                      {log.status === 'sent' || log.status === 'delivered' ? <CheckCircle2 size={10} style={{ marginRight: 3, display: 'inline-block', verticalAlign: 'middle' }} /> : log.status === 'failed' ? <XCircle size={10} style={{ marginRight: 3, display: 'inline-block', verticalAlign: 'middle' }} /> : <Clock size={10} style={{ marginRight: 3, display: 'inline-block', verticalAlign: 'middle' }} />}
                      <span style={{ verticalAlign: 'middle' }}>{log.status}</span>
                    </span>
                  </td>
                  <td style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{new Date(log.sent_at).toLocaleString()}</td>
                </tr>
              )) : (
                <tr><td colSpan="4" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>{_t("No emails sent yet.")}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Config Modal */}
      {showConfig && (
        <div className="modal-overlay" onClick={() => setShowConfig(false)}>
          <div className="modal-container" onClick={e => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>{_t("Mail Configuration")}</h3>
              <button className="modal-close-btn" onClick={() => setShowConfig(false)}><X size={18} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{_t("SMTP Host")}</label>
                  <input className="form-control" placeholder={_t("smtp.gmail.com")} value={configForm.smtp_host} onChange={e => setConfigForm({ ...configForm, smtp_host: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{_t("Port")}</label>
                  <input className="form-control" type="number" placeholder="465" value={configForm.smtp_port} onChange={e => setConfigForm({ ...configForm, smtp_port: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">{_t("Encryption")}</label>
                <select className="form-control" value={configForm.encryption} onChange={e => setConfigForm({ ...configForm, encryption: e.target.value })}>
                  <option value="none">{_t("None")}</option>
                  <option value="ssl">{_t("SSL")}</option>
                  <option value="tls">{_t("TLS")}</option>
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{_t("Username")}</label>
                  <input className="form-control" placeholder={_t("user@gmail.com")} value={configForm.username} onChange={e => setConfigForm({ ...configForm, username: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{_t("Password")}</label>
                  <input className="form-control" type="password" placeholder="••••••••" value={configForm.password} onChange={e => setConfigForm({ ...configForm, password: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{_t("From Name")}</label>
                  <input className="form-control" placeholder={_t("My Company")} value={configForm.from_name} onChange={e => setConfigForm({ ...configForm, from_name: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{_t("From Email")}</label>
                  <input className="form-control" type="email" placeholder={_t("noreply@company.com")} value={configForm.from_email} onChange={e => setConfigForm({ ...configForm, from_email: e.target.value })} />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="modal-btn secondary" onClick={() => setShowConfig(false)}>{_t("Cancel")}</button>
              <button className="modal-btn primary" onClick={handleSaveConfig} disabled={saving}>{saving ? _t("Saving...") : _t("Save Configuration")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
