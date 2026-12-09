import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiBaseUrl } from '../utils/env';
import { 
  Video, Plus, LogIn, Copy, Trash2, Clock, Users, Lock, 
  Globe, Building, Calendar, Check, Search, ShieldCheck, 
  ArrowRight, Sparkles, Filter, LayoutGrid, List, AlertCircle, X,
  CheckCircle2, Share2, Play
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

const MeetingsPage = () => {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({ title: '', access_type: 'organization', scheduled_at: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [tab, setTab] = useState('upcoming'); // 'upcoming', 'past'
  const [searchTerm, setSearchTerm] = useState('');
  const [accessFilter, setAccessFilter] = useState('all'); // 'all', 'organization', 'open', 'invite_only'
  const [viewMode, setViewMode] = useState('grid'); // 'grid', 'table'

  const getAuthHeaders = () => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${localStorage.getItem('crm_token')}`
  });

  useEffect(() => {
    fetchMeetings();
  }, []);

  const fetchMeetings = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${apiBaseUrl}/core/meetings.php?action=list`, {
        headers: getAuthHeaders()
      });
      const data = await res.json();
      if (data.success) {
        setMeetings(data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch meetings:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleInstantMeeting = async () => {
    try {
      setIsSubmitting(true);
      const res = await fetch(`${apiBaseUrl}/core/meetings.php?action=create`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ 
          title: `${user?.first_name || 'My'}'s Meeting`, 
          access_type: 'organization' 
        })
      });
      const data = await res.json();
      if (data.success && data.data) {
        navigate(`/meetings/${data.data.meeting_code}`);
      }
    } catch (err) {
      console.error('Failed to create instant meeting:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleScheduleMeeting = async (e) => {
    if (e) e.preventDefault();
    if (!createForm.title.trim()) return;

    try {
      setIsSubmitting(true);
      const res = await fetch(`${apiBaseUrl}/core/meetings.php?action=create`, {
        method: 'POST',
        headers: getAuthHeaders(),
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
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJoinByCode = () => {
    const code = joinCode.trim().toLowerCase().replace(/https?:\/\/.*?\/meetings\//, '');
    if (code) navigate(`/meetings/${code}`);
  };

  const copyMeetingLink = (code) => {
    const link = `${window.location.origin}/meetings/${code}`;
    navigator.clipboard.writeText(link);
    setCopiedId(code);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (code) => {
    if (!window.confirm('Are you sure you want to end and close this meeting?')) return;
    try {
      await fetch(`${apiBaseUrl}/core/meetings.php?action=end`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ meeting_code: code })
      });
      fetchMeetings();
    } catch (err) {
      console.error('Failed to end meeting:', err);
    }
  };

  const getAccessBadge = (type) => {
    if (type === 'open') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
          <Globe size={12} />
          <span>{_t("Public Link")}</span>
        </span>
      );
    }
    if (type === 'organization') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
          <Building size={12} />
          <span>{_t("Organization")}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
        <Lock size={12} />
        <span>{_t("Invite Only")}</span>
      </span>
    );
  };

  const formatScheduledDate = (dateStr) => {
    if (!dateStr) return 'Instant Room';
    const d = new Date(dateStr);
    const now = new Date();
    const diffHours = (d - now) / (1000 * 60 * 60);

    const timeString = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (d.toDateString() === now.toDateString()) {
      return `Today at ${timeString}`;
    }
    const tomorrow = new Date();
    tomorrow.setDate(now.getDate() + 1);
    if (d.toDateString() === tomorrow.toDateString()) {
      return `Tomorrow at ${timeString}`;
    }
    return `${d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })} at ${timeString}`;
  };

  const upcomingMeetings = meetings.filter(m => m.status !== 'ended');
  const pastMeetings = meetings.filter(m => m.status === 'ended');
  const activeTabMeetings = tab === 'upcoming' ? upcomingMeetings : pastMeetings;

  const filteredMeetings = activeTabMeetings.filter(m => {
    const title = (m.title || '').toLowerCase();
    const code = (m.meeting_code || '').toLowerCase();
    const creator = `${m.creator_first_name || ''} ${m.creator_last_name || ''}`.toLowerCase();
    const term = searchTerm.toLowerCase();
    const matchesSearch = title.includes(term) || code.includes(term) || creator.includes(term);

    if (!matchesSearch) return false;
    if (accessFilter !== 'all' && m.access_type !== accessFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6 pb-12">

      {/* TOP HEADER & ACTION BUTTONS */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs">
              <Video size={19} />
            </div>
            <span>{_t("Video Meetings & Conferences")}</span>
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            {_t("Enterprise video rooms, screen sharing, and scheduled conferences for your team.")}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-sm font-medium transition-colors shadow-xs cursor-pointer"
          >
            <Calendar size={16} className="text-neutral-500" />
            <span>{_t("Schedule Meeting")}</span>
          </button>

          <button
            onClick={handleInstantMeeting}
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-medium transition-all shadow-xs hover:shadow cursor-pointer disabled:opacity-50"
          >
            <Plus size={16} />
            <span>{_t("+ New Meeting")}</span>
          </button>
        </div>
      </div>

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Meetings */}
        <div className="bg-white rounded-xl border border-neutral-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-neutral-500 text-xs font-medium uppercase tracking-wider">
            <span>{_t("Total Conferences")}</span>
            <div className="w-7 h-7 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-600">
              <Video size={15} />
            </div>
          </div>
          <div className="text-2xl font-bold text-neutral-900 mt-2">{meetings.length}</div>
          <div className="text-xs text-neutral-500 mt-1 flex items-center gap-1">
            <span>{_t("All rooms created in workspace")}</span>
          </div>
        </div>

        {/* Upcoming & Active */}
        <div className="bg-white rounded-xl border border-neutral-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-neutral-500 text-xs font-medium uppercase tracking-wider">
            <span>{_t("Upcoming / Active")}</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
              <Clock size={15} />
            </div>
          </div>
          <div className="text-2xl font-bold text-neutral-900 mt-2 flex items-center gap-2">
            <span>{upcomingMeetings.length}</span>
            {upcomingMeetings.length > 0 && (
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" title={_t("Active rooms available")} />
            )}
          </div>
          <div className="text-xs text-neutral-500 mt-1">{_t("Ready to join or join-in-progress")}</div>
        </div>

        {/* Past Concluded */}
        <div className="bg-white rounded-xl border border-neutral-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-neutral-500 text-xs font-medium uppercase tracking-wider">
            <span>{_t("Past Meetings")}</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
              <CheckCircle2 size={15} />
            </div>
          </div>
          <div className="text-2xl font-bold text-neutral-900 mt-2">{pastMeetings.length}</div>
          <div className="text-xs text-neutral-500 mt-1">{_t("Concluded session logs")}</div>
        </div>

        {/* Enterprise Security */}
        <div className="bg-white rounded-xl border border-neutral-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-neutral-500 text-xs font-medium uppercase tracking-wider">
            <span>{_t("Security Status")}</span>
            <div className="w-7 h-7 rounded-lg bg-purple-50 flex items-center justify-center text-purple-600">
              <ShieldCheck size={15} />
            </div>
          </div>
          <div className="text-2xl font-bold text-neutral-900 mt-2">{_t("WebRTC P2P")}</div>
          <div className="text-xs text-emerald-600 mt-1 font-medium flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>{_t("End-to-End Encrypted Media")}</span>
          </div>
        </div>
      </div>

      {/* QUICK JOIN BAR */}
      <div className="bg-white rounded-xl border border-neutral-200 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <LogIn size={20} />
          </div>
          <div>
            <div className="text-sm font-semibold text-neutral-900">{_t("Join With a Code or Link")}</div>
            <div className="text-xs text-neutral-500">{_t("Paste a meeting code (e.g. abc-defg-hij) or full invitation URL")}</div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto flex-1 md:max-w-md">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder={_t("Enter meeting code (e.g. abc-defg-hij)")}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleJoinByCode()}
              className="w-full bg-neutral-50 border border-neutral-300 focus:bg-white focus:border-neutral-900 rounded-lg px-3.5 py-2 text-sm text-neutral-900 placeholder-neutral-400 outline-none transition-colors"
            />
            {joinCode && (
              <button 
                onClick={() => setJoinCode('')} 
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
              >
                <X size={15} />
              </button>
            )}
          </div>
          <button
            onClick={handleJoinByCode}
            disabled={!joinCode.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-xs"
          >
            <span>{_t("Join")}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {/* TABS, FILTERS & VIEW MODE CONTROLS */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-neutral-200 pb-3">
        {/* Tabs */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab('upcoming')}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center gap-2 ${
              tab === 'upcoming'
                ? 'bg-neutral-900 text-white shadow-xs'
                : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 hover:text-neutral-900'
            }`}
          >
            <span>{_t("Upcoming & Active")}</span>
            <span className={`text-xs px-1.5 py-0.2 rounded-full font-semibold ${
              tab === 'upcoming' ? 'bg-neutral-700 text-white' : 'bg-neutral-200 text-neutral-700'
            }`}>
              {upcomingMeetings.length}
            </span>
          </button>

          <button
            onClick={() => setTab('past')}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center gap-2 ${
              tab === 'past'
                ? 'bg-neutral-900 text-white shadow-xs'
                : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 hover:text-neutral-900'
            }`}
          >
            <span>{_t("Past / Ended")}</span>
            <span className={`text-xs px-1.5 py-0.2 rounded-full font-semibold ${
              tab === 'past' ? 'bg-neutral-700 text-white' : 'bg-neutral-200 text-neutral-700'
            }`}>
              {pastMeetings.length}
            </span>
          </button>
        </div>

        {/* Filters and View Mode */}
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          {/* Search */}
          <div className="relative flex-1 sm:w-60">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              placeholder={_t("Search meetings...")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs text-neutral-900 placeholder-neutral-400 outline-none focus:border-neutral-900 transition-colors shadow-xs"
            />
          </div>

          {/* Access Filter */}
          <select
            value={accessFilter}
            onChange={(e) => setAccessFilter(e.target.value)}
            className="px-2.5 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs font-medium text-neutral-700 outline-none cursor-pointer shadow-xs"
          >
            <option value="all">{_t("All Access")}</option>
            <option value="organization">{_t("Organization")}</option>
            <option value="open">{_t("Public Link")}</option>
            <option value="invite_only">{_t("Invite Only")}</option>
          </select>

          {/* Grid/Table Toggle */}
          <div className="flex items-center border border-neutral-200 rounded-lg bg-neutral-50 p-0.5 shadow-xs">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-500 hover:text-neutral-900'
              }`}
              title={_t("Grid View")}
            >
              <LayoutGrid size={15} />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-500 hover:text-neutral-900'
              }`}
              title={_t("Table View")}
            >
              <List size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* MEETINGS DISPLAY LIST */}
      {loading ? (
        <div className="p-16 text-center bg-white rounded-xl border border-neutral-200 shadow-xs">
          <div className="inline-block animate-spin w-6 h-6 border-2 border-neutral-900 border-t-transparent rounded-full mb-3" />
          <div className="text-sm text-neutral-500">{_t("Loading meeting rooms...")}</div>
        </div>
      ) : filteredMeetings.length === 0 ? (
        /* Modern Empty State */
        <div className="p-16 text-center bg-white rounded-xl border border-neutral-200 shadow-xs flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-neutral-100 flex items-center justify-center text-neutral-400 mb-4">
            <Video size={32} />
          </div>
          <h3 className="text-base font-semibold text-neutral-900 mb-1">
            {tab === 'upcoming' ? 'No Upcoming Meetings Scheduled' : 'No Concluded Meetings'}
          </h3>
          <p className="text-sm text-neutral-500 max-w-sm mb-6">
            {tab === 'upcoming' 
              ? 'Start an instant room or schedule a conference session for your team.' 
              : 'Past meeting records and summaries will appear here once meetings conclude.'}
          </p>
          {tab === 'upcoming' && (
            <div className="flex items-center gap-3">
              <button
                onClick={handleInstantMeeting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-medium transition-colors shadow-xs cursor-pointer"
              >
                <Plus size={16} />
                <span>{_t("+ Start Instant Meeting")}</span>
              </button>
              <button
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-sm font-medium transition-colors shadow-xs cursor-pointer"
              >
                <Calendar size={16} />
                <span>{_t("Schedule for Later")}</span>
              </button>
            </div>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMeetings.map((m) => {
            const isEnded = m.status === 'ended';
            const isCreator = String(m.created_by) === String(user?.id);
            
            return (
              <div 
                key={m.id}
                className="bg-white rounded-xl border border-neutral-200 p-5 shadow-xs hover:border-neutral-300 hover:shadow-sm transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Top Status & Access Row */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    {getAccessBadge(m.access_type)}
                    
                    {isEnded ? (
                      <span className="text-xs font-medium text-neutral-500 bg-neutral-100 px-2.5 py-0.5 rounded-full">
                        {_t("Ended")}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span>{_t("Ready")}</span>
                      </span>
                    )}
                  </div>

                  {/* Title & Meeting Code */}
                  <h3 className="text-base font-semibold text-neutral-900 group-hover:text-blue-600 transition-colors line-clamp-1 mb-1">
                    {m.title}
                  </h3>

                  {/* Meeting Code Badge */}
                  <div className="flex items-center gap-2 mb-4">
                    <span className="font-mono text-xs bg-neutral-100 text-neutral-700 px-2.5 py-1 rounded-md font-semibold select-all">
                      {m.meeting_code}
                    </span>
                    <button
                      onClick={() => copyMeetingLink(m.meeting_code)}
                      className="p-1 text-neutral-400 hover:text-neutral-700 rounded transition-colors cursor-pointer"
                      title={_t("Copy meeting link")}
                    >
                      {copiedId === m.meeting_code ? (
                        <Check size={14} className="text-emerald-600" />
                      ) : (
                        <Copy size={14} />
                      )}
                    </button>
                  </div>

                  {/* Meta Details */}
                  <div className="space-y-2 border-t border-neutral-100 pt-3 text-xs text-neutral-600">
                    <div className="flex items-center gap-2">
                      <Clock size={13} className="text-neutral-400 flex-shrink-0" />
                      <span>{formatScheduledDate(m.scheduled_at)}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 truncate">
                        <div className="w-5 h-5 rounded-full bg-neutral-200 text-neutral-700 flex items-center justify-center font-bold text-[10px] flex-shrink-0">
                          {m.creator_first_name?.charAt(0) || 'U'}
                        </div>
                        <span className="truncate">
                          {_t("Hosted by")} {m.creator_first_name} {m.creator_last_name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 text-neutral-500 flex-shrink-0" title={_t("Participants")}>
                        <Users size={12} />
                        <span>{m.participant_count || 0}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="flex items-center justify-between gap-2 border-t border-neutral-100 pt-3 mt-4">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => copyMeetingLink(m.meeting_code)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-medium transition-colors cursor-pointer"
                      title={_t("Copy invitation link")}
                    >
                      <Share2 size={13} />
                      <span>{copiedId === m.meeting_code ? 'Copied!' : 'Share'}</span>
                    </button>

                    {isCreator && (
                      <button
                        onClick={() => handleDelete(m.meeting_code)}
                        className="p-1.5 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        title={_t("End & Delete meeting")}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>

                  {!isEnded ? (
                    <button
                      onClick={() => navigate(`/meetings/${m.meeting_code}`)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition-all shadow-xs cursor-pointer"
                    >
                      <span>{_t("Join Room")}</span>
                      <ArrowRight size={13} />
                    </button>
                  ) : (
                    <span className="text-xs text-neutral-400 font-medium">{_t("Session Ended")}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">{_t("Meeting Details")}</th>
                  <th className="px-5 py-3.5">{_t("Access Type")}</th>
                  <th className="px-5 py-3.5">{_t("Schedule")}</th>
                  <th className="px-5 py-3.5">{_t("Host")}</th>
                  <th className="px-5 py-3.5 text-right">{_t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredMeetings.map((m) => {
                  const isEnded = m.status === 'ended';
                  const isCreator = String(m.created_by) === String(user?.id);

                  return (
                    <tr key={m.id} className="hover:bg-neutral-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-neutral-900">{m.title}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="font-mono text-xs bg-neutral-100 text-neutral-700 px-2 py-0.5 rounded font-medium select-all">
                            {m.meeting_code}
                          </span>
                          <button
                            onClick={() => copyMeetingLink(m.meeting_code)}
                            className="text-neutral-400 hover:text-neutral-700 cursor-pointer"
                            title={_t("Copy link")}
                          >
                            {copiedId === m.meeting_code ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                          </button>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        {getAccessBadge(m.access_type)}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-neutral-600">
                        {formatScheduledDate(m.scheduled_at)}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-neutral-700">
                        {m.creator_first_name} {m.creator_last_name}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => copyMeetingLink(m.meeting_code)}
                            className="p-1.5 text-neutral-500 hover:text-neutral-800 border border-neutral-200 rounded-md bg-white hover:bg-neutral-50 cursor-pointer shadow-xs"
                            title={_t("Copy link")}
                          >
                            <Copy size={14} />
                          </button>

                          {isCreator && (
                            <button
                              onClick={() => handleDelete(m.meeting_code)}
                              className="p-1.5 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                              title={_t("End meeting")}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}

                          {!isEnded && (
                            <button
                              onClick={() => navigate(`/meetings/${m.meeting_code}`)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition-colors shadow-xs cursor-pointer"
                            >
                              <span>{_t("Join")}</span>
                              <ArrowRight size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SHADCN SCHEDULE MEETING MODAL */}
      {showCreateModal && (
        <div 
          className="fixed inset-0 z-50 bg-neutral-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setShowCreateModal(false)}
        >
          <div 
            className="bg-white rounded-xl border border-neutral-200 shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-neutral-100 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-neutral-900 flex items-center gap-2">
                  <Calendar size={18} className="text-neutral-700" />
                  <span>{_t("Schedule a Video Meeting")}</span>
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {_t("Set up a future conference room with custom privacy permissions.")}
                </p>
              </div>
              <button 
                onClick={() => setShowCreateModal(false)}
                className="text-neutral-400 hover:text-neutral-700 p-1 rounded-md"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleScheduleMeeting} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {_t("Meeting Title")} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder={_t("e.g. Weekly Strategy Sync or Client Demo")}
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  required
                  autoFocus
                  className="w-full bg-white border border-neutral-300 focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900 rounded-lg px-3.5 py-2 text-sm text-neutral-900 placeholder-neutral-400 outline-none transition-colors"
                />
              </div>

              {/* Access Control Cards */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-2">
                  {_t("Access Permissions")}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {/* Organization */}
                  <div
                    onClick={() => setCreateForm({ ...createForm, access_type: 'organization' })}
                    className={`p-3 rounded-lg border text-center cursor-pointer transition-all ${
                      createForm.access_type === 'organization'
                        ? 'border-neutral-900 bg-neutral-900 text-white shadow-xs'
                        : 'border-neutral-200 bg-white hover:border-neutral-300 text-neutral-700'
                    }`}
                  >
                    <Building size={18} className="mx-auto mb-1.5" />
                    <div className="text-xs font-semibold">{_t("Organization")}</div>
                    <div className={`text-[10px] mt-0.5 ${createForm.access_type === 'organization' ? 'text-neutral-300' : 'text-neutral-400'}`}>
                      {_t("Team members only")}
                    </div>
                  </div>

                  {/* Public Link */}
                  <div
                    onClick={() => setCreateForm({ ...createForm, access_type: 'open' })}
                    className={`p-3 rounded-lg border text-center cursor-pointer transition-all ${
                      createForm.access_type === 'open'
                        ? 'border-neutral-900 bg-neutral-900 text-white shadow-xs'
                        : 'border-neutral-200 bg-white hover:border-neutral-300 text-neutral-700'
                    }`}
                  >
                    <Globe size={18} className="mx-auto mb-1.5" />
                    <div className="text-xs font-semibold">{_t("Public Link")}</div>
                    <div className={`text-[10px] mt-0.5 ${createForm.access_type === 'open' ? 'text-neutral-300' : 'text-neutral-400'}`}>
                      {_t("Anyone with URL")}
                    </div>
                  </div>

                  {/* Invite Only */}
                  <div
                    onClick={() => setCreateForm({ ...createForm, access_type: 'invite_only' })}
                    className={`p-3 rounded-lg border text-center cursor-pointer transition-all ${
                      createForm.access_type === 'invite_only'
                        ? 'border-neutral-900 bg-neutral-900 text-white shadow-xs'
                        : 'border-neutral-200 bg-white hover:border-neutral-300 text-neutral-700'
                    }`}
                  >
                    <Lock size={18} className="mx-auto mb-1.5" />
                    <div className="text-xs font-semibold">{_t("Invite Only")}</div>
                    <div className={`text-[10px] mt-0.5 ${createForm.access_type === 'invite_only' ? 'text-neutral-300' : 'text-neutral-400'}`}>
                      {_t("Host must admit")}
                    </div>
                  </div>
                </div>
              </div>

              {/* Schedule Date & Time */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {_t("Scheduled Date & Time (Optional)")}
                </label>
                <input
                  type="datetime-local"
                  value={createForm.scheduled_at}
                  onChange={(e) => setCreateForm({ ...createForm, scheduled_at: e.target.value })}
                  className="w-full bg-white border border-neutral-300 focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900 rounded-lg px-3.5 py-2 text-sm text-neutral-900 outline-none transition-colors"
                />
                <p className="text-[11px] text-neutral-400 mt-1">
                  {_t("Leave blank if you want an open room ready anytime.")}
                </p>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-medium transition-colors cursor-pointer"
                >
                  {_t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !createForm.title.trim()}
                  className="px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? _t("Scheduling...") : _t("Schedule Meeting")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default MeetingsPage;
