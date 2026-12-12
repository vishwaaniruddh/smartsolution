import L from 'leaflet';
import { KEYLESS_TILE_LAYERS } from '../../utils/keylessRouting.js';

export const INTERVAL_PRESETS = [
  { seconds: 30, label: '30 sec' },
  { seconds: 60, label: '1 min' },
  { seconds: 120, label: '2 min' },
  { seconds: 300, label: '5 min' },
  { seconds: 600, label: '10 min' },
  { seconds: 900, label: '15 min' },
  { seconds: 1800, label: '30 min' },
];

export const TILE_LAYERS = KEYLESS_TILE_LAYERS;

export const EMPTY_TRAIL = {
  userId: null,
  deviceId: '',
  rangeKey: '',
  points: [],
  stops: [],
  events: [],
  distance_km: 0,
  travel_minutes: 0,
  stop_minutes: 0,
  max_speed_kmh: 0,
  avg_speed_kmh: 0,
  ping_count: 0,
  first_ping: null,
  last_ping: null,
  user: null,
};

export const DEFAULT_ROUTE_STATE = {
  loading: false,
  ok: false,
  coordinates: [],
  distanceKm: null,
  durationMin: null,
  steps: [],
  provider: 'GPS Direct',
  fallbackReason: null,
};

export function getTodayStr() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function shiftDateStr(dateStr, deltaDays) {
  const [y, m, d] = String(dateStr || getTodayStr()).split('-').map(Number);
  if (!y || !m || !d) return getTodayStr();
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const pad = (n) => String(n).padStart(2, '0');
  const next = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  const today = getTodayStr();
  return deltaDays > 0 && next > today ? today : next;
}

