import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMessaging } from '../context/MessagingContext';
import { apiBaseUrl } from '../../../utils/env.js';
import {
  Mail, MessageSquare, Phone, Send, CheckCircle2, XCircle,
  Clock, TrendingUp, RefreshCw, Settings
} from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';

const channelMeta = {
  mail: { label: 'Mail', icon: Mail, color: '#3b82f6', bg: 'rgba(59,130,246,0.1)', path: '/feature/messaging/mail' },
  whatsapp: { label: 'WhatsApp', icon: MessageSquare, color: '#25d366', bg: 'rgba(37,211,102,0.1)', path: '/feature/messaging/whatsapp' },
  sms: { label: 'SMS', icon: Phone, color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', path: '/feature/messaging/sms' },
};

export default function MessagingDashboard() {
  const { t: _t } = useI18n();
  const { tenantId, toast } = useMessaging();
  const navigate = useNavigate();
  const [status, setStatus] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = () => {
    setLoading(true);
    Promise.all([
      fetch(`${apiBaseUrl}/messaging?action=status`).then(r => r.json()),
      fetch(`${apiBaseUrl}/messaging?action=logs`).then(r => r.json()),
    ])
      .then(([statusRes, logsRes]) => {
        if (statusRes.success) setStatus(statusRes.data);
        if (logsRes.success) setLogs(logsRes.data || []);
      })
      .catch(() => toast.showError('Failed to load messaging dashboard.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, [tenantId]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '300px', color: 'var(--text-muted)', gap: '10px' }}>
        <RefreshCw size={18} className="spin" /> {_t("Loading Messaging Hub...")}
      </div>
    );
  }

  const channels = status?.channels || {};
  const logCounts = status?.log_counts || {};
  const tplCounts = status?.template_counts || {};

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Channel Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
        {Object.entries(channelMeta).map(([key, meta]) => {
          const ch = channels[key] || {};
          const Icon = meta.icon;
          return (
            <div
              key={key}
              onClick={() => navigate(meta.path)}
              style={{
                background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '14px',
                padding: '24px', cursor: 'pointer', transition: 'all 0.2s ease',
                position: 'relative', overflow: 'hidden'
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = meta.color; e.currentTarget.style.transform = 'translateY(-2px)'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'translateY(0)'; }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <div style={{ width: 44, height: 44, borderRadius: '12px', background: meta.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={22} style={{ color: meta.color }} />
                </div>
                <div style={{
                  padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
                  background: ch.configured ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                  color: ch.configured ? 'var(--accent-green)' : 'var(--accent-red)'
                }}>
                  {ch.configured ? _t("● Configured") : _t("○ Not Configured")}
                </div>
              </div>
              <div style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>{meta.label}</div>
              <div style={{ display: 'flex', gap: '20px', fontSize: '12px', color: 'var(--text-muted)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Send size={12} /> {logCounts[key] || 0} {_t("sent")}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Settings size={12} /> {tplCounts[key] || 0} {_t("templates")}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Messages Log */}
      <div className="leads-table-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid var(--border)' }}>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>{_t("Recent Messages")}</h2>
          <button className="modal-btn secondary" onClick={fetchData} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '6px 12px' }}>
            <RefreshCw size={14} /> {_t("Refresh")}
          </button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="leads-table">
            <thead>
              <tr>
                <th>{_t("Channel")}</th>
                <th>{_t("Recipient")}</th>
                <th>{_t("Subject")}</th>
                <th>{_t("Status")}</th>
                <th>{_t("Sent At")}</th>
              </tr>
            </thead>
            <tbody>
              {logs.length > 0 ? logs.slice(0, 25).map((log) => {
                const meta = channelMeta[log.channel] || {};
                const Icon = meta.icon || Send;
                return (
                  <tr key={log.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Icon size={14} style={{ color: meta.color || 'var(--text-muted)' }} />
                        <span style={{ fontWeight: 600, fontSize: '12px' }}>{meta.label || log.channel}</span>
                      </div>
                    </td>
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
                    <td style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{log.sent_at ? new Date(log.sent_at).toLocaleString() : '—'}</td>
                  </tr>
                );
              }) : (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                    <Send size={28} style={{ marginBottom: '8px', opacity: 0.4 }} />
                    <div>{_t("No messages sent yet. Start by configuring a channel.")}</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
