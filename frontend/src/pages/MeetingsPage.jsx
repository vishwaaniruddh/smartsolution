import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiBaseUrl } from '../utils/env';
import { Video, Plus, LogIn, Copy, Trash2, Clock, Users, Lock, Globe, Building, Calendar, Check } from 'lucide-react';

const MeetingsPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({ title: '', access_type: 'organization', scheduled_at: '' });
  const [copiedId, setCopiedId] = useState(null);
  const [tab, setTab] = useState('upcoming');

  useEffect(() => {
    fetchMeetings();
  }, []);

  const fetchMeetings = async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/core/meetings.php?action=list`);
      const data = await res.json();
      if (data.success) setMeetings(data.data || []);
    } catch (err) {
      console.error('Failed to fetch meetings:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleInstantMeeting = async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/core/meetings.php?action=create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: `${user?.first_name}'s Meeting`, access_type: 'organization' })
      });
      const data = await res.json();
      if (data.success && data.data) {
        navigate(`/meetings/${data.data.meeting_code}`);
      }
    } catch (err) {
      console.error('Failed to create meeting:', err);
    }
  };

  const handleScheduleMeeting = async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/core/meetings.php?action=create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm)
      });
      const data = await res.json();
      if (data.success) {
        setShowCreateModal(false);
        setCreateForm({ title: '', access_type: 'organization', scheduled_at: '' });
        fetchMeetings();
      }
    } catch (err) {
      console.error('Failed to schedule meeting:', err);
    }
  };

  const handleJoinByCode = () => {
    const code = joinCode.trim().toLowerCase();
    if (code) navigate(`/meetings/${code}`);
  };

  const copyMeetingLink = (code) => {
    const link = `${window.location.origin}${window.location.pathname.replace(/\/meetings.*/, '')}/meetings/${code}`;
    navigator.clipboard.writeText(link);
    setCopiedId(code);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (code) => {
    try {
      await fetch(`${apiBaseUrl}/core/meetings.php?action=end`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meeting_code: code })
      });
      fetchMeetings();
    } catch (err) {
      console.error('Failed to delete meeting:', err);
    }
  };

  const getAccessIcon = (type) => {
    if (type === 'open') return <Globe size={14} />;
    if (type === 'organization') return <Building size={14} />;
    return <Lock size={14} />;
  };

  const getAccessLabel = (type) => {
    if (type === 'open') return 'Open';
    if (type === 'organization') return 'Organization';
    return 'Invite Only';
  };

  const upcomingMeetings = meetings.filter(m => m.status !== 'ended');
  const pastMeetings = meetings.filter(m => m.status === 'ended');
  const displayMeetings = tab === 'upcoming' ? upcomingMeetings : pastMeetings;

  return (
    <div style={styles.page}>
      {/* Hero Section */}
      <div style={styles.hero}>
        <div style={styles.heroContent}>
          <div style={styles.heroIcon}>
            <Video size={28} color="#fff" />
          </div>
          <div>
            <h1 style={styles.heroTitle}>Meetings</h1>
            <p style={styles.heroSub}>Create, schedule, and join video meetings with your team</p>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div style={styles.actionsRow}>
        <button style={styles.primaryBtn} onClick={handleInstantMeeting}>
          <Plus size={18} />
          <span>New Meeting</span>
        </button>

        <div style={styles.joinGroup}>
          <input
            type="text"
            placeholder="Enter meeting code (e.g. abc-defg-hij)"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleJoinByCode()}
            style={styles.joinInput}
          />
          <button
            style={{ ...styles.secondaryBtn, opacity: joinCode.trim() ? 1 : 0.5 }}
            onClick={handleJoinByCode}
            disabled={!joinCode.trim()}
          >
            <LogIn size={16} />
            <span>Join</span>
          </button>
        </div>

        <button style={styles.scheduleBtn} onClick={() => setShowCreateModal(true)}>
          <Calendar size={16} />
          <span>Schedule</span>
        </button>
      </div>

      {/* Tab Switcher */}
      <div style={styles.tabRow}>
        <button
          style={{ ...styles.tab, ...(tab === 'upcoming' ? styles.tabActive : {}) }}
          onClick={() => setTab('upcoming')}
        >
          Upcoming ({upcomingMeetings.length})
        </button>
        <button
          style={{ ...styles.tab, ...(tab === 'past' ? styles.tabActive : {}) }}
          onClick={() => setTab('past')}
        >
          Past ({pastMeetings.length})
        </button>
      </div>

      {/* Meetings List */}
      <div style={styles.listContainer}>
        {loading ? (
          <div style={styles.emptyState}>Loading meetings...</div>
        ) : displayMeetings.length === 0 ? (
          <div style={styles.emptyState}>
            <Video size={40} color="var(--text-muted)" style={{ marginBottom: '12px', opacity: 0.4 }} />
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              {tab === 'upcoming' ? 'No upcoming meetings. Create one to get started!' : 'No past meetings yet.'}
            </p>
          </div>
        ) : (
          displayMeetings.map((m) => (
            <div key={m.id} style={styles.meetingCard}>
              <div style={styles.cardLeft}>
                <div style={styles.cardIcon}>
                  <Video size={18} color="var(--accent-blue)" />
                </div>
                <div>
                  <h3 style={styles.cardTitle}>{m.title}</h3>
                  <div style={styles.cardMeta}>
                    <span style={styles.codeBadge}>{m.meeting_code}</span>
                    <span style={styles.metaItem}>
                      {getAccessIcon(m.access_type)}
                      {getAccessLabel(m.access_type)}
                    </span>
                    <span style={styles.metaItem}>
                      <Users size={13} />
                      {m.participant_count || 0}
                    </span>
                    {m.scheduled_at && (
                      <span style={styles.metaItem}>
                        <Clock size={13} />
                        {new Date(m.scheduled_at).toLocaleString()}
                      </span>
                    )}
                  </div>
                  <p style={styles.cardCreator}>
                    Created by {m.creator_first_name} {m.creator_last_name} · {new Date(m.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div style={styles.cardActions}>
                {m.status !== 'ended' && (
                  <button style={styles.joinMeetingBtn} onClick={() => navigate(`/meetings/${m.meeting_code}`)}>
                    <LogIn size={14} />
                    Join
                  </button>
                )}
                <button
                  style={styles.iconBtn}
                  onClick={() => copyMeetingLink(m.meeting_code)}
                  title="Copy link"
                >
                  {copiedId === m.meeting_code ? <Check size={16} color="#10b981" /> : <Copy size={16} />}
                </button>
                {String(m.created_by) === String(user?.id) && (
                  <button style={{ ...styles.iconBtn, color: '#ef4444' }} onClick={() => handleDelete(m.meeting_code)} title="End meeting">
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Schedule Modal */}
      {showCreateModal && (
        <div style={styles.modalOverlay} onClick={() => setShowCreateModal(false)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h2 style={styles.modalTitle}>Schedule a Meeting</h2>

            <label style={styles.label}>Meeting Title</label>
            <input
              type="text"
              placeholder="Team Standup"
              value={createForm.title}
              onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
              style={styles.inputField}
            />

            <label style={styles.label}>Access Type</label>
            <div style={styles.accessOptions}>
              {['open', 'organization', 'invite_only'].map((t) => (
                <button
                  key={t}
                  style={{
                    ...styles.accessOption,
                    ...(createForm.access_type === t ? styles.accessOptionActive : {})
                  }}
                  onClick={() => setCreateForm({ ...createForm, access_type: t })}
                >
                  {getAccessIcon(t)}
                  <span>{getAccessLabel(t)}</span>
                </button>
              ))}
            </div>

            <label style={styles.label}>Schedule Date & Time (optional)</label>
            <input
              type="datetime-local"
              value={createForm.scheduled_at}
              onChange={(e) => setCreateForm({ ...createForm, scheduled_at: e.target.value })}
              style={styles.inputField}
            />

            <div style={styles.modalActions}>
              <button style={styles.cancelBtn} onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button style={styles.primaryBtn} onClick={handleScheduleMeeting}>Create Meeting</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const styles = {
  page: {
    maxWidth: '900px',
    margin: '0 auto',
    padding: '24px 16px'
  },
  hero: {
    background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15), rgba(139, 92, 246, 0.1))',
    borderRadius: '16px',
    padding: '28px 32px',
    marginBottom: '24px',
    border: '1px solid rgba(99, 102, 241, 0.15)'
  },
  heroContent: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px'
  },
  heroIcon: {
    width: '52px',
    height: '52px',
    borderRadius: '14px',
    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  heroTitle: {
    margin: '0 0 4px 0',
    fontSize: '22px',
    fontWeight: 700,
    color: 'var(--text-primary)'
  },
  heroSub: {
    margin: 0,
    fontSize: '14px',
    color: 'var(--text-muted)'
  },
  actionsRow: {
    display: 'flex',
    gap: '12px',
    marginBottom: '24px',
    flexWrap: 'wrap',
    alignItems: 'center'
  },
  primaryBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 20px',
    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
    color: '#fff',
    border: 'none',
    borderRadius: '10px',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'transform 0.15s',
    whiteSpace: 'nowrap'
  },
  joinGroup: {
    display: 'flex',
    gap: '8px',
    flex: 1,
    minWidth: '250px'
  },
  joinInput: {
    flex: 1,
    padding: '10px 14px',
    background: 'var(--bg-surface)',
    border: '1px solid var(--border)',
    borderRadius: '10px',
    color: 'var(--text-primary)',
    fontSize: '14px',
    outline: 'none'
  },
  secondaryBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '10px 16px',
    background: 'var(--bg-surface)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border)',
    borderRadius: '10px',
    fontSize: '14px',
    fontWeight: 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap'
  },
  scheduleBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '10px 16px',
    background: 'var(--bg-surface)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border)',
    borderRadius: '10px',
    fontSize: '14px',
    fontWeight: 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap'
  },
  tabRow: {
    display: 'flex',
    gap: '4px',
    marginBottom: '16px',
    borderBottom: '1px solid var(--border)',
    paddingBottom: '0'
  },
  tab: {
    padding: '10px 18px',
    background: 'none',
    border: 'none',
    borderBottom: '2px solid transparent',
    color: 'var(--text-muted)',
    fontSize: '14px',
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.2s',
    marginBottom: '-1px'
  },
  tabActive: {
    color: 'var(--accent-blue)',
    borderBottomColor: 'var(--accent-blue)'
  },
  listContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '60px 24px',
    color: 'var(--text-muted)',
    fontSize: '14px'
  },
  meetingCard: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 20px',
    background: 'var(--bg-card)',
    borderRadius: '12px',
    border: '1px solid var(--border)',
    gap: '16px',
    transition: 'border-color 0.2s'
  },
  cardLeft: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '14px',
    flex: 1,
    minWidth: 0
  },
  cardIcon: {
    width: '40px',
    height: '40px',
    borderRadius: '10px',
    background: 'rgba(99, 102, 241, 0.12)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  cardTitle: {
    margin: '0 0 6px 0',
    fontSize: '15px',
    fontWeight: 600,
    color: 'var(--text-primary)'
  },
  cardMeta: {
    display: 'flex',
    gap: '12px',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: '4px'
  },
  codeBadge: {
    padding: '2px 8px',
    background: 'rgba(99, 102, 241, 0.1)',
    color: 'var(--accent-blue)',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 600,
    fontFamily: 'monospace'
  },
  metaItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '12px',
    color: 'var(--text-muted)'
  },
  cardCreator: {
    margin: 0,
    fontSize: '12px',
    color: 'var(--text-muted)',
    opacity: 0.7
  },
  cardActions: {
    display: 'flex',
    gap: '8px',
    alignItems: 'center',
    flexShrink: 0
  },
  joinMeetingBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    padding: '7px 14px',
    background: '#10b981',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer'
  },
  iconBtn: {
    width: '34px',
    height: '34px',
    borderRadius: '8px',
    border: '1px solid var(--border)',
    background: 'var(--bg-surface)',
    color: 'var(--text-muted)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  modalOverlay: {
    position: 'fixed',
    top: 0, left: 0, right: 0, bottom: 0,
    background: 'rgba(0,0,0,0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10000,
    backdropFilter: 'blur(4px)'
  },
  modal: {
    background: 'var(--bg-card)',
    borderRadius: '16px',
    padding: '28px',
    width: '420px',
    maxWidth: '90vw',
    border: '1px solid var(--border)'
  },
  modalTitle: {
    margin: '0 0 20px 0',
    fontSize: '18px',
    fontWeight: 700,
    color: 'var(--text-primary)'
  },
  label: {
    display: 'block',
    marginBottom: '6px',
    fontSize: '13px',
    fontWeight: 500,
    color: 'var(--text-muted)'
  },
  inputField: {
    width: '100%',
    padding: '10px 12px',
    background: 'var(--bg-surface)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    color: 'var(--text-primary)',
    fontSize: '14px',
    marginBottom: '16px',
    outline: 'none',
    boxSizing: 'border-box'
  },
  accessOptions: {
    display: 'flex',
    gap: '8px',
    marginBottom: '16px'
  },
  accessOption: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    justifyContent: 'center',
    padding: '10px',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    background: 'var(--bg-surface)',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: 500
  },
  accessOptionActive: {
    borderColor: 'var(--accent-blue)',
    background: 'rgba(99, 102, 241, 0.1)',
    color: 'var(--accent-blue)'
  },
  modalActions: {
    display: 'flex',
    gap: '10px',
    justifyContent: 'flex-end',
    marginTop: '8px'
  },
  cancelBtn: {
    padding: '10px 18px',
    background: 'var(--bg-surface)',
    color: 'var(--text-muted)',
    border: '1px solid var(--border)',
    borderRadius: '10px',
    fontSize: '14px',
    cursor: 'pointer'
  }
};

export default MeetingsPage;