export function escapeHtml(val) {
  return String(val ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

export function formatAge(secondsAgo, t) {
  if (secondsAgo === null || secondsAgo === undefined) return t('No ping yet');
  if (secondsAgo < 15) return t('Just now');
  if (secondsAgo < 60) return `${secondsAgo}s ${t('ago')}`;
  if (secondsAgo < 3600) return `${Math.floor(secondsAgo / 60)}m ${t('ago')}`;
  if (secondsAgo < 86400) return `${Math.floor(secondsAgo / 3600)}h ${t('ago')}`;
  return `${Math.floor(secondsAgo / 86400)}d ${t('ago')}`;
}

export function formatIntervalLabel(secs) {
  if (!secs) return '—';
  if (secs < 60) return `${secs}s`;
  if (secs % 60 === 0) return `${secs / 60} min`;
  return `${Math.round(secs / 60)}m`;
}

export function createInitials(firstName, lastName) {
  const f = String(firstName || 'U').trim();
  const l = String(lastName || '').trim();
  return `${f[0] || 'U'}${l[0] || ''}`.toUpperCase();
}

/**
 * Formats stored location points alongside collapsed stationary heartbeats.
 */
export function formatPingHeartbeatSummary(storedCount, totalCount) {
  const stored = Math.max(0, Number(storedCount || 0));
  const total = Math.max(stored, Number(totalCount || 0));
  return total > stored ? `${stored} (${total}x)` : String(stored);
}

/**
 * Extracts HH:MM:SS clock slice from a SQL datetime string when heartbeats collapsed into a dwell span.
 */
export function getPointDwellMeta(pt, isMultiDay = false) {
  const count = Math.max(1, Number(pt?.heartbeat_count || 1));
  if (count <= 1 || !pt?.dwell_until) return null;
  const endSlice = isMultiDay
    ? String(pt.dwell_until).slice(5, 19)
    : String(pt.dwell_until).slice(11, 19);
  return { count, endSlice };
}

/**
 * Maps backend device binding status codes ('approved' | 'blocked' | 'unbound')
 * to clear Active / Inactive / Blocked display tokens.
 */
export function getDeviceStatusBadgeMeta(status, t) {
  if (status === 'approved') {
    return {
      key: 'active',
      label: t('Active'),
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dotClass: 'bg-emerald-500',
      cardClass: 'border-emerald-200 bg-emerald-50/25',
    };
  }
  if (status === 'blocked') {
    return {
      key: 'blocked',
      label: t('Blocked'),
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      dotClass: 'bg-rose-500',
      cardClass: 'border-rose-200 bg-rose-50/40',
    };
  }
  return {
    key: 'inactive',
    label: t('Inactive'),
    badgeClass: 'bg-neutral-100 text-neutral-600 border-neutral-300',
    dotClass: 'bg-neutral-400',
    cardClass: 'border-neutral-200 bg-neutral-50/60',
  };
}

/**
 * Center or fit a Leaflet map reliably across stationary clusters, single points,
 * and cross-city user jumps without queued animations cancelling the destination.
 */
export function fitMapSafely(map, coords, { maxZoom = 16, forceInstant = false } = {}) {
  if (!map || !Array.isArray(coords) || coords.length === 0) return;
  const valid = coords
    .map(([lat, lng]) => [Number(lat), Number(lng)])
    .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
  if (valid.length === 0) return;

  map.stop();
  map.invalidateSize({ pan: false });

  let minLat = valid[0][0];
  let maxLat = valid[0][0];
  let minLng = valid[0][1];
  let maxLng = valid[0][1];
  for (let i = 1; i < valid.length; i++) {
    const [lat, lng] = valid[i];
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }

  const centerLatLng = L.latLng((minLat + maxLat) / 2, (minLng + maxLng) / 2);
  const currentCenter = map.getCenter();
  const jumpMeters = currentCenter ? currentCenter.distanceTo(centerLatLng) : 0;
  const instant = forceInstant || jumpMeters > 12000;

  if (valid.length === 1 || (maxLat - minLat < 0.00075 && maxLng - minLng < 0.00075)) {
    const zoom = Math.min(maxZoom, 16);
    if (instant) {
      map.setView(centerLatLng, zoom, { animate: false });
    } else {
      map.flyTo(centerLatLng, zoom, { duration: 0.45 });
    }
    return;
  }

  const bounds = L.latLngBounds(valid);
  map.fitBounds(bounds, {
    paddingTopLeft: [46, 56],
    paddingBottomRight: [46, 56],
    maxZoom,
    animate: !instant,
  });
}

/**
 * Align raw GPS points against snapped road coordinates so route replay stays
 * synchronized along road geometry.
 */
export function computeRoutePathMeta(pts, routeMode, routeState) {
  const safePts = Array.isArray(pts) ? pts : [];
  const rawCoords = safePts.map((p) => [Number(p.latitude), Number(p.longitude)]);
  const useSnapped =
    routeMode === 'road' && Boolean(routeState?.ok) && Array.isArray(routeState?.coordinates) && routeState.coordinates.length >= 2;
  const primaryCoords = useSnapped ? routeState.coordinates : rawCoords;

  const pointRouteIndices = [];
  let searchStart = 0;
  for (let i = 0; i < rawCoords.length; i++) {
    const [lat, lng] = rawCoords[i];
    if (primaryCoords.length === rawCoords.length && !useSnapped) {
      pointRouteIndices.push(i);
      continue;
    }
    let bestIdx = searchStart;
    let bestDist = Infinity;
    const limit = Math.min(
      primaryCoords.length - 1,
      searchStart + Math.max(80, Math.floor(primaryCoords.length * 0.6))
    );
    for (let j = searchStart; j <= limit; j++) {
      const dLat = primaryCoords[j][0] - lat;
      const dLng = (primaryCoords[j][1] - lng) * Math.cos((lat * Math.PI) / 180);
      const d2 = dLat * dLat + dLng * dLng;
      if (d2 < bestDist) {
        bestDist = d2;
        bestIdx = j;
      }
    }
    if (bestDist > 0.000004) {
      for (let j = 0; j < primaryCoords.length; j++) {
        const dLat = primaryCoords[j][0] - lat;
        const dLng = (primaryCoords[j][1] - lng) * Math.cos((lat * Math.PI) / 180);
        const d2 = dLat * dLat + dLng * dLng;
        if (d2 < bestDist) {
          bestDist = d2;
          bestIdx = j;
        }
      }
    }
    if (bestIdx >= searchStart) searchStart = bestIdx;
    pointRouteIndices.push(bestIdx);
  }

  return { rawCoords, primaryCoords, useSnapped, pointRouteIndices };
}
