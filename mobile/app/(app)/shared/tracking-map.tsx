import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Switch,
} from 'react-native';
import {
  MapPin,
  Navigation,
  RefreshCw,
  Sliders,
  Users,
  Route,
  Clock,
  CheckCircle2,
  Crosshair,
  Gauge,
  Coffee,
  X,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { useI18n } from '../../../src/i18n/I18nContext';
import { useLocationTracking } from '../../../src/context/LocationTrackingContext';
import {
  Card,
  Badge,
  Button,
  FieldInput,
  KpiCard,
  SegmentedControl,
  KeyboardModal,
} from '../../../src/components/ui/Primitives';
import {
  TrackingMapWebView,
  MapMarkerItem,
  TrailPointItem,
  TrailStopItem,
} from '../../../src/components/location/TrackingMapWebView';
import { getLocalDateString } from '../../../src/constants/hrms';
import { notify } from '../../../src/utils/feedback';

const INTERVAL_PRESETS = [
  { seconds: 30, label: '30 sec' },
  { seconds: 60, label: '1 min' },
  { seconds: 120, label: '2 min' },
  { seconds: 300, label: '5 min' },
  { seconds: 600, label: '10 min' },
  { seconds: 900, label: '15 min' },
  { seconds: 1800, label: '30 min' },
];

export default function TrackingMapScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { t } = useI18n();
  const {
    config,
    lastPoint,
    lastSyncAt,
    offlineQueueCount,
    capturing,
    captureNow,
    updateServerConfig,
    updateUserSchedule,
    emitSocketPingRequest,
  } = useLocationTracking();

  const isManager = ['Admin', 'Manager', 'Superadmin'].includes(user?.role || '');

  const [mode, setMode] = useState<'live' | 'trail'>('live');
  const [tileStyle, setTileStyle] = useState<'clean' | 'osm' | 'satellite'>('clean');
  const [date, setDate] = useState(getLocalDateString());
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [trailPoints, setTrailPoints] = useState<TrailPointItem[]>([]);
  const [trailStops, setTrailStops] = useState<TrailStopItem[]>([]);
  const [trailSummary, setTrailSummary] = useState({
    distance_km: 0,
    ping_count: 0,
    travel_minutes: 0,
    stop_minutes: 0,
    max_speed_kmh: 0,
    avg_speed_kmh: 0,
  });
  const [focusPoint, setFocusPoint] = useState<{ latitude: number; longitude: number; zoom?: number } | null>(null);

  // Modals
  const [userPickerOpen, setUserPickerOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [draftInterval, setDraftInterval] = useState('300');
  const [draftDistance, setDraftDistance] = useState('25');
  const [draftBg, setDraftBg] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);

  // Per-User Schedule Modal
  const [schedUser, setSchedUser] = useState<any | null>(null);
  const [userIntervalDraft, setUserIntervalDraft] = useState('');
  const [userDistDraft, setUserDistDraft] = useState('');
  const [userEnabledDraft, setUserEnabledDraft] = useState(true);
  const [savingUserSched, setSavingUserSched] = useState(false);

  // On-Demand Ping Request State
  const [pingingUid, setPingingUid] = useState<number | null>(null);
  const pingPollRef = useRef<any>(null);

  useEffect(() => {
    setDraftInterval(String(config.tenant_default_interval_seconds || config.tracking_interval_seconds || 300));
    setDraftDistance(String(config.min_distance_meters ?? 25));
    setDraftBg(config.require_background === 1);
  }, [config]);

  useEffect(() => {
    return () => {
      if (pingPollRef.current) clearInterval(pingPollRef.current);
    };
  }, []);

  const loadLatest = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/location-tracking?action=latest&date=${encodeURIComponent(date)}`);
      if (res?.success && Array.isArray(res.users)) {
        setUsersList(res.users);
        setSelectedUserId((prev) => prev || res.users[0]?.id || user?.id || null);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [date, user?.id]);

  const loadTrail = useCallback(async (uid: number | null, d: string) => {
    if (!uid) return;
    try {
      const res = await apiFetch(`/location-tracking?action=trail&user_id=${uid}&date=${encodeURIComponent(d)}`);
      if (res?.success) {
        setTrailPoints(Array.isArray(res.points) ? res.points : []);
        setTrailStops(Array.isArray(res.stops) ? res.stops : []);
        setTrailSummary({
          distance_km: Number(res.distance_km || 0),
          ping_count: Number(res.ping_count || 0),
          travel_minutes: Number(res.travel_minutes || 0),
          stop_minutes: Number(res.stop_minutes || 0),
          max_speed_kmh: Number(res.max_speed_kmh || 0),
          avg_speed_kmh: Number(res.avg_speed_kmh || 0),
        });
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadLatest();
  }, [loadLatest]);

  useEffect(() => {
    if (mode === 'trail' && selectedUserId) {
      loadTrail(selectedUserId, date);
    }
  }, [mode, selectedUserId, date, loadTrail]);

  const formatInterval = (secs: number) =>
    secs < 60 ? `${secs}s` : secs % 60 === 0 ? `${secs / 60} min` : `${Math.round(secs / 60)}m`;

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return usersList;
    return usersList.filter((u) =>
      `${u.first_name || ''} ${u.last_name || ''} ${u.role || ''} ${u.address || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [usersList, search]);

  const liveMarkers: MapMarkerItem[] = useMemo(
    () =>
      filteredUsers
        .filter((u) => u.latitude != null && u.longitude != null)
        .map((u) => ({
          id: u.id,
          title: `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email,
          subtitle: u.role,
          latitude: Number(u.latitude),
          longitude: Number(u.longitude),
          isLive: Boolean(u.is_live),
          capturedAt: u.captured_at,
          accuracy: u.accuracy,
          distanceKm: u.distance_today_km,
          speedKmh: u.speed_kmh,
          intervalLabel: u.tracking_enabled === 0 ? t('Paused') : formatInterval(Number(u.tracking_interval_seconds || 300)),
        })),
    [filteredUsers]
  );

  const selectedUser = usersList.find((u) => Number(u.id) === Number(selectedUserId));
  const liveCount = usersList.filter((u) => u.is_live).length;
  const locatedCount = usersList.filter((u) => u.latitude != null).length;

  const handleCaptureNow = async () => {
    const ok = await captureNow('manual');
    if (ok) {
      notify('Location Captured', 'Live GPS coordinates synced cleanly.');
      loadLatest();
      if (mode === 'trail' && selectedUserId) loadTrail(selectedUserId, date);
    } else {
      notify('Pending Sync', 'GPS recorded offline and queued for automatic upload.');
    }
  };

  const handleRequestUserPing = async (targetUser: any) => {
    if (!targetUser?.id) return;
    if (pingPollRef.current) clearInterval(pingPollRef.current);

    setPingingUid(targetUser.id);
    setSelectedUserId(targetUser.id);
    try {
      const res = await apiFetch('/location-tracking?action=request-ping', {
        method: 'POST',
        body: JSON.stringify({ user_id: targetUser.id }),
      });
      if (!res?.success) {
        notify('Error', res?.error || 'Could not request live location.');
        setPingingUid(null);
        return;
      }

      emitSocketPingRequest(targetUser.id, res.request_id);

      let attempts = 0;
      pingPollRef.current = setInterval(async () => {
        attempts++;
        try {
          const poll = await apiFetch(
            `/location-tracking?action=ping-status&user_id=${targetUser.id}&request_id=${encodeURIComponent(res.request_id)}`
          );
          if (poll?.success && poll.fulfilled && poll.point) {
            clearInterval(pingPollRef.current);
            pingPollRef.current = null;
            setPingingUid(null);
            setFocusPoint({
              latitude: Number(poll.point.latitude),
              longitude: Number(poll.point.longitude),
              zoom: 16,
            });
            notify(
              'Live GPS Received',
              `${targetUser.first_name}: ${poll.point.address || `${Number(poll.point.latitude).toFixed(5)}, ${Number(poll.point.longitude).toFixed(5)}`}`
            );
            loadLatest();
            if (mode === 'trail') loadTrail(targetUser.id, date);
            return;
          }
        } catch {
          // ignore
        }
        if (attempts >= 12) {
          clearInterval(pingPollRef.current);
          pingPollRef.current = null;
          setPingingUid(null);
          notify('Queued', 'Device did not reply in 24s; request remains queued for next sync.');
        }
      }, 2000);
    } catch (err: any) {
      setPingingUid(null);
      notify('Error', err?.message || 'Network error.');
    }
  };

  const openUserScheduleModal = (u: any) => {
    setSchedUser(u);
    setUserIntervalDraft(u.user_override_interval_seconds ? String(u.user_override_interval_seconds) : '');
    setUserDistDraft(u.min_distance_meters != null ? String(u.min_distance_meters) : '');
    setUserEnabledDraft(u.tracking_enabled !== 0);
  };

  const handleSaveUserSchedule = async () => {
    if (!schedUser) return;
    setSavingUserSched(true);
    try {
      const secs = userIntervalDraft.trim() ? Math.max(15, parseInt(userIntervalDraft, 10) || 300) : null;
      const dist = userDistDraft.trim() ? Math.max(0, parseInt(userDistDraft, 10) || 0) : null;
      const ok = await updateUserSchedule(schedUser.id, {
        tracking_interval_seconds: secs,
        min_distance_meters: dist,
        tracking_enabled: userEnabledDraft ? 1 : 0,
      });
      if (ok) {
        notify('Saved', `${t('User tracking schedule saved cleanly.')} (${schedUser.first_name})`);
        setSchedUser(null);
        loadLatest();
      } else {
        notify('Error', 'Could not update user schedule.');
      }
    } finally {
      setSavingUserSched(false);
    }
  };

  const handleSaveConfig = async () => {
    const secs = Math.max(15, parseInt(draftInterval, 10) || 300);
    const dist = Math.max(0, parseInt(draftDistance, 10) || 0);
    setSavingConfig(true);
    try {
      const ok = await updateServerConfig({
        tracking_interval_seconds: secs,
        min_distance_meters: dist,
        require_background: draftBg ? 1 : 0,
      });
      if (ok) {
        notify('Saved', 'Default tracking policy updated.');
        setConfigOpen(false);
        loadLatest();
      } else {
        notify('Error', 'Could not update tracking interval.');
      }
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => {
              loadLatest();
              if (mode === 'trail' && selectedUserId) loadTrail(selectedUserId, date);
            }}
          />
        }
      >
        {/* Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
              {t('Live Location Map')}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {t('Schedule')}: {formatInterval(config.tracking_interval_seconds)} • {config.min_distance_meters}m
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Button
              title="Ping"
              loading={capturing}
              style={{ height: 34, paddingHorizontal: 10 }}
              icon={<Navigation size={13} color={colors.primaryText} />}
              onPress={handleCaptureNow}
            />
            {isManager ? (
              <Button
                title="Policy"
                variant="outline"
                style={{ height: 34, paddingHorizontal: 10 }}
                icon={<Sliders size={13} color={colors.text} />}
                onPress={() => setConfigOpen(true)}
              />
            ) : null}
          </View>
        </View>

        {/* Active Device Telemetry Pill */}
        <Card style={{ padding: 12, gap: 4, backgroundColor: colors.successBg, borderColor: colors.successBorder }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 size={15} color={colors.success} />
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>
                {t('This Device GPS Active')}
              </Text>
            </View>
            {offlineQueueCount > 0 ? (
              <Badge label={`${offlineQueueCount} ${t('queued')}`} tone="warning" />
            ) : (
              <Badge label="Synced" tone="success" />
            )}
          </View>
          <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
            {lastPoint
              ? `${lastPoint.latitude.toFixed(5)}, ${lastPoint.longitude.toFixed(5)}${lastPoint.address ? ` • ${lastPoint.address}` : ''}`
              : t('Acquiring latest GPS lock...')}
          </Text>
          {lastSyncAt ? (
            <Text style={{ fontSize: 10.5, color: colors.textSubtle }}>
              {t('Last Synced')}: {lastSyncAt}
            </Text>
          ) : null}
        </Card>

        {/* Precision KPI Grid */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard
            label={isManager ? 'Tracked Team' : 'My Status'}
            value={isManager ? `${locatedCount}/${usersList.length}` : lastPoint ? t('Active') : t('Syncing')}
            badge={isManager ? `${liveCount} ${t('Live')}` : undefined}
            tone="success"
            icon={<Users size={15} color={colors.success} />}
          />
          <KpiCard
            label="Distance Today"
            value={`${mode === 'trail' ? trailSummary.distance_km : selectedUser?.distance_today_km ?? 0} km`}
            subtitle={`${mode === 'trail' ? trailSummary.ping_count : selectedUser?.pings_today ?? 0} ${t('pings')}`}
            tone="info"
            icon={<Route size={15} color={colors.info} />}
          />
        </View>

        {mode === 'trail' ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <KpiCard
              label="Travel vs Stop"
              value={`${trailSummary.travel_minutes}m`}
              subtitle={`${trailSummary.stop_minutes}m ${t('idle')} (${trailStops.length} ${t('stops detected')})`}
              tone="warning"
              icon={<Coffee size={15} color={colors.warning} />}
            />
            <KpiCard
              label="Max / Avg Speed"
              value={`${trailSummary.max_speed_kmh} km/h`}
              subtitle={`${t('Avg')} ${trailSummary.avg_speed_kmh} km/h`}
              tone="purple"
              icon={<Gauge size={15} color={colors.purple} />}
            />
          </View>
        ) : null}

        <SegmentedControl
          options={[
            { key: 'live', label: 'Live Team' },
            { key: 'trail', label: 'Travel Route' },
          ]}
          value={mode}
          onChange={(next) => {
            setFocusPoint(null);
            setMode(next);
          }}
        />

        {/* Map Tile Layer Switcher */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {(['clean', 'osm', 'satellite'] as const).map((k) => (
            <Button
              key={k}
              title={k === 'clean' ? 'Street Clean' : k === 'osm' ? 'OpenStreetMap' : 'Satellite'}
              variant={tileStyle === k ? 'primary' : 'outline'}
              style={{ height: 30, paddingHorizontal: 10 }}
              onPress={() => setTileStyle(k)}
            />
          ))}
        </ScrollView>

        {/* Filters */}
        {mode === 'trail' ? (
          <Card style={{ gap: 8, padding: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              {isManager ? (
                <TouchableOpacity
                  onPress={() => setUserPickerOpen(true)}
                  style={{
                    flex: 1,
                    height: 38,
                    paddingHorizontal: 12,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.cardMuted,
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                    {selectedUser ? `${selectedUser.first_name} ${selectedUser.last_name}` : t('Select Staff Member')}
                  </Text>
                </TouchableOpacity>
              ) : null}
              <View style={{ width: 124 }}>
                <FieldInput value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" style={{ height: 38, fontSize: 12 }} />
              </View>
              <Button
                title=""
                variant="outline"
                style={{ width: 38, height: 38, paddingHorizontal: 0 }}
                icon={<RefreshCw size={14} color={colors.text} />}
                onPress={() => {
                  setFocusPoint(null);
                  loadTrail(selectedUserId, date);
                }}
              />
            </View>
            {isManager && selectedUser ? (
              <Button
                title={pingingUid === selectedUser.id ? t('Pinging Device...') : `${t('Get Live')}: ${selectedUser.first_name}`}
                loading={pingingUid === selectedUser.id}
                style={{ height: 36 }}
                icon={<Crosshair size={14} color={colors.primaryText} />}
                onPress={() => handleRequestUserPing(selectedUser)}
              />
            ) : null}
          </Card>
        ) : (
          <FieldInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search staff name, role, or address..."
          />
        )}

        {/* OpenStreetMap / Leaflet Map */}
        <TrackingMapWebView
          mode={mode}
          markers={liveMarkers}
          trail={trailPoints}
          stops={trailStops}
          tileStyle={tileStyle}
          focusPoint={focusPoint}
          height={360}
          isDark={colors.isDark}
        />

        {/* Live Team List OR Travel Stops & Breadcrumbs */}
        {mode === 'live' ? (
          <Card style={{ gap: 12 }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
              {isManager ? t('Team Telemetry & Schedules') : t('Recent Position')}
            </Text>
            {filteredUsers.length === 0 ? (
              <Text style={{ fontSize: 12, color: colors.textMuted }}>{t('No matching records.')}</Text>
            ) : (
              filteredUsers.map((u, idx) => (
                <View
                  key={String(u.id)}
                  style={{
                    paddingTop: idx > 0 ? 12 : 0,
                    borderTopWidth: idx > 0 ? 1 : 0,
                    borderTopColor: colors.borderSubtle,
                    gap: 6,
                  }}
                >
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      if (u.latitude != null && u.longitude != null) {
                        setSelectedUserId(u.id);
                        setFocusPoint({ latitude: Number(u.latitude), longitude: Number(u.longitude), zoom: 16 });
                      }
                    }}
                    style={{ gap: 3 }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <MapPin size={14} color={u.is_live ? colors.success : colors.warning} />
                        <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.text }}>
                          {u.first_name} {u.last_name}
                        </Text>
                        <Badge label={u.role} tone="neutral" />
                      </View>
                      <Badge
                        label={u.latitude == null ? 'No GPS' : u.is_live ? 'Live' : 'Recent'}
                        tone={u.latitude == null ? 'neutral' : u.is_live ? 'success' : 'warning'}
                      />
                    </View>
                    <Text style={{ fontSize: 11.5, color: colors.textMuted }} numberOfLines={1}>
                      {u.address ||
                        (u.latitude != null
                          ? `${Number(u.latitude).toFixed(5)}, ${Number(u.longitude).toFixed(5)}`
                          : t('Awaiting first GPS lock'))}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                      {u.distance_today_km} km • {u.pings_today} {t('pings')} •{' '}
                      {u.tracking_enabled === 0
                        ? t('Paused')
                        : `${t('Every')} ${formatInterval(Number(u.tracking_interval_seconds || 300))}`}
                      {u.user_override_interval_seconds ? ' ★' : ''}
                    </Text>
                  </TouchableOpacity>

                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {isManager ? (
                      <>
                        <Button
                          title="Schedule"
                          variant="outline"
                          style={{ flex: 1, height: 32 }}
                          icon={<Clock size={12} color={colors.text} />}
                          onPress={() => openUserScheduleModal(u)}
                        />
                        <Button
                          title={pingingUid === u.id ? 'Pinging...' : 'Get Live'}
                          loading={pingingUid === u.id}
                          style={{ flex: 1, height: 32 }}
                          icon={<Crosshair size={12} color={colors.primaryText} />}
                          onPress={() => handleRequestUserPing(u)}
                        />
                      </>
                    ) : null}
                    <Button
                      title="Travel"
                      variant="outline"
                      style={{ flex: 1, height: 32 }}
                      icon={<Route size={12} color={colors.accent} />}
                      onPress={() => {
                        setFocusPoint(null);
                        setSelectedUserId(u.id);
                        setMode('trail');
                      }}
                    />
                  </View>
                </View>
              ))
            )}
          </Card>
        ) : (
          <>
            {/* Detected Stops */}
            <Card style={{ gap: 8 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                {t('Stationary Stops')} ({trailStops.length})
              </Text>
              {trailStops.length === 0 ? (
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {t('No stops longer than 2 min detected.')}
                </Text>
              ) : (
                trailStops.map((st) => (
                  <TouchableOpacity
                    key={st.index}
                    onPress={() => setFocusPoint({ latitude: st.latitude, longitude: st.longitude, zoom: 17 })}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingVertical: 6,
                      borderTopWidth: st.index > 1 ? 1 : 0,
                      borderTopColor: colors.borderSubtle,
                      gap: 8,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>
                        S{st.index}: {st.address || `${st.latitude.toFixed(5)}, ${st.longitude.toFixed(5)}`}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {st.arrived_at.slice(11, 16)} → {st.departed_at.slice(11, 16)}
                      </Text>
                    </View>
                    <Badge label={`${st.duration_minutes}m`} tone="warning" />
                  </TouchableOpacity>
                ))
              )}
            </Card>

            {/* Route Breadcrumbs */}
            <Card style={{ gap: 10 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                {t('Route Breadcrumbs')} ({trailPoints.length})
              </Text>
              {trailPoints.length === 0 ? (
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {t('No GPS trail points logged on this date.')}
                </Text>
              ) : (
                [...trailPoints].reverse().slice(0, 40).map((pt, idx) => (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => setFocusPoint({ latitude: pt.latitude, longitude: pt.longitude, zoom: 17 })}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingTop: idx > 0 ? 8 : 0,
                      borderTopWidth: idx > 0 ? 1 : 0,
                      borderTopColor: colors.borderSubtle,
                      gap: 8,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>
                        {pt.address || `${pt.latitude.toFixed(5)}, ${pt.longitude.toFixed(5)}`}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {pt.captured_at}
                        {pt.speed_kmh != null ? ` • ${pt.speed_kmh} km/h` : ''}
                        {pt.accuracy != null ? ` • ±${Math.round(pt.accuracy)}m` : ''}
                      </Text>
                    </View>
                    <Badge label={idx === 0 ? 'Latest' : 'Pin'} tone={idx === 0 ? 'info' : 'neutral'} />
                  </TouchableOpacity>
                ))
              )}
            </Card>
          </>
        )}
      </ScrollView>

      {/* Staff Selector Modal */}
      <KeyboardModal visible={userPickerOpen} align="center" onRequestClose={() => setUserPickerOpen(false)}>
        <Card style={{ maxHeight: '78%', gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
              {t('Select Staff Member')}
            </Text>
            <TouchableOpacity onPress={() => setUserPickerOpen(false)}>
              <X size={18} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
            {usersList.map((u) => {
              const active = Number(selectedUserId) === Number(u.id);
              return (
                <TouchableOpacity
                  key={u.id}
                  onPress={() => {
                    setSelectedUserId(u.id);
                    setUserPickerOpen(false);
                  }}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: active ? colors.accent : colors.border,
                    backgroundColor: active ? colors.accentBg : colors.cardMuted,
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <View>
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.text }}>
                      {u.first_name} {u.last_name}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>{u.role}</Text>
                  </View>
                  {active ? <Badge label="Selected" tone="accent" /> : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </Card>
      </KeyboardModal>

      {/* Per-User Schedule Configuration Modal */}
      <KeyboardModal visible={!!schedUser} onRequestClose={() => setSchedUser(null)}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '86%', paddingBottom: 24, gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Clock size={17} color={colors.accent} />
              <Text style={{ fontSize: 15.5, fontWeight: '800', color: colors.text }} numberOfLines={1}>
                {t('Schedule')}: {schedUser?.first_name} {schedUser?.last_name}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setSchedUser(null)}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Button
                title="Tenant Default"
                variant={userIntervalDraft === '' ? 'primary' : 'outline'}
                style={{ height: 32, paddingHorizontal: 10 }}
                onPress={() => setUserIntervalDraft('')}
              />
              {INTERVAL_PRESETS.map((p) => (
                <Button
                  key={p.seconds}
                  title={p.label}
                  variant={userIntervalDraft === String(p.seconds) ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => setUserIntervalDraft(String(p.seconds))}
                />
              ))}
            </View>
            <FieldInput
              label="Custom Interval Override (seconds, blank = default)"
              value={userIntervalDraft}
              onChangeText={(txt) => setUserIntervalDraft(txt.replace(/[^0-9]/g, ''))}
              keyboardType="numeric"
              placeholder="e.g. 300 or 600"
            />
            <FieldInput
              label="Min Distance Filter (meters, blank = default)"
              value={userDistDraft}
              onChangeText={(txt) => setUserDistDraft(txt.replace(/[^0-9]/g, ''))}
              keyboardType="numeric"
              placeholder={String(config.min_distance_meters)}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                {t('Scheduled Capture Active')}
              </Text>
              <Switch value={userEnabledDraft} onValueChange={setUserEnabledDraft} />
            </View>
            <Button title="Save User Schedule" loading={savingUserSched} onPress={handleSaveUserSchedule} />
          </ScrollView>
        </Card>
      </KeyboardModal>

      {/* Tenant Default Timing Policy Modal */}
      <KeyboardModal visible={configOpen} onRequestClose={() => setConfigOpen(false)}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '86%', paddingBottom: 24, gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Sliders size={17} color={colors.accent} />
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                {t('Default Tenant Timing')}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setConfigOpen(false)}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>
              {t('Quick Interval Presets')}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {INTERVAL_PRESETS.map((p) => (
                <Button
                  key={p.seconds}
                  title={p.label}
                  variant={draftInterval === String(p.seconds) ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => setDraftInterval(String(p.seconds))}
                />
              ))}
            </View>
            <FieldInput
              label="Custom Interval (seconds, min 15s)"
              value={draftInterval}
              onChangeText={(txt) => setDraftInterval(txt.replace(/[^0-9]/g, ''))}
              keyboardType="numeric"
            />
            <FieldInput
              label="Min Distance Filter (meters)"
              value={draftDistance}
              onChangeText={(txt) => setDraftDistance(txt.replace(/[^0-9]/g, ''))}
              keyboardType="numeric"
            />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                {t('Require Background Location')}
              </Text>
              <Switch value={draftBg} onValueChange={setDraftBg} />
            </View>
            <Button title="Save Tenant Policy" loading={savingConfig} onPress={handleSaveConfig} />
          </ScrollView>
        </Card>
      </KeyboardModal>
    </View>
  );
}
