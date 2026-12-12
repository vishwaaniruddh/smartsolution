import { useState, useMemo, useEffect, useRef, useId } from 'react';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  Crosshair,
  Clock,
  Route,
  MapPin,
  Coffee,
  Navigation,
  Users,
  ShieldAlert,
} from 'lucide-react';
import { Card, CardHeader, Button, Badge } from '../../components/ui';
import { computePointMetrics, exportRowsToCsv, haversineKm } from '../../utils/keylessRouting.js';
import { formatPingHeartbeatSummary, getPointDwellMeta } from './trackingUtils.js';

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function SortableTh({ label, colKey, sortState, onSort, t }) {
  const isSorted = sortState.key === colKey;
  const dir = isSorted ? sortState.dir : undefined;
  return (
    <th scope="col" aria-sort={dir}>
      <button
        type="button"
        aria-description={t('Sortable')}
        onClick={(e) => onSort(colKey, label, e.currentTarget)}
      >
        <span>{label}</span>
        <span aria-hidden="true" className="text-neutral-400 shrink-0">
          {!isSorted ? (
            <ArrowUpDown className="h-3 w-3" />
          ) : dir === 'ascending' ? (
            <ArrowUp className="h-3 w-3 text-blue-600" />
          ) : (
            <ArrowDown className="h-3 w-3 text-blue-600" />
          )}
        </span>
      </button>
    </th>
  );
}

function sortRows(rows, sortState, accessors) {
  const { key, dir } = sortState;
  const accessor = accessors[key];
  if (!accessor) return rows;
  const factor = dir === 'ascending' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = accessor.get(a);
    const vb = accessor.get(b);
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    if (accessor.type === 'number') {
      return factor * (Number(va) - Number(vb));
    }
    return factor * collator.compare(String(va), String(vb));
  });
}

