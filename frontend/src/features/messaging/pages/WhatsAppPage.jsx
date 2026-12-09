import { useState, useEffect } from 'react';
import { useMessaging } from '../context/MessagingContext';
import { apiBaseUrl } from '../../../utils/env.js';
import { MessageSquare, Settings, Send, RefreshCw, X, CheckCircle2, XCircle, Clock, Upload, Users } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';

export default function WhatsAppPage() {
  const { t: _t } = useI18n();
  const { tenantId, toast } = useMessaging();
  const [config, setConfig] = useState(null);
  const [showConfig, setShowConfig] = useState(false);
  const [configForm, setConfigForm] = useState({
    business_name: '', phone_number: '', waba_id: '', phone_number_id: '',
    access_token: '', webhook_verify_token: '', app_secret: ''
  });
  const [saving, setSaving] = useState(false);
  const [logs, setLogs] = useState([]);
  
  // Campaign Mode State
  const [sendMode, setSendMode] = useState('single'); // 'single' | 'bulk'
  const [bulkType, setBulkType] = useState('group'); // 'group' | 'paste' | 'csv'
  const [targetGroup, setTargetGroup] = useState('leads'); // 'leads' | 'users' | 'leads_New' | ...
  const [rawPaste, setRawPaste] = useState('');
  const [csvRecipients, setCsvRecipients] = useState([]); // Array of parsed phone objects
  const [groupRecipients, setGroupRecipients] = useState([]); // Fetched group recipients
  const [loadingRecipients, setLoadingRecipients] = useState(false);

  const [compose, setCompose] = useState({ recipient: '', body: '' });
  const [sending, setSending] = useState(false);

  const fetchConfig = () => {
    fetch(`${apiBaseUrl}/messaging?action=config&type=whatsapp`)
      .then(r => r.json())
      .then(res => {
        if (res.success && res.data) {
          setConfig(res.data);
          setConfigForm({
            business_name: res.data.business_name || '',
            phone_number: res.data.phone_number || '',
            waba_id: res.data.waba_id || '',
            phone_number_id: res.data.phone_number_id || '',
            access_token: '',
            webhook_verify_token: res.data.webhook_verify_token || '',
            app_secret: ''
          });
        }
      });
  };

  const fetchLogs = () => {
    fetch(`${apiBaseUrl}/messaging?action=logs&type=whatsapp`)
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
          // Filter out rows without contact numbers
          const valid = res.data.filter(r => r.contact_number && r.contact_number.trim() !== '');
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
      body: JSON.stringify({ action: 'save_config', type: 'whatsapp', ...configForm })
    })
      .then(r => r.json())
      .then(res => {
        if (res.success) { toast.showSuccess('WhatsApp configuration saved.'); setShowConfig(false); fetchConfig(); }
        else toast.showError(res.error || 'Failed to save.');
      })
      .catch(() => toast.showError('Connection error.'))
      .finally(() => setSaving(false));
  };

  // CSV parsing logic for phone numbers
  const handleCsvUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      // Extract numbers matching typical format of 10 to 15 digits
      const phones = text.match(/\+?\d{10,15}/g) || [];
      const formatted = [...new Set(phones)].map(phone => ({ contact_number: phone, name: `User ${phone.slice(-4)}` }));
      setCsvRecipients(formatted);
      toast.showSuccess(`Parsed ${formatted.length} unique phone numbers from CSV.`);
    };
    reader.readAsText(file);
  };

  const handleSend = () => {
    if (!compose.body) { toast.showError('Message body is required.'); return; }

    let payload = {
      action: 'send',
      type: 'whatsapp',
      body: compose.body
    };

    if (sendMode === 'single') {
      if (!compose.recipient) { toast.showError('Recipient phone is required.'); return; }
      payload.recipient = compose.recipient;
    } else {
      // Bulk Mode resolver
      let list = [];
      if (bulkType === 'group') {
        list = groupRecipients;
      } else if (bulkType === 'paste') {
        const phones = rawPaste.match(/\+?\d{10,15}/g) || [];
        list = [...new Set(phones)].map(phone => ({ contact_number: phone, name: `User ${phone.slice(-4)}` }));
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
          toast.showSuccess(res.message || 'Outreach complete.');
          setCompose({ recipient: '', body: '' });
          setRawPaste('');
          setCsvRecipients([]);
          fetchLogs();
        } else {
          toast.showError(res.error || 'Failed to dispatch.');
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
          <div style={{ width: 40, height: 40, borderRadius: '10px', background: 'rgba(37,211,102,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <MessageSquare size={20} style={{ color: '#25d366' }} />
          </div>
          <div>
            <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>{_t("WhatsApp Channel")}</div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{config ? `● ${config.business_name || 'Configured'}` : _t("○ Not configured")}</div>
          </div>
        </div>
        <button className="modal-btn secondary" onClick={() => setShowConfig(true)} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Settings size={14} /> {_t("Configuration")}
        </button>
      </div>

      {/* Compose */}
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
              <label className="form-label">{_t("Recipient Phone Number")}</label>
              <input className="form-control" type="tel" placeholder="+91 98765 43210" value={compose.recipient} onChange={e => setCompose({ ...compose, recipient: e.target.value })} />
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
                  {_t("Paste Numbers")}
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
                  <label className="form-label">{_t("Paste Comma or Line Separated Phone Numbers")}</label>
                  <textarea 
                    className="form-control" 
                    placeholder="9876543210, 9988776655, 9122334455"
                    style={{ minHeight: '80px', fontSize: '12px' }}
                    value={rawPaste}
                    onChange={e => setRawPaste(e.target.value)}
                  />
                  <div style={{ marginTop: '4px', fontSize: '11px', color: 'var(--text-muted)' }}>
                    {_t("Resolved:")} {(rawPaste.match(/\+?\d{10,15}/g) || []).length} {_t("numbers")}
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
                      {csvRecipients.length > 0 ? `${csvRecipients.length} numbers loaded successfully` : 'Upload file with a "phone" or "contact" column.'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">{_t("Message Body")}</label>
            <textarea className="form-control" style={{ minHeight: '120px', resize: 'vertical' }} placeholder={_t("Type your WhatsApp message...")} value={compose.body} onChange={e => setCompose({ ...compose, body: e.target.value })} />
            {sendMode === 'bulk' && (
              <div style={{ marginTop: '6px', fontSize: '11px', color: 'var(--accent-cyan)' }}>
                {_t("💡 Tip: Use")} <code>{"{{name}}"}</code> {_t("in the message body (e.g. \"Dear")} {"{{name}}"},") to personalize each output dynamically.
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="modal-btn primary" onClick={handleSend} disabled={sending} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#25d366', borderColor: '#25d366' }}>
              <Send size={14} /> {sending ? _t("Dispatched Campaign...") : (sendMode === 'single' ? 'Send WhatsApp' : 'Dispatch Campaign')}
            </button>
          </div>
        </div>
      </div>

      {/* Sent Log */}
      <div className="leads-table-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid var(--border)' }}>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>{_t("Sent Messages")}</h2>
          <button className="modal-btn secondary" onClick={fetchLogs} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '6px 12px' }}>
            <RefreshCw size={14} /> {_t("Refresh")}
          </button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="leads-table">
            <thead>
              <tr>
                <th>{_t("Recipient")}</th>
                <th>{_t("Message")}</th>
                <th>{_t("Status")}</th>
                <th>{_t("Sent At")}</th>
              </tr>
            </thead>
            <tbody>
              {logs.length > 0 ? logs.map(log => (
                <tr key={log.id}>
                  <td style={{ fontSize: '12px' }}>{log.recipient}</td>
                  <td style={{ fontSize: '12px', maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.body || '—'}</td>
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
                <tr><td colSpan="4" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>{_t("No WhatsApp messages sent yet.")}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Config Modal */}
      {showConfig && (
        <div className="modal-overlay" onClick={() => setShowConfig(false)}>
          <div className="modal-container" onClick={e => e.stopPropagation()} style={{ maxWidth: '560px' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>{_t("WhatsApp Integration Settings")}</h3>
              <button className="modal-close-btn" onClick={() => setShowConfig(false)}><X size={18} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{_t("Business Name")}</label>
                  <input className="form-control" placeholder={_t("My Company")} value={configForm.business_name} onChange={e => setConfigForm({ ...configForm, business_name: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{_t("Phone Number")}</label>
                  <input className="form-control" placeholder="+91 98765 43210" value={configForm.phone_number} onChange={e => setConfigForm({ ...configForm, phone_number: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">{_t("WhatsApp Business Account ID")}</label>
                <input className="form-control" placeholder={_t("WABA ID")} value={configForm.waba_id} onChange={e => setConfigForm({ ...configForm, waba_id: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">{_t("Phone Number ID")}</label>
                <input className="form-control" placeholder={_t("Phone Number ID from Meta")} value={configForm.phone_number_id} onChange={e => setConfigForm({ ...configForm, phone_number_id: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">{_t("Access Token")}</label>
                <input className="form-control" type="password" placeholder={_t("Permanent access token")} value={configForm.access_token} onChange={e => setConfigForm({ ...configForm, access_token: e.target.value })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{_t("Webhook Verify Token")}</label>
                  <input className="form-control" placeholder={_t("Your verify token")} value={configForm.webhook_verify_token} onChange={e => setConfigForm({ ...configForm, webhook_verify_token: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{_t("App Secret")}</label>
                  <input className="form-control" type="password" placeholder={_t("Meta App Secret")} value={configForm.app_secret} onChange={e => setConfigForm({ ...configForm, app_secret: e.target.value })} />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="modal-btn secondary" onClick={() => setShowConfig(false)}>{_t("Cancel")}</button>
              <button className="modal-btn primary" onClick={handleSaveConfig} disabled={saving} style={{ background: '#25d366', borderColor: '#25d366' }}>{saving ? _t("Saving...") : _t("Save Configuration")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
