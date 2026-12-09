import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  RefreshCw,
  Clock,
  Navigation,
  Users,
  Route,
  Play,
  Pause,
  Sliders,
  CheckCircle2,
  Search,
  Activity,
  Crosshair,
  Gauge,
  Coffee,
  Layers,
  Loader2,
} from 'lucide-react';
import { apiBaseUrl } from '../../utils/env.js';
import { initSocket } from '../../utils/socket.js';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { useToast } from '../../components/NotificationContext';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  Badge,
  Input,
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../../components/ui';

const INTERVAL_PRESETS = [
  { seconds: 30, label: '30 sec' },
  { seconds: 60, label: '1 min' },
  { seconds: 120, label: '2 min' },
  { seconds: 300, label: '5 min' },
  { seconds: 600, label: '10 min' },
  { seconds: 900, label: '15 min' },
  { seconds: 1800, label: '30 min' },
];

const TILE_LAYERS = {
  clean: {
    label: 'Street Clean',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attr: '&copy; OpenStreetMap &copy; CARTO',
  },
  osm: {
    label: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attr: '&copy; OpenStreetMap contributors',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attr: 'Tiles &copy; Esri',
  },
};

function getTodayStr() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function escapeHtml(val) {
  return String(val ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

function formatAge(secondsAgo, t) {
  if (secondsAgo === null || secondsAgo === undefined) return t('No ping yet');
  if (secondsAgo < 60) return `${secondsAgo}s`;
  if (secondsAgo < 3600) return `${Math.floor(secondsAgo / 60)}m`;
  return `${Math.floor(secondsAgo / 3600)}h`;
}

function formatIntervalLabel(secs) {
  if (!secs) return '—';
  if (secs < 60) return `${secs}s`;
  if (secs % 60 === 0) return `${secs / 60} min`;
  return `${Math.round(secs / 60)}m`;
}

const LiveTrackingMap = () => {
  const { user } = useAuth();
  const { t } = useI18n();
  const toast = useToast();

  const role = user?.role || '';
  const isManager = ['Admin', 'Manager', 'Superadmin'].includes(role);

  const [mode, setMode] = useState('live');
  const [tileKey, setTileKey] = useState('clean');
  const [date, setDate] = useState(getTodayStr);
  const [search, setSearch] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(true);

  const [usersList, setUsersList] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [trailData, setTrailData] = useState({
    points: [],
    stops: [],
    distance_km: 0,
    travel_minutes: 0,
    stop_minutes: 0,
    max_speed_kmh: 0,
    avg_speed_kmh: 0,
    ping_count: 0,
    first_ping: null,
    last_ping: null,
    user: null,
  });
  const [loadingTrail, setLoadingTrail] = useState(false);

  // Playback state
  const [playbackIdx, setPlaybackIdx] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeedMs, setPlaySpeedMs] = useState(650);

  // Tenant global policy state
  const [configOpen, setConfigOpen] = useState(false);
  const [intervalSeconds, setIntervalSeconds] = useState(300);
  const [minDistanceMeters, setMinDistanceMeters] = useState(25);
  const [requireBackground, setRequireBackground] = useState(1);
  const [savingConfig, setSavingConfig] = useState(false);

  // Per-user schedule override modal
  const [schedModalUser, setSchedModalUser] = useState(null);
  const [userIntervalDraft, setUserIntervalDraft] = useState(''); // '' = follow tenant default
  const [userDistDraft, setUserDistDraft] = useState('');
  const [userEnabledDraft, setUserEnabledDraft] = useState(true);
  const [savingUserSched, setSavingUserSched] = useState(false);

  // On-demand live GPS ping request tracking
  const [pingingUserId, setPingingUserId] = useState(null);

  const mapElRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const tileLayerRef = useRef(null);
  const layerGroupRef = useRef(null);
  const socketRef = useRef(null);
  const pingPollRef = useRef(null);

  const fetchLatest = useCallback(async () => {
    try {
      const url = `${apiBaseUrl}/location-tracking?action=latest&date=${encodeURIComponent(date)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setUsersList(data.users || []);
        if (data.config) {
          setIntervalSeconds(data.config.tracking_interval_seconds || 300);
          setMinDistanceMeters(data.config.min_distance_meters ?? 25);
          setRequireBackground(data.config.require_background ?? 1);
        }
        setSelectedUserId((prev) => prev || data.users?.[0]?.id || user?.id || null);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [date, user?.id]);

  const fetchTrail = useCallback(async (uid, targetDate) => {
    if (!uid) return;
    setLoadingTrail(true);
    try {
      const url = `${apiBaseUrl}/location-tracking?action=trail&user_id=${uid}&date=${encodeURIComponent(targetDate)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setTrailData({
          points: data.points || [],
          stops: data.stops || [],
          distance_km: data.distance_km || 0,
          travel_minutes: data.travel_minutes || 0,
          stop_minutes: data.stop_minutes || 0,
          max_speed_kmh: data.max_speed_kmh || 0,
          avg_speed_kmh: data.avg_speed_kmh || 0,
          ping_count: data.ping_count || 0,
          first_ping: data.first_ping,
          last_ping: data.last_ping,
          user: data.user,
        });
        setPlaybackIdx(data.points?.length ? data.points.length - 1 : -1);
        setIsPlaying(false);
      }
    } catch {
      // ignore
    } finally {
      setLoadingTrail(false);
    }
  }, []);

  useEffect(() => {
    fetchLatest();
  }, [fetchLatest]);

  useEffect(() => {
    if (mode === 'trail' && selectedUserId) {
      fetchTrail(selectedUserId, date);
    }
  }, [mode, selectedUserId, date, fetchTrail]);

  // Real-time Socket listener for incoming user location fixes
  useEffect(() => {
    const token = localStorage.getItem('crm_token');
    if (!token) return;
    const sock = initSocket(token);
    if (!sock) return;
    socketRef.current = sock;

    const onLocUpdated = () => {
      fetchLatest();
      if (mode === 'trail' && selectedUserId && !isPlaying) {
        fetchTrail(selectedUserId, date);
      }
    };
    sock.on('location:user-updated', onLocUpdated);
    return () => {
      sock.off('location:user-updated', onLocUpdated);
    };
  }, [fetchLatest, fetchTrail, mode, selectedUserId, date, isPlaying]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      fetchLatest();
      if (mode === 'trail' && selectedUserId && !isPlaying) {
        fetchTrail(selectedUserId, date);
      }
    }, 15000);
    return () => clearInterval(id);
  }, [autoRefresh, mode, selectedUserId, date, isPlaying, fetchLatest, fetchTrail]);

  useEffect(() => {
    if (!isPlaying || trailData.points.length === 0) return;
    const id = setInterval(() => {
      setPlaybackIdx((prev) => {
        if (prev + 1 >= trailData.points.length) {
          setIsPlaying(false);
          return trailData.points.length - 1;
        }
        return prev + 1;
      });
    }, playSpeedMs);
    return () => clearInterval(id);
  }, [isPlaying, trailData.points.length, playSpeedMs]);

  useEffect(() => {
    return () => {
      if (pingPollRef.current) clearInterval(pingPollRef.current);
    };
  }, []);

  // Init Leaflet Map + custom CSS pulse style once
  useEffect(() => {
    if (!mapElRef.current || mapInstanceRef.current) return;
    const map = L.map(mapElRef.current, { zoomControl: true }).setView([20.5937, 78.9629], 5);
    const tileCfg = TILE_LAYERS[tileKey] || TILE_LAYERS.clean;
    tileLayerRef.current = L.tileLayer(tileCfg.url, {
      maxZoom: 19,
      attribution: tileCfg.attr,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Switch tile layer dynamically cleanly
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const tileCfg = TILE_LAYERS[tileKey] || TILE_LAYERS.clean;
    tileLayerRef.current = L.tileLayer(tileCfg.url, {
      maxZoom: 19,
      attribution: tileCfg.attr,
    }).addTo(map);
  }, [tileKey]);

  const handleRequestLivePing = async (targetUser) => {
    if (!targetUser?.id) return;
    if (pingPollRef.current) clearInterval(pingPollRef.current);

    setPingingUserId(targetUser.id);
    setSelectedUserId(targetUser.id);
    try {
      const res = await fetch(`${apiBaseUrl}/location-tracking?action=request-ping`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: targetUser.id }),
      });
      const data = await res.json();
      if (!data.success) {
        toast.error(data.error || t('Could not send live ping request.'));
        setPingingUserId(null);
        return;
      }

      if (socketRef.current?.connected) {
        socketRef.current.emit('location:request-ping', {
          targetUserId: targetUser.id,
          requestId: data.request_id,
        });
      }

      toast.info(`${t('Requesting live GPS from')} ${targetUser.first_name}...`);

      let attempts = 0;
      pingPollRef.current = setInterval(async () => {
        attempts++;
        try {
          const poll = await fetch(
            `${apiBaseUrl}/location-tracking?action=ping-status&user_id=${targetUser.id}&request_id=${encodeURIComponent(data.request_id)}`
          ).then((r) => r.json());

          if (poll?.success && poll.fulfilled && poll.point) {
            clearInterval(pingPollRef.current);
            pingPollRef.current = null;
            setPingingUserId(null);
            toast.success(`${t('Live GPS received from')} ${targetUser.first_name} (±${Math.round(poll.point.accuracy || 0)}m)`);
            await fetchLatest();
            if (mode === 'trail') {
              await fetchTrail(targetUser.id, date);
            }
            if (mapInstanceRef.current) {
              mapInstanceRef.current.flyTo([poll.point.latitude, poll.point.longitude], 16, { duration: 0.8 });
            }
            return;
          }
        } catch {
          // ignore poll drop
        }
        if (attempts >= 12) {
          clearInterval(pingPollRef.current);
          pingPollRef.current = null;
          setPingingUserId(null);
          toast.warning(t('Device did not reply within 24s; request stays queued for next wake/sync.'));
        }
      }, 2000);
    } catch {
      setPingingUserId(null);
      toast.error(t('Network error requesting live location.'));
    }
  };

  const openUserScheduleModal = (u) => {
    setSchedModalUser(u);
    setUserIntervalDraft(u.user_override_interval_seconds ? String(u.user_override_interval_seconds) : '');
    setUserDistDraft(u.min_distance_meters != null ? String(u.min_distance_meters) : '');
    setUserEnabledDraft(u.tracking_enabled !== 0);
  };

  const handleSaveUserSchedule = async (e) => {
    e.preventDefault();
    if (!schedModalUser) return;
    setSavingUserSched(true);
    try {
      const res = await fetch(`${apiBaseUrl}/location-tracking?action=user-config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: schedModalUser.id,
          tracking_interval_seconds: userIntervalDraft === '' ? null : Math.max(15, Number(userIntervalDraft)),
          min_distance_meters: userDistDraft === '' ? null : Math.max(0, Number(userDistDraft)),
          tracking_enabled: userEnabledDraft ? 1 : 0,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(t('User tracking schedule saved cleanly.'));
        setSchedModalUser(null);
        fetchLatest();
      } else {
        toast.error(data.error || t('Failed to save user schedule.'));
      }
    } catch {
      toast.error(t('Network error saving schedule.'));
    } finally {
      setSavingUserSched(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return usersList;
    return usersList.filter((u) =>
      `${u.first_name || ''} ${u.last_name || ''} ${u.email || ''} ${u.role || ''} ${u.address || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [usersList, search]);

  // Render map markers / travel path / stop badges
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = layerGroupRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const bounds = [];

    if (mode === 'trail') {
      const pts = trailData.points || [];
      const stops = trailData.stops || [];

      if (pts.length > 0) {
        const coords = pts.map((p) => [p.latitude, p.longitude]);
        coords.forEach((c) => bounds.push(c));

        // Dual-layer precision route polyline (white halo + deep cobalt core)
        L.polyline(coords, { color: '#ffffff', weight: 7.5, opacity: 0.92 }).addTo(layer);
        L.polyline(coords, { color: '#2563eb', weight: 4, opacity: 0.95 }).addTo(layer);

        // Breadcrumb dots & Start/Latest flags
        pts.forEach((pt, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === pts.length - 1;
          const isReplay = idx === playbackIdx;
          const color = isReplay ? '#f97316' : isLast ? '#ef4444' : isFirst ? '#10b981' : '#3b82f6';
          const radius = isReplay ? 10 : isLast || isFirst ? 8.5 : 3.5;
          const label = isFirst ? t('Trip Start') : isLast ? t('Latest Position') : `#${idx + 1}`;
          const popupHtml = `
            <div style="font-size:12px;line-height:1.5;min-width:170px;">
              <strong>${escapeHtml(label)}</strong><br/>
              ${escapeHtml(pt.captured_at)}<br/>
              ${pt.address ? `${escapeHtml(pt.address)}<br/>` : ''}
              ${pt.speed_kmh != null ? `${escapeHtml(t('Speed'))}: <b>${escapeHtml(pt.speed_kmh)} km/h</b><br/>` : ''}
              ${pt.accuracy != null ? `${escapeHtml(t('Accuracy'))}: ±${Math.round(pt.accuracy)}m` : ''}
            </div>
          `;
          const m = L.circleMarker([pt.latitude, pt.longitude], {
            radius,
            color: '#ffffff',
            weight: isFirst || isLast || isReplay ? 2.5 : 1,
            fillColor: color,
            fillOpacity: 1,
          })
            .bindPopup(popupHtml)
            .addTo(layer);
          if (isReplay) m.openPopup();
        });

        // Stationary Dwell Stop Markers (Amber S1, S2 badges)
        stops.forEach((st) => {
          const icon = L.divIcon({
            className: '',
            iconSize: [28, 28],
            iconAnchor: [14, 14],
            html: `<div style="width:26px;height:26px;border-radius:50%;background:#f59e0b;color:#fff;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);">S${st.index}</div>`,
          });
          const popupHtml = `
            <div style="font-size:12px;line-height:1.5;min-width:190px;">
              <strong>${escapeHtml(t('Stop'))} #${st.index} • ${st.duration_minutes} min</strong><br/>
              ${escapeHtml(st.arrived_at)} → ${escapeHtml(st.departed_at)}<br/>
              ${st.address ? `${escapeHtml(st.address)}<br/>` : ''}
              <span style="color:#6b7280">${st.ping_count} ${escapeHtml(t('pings clustered'))}</span>
            </div>
          `;
          L.marker([st.latitude, st.longitude], { icon }).bindPopup(popupHtml).addTo(layer);
        });
      }
    } else {
      filteredUsers.forEach((u) => {
        if (u.latitude == null || u.longitude == null) return;
        const coord = [u.latitude, u.longitude];
        bounds.push(coord);
        const bg = u.is_live ? '#10b981' : '#f59e0b';
        const isSelected = Number(selectedUserId) === Number(u.id);
        const initials = `${(u.first_name || 'U')[0]}${(u.last_name || '')[0] || ''}`.toUpperCase();
        const halo = u.is_live
          ? 'box-shadow:0 0 0 6px rgba(16,185,129,0.22), 0 3px 10px rgba(0,0,0,0.35);'
          : 'box-shadow:0 2px 8px rgba(0,0,0,0.3);';

        const icon = L.divIcon({
          className: '',
          iconSize: [34, 34],
          iconAnchor: [17, 17],
          html: `<div style="width:32px;height:32px;border-radius:50%;background:${bg};color:#fff;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;border:${isSelected ? '3px solid #111827' : '2.5px solid #ffffff'};${halo}">${escapeHtml(initials)}</div>`,
        });

        const popupHtml = `
          <div style="font-size:12px;line-height:1.5;min-width:195px;">
            <strong>${escapeHtml(u.first_name)} ${escapeHtml(u.last_name)}</strong> (${escapeHtml(u.role)})<br/>
            ${u.address ? `${escapeHtml(u.address)}<br/>` : ''}
            ${escapeHtml(t('Updated'))}: ${escapeHtml(u.captured_at)}<br/>
            ${escapeHtml(t('Interval'))}: <b>${escapeHtml(formatIntervalLabel(u.tracking_interval_seconds))}</b>${u.user_override_interval_seconds ? ` (${escapeHtml(t('Custom'))})` : ''}<br/>
            ${u.speed_kmh != null ? `${escapeHtml(t('Speed'))}: ${escapeHtml(u.speed_kmh)} km/h<br/>` : ''}
            ${escapeHtml(t('Today'))}: ${escapeHtml(u.distance_today_km)} km (${escapeHtml(u.pings_today)} ${escapeHtml(t('pings'))})
          </div>
        `;
        const marker = L.marker(coord, { icon }).bindPopup(popupHtml).addTo(layer);
        marker.on('click', () => setSelectedUserId(u.id));
      });
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    }
  }, [mode, filteredUsers, selectedUserId, trailData.points, trailData.stops, playbackIdx, t]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await fetch(`${apiBaseUrl}/location-tracking?action=config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tracking_interval_seconds: Math.max(15, Number(intervalSeconds) || 300),
          min_distance_meters: Math.max(0, Number(minDistanceMeters) || 0),
          require_background: requireBackground ? 1 : 0,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(t('Tenant default tracking schedule updated.'));
        setConfigOpen(false);
        fetchLatest();
      } else {
        toast.error(data.error || t('Failed to update tracking settings.'));
      }
    } catch {
      toast.error(t('Network error saving tracking configuration.'));
    } finally {
      setSavingConfig(false);
    }
  };

  const liveNowCount = usersList.filter((u) => u.is_live).length;
  const locatedCount = usersList.filter((u) => u.latitude != null).length;
  const activePoint =
    playbackIdx >= 0 && trailData.points[playbackIdx] ? trailData.points[playbackIdx] : null;
  const selectedUserObj = usersList.find((u) => Number(u.id) === Number(selectedUserId));

  return (
    <div className="space-y-5 pb-12">
      {/* Header Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-bold tracking-tight text-neutral-900">
              {t('Live Location & Travel Tracker')}
            </h1>
            <Badge variant="outline" className="text-[11px] bg-emerald-50 text-emerald-700 border-emerald-200">
              <Clock className="h-3 w-3 mr-1 inline" />
              {t('Default')}: {formatIntervalLabel(intervalSeconds)}
            </Badge>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            {t('Per-user timed GPS tracking, instant live ping requests, and travel route analytics with stop detection.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-neutral-100 p-0.5 rounded-lg border border-neutral-200">
            <button
              type="button"
              onClick={() => setMode('live')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                mode === 'live' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>{t('Live Team')}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('trail')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                mode === 'trail' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Route className="h-3.5 w-3.5" />
              <span>{t('Travel Route')}</span>
            </button>
          </div>

          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-8 w-36 text-xs" />

          {isManager && selectedUserObj && (
            <Button
              size="sm"
              disabled={pingingUserId === selectedUserObj.id}
              onClick={() => handleRequestLivePing(selectedUserObj)}
              className="h-8 text-xs gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {pingingUserId === selectedUserObj.id ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Crosshair className="h-3.5 w-3.5" />
              )}
              <span>
                {pingingUserId === selectedUserObj.id
                  ? t('Pinging Device...')
                  : `${t('Get Live')}: ${selectedUserObj.first_name}`}
              </span>
            </Button>
          )}

          <Button
            variant={autoRefresh ? 'outline' : 'secondary'}
            size="sm"
            onClick={() => setAutoRefresh((v) => !v)}
            className="h-8 text-xs gap-1.5"
          >
            <Activity className="h-3.5 w-3.5" />
            <span>{autoRefresh ? t('Auto 15s') : t('Paused')}</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              fetchLatest();
              if (mode === 'trail' && selectedUserId) fetchTrail(selectedUserId, date);
            }}
            className="h-8 text-xs gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>

          {isManager && (
            <Button size="sm" variant="outline" onClick={() => setConfigOpen((v) => !v)} className="h-8 text-xs gap-1.5">
              <Sliders className="h-3.5 w-3.5" />
              <span>{t('Default Policy')}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Tenant Default Frequency Configurator */}
      {isManager && configOpen && (
        <Card className="border-neutral-200 bg-neutral-50/70">
          <CardHeader className="py-3.5 px-5 border-b border-neutral-200/70">
            <CardTitle className="text-sm font-bold text-neutral-900">
              {t('Default Tenant GPS Timing Policy')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <form onSubmit={handleSaveConfig} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-neutral-700 block mb-2">
                  {t('Default Capture Frequency (applies unless overridden per user)')}
                </label>
                <div className="flex flex-wrap gap-2">
                  {INTERVAL_PRESETS.map((preset) => {
                    const active = Number(intervalSeconds) === preset.seconds;
                    return (
                      <button
                        key={preset.seconds}
                        type="button"
                        onClick={() => setIntervalSeconds(preset.seconds)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                          active
                            ? 'bg-neutral-900 text-white border-neutral-900'
                            : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                        }`}
                      >
                        {t(preset.label)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">
                    {t('Custom Interval (seconds)')}
                  </label>
                  <Input
                    type="number"
                    min={15}
                    max={86400}
                    value={intervalSeconds}
                    onChange={(e) => setIntervalSeconds(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">
                    {t('Min Distance Filter (meters)')}
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={5000}
                    value={minDistanceMeters}
                    onChange={(e) => setMinDistanceMeters(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-neutral-700 cursor-pointer h-9">
                  <input
                    type="checkbox"
                    checked={Boolean(requireBackground)}
                    onChange={(e) => setRequireBackground(e.target.checked ? 1 : 0)}
                    className="rounded border-neutral-300"
                  />
                  <span>{t('Require Background Location')}</span>
                </label>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setConfigOpen(false)}>
                  {t('Cancel')}
                </Button>
                <Button type="submit" size="sm" disabled={savingConfig}>
                  {savingConfig ? t('Saving...') : t('Apply Tenant Policy')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* 6 Precision Telemetry KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold text-neutral-500">{t('Tracked Users')}</div>
          <div className="text-xl font-bold text-neutral-900 mt-1">
            {locatedCount} / {usersList.length}
          </div>
          <div className="text-[10.5px] text-neutral-500">{t('With GPS fix')}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold text-neutral-500">{t('Active Live')}</div>
          <div className="text-xl font-bold text-emerald-600 mt-1">{liveNowCount}</div>
          <div className="text-[10.5px] text-neutral-500">{t('Reporting on schedule')}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold text-neutral-500">{t('Distance Traveled')}</div>
          <div className="text-xl font-bold text-blue-600 mt-1">
            {mode === 'trail' ? `${trailData.distance_km} km` : `${selectedUserObj?.distance_today_km ?? 0} km`}
          </div>
          <div className="text-[10.5px] text-neutral-500">{date}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold text-neutral-500">{t('Travel vs Stop')}</div>
          <div className="text-xl font-bold text-neutral-900 mt-1">
            {mode === 'trail' ? `${trailData.travel_minutes}m` : '—'}
          </div>
          <div className="text-[10.5px] text-amber-600">
            {mode === 'trail' ? `${trailData.stop_minutes}m ${t('idle')}` : t('Open route for breakdown')}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold text-neutral-500">{t('Max / Avg Speed')}</div>
          <div className="text-xl font-bold text-indigo-600 mt-1 flex items-center gap-1">
            <Gauge className="h-4 w-4 shrink-0" />
            <span>{mode === 'trail' ? `${trailData.max_speed_kmh}` : `${selectedUserObj?.speed_kmh ?? 0}`} km/h</span>
          </div>
          <div className="text-[10.5px] text-neutral-500">
            {mode === 'trail' ? `${t('Avg')} ${trailData.avg_speed_kmh} km/h` : t('Current speed')}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold text-neutral-500">{t('Pings & Stops')}</div>
          <div className="text-xl font-bold text-neutral-900 mt-1">
            {mode === 'trail' ? trailData.ping_count : selectedUserObj?.pings_today ?? 0}
          </div>
          <div className="text-[10.5px] text-neutral-500">
            {mode === 'trail' ? `${trailData.stops.length} ${t('stops detected')}` : t('Today total pings')}
          </div>
        </Card>
      </div>

      {/* Main Split: Roster + Precision Interactive Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Roster & Stops */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="overflow-hidden">
            <CardHeader className="p-4 border-b border-neutral-100">
              <CardTitle className="text-sm font-bold flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-neutral-500" />
                  <span>{isManager ? t('Team & Individual Schedules') : t('My Location')}</span>
                </span>
                <Badge variant="outline">{filteredUsers.length}</Badge>
              </CardTitle>
              <div className="relative mt-2">
                <Search className="h-3.5 w-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('Search staff, role or address...')}
                  className="pl-8 h-8 text-xs"
                />
              </div>
            </CardHeader>

            <div className="max-h-[430px] overflow-y-auto divide-y divide-neutral-100">
              {filteredUsers.length === 0 ? (
                <div className="p-6 text-center text-xs text-neutral-500">{t('No users found.')}</div>
              ) : (
                filteredUsers.map((u) => {
                  const active = Number(selectedUserId) === Number(u.id);
                  const isPingingThis = pingingUserId === u.id;
                  return (
                    <div
                      key={u.id}
                      onClick={() => {
                        setSelectedUserId(u.id);
                        if (u.latitude != null && u.longitude != null && mapInstanceRef.current && mode === 'live') {
                          mapInstanceRef.current.flyTo([u.latitude, u.longitude], 15, { duration: 0.6 });
                        }
                      }}
                      className={`p-3.5 transition-colors cursor-pointer space-y-2 ${
                        active ? 'bg-indigo-50/50 border-l-4 border-indigo-600' : 'hover:bg-neutral-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`inline-block h-2 w-2 rounded-full shrink-0 ${
                                u.latitude == null ? 'bg-neutral-300' : u.is_live ? 'bg-emerald-500' : 'bg-amber-500'
                              }`}
                            />
                            <span className="text-xs font-bold text-neutral-900 truncate">
                              {u.first_name} {u.last_name}
                            </span>
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                              {u.role}
                            </Badge>
                          </div>
                          <div className="text-[11px] text-neutral-500 truncate mt-1">
                            {u.address ||
                              (u.latitude != null
                                ? `${u.latitude.toFixed(5)}, ${u.longitude.toFixed(5)}`
                                : t('Awaiting GPS ping'))}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-[10.5px] font-semibold text-neutral-600">
                            {formatAge(u.seconds_ago, t)}
                          </div>
                          <div className="text-[10px] text-neutral-400">
                            {u.distance_today_km} km • {u.pings_today} {t('pings')}
                          </div>
                        </div>
                      </div>

                      {/* Quick Admin Controls per User */}
                      <div className="flex items-center justify-between gap-1.5 pt-1">
                        {isManager ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openUserScheduleModal(u);
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-semibold border cursor-pointer transition-colors ${
                              u.tracking_enabled === 0
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : u.user_override_interval_seconds
                                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                  : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                            }`}
                          >
                            <Clock className="h-3 w-3" />
                            <span>
                              {u.tracking_enabled === 0
                                ? t('Paused')
                                : `${formatIntervalLabel(u.tracking_interval_seconds)}${u.user_override_interval_seconds ? ' ★' : ''}`}
                            </span>
                          </button>
                        ) : (
                          <span className="text-[10.5px] text-neutral-500">
                            {t('Every')} {formatIntervalLabel(u.tracking_interval_seconds)}
                          </span>
                        )}

                        <div className="flex items-center gap-1.5">
                          {isManager && (
                            <button
                              type="button"
                              disabled={isPingingThis}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRequestLivePing(u);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-semibold bg-neutral-900 hover:bg-neutral-800 text-white cursor-pointer disabled:opacity-50"
                            >
                              {isPingingThis ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Crosshair className="h-3 w-3" />
                              )}
                              <span>{isPingingThis ? t('Pinging...') : t('Live Now')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedUserId(u.id);
                              setMode('trail');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-semibold border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
                          >
                            <Route className="h-3 w-3" />
                            <span>{t('Travel')}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>

          {/* Detected Stationary Stops Panel when in Route Trail mode */}
          {mode === 'trail' && (
            <Card>
              <CardHeader className="p-3.5 border-b border-neutral-100">
                <CardTitle className="text-xs font-bold flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Coffee className="h-3.5 w-3.5 text-amber-600" />
                    <span>{t('Stationary Stops')} ({trailData.stops.length})</span>
                  </span>
                  <span className="text-[11px] font-normal text-neutral-500">
                    {trailData.stop_minutes} {t('min total')}
                  </span>
                </CardTitle>
              </CardHeader>
              <div className="max-h-56 overflow-y-auto divide-y divide-neutral-100">
                {trailData.stops.length === 0 ? (
                  <div className="p-4 text-xs text-neutral-500 text-center">
                    {t('No stops longer than 2 min detected.')}
                  </div>
                ) : (
                  trailData.stops.map((st) => (
                    <button
                      key={st.index}
                      type="button"
                      onClick={() => {
                        if (mapInstanceRef.current) {
                          mapInstanceRef.current.flyTo([st.latitude, st.longitude], 17, { duration: 0.7 });
                        }
                      }}
                      className="w-full text-left p-3 hover:bg-amber-50/50 transition-colors flex items-start justify-between gap-2 cursor-pointer"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-amber-500 text-white text-[10px] font-bold shrink-0 mt-0.5">
                          S{st.index}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-neutral-900 truncate">
                            {st.address || `${st.latitude.toFixed(5)}, ${st.longitude.toFixed(5)}`}
                          </div>
                          <div className="text-[10.5px] text-neutral-500">
                            {String(st.arrived_at).slice(11, 16)} → {String(st.departed_at).slice(11, 16)}
                          </div>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-800 border-amber-200 shrink-0">
                        {st.duration_minutes}m
                      </Badge>
                    </button>
                  ))
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Right Interactive Map + Layer Switcher + Playback */}
        <Card className="lg:col-span-8 overflow-hidden">
          <div className="relative">
            <div ref={mapElRef} className="w-full h-[560px] z-0 bg-neutral-100" />

            {/* Top-Right Tile Layer Switcher */}
            <div className="absolute top-3 right-3 z-[400] flex items-center gap-1 bg-white/95 backdrop-blur-xs p-1 rounded-lg border border-neutral-200 shadow-md">
              <Layers className="h-3.5 w-3.5 text-neutral-500 ml-1" />
              {Object.entries(TILE_LAYERS).map(([k, cfg]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTileKey(k)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                    tileKey === k ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100'
                  }`}
                >
                  {t(cfg.label)}
                </button>
              ))}
            </div>

            {mode === 'trail' && loadingTrail && (
              <div className="absolute top-14 right-3 z-[400] bg-white/95 px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold shadow-sm">
                {t('Loading trail...')}
              </div>
            )}
          </div>

          {/* Route Playback & Scrubber Bar */}
          {mode === 'trail' && (
            <div className="p-4 border-t border-neutral-200 bg-neutral-50/70 space-y-2.5">
              {trailData.points.length === 0 ? (
                <div className="text-xs text-neutral-500 text-center py-1">
                  {t('No route coordinates recorded for this user on')} {date}.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (!isPlaying && playbackIdx >= trailData.points.length - 1) {
                            setPlaybackIdx(0);
                          }
                          setIsPlaying((p) => !p);
                        }}
                        className="h-7 text-xs gap-1"
                      >
                        {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                        <span>{isPlaying ? t('Pause') : t('Replay Travel')}</span>
                      </Button>

                      <div className="flex items-center gap-1 bg-white border border-neutral-200 rounded-md p-0.5">
                        {[
                          { ms: 700, lbl: '1x' },
                          { ms: 350, lbl: '2x' },
                          { ms: 140, lbl: '5x' },
                        ].map((sp) => (
                          <button
                            key={sp.lbl}
                            type="button"
                            onClick={() => setPlaySpeedMs(sp.ms)}
                            className={`px-1.5 py-0.5 rounded text-[10.5px] font-bold cursor-pointer ${
                              playSpeedMs === sp.ms ? 'bg-neutral-900 text-white' : 'text-neutral-600'
                            }`}
                          >
                            {sp.lbl}
                          </button>
                        ))}
                      </div>

                      <span className="text-xs font-semibold text-neutral-700">
                        {t('Point')} {playbackIdx + 1} / {trailData.points.length}
                      </span>
                    </div>

                    {activePoint && (
                      <div className="text-xs text-neutral-600 flex items-center gap-2 flex-wrap">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        <span>{activePoint.captured_at}</span>
                        {activePoint.speed_kmh != null && (
                          <Badge variant="outline" className="text-[10px]">
                            {activePoint.speed_kmh} km/h
                          </Badge>
                        )}
                        {activePoint.address && <span className="truncate max-w-xs">• {activePoint.address}</span>}
                      </div>
                    )}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, trailData.points.length - 1)}
                    value={Math.max(0, playbackIdx)}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setPlaybackIdx(Number(e.target.value));
                    }}
                    className="w-full accent-neutral-900 cursor-pointer"
                  />
                </>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Per-User Schedule Configuration Modal */}
      <Dialog open={!!schedModalUser} onClose={() => setSchedModalUser(null)}>
        <DialogHeader>
          <DialogTitle>
            {t('Tracking Schedule')}: {schedModalUser?.first_name} {schedModalUser?.last_name}
          </DialogTitle>
          <DialogDescription>
            {t('Assign a custom GPS interval for this user (5 min, 10 min, 1 min, etc.) or inherit the tenant default.')}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSaveUserSchedule} className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-neutral-700 block">
              {t('Select Interval Preset')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setUserIntervalDraft('')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  userIntervalDraft === ''
                    ? 'bg-neutral-900 text-white border-neutral-900'
                    : 'bg-white text-neutral-700 border-neutral-200'
                }`}
              >
                {t('Tenant Default')} ({formatIntervalLabel(intervalSeconds)})
              </button>
              {INTERVAL_PRESETS.map((p) => (
                <button
                  key={p.seconds}
                  type="button"
                  onClick={() => setUserIntervalDraft(String(p.seconds))}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    userIntervalDraft === String(p.seconds)
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-white text-neutral-700 border-neutral-200'
                  }`}
                >
                  {t(p.label)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-neutral-700 block mb-1">
                {t('Custom Override (seconds)')}
              </label>
              <Input
                type="number"
                min={15}
                max={86400}
                placeholder={t('Blank = tenant default')}
                value={userIntervalDraft}
                onChange={(e) => setUserIntervalDraft(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-neutral-700 block mb-1">
                {t('Min Distance (meters)')}
              </label>
              <Input
                type="number"
                min={0}
                max={5000}
                placeholder={String(minDistanceMeters)}
                value={userDistDraft}
                onChange={(e) => setUserDistDraft(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-neutral-700 cursor-pointer">
            <input
              type="checkbox"
              checked={userEnabledDraft}
              onChange={(e) => setUserEnabledDraft(e.target.checked)}
              className="rounded border-neutral-300"
            />
            <span>{t('Scheduled Background Capture Active')}</span>
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSchedModalUser(null)}>
              {t('Cancel')}
            </Button>
            <Button type="submit" disabled={savingUserSched}>
              {savingUserSched ? t('Saving...') : t('Save User Schedule')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
};

export default LiveTrackingMap;