const TrackingDataTables = ({
  mode,
  filteredUsers,
  selectedUserId,
  selectedRowKey,
  selectedUserObj,
  date,
  pingingUserId,
  trailData,
  routeState,
  routeMode,
  playbackIdx,
  isManager,
  onSelectUser,
  onViewRoute,
  onGetLivePing,
  onEditSchedule,
  onFocusMapCoord,
  onSelectPointIdx,
  formatIntervalLabel,
  formatAge,
  t,
}) => {
  const uid = useId();
  const [activeTab, setActiveTab] = useState(mode === 'trail' ? 'pings' : 'team');
  const [sortByTab, setSortByTab] = useState({
    team: { key: 'seconds_ago', dir: 'ascending' },
    pings: { key: 'seq', dir: 'descending' },
    stops: { key: 'index', dir: 'ascending' },
    segments: { key: 'index', dir: 'ascending' },
    events: { key: 'occurred_at', dir: 'descending' },
  });
  const [statusAnnouncement, setStatusAnnouncement] = useState('');
  const tabRefs = useRef({});

  useEffect(() => {
    setActiveTab(mode === 'trail' ? 'pings' : 'team');
  }, [mode]);

  const enrichedPoints = useMemo(() => computePointMetrics(trailData.points || []), [trailData.points]);

  const gpsFallbackSegments = useMemo(() => {
    const pts = enrichedPoints;
    if (pts.length < 2) return [];
    const legs = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const km = haversineKm(Number(a.latitude), Number(a.longitude), Number(b.latitude), Number(b.longitude));
      if (km < 0.015) continue;
      legs.push({
        index: legs.length + 1,
        roadName: b.address || a.address || `${Number(b.latitude).toFixed(4)}, ${Number(b.longitude).toFixed(4)}`,
        maneuver: `${t('GPS Segment')} (#${a.seq} → #${b.seq})`,
        distanceKm: Number(km.toFixed(3)),
        distanceMeters: Math.round(km * 1000),
        durationMin: Number(((b.deltaSec || 0) / 60).toFixed(1)),
        latitude: Number(b.latitude),
        longitude: Number(b.longitude),
      });
    }
    return legs;
  }, [enrichedPoints, t]);

  const segmentRows = useMemo(() => {
    if (routeMode === 'road' && routeState?.ok && Array.isArray(routeState.steps) && routeState.steps.length > 0) {
      return routeState.steps;
    }
    return gpsFallbackSegments;
  }, [routeMode, routeState, gpsFallbackSegments]);

  const teamAccessors = useMemo(
    () => ({
      name: { type: 'string', get: (u) => `${u.first_name || ''} ${u.last_name || ''}`.trim() },
      role: { type: 'string', get: (u) => u.role || '' },
      status: {
        type: 'number',
        get: (u) => (u.tracking_enabled === 0 ? 3 : u.latitude == null ? 4 : u.is_live ? 1 : 2),
      },
      schedule: { type: 'number', get: (u) => Number(u.tracking_interval_seconds || 300) },
      distance_today_km: { type: 'number', get: (u) => Number(u.distance_today_km || 0) },
      pings_today: { type: 'number', get: (u) => Number(u.pings_today || 0) },
      speed_kmh: { type: 'number', get: (u) => (u.speed_kmh != null ? Number(u.speed_kmh) : -1) },
      accuracy: { type: 'number', get: (u) => (u.accuracy != null ? Number(u.accuracy) : 99999) },
      address: { type: 'string', get: (u) => u.address || '' },
      seconds_ago: { type: 'number', get: (u) => (u.seconds_ago != null ? Number(u.seconds_ago) : 9999999) },
    }),
    []
  );

  const pingAccessors = useMemo(
    () => ({
      seq: { type: 'number', get: (p) => p.seq },
      captured_at: { type: 'string', get: (p) => p.captured_at || '' },
      address: { type: 'string', get: (p) => p.address || `${p.latitude},${p.longitude}` },
      segKm: { type: 'number', get: (p) => p.segKm },
      cumKm: { type: 'number', get: (p) => p.cumKm },
      speed_kmh: { type: 'number', get: (p) => (p.speed_kmh != null ? Number(p.speed_kmh) : -1) },
      accuracy: { type: 'number', get: (p) => (p.accuracy != null ? Number(p.accuracy) : 99999) },
      motionState: { type: 'string', get: (p) => p.motionState },
      source: { type: 'string', get: (p) => p.source || '' },
    }),
    []
  );

  const stopAccessors = useMemo(
    () => ({
      index: { type: 'number', get: (s) => s.index },
      arrived_at: { type: 'string', get: (s) => s.arrived_at || '' },
      departed_at: { type: 'string', get: (s) => s.departed_at || '' },
      duration_minutes: { type: 'number', get: (s) => Number(s.duration_minutes || 0) },
      address: { type: 'string', get: (s) => s.address || `${s.latitude},${s.longitude}` },
      ping_count: { type: 'number', get: (s) => Number(s.ping_count || 0) },
    }),
    []
  );

  const segmentAccessors = useMemo(
    () => ({
      index: { type: 'number', get: (s) => s.index },
      roadName: { type: 'string', get: (s) => s.roadName || '' },
      maneuver: { type: 'string', get: (s) => s.maneuver || '' },
      distanceMeters: { type: 'number', get: (s) => Number(s.distanceMeters || 0) },
      durationMin: { type: 'number', get: (s) => Number(s.durationMin || 0) },
    }),
    []
  );

  const sortedTeam = useMemo(
    () => sortRows(filteredUsers, sortByTab.team, teamAccessors),
    [filteredUsers, sortByTab.team, teamAccessors]
  );
  const sortedPings = useMemo(
    () => sortRows(enrichedPoints, sortByTab.pings, pingAccessors),
    [enrichedPoints, sortByTab.pings, pingAccessors]
  );
  const sortedStops = useMemo(
    () => sortRows(trailData.stops || [], sortByTab.stops, stopAccessors),
    [trailData.stops, sortByTab.stops, stopAccessors]
  );
  const sortedSegments = useMemo(
    () => sortRows(segmentRows, sortByTab.segments, segmentAccessors),
    [segmentRows, sortByTab.segments, segmentAccessors]
  );

  const eventRows = useMemo(() => trailData.events || [], [trailData.events]);

  const tabs = [
    { key: 'team', label: t('Team Telemetry'), count: sortedTeam.length, icon: Users },
    { key: 'pings', label: t('Travel Log (Pings)'), count: sortedPings.length, icon: MapPin },
    { key: 'stops', label: t('Stops Table'), count: sortedStops.length, icon: Coffee },
    { key: 'segments', label: t('Route Segments'), count: sortedSegments.length, icon: Navigation },
    { key: 'events', label: t('Device Events'), count: eventRows.length, icon: ShieldAlert },
  ];

  const handleSort = (tabKey, colKey, colLabel, rowCount, btnEl) => {
    const curr = sortByTab[tabKey];
    const nextDir = curr.key === colKey && curr.dir === 'ascending' ? 'descending' : 'ascending';
    setSortByTab((prev) => ({ ...prev, [tabKey]: { key: colKey, dir: nextDir } }));
    setStatusAnnouncement(`${t('Sorted by')} ${colLabel}, ${nextDir}, ${rowCount} ${t('rows')}`);
    btnEl?.focus();
  };

  const handleTabKeyDown = (e, currentIndex) => {
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (currentIndex + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      const targetTab = tabs[nextIdx];
      setActiveTab(targetTab.key);
      tabRefs.current[targetTab.key]?.focus();
    }
  };

  const handleExportCsv = () => {
    if (activeTab === 'team') {
      exportRowsToCsv(
        `team-gps-telemetry-${date}.csv`,
        ['Staff Member', 'Device', 'Email', 'Role', 'Status', 'Schedule', 'Distance (km)', 'Pings Today', 'Speed (km/h)', 'Accuracy (m)', 'Last Location', 'Last Ping'],
        sortedTeam.map((u) => [
          `${u.first_name || ''} ${u.last_name || ''}`.trim(),
          u.device_label || u.device_os || '',
          u.email || '',
          u.role || '',
          u.tracking_enabled === 0 ? 'Paused' : u.latitude == null ? 'No GPS' : u.is_live ? 'Live' : 'Recent',
          formatIntervalLabel(u.tracking_interval_seconds),
          u.distance_today_km ?? 0,
          Math.max(Number(u.pings_today || 0), Number(u.heartbeats_today || 0)),
          u.speed_kmh ?? '',
          u.accuracy != null ? Math.round(u.accuracy) : '',
          u.address || (u.latitude != null ? `${u.latitude}, ${u.longitude}` : ''),
          u.captured_at || '',
        ])
      );
      return;
    }

    if (activeTab === 'pings') {
      exportRowsToCsv(
        `travel-log-${selectedUserId || 'user'}-${date}.csv`,
        ['Seq', 'Captured At', 'Latitude', 'Longitude', 'Address', 'Segment (km)', 'Cumulative (km)', 'Speed (km/h)', 'Accuracy (m)', 'Activity', 'Source'],
        sortedPings.map((p) => [
          p.seq,
          p.captured_at || '',
          p.latitude,
          p.longitude,
          p.address || '',
          p.segKm,
          p.cumKm,
          p.speed_kmh ?? '',
          p.accuracy != null ? Math.round(p.accuracy) : '',
          p.motionState,
          p.source || '',
        ])
      );
      return;
    }

    if (activeTab === 'stops') {
      exportRowsToCsv(
        `stops-summary-${selectedUserId || 'user'}-${date}.csv`,
        ['Stop #', 'Arrived At', 'Departed At', 'Duration (min)', 'Location', 'Latitude', 'Longitude', 'Clustered Pings'],
        sortedStops.map((s) => [
          `S${s.index}`,
          s.arrived_at || '',
          s.departed_at || '',
          s.duration_minutes,
          s.address || '',
          s.latitude,
          s.longitude,
          s.ping_count,
        ])
      );
      return;
    }

    if (activeTab === 'events') {
      exportRowsToCsv(
        `device-events-${selectedUserId || 'user'}-${date}.csv`,
        ['Timestamp', 'Event', 'Permission Mode', 'GPS Hardware', 'Details'],
        eventRows.map((ev) => [
          ev.occurred_at || '',
          ev.event_type || '',
          ev.permission_mode || '',
          Number(ev.services_enabled) ? 'ON' : 'OFF',
          ev.details || '',
        ])
      );
      return;
    }

    exportRowsToCsv(
      `route-segments-${selectedUserId || 'user'}-${date}.csv`,
      ['Step #', 'Road / Street', 'Direction / Maneuver', 'Distance (m)', 'Distance (km)', 'Est. Time (min)'],
      sortedSegments.map((s) => [s.index, s.roadName, s.maneuver, s.distanceMeters, s.distanceKm, s.durationMin])
    );
  };

  const activeUserLabel = selectedUserObj
    ? `${selectedUserObj.first_name} ${selectedUserObj.last_name}`.trim()
    : t('Selected Staff Member');

  return (
    <Card className="overflow-hidden border-neutral-200">
      <CardHeader className="px-4 pt-3 pb-0 border-b border-neutral-100 bg-neutral-50/60">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5">
          <div>
            <h2 className="text-sm font-bold text-neutral-900">
              {t('Telemetry & Route Tabular Data')}
            </h2>
            <p className="text-[11px] text-neutral-500">
              {activeTab === 'team'
                ? `${sortedTeam.length} ${t('staff records for')} ${date}`
                : `${activeUserLabel} • ${date}${
                    routeMode === 'road' && routeState?.ok
                      ? ` • ${routeState.provider}: ${routeState.distanceKm} km (~${routeState.durationMin}m)`
                      : ''
                  }`}
            </p>
          </div>

          <Button type="button" size="sm" variant="outline" onClick={handleExportCsv} className="h-8 text-xs gap-1.5 self-start sm:self-auto">
            <Download className="h-3.5 w-3.5" />
            <span>{t('Export CSV')}</span>
          </Button>
        </div>

        {/* Accessible Single-Row Tablist */}
        <div
          role="tablist"
          aria-label={t('Tracking data views')}
          className="tracking-tablist"
        >
          {tabs.map((tab, i) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                ref={(el) => {
                  tabRefs.current[tab.key] = el;
                }}
                id={`${uid}-tab-${tab.key}`}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.key)}
                onKeyDown={(e) => handleTabKeyDown(e, i)}
                className="tracking-tab"
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-neutral-200/70 text-neutral-700">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </CardHeader>

      <div role="status" className="visually-hidden">
        {statusAnnouncement}
      </div>

      {/* PANEL 1: TEAM TELEMETRY TABLE */}
      <div
        role="tabpanel"
        aria-labelledby={`${uid}-tab-team`}
        hidden={activeTab !== 'team'}
        tabIndex={activeTab === 'team' ? 0 : undefined}
      >
        <div
          role="region"
          tabIndex={0}
          aria-labelledby={`${uid}-cap-team`}
          className="tracking-table-region"
        >
          <table className="tracking-table">
            <caption id={`${uid}-cap-team`} className="visually-hidden">
              {t('Live team GPS telemetry and schedule overview table')}
            </caption>
            <thead>
              <tr>
                <SortableTh label={t('Staff Member')} colKey="name" sortState={sortByTab.team} onSort={(k, l, el) => handleSort('team', k, l, sortedTeam.length, el)} t={t} />
                <SortableTh label={t('Role')} colKey="role" sortState={sortByTab.team} onSort={(k, l, el) => handleSort('team', k, l, sortedTeam.length, el)} t={t} />
                <SortableTh label={t('Status')} colKey="status" sortState={sortByTab.team} onSort={(k, l, el) => handleSort('team', k, l, sortedTeam.length, el)} t={t} />
                <SortableTh label={t('Schedule')} colKey="schedule" sortState={sortByTab.team} onSort={(k, l, el) => handleSort('team', k, l, sortedTeam.length, el)} t={t} />
                <SortableTh label={t('Distance')} colKey="distance_today_km" sortState={sortByTab.team} onSort={(k, l, el) => handleSort('team', k, l, sortedTeam.length, el)} t={t} />
                <SortableTh label={t('Pings')} colKey="pings_today" sortState={sortByTab.team} onSort={(k, l, el) => handleSort('team', k, l, sortedTeam.length, el)} t={t} />
                <SortableTh label={t('Speed')} colKey="speed_kmh" sortState={sortByTab.team} onSort={(k, l, el) => handleSort('team', k, l, sortedTeam.length, el)} t={t} />
                <SortableTh label={t('Accuracy')} colKey="accuracy" sortState={sortByTab.team} onSort={(k, l, el) => handleSort('team', k, l, sortedTeam.length, el)} t={t} />
                <SortableTh label={t('Last Location')} colKey="address" sortState={sortByTab.team} onSort={(k, l, el) => handleSort('team', k, l, sortedTeam.length, el)} t={t} />
                <SortableTh label={t('Last Ping')} colKey="seconds_ago" sortState={sortByTab.team} onSort={(k, l, el) => handleSort('team', k, l, sortedTeam.length, el)} t={t} />
                <th scope="col">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {sortedTeam.length === 0 ? (
                <tr>
                  <td colSpan={11} className="text-center text-neutral-500 py-8">
                    {t('No matching team records.')}
                  </td>
                </tr>
              ) : (
                sortedTeam.map((u) => {
                  const rowKey = u.row_key || `${u.id}:${u.device_id || ''}`;
                  const active = selectedRowKey
                    ? selectedRowKey === rowKey
                    : Number(selectedUserId) === Number(u.id);
                  const isPinging = pingingUserId === u.id;
                  return (
                    <tr
                      key={rowKey}
                      className={active ? 'tracking-row-active' : ''}
                      onClick={() => onSelectUser(u)}
                    >
                      <th scope="row">
                        <div className="min-w-[165px]">
                          <div className="font-semibold text-neutral-900 text-xs">
                            {u.first_name} {u.last_name}
                            {u.device_label ? (
                              <span className="font-medium text-indigo-700"> - {u.device_label}</span>
                            ) : null}
                          </div>
                          <div className="text-[10.5px] font-normal text-neutral-500 truncate max-w-[200px]">
                            {u.email}
                          </div>
                        </div>
                      </th>
                      <td data-label={t('Role')}>
                        <Badge variant="outline" className="text-[10px]">
                          {u.role}
                        </Badge>
                      </td>
                      <td data-label={t('Status')}>
                        <div className="flex items-center gap-1 flex-wrap justify-end sm:justify-start">
                          <Badge
                            variant="outline"
                            className={`text-[10px] ${
                              u.tracking_enabled === 0
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : u.latitude == null
                                  ? 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                  : u.is_live
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {u.tracking_enabled === 0
                              ? t('Paused')
                              : u.latitude == null
                                ? t('No GPS')
                                : u.is_live
                                  ? t('Live')
                                  : t('Recent')}
                          </Badge>
                          {u.services_enabled === 0 ? (
                            <Badge variant="outline" className="text-[9.5px] bg-rose-50 text-rose-700 border-rose-200">
                              {t('GPS Off')}
                            </Badge>
                          ) : u.permission_mode === 'denied' ? (
                            <Badge variant="outline" className="text-[9.5px] bg-rose-50 text-rose-700 border-rose-200">
                              {t('Denied')}
                            </Badge>
                          ) : u.permission_mode === 'while_using' ? (
                            <Badge variant="outline" className="text-[9.5px] bg-amber-50 text-amber-700 border-amber-200">
                              {t('While Using')}
                            </Badge>
                          ) : null}
                        </div>
                      </td>
                      <td data-label={t('Schedule')} className="whitespace-nowrap font-medium">
                        {formatIntervalLabel(u.tracking_interval_seconds)}
                        {u.user_override_interval_seconds ? ' ★' : ''}
                      </td>
                      <td data-label={t('Distance')} className="whitespace-nowrap font-semibold text-blue-700">
                        {u.distance_today_km ?? 0} km
                      </td>
                      <td data-label={t('Pings')} className="whitespace-nowrap">
                        {formatPingHeartbeatSummary(u.pings_today, u.heartbeats_today)}
                      </td>
                      <td data-label={t('Speed')} className="whitespace-nowrap">
                        {u.speed_kmh != null ? `${u.speed_kmh} km/h` : '—'}
                      </td>
                      <td data-label={t('Accuracy')} className="whitespace-nowrap">
                        {u.accuracy != null ? `±${Math.round(u.accuracy)}m` : '—'}
                      </td>
                      <td data-label={t('Last Location')}>
                        <div className="max-w-[230px] truncate" title={u.address || ''}>
                          {u.address ||
                            (u.latitude != null
                              ? `${Number(u.latitude).toFixed(5)}, ${Number(u.longitude).toFixed(5)}`
                              : t('Awaiting GPS ping'))}
                        </div>
                      </td>
                      <td data-label={t('Last Ping')} className="whitespace-nowrap">
                        <div className="font-medium text-neutral-800">{formatAge(u.seconds_ago, t)}</div>
                        {u.captured_at && (
                          <div className="text-[10px] text-neutral-400">{String(u.captured_at).slice(11, 19)}</div>
                        )}
                      </td>
                      <td data-label={t('Actions')} onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end sm:justify-start gap-1">
                          {isManager && (
                            <>
                              <button
                                type="button"
                                disabled={isPinging}
                                onClick={() => onGetLivePing(u)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10.5px] font-semibold bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-50"
                                title={t('Get Live GPS')}
                              >
                                <Crosshair className="h-3 w-3" />
                                <span>{isPinging ? '...' : t('Live')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditSchedule(u)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10.5px] font-semibold border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100"
                                title={t('Schedule')}
                              >
                                <Clock className="h-3 w-3" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onViewRoute(u)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10.5px] font-semibold border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                          >
                            <Route className="h-3 w-3" />
                            <span>{t('Route')}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PANEL 2: TRAVEL LOG (GPS PINGS) TABLE */}
      <div
        role="tabpanel"
        aria-labelledby={`${uid}-tab-pings`}
        hidden={activeTab !== 'pings'}
        tabIndex={activeTab === 'pings' ? 0 : undefined}
      >
        <div
          role="region"
          tabIndex={0}
          aria-labelledby={`${uid}-cap-pings`}
          className="tracking-table-region"
        >
          <table className="tracking-table">
            <caption id={`${uid}-cap-pings`} className="visually-hidden">
              {t('Detailed chronological GPS ping log and segment speed table')}
            </caption>
            <thead>
              <tr>
                <SortableTh label="#" colKey="seq" sortState={sortByTab.pings} onSort={(k, l, el) => handleSort('pings', k, l, sortedPings.length, el)} t={t} />
                <SortableTh label={t('Timestamp')} colKey="captured_at" sortState={sortByTab.pings} onSort={(k, l, el) => handleSort('pings', k, l, sortedPings.length, el)} t={t} />
                <SortableTh label={t('Place / Coordinates')} colKey="address" sortState={sortByTab.pings} onSort={(k, l, el) => handleSort('pings', k, l, sortedPings.length, el)} t={t} />
                <SortableTh label={t('Seg Dist')} colKey="segKm" sortState={sortByTab.pings} onSort={(k, l, el) => handleSort('pings', k, l, sortedPings.length, el)} t={t} />
                <SortableTh label={t('Cumulative')} colKey="cumKm" sortState={sortByTab.pings} onSort={(k, l, el) => handleSort('pings', k, l, sortedPings.length, el)} t={t} />
                <SortableTh label={t('Speed')} colKey="speed_kmh" sortState={sortByTab.pings} onSort={(k, l, el) => handleSort('pings', k, l, sortedPings.length, el)} t={t} />
                <SortableTh label={t('Accuracy')} colKey="accuracy" sortState={sortByTab.pings} onSort={(k, l, el) => handleSort('pings', k, l, sortedPings.length, el)} t={t} />
                <SortableTh label={t('Activity')} colKey="motionState" sortState={sortByTab.pings} onSort={(k, l, el) => handleSort('pings', k, l, sortedPings.length, el)} t={t} />
                <SortableTh label={t('Source')} colKey="source" sortState={sortByTab.pings} onSort={(k, l, el) => handleSort('pings', k, l, sortedPings.length, el)} t={t} />
                <th scope="col">{t('Map')}</th>
              </tr>
            </thead>
            <tbody>
              {sortedPings.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center text-neutral-500 py-8">
                    {mode !== 'trail'
                      ? t('Select a staff member and click Travel Route to load detailed GPS logs.')
                      : t('No GPS pings logged on this date.')}
                  </td>
                </tr>
              ) : (
                sortedPings.map((pt) => {
                  const idx = pt.seq - 1;
                  const active = idx === playbackIdx;
                  return (
                    <tr
                      key={pt.id || pt.seq}
                      className={active ? 'tracking-row-active' : ''}
                      onClick={() => {
                        onSelectPointIdx(idx);
                        onFocusMapCoord(pt.latitude, pt.longitude, 17);
                      }}
                    >
                      <th scope="row" className="whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              pt.seq === 1
                                ? 'bg-emerald-500'
                                : pt.seq === enrichedPoints.length
                                  ? 'bg-rose-500'
                                  : 'bg-blue-500'
                            }`}
                          />
                          #{pt.seq}
                        </span>
                      </th>
                      <td data-label={t('Timestamp')} className="whitespace-nowrap font-mono text-[11px]">
                        <div>{pt.captured_at}</div>
                        {(() => {
                          const dwellMeta = getPointDwellMeta(pt, String(date).includes('→'));
                          return dwellMeta ? (
                            <div className="text-[10px] font-sans text-amber-700">
                              → {dwellMeta.endSlice} ({dwellMeta.count}x)
                            </div>
                          ) : null;
                        })()}
                      </td>
                      <td data-label={t('Place / Coordinates')}>
                        <div className="max-w-[260px] truncate font-medium text-neutral-900" title={pt.address || ''}>
                          {pt.address || `${Number(pt.latitude).toFixed(5)}, ${Number(pt.longitude).toFixed(5)}`}
                        </div>
                        <div className="text-[10px] font-mono text-neutral-400">
                          {Number(pt.latitude).toFixed(5)}, {Number(pt.longitude).toFixed(5)}
                        </div>
                      </td>
                      <td data-label={t('Seg Dist')} className="whitespace-nowrap">
                        {pt.segKm >= 1 ? `${pt.segKm.toFixed(2)} km` : `${Math.round(pt.segKm * 1000)} m`}
                      </td>
                      <td data-label={t('Cumulative')} className="whitespace-nowrap font-semibold text-blue-700">
                        {pt.cumKm.toFixed(2)} km
                      </td>
                      <td data-label={t('Speed')} className="whitespace-nowrap">
                        {pt.speed_kmh != null ? `${pt.speed_kmh} km/h` : '—'}
                      </td>
                      <td data-label={t('Accuracy')} className="whitespace-nowrap">
                        {pt.accuracy != null ? `±${Math.round(pt.accuracy)}m` : '—'}
                      </td>
                      <td data-label={t('Activity')}>
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${
                            pt.motionState === 'Moving'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {t(pt.motionState)}
                        </Badge>
                      </td>
                      <td data-label={t('Source')} className="whitespace-nowrap text-neutral-500">
                        {pt.source === 'offline_sync' ? (
                          <Badge variant="outline" className="text-[10px] bg-indigo-50 text-indigo-700 border-indigo-200">
                            {t('Offline Sync')}
                          </Badge>
                        ) : (
                          pt.source || 'foreground'
                        )}
                      </td>
                      <td data-label={t('Map')} onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectPointIdx(idx);
                            onFocusMapCoord(pt.latitude, pt.longitude, 17);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10.5px] font-semibold border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100"
                        >
                          <MapPin className="h-3 w-3" />
                          <span>{t('Pin')}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PANEL 3: STOPS SUMMARY TABLE */}
      <div
        role="tabpanel"
        aria-labelledby={`${uid}-tab-stops`}
        hidden={activeTab !== 'stops'}
        tabIndex={activeTab === 'stops' ? 0 : undefined}
      >
        <div
          role="region"
          tabIndex={0}
          aria-labelledby={`${uid}-cap-stops`}
          className="tracking-table-region"
        >
          <table className="tracking-table">
            <caption id={`${uid}-cap-stops`} className="visually-hidden">
              {t('Detected stationary dwell stops table')}
            </caption>
            <thead>
              <tr>
                <SortableTh label={t('Stop #')} colKey="index" sortState={sortByTab.stops} onSort={(k, l, el) => handleSort('stops', k, l, sortedStops.length, el)} t={t} />
                <SortableTh label={t('Arrived')} colKey="arrived_at" sortState={sortByTab.stops} onSort={(k, l, el) => handleSort('stops', k, l, sortedStops.length, el)} t={t} />
                <SortableTh label={t('Departed')} colKey="departed_at" sortState={sortByTab.stops} onSort={(k, l, el) => handleSort('stops', k, l, sortedStops.length, el)} t={t} />
                <SortableTh label={t('Duration')} colKey="duration_minutes" sortState={sortByTab.stops} onSort={(k, l, el) => handleSort('stops', k, l, sortedStops.length, el)} t={t} />
                <SortableTh label={t('Location / Address')} colKey="address" sortState={sortByTab.stops} onSort={(k, l, el) => handleSort('stops', k, l, sortedStops.length, el)} t={t} />
                <SortableTh label={t('Clustered Pings')} colKey="ping_count" sortState={sortByTab.stops} onSort={(k, l, el) => handleSort('stops', k, l, sortedStops.length, el)} t={t} />
                <th scope="col">{t('Map')}</th>
              </tr>
            </thead>
            <tbody>
              {sortedStops.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-neutral-500 py-8">
                    {t('No stationary stops longer than 2 min detected for this route.')}
                  </td>
                </tr>
              ) : (
                sortedStops.map((st) => (
                  <tr key={st.index} onClick={() => onFocusMapCoord(st.latitude, st.longitude, 17)}>
                    <th scope="row">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-500 text-white text-[10.5px] font-bold">
                        S{st.index}
                      </span>
                    </th>
                    <td data-label={t('Arrived')} className="whitespace-nowrap font-mono text-[11px]">
                      {st.arrived_at}
                    </td>
                    <td data-label={t('Departed')} className="whitespace-nowrap font-mono text-[11px]">
                      {st.departed_at}
                    </td>
                    <td data-label={t('Duration')} className="whitespace-nowrap">
                      <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200 text-[10.5px]">
                        {st.duration_minutes} min
                      </Badge>
                    </td>
                    <td data-label={t('Location / Address')}>
                      <div className="max-w-[260px] truncate font-medium text-neutral-900">
                        {st.address || `${Number(st.latitude).toFixed(5)}, ${Number(st.longitude).toFixed(5)}`}
                      </div>
                    </td>
                    <td data-label={t('Clustered Pings')} className="whitespace-nowrap">
                      {st.ping_count}
                    </td>
                    <td data-label={t('Map')} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onFocusMapCoord(st.latitude, st.longitude, 17)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10.5px] font-semibold border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100"
                      >
                        <MapPin className="h-3 w-3" />
                        <span>{t('Zoom')}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PANEL 4: KEYLESS ROAD SEGMENTS TABLE */}
      <div
        role="tabpanel"
        aria-labelledby={`${uid}-tab-segments`}
        hidden={activeTab !== 'segments'}
        tabIndex={activeTab === 'segments' ? 0 : undefined}
      >
        <div
          role="region"
          tabIndex={0}
          aria-labelledby={`${uid}-cap-segments`}
          className="tracking-table-region"
        >
          <table className="tracking-table">
            <caption id={`${uid}-cap-segments`} className="visually-hidden">
              {t('Road route and GPS segment breakdown table')}
            </caption>
            <thead>
              <tr>
                <SortableTh label={t('Step #')} colKey="index" sortState={sortByTab.segments} onSort={(k, l, el) => handleSort('segments', k, l, sortedSegments.length, el)} t={t} />
                <SortableTh label={t('Road / Area')} colKey="roadName" sortState={sortByTab.segments} onSort={(k, l, el) => handleSort('segments', k, l, sortedSegments.length, el)} t={t} />
                <SortableTh label={t('Direction / Leg')} colKey="maneuver" sortState={sortByTab.segments} onSort={(k, l, el) => handleSort('segments', k, l, sortedSegments.length, el)} t={t} />
                <SortableTh label={t('Distance')} colKey="distanceMeters" sortState={sortByTab.segments} onSort={(k, l, el) => handleSort('segments', k, l, sortedSegments.length, el)} t={t} />
                <SortableTh label={t('Est. Time')} colKey="durationMin" sortState={sortByTab.segments} onSort={(k, l, el) => handleSort('segments', k, l, sortedSegments.length, el)} t={t} />
                <th scope="col">{t('Map')}</th>
              </tr>
            </thead>
            <tbody>
              {sortedSegments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-neutral-500 py-8">
                    {t('Open a route with at least two moving GPS points to inspect road segments.')}
                  </td>
                </tr>
              ) : (
                sortedSegments.map((seg) => (
                  <tr
                    key={seg.index}
                    onClick={() => {
                      if (seg.latitude != null && seg.longitude != null) {
                        onFocusMapCoord(seg.latitude, seg.longitude, 16);
                      }
                    }}
                  >
                    <th scope="row">#{seg.index}</th>
                    <td data-label={t('Road / Area')} className="font-medium text-neutral-900">
                      {seg.roadName}
                    </td>
                    <td data-label={t('Direction / Leg')} className="text-neutral-600">
                      {seg.maneuver}
                    </td>
                    <td data-label={t('Distance')} className="whitespace-nowrap font-semibold text-blue-700">
                      {seg.distanceMeters >= 1000 ? `${seg.distanceKm.toFixed(2)} km` : `${seg.distanceMeters} m`}
                    </td>
                    <td data-label={t('Est. Time')} className="whitespace-nowrap">
                      {seg.durationMin} min
                    </td>
                    <td data-label={t('Map')} onClick={(e) => e.stopPropagation()}>
                      {seg.latitude != null && seg.longitude != null ? (
                        <button
                          type="button"
                          onClick={() => onFocusMapCoord(seg.latitude, seg.longitude, 16)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10.5px] font-semibold border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100"
                        >
                          <MapPin className="h-3 w-3" />
                          <span>{t('Pin')}</span>
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PANEL 5: GPS & PERMISSION EVENTS TIMELINE */}
      <div
        role="tabpanel"
        aria-labelledby={`${uid}-tab-events`}
        hidden={activeTab !== 'events'}
        tabIndex={activeTab === 'events' ? 0 : undefined}
      >
        <div
          role="region"
          tabIndex={0}
          aria-labelledby={`${uid}-cap-events`}
          className="tracking-table-region"
        >
          <table className="tracking-table">
            <caption id={`${uid}-cap-events`} className="visually-hidden">
              {t('GPS hardware and location permission change events')}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t('Timestamp')}</th>
                <th scope="col">{t('Event')}</th>
                <th scope="col">{t('Permission Mode')}</th>
                <th scope="col">{t('GPS Hardware')}</th>
                <th scope="col">{t('Details')}</th>
              </tr>
            </thead>
            <tbody>
              {eventRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-neutral-500 py-8">
                    {mode !== 'trail'
                      ? t('Select a staff member and click Travel Route to view GPS and permission events.')
                      : t('No GPS or permission compliance issues logged on this date.')}
                  </td>
                </tr>
              ) : (
                eventRows.map((ev) => (
                  <tr key={ev.id}>
                    <th scope="row" className="whitespace-nowrap font-mono text-[11px]">
                      {ev.occurred_at}
                    </th>
                    <td data-label={t('Event')} className="whitespace-nowrap">
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          ev.event_type === 'gps_off' || ev.event_type === 'permission_denied'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : ev.event_type === 'permission_while_using'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {ev.event_type}
                      </Badge>
                    </td>
                    <td data-label={t('Permission Mode')} className="whitespace-nowrap">
                      {ev.permission_mode}
                    </td>
                    <td data-label={t('GPS Hardware')} className="whitespace-nowrap">
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          Number(ev.services_enabled)
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {Number(ev.services_enabled) ? t('Enabled') : t('Turned Off')}
                      </Badge>
                    </td>
                    <td data-label={t('Details')} className="text-neutral-600">
                      {ev.details || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
};

export default TrackingDataTables;
