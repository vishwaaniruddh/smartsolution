// Keyless map tile providers and OSRM open-source road routing helpers (zero API keys required)

export const KEYLESS_TILE_LAYERS = {
  osm: {
    label: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attr: '&copy; OpenStreetMap contributors',
  },
  street: {
    label: 'Street Map',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attr: 'Tiles &copy; Esri',
  },
  topo: {
    label: 'Terrain',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attr: 'Tiles &copy; Esri',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attr: 'Tiles &copy; Esri',
  },
};

const ROUTING_ENDPOINTS = [
  {
    name: 'OpenStreetMap OSRM',
    buildUrl: (coordStr) =>
      `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=true`,
  },
  {
    name: 'OSM DE Router',
    buildUrl: (coordStr) =>
      `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=true`,
  },
];

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Filter valid GPS coordinates, prefer accurate fixes, collapse stationary clusters (<25m),
 * and downsample evenly up to `maxWaypoints` preserving start, end, and index in raw points.
 */
export function simplifyWaypoints(points, maxWaypoints = 65) {
  if (!Array.isArray(points) || points.length === 0) return [];
  const valid = points
    .map((p, rawIdx) => ({ ...p, __rawIdx: rawIdx }))
    .filter(
      (p) =>
        Number.isFinite(Number(p?.latitude)) &&
        Number.isFinite(Number(p?.longitude)) &&
        (p.accuracy == null || Number(p.accuracy) <= 180 || points.length <= 3)
    );
  if (valid.length === 0) return [];

  const deduped = [valid[0]];
  for (let i = 1; i < valid.length; i++) {
    const prev = deduped[deduped.length - 1];
    const curr = valid[i];
    const distM =
      haversineKm(
        Number(prev.latitude),
        Number(prev.longitude),
        Number(curr.latitude),
        Number(curr.longitude)
      ) * 1000;
    const isLast = i === valid.length - 1;
    if (distM >= 25 || (isLast && distM >= 2)) {
      deduped.push(curr);
    }
  }

  if (deduped.length <= maxWaypoints) return deduped;

  const sampled = [deduped[0]];
  const step = (deduped.length - 2) / (maxWaypoints - 2);
  for (let i = 1; i < maxWaypoints - 1; i++) {
    const idx = Math.min(deduped.length - 2, Math.max(1, Math.round(i * step)));
    if (sampled[sampled.length - 1] !== deduped[idx]) {
      sampled.push(deduped[idx]);
    }
  }
  sampled.push(deduped[deduped.length - 1]);
  return sampled;
}

function formatManeuverLabel(maneuver) {
  if (!maneuver) return 'Continue';
  const type = String(maneuver.type || 'continue').replace(/_/g, ' ');
  const mod = maneuver.modifier ? ` ${String(maneuver.modifier).replace(/_/g, ' ')}` : '';
  return `${type.charAt(0).toUpperCase()}${type.slice(1)}${mod}`.trim();
}

function pushCoordUnique(target, lat, lng) {
  const last = target[target.length - 1];
  if (last && Math.abs(last[0] - lat) < 1e-6 && Math.abs(last[1] - lng) < 1e-6) {
    return;
  }
  target.push([lat, lng]);
}

/**
 * Stitch OSRM legs together while automatically guarding against one-way highway U-turn loops:
 * if a leg's driving distance exceeds max(0.45 km, 2.1x direct GPS distance), bridge directly
 * through recorded GPS coordinates for that segment instead of drawing a phantom detour loop.
 */
function buildGuardedRouteFromOsrm(route, waypoints, validPoints) {
  const legs = Array.isArray(route?.legs) ? route.legs : [];
  if (legs.length === 0 || waypoints.length < 2) {
    return null;
  }

  const stitchedCoords = [];
  const steps = [];
  let totalKm = 0;
  let totalMin = 0;
  let stepIdx = 1;
  let keptRoadLegs = 0;
  let bridgedLegs = 0;

  for (let legIdx = 0; legIdx < legs.length && legIdx + 1 < waypoints.length; legIdx++) {
    const leg = legs[legIdx];
    const wpA = waypoints[legIdx];
    const wpB = waypoints[legIdx + 1];
    const directKm = haversineKm(
      Number(wpA.latitude),
      Number(wpA.longitude),
      Number(wpB.latitude),
      Number(wpB.longitude)
    );
    const legRoadKm = Number(leg?.distance || 0) / 1000;
    const legDurMin = Number(leg?.duration || 0) / 60;
    const legSteps = Array.isArray(leg?.steps) ? leg.steps : [];

    // Reject highway carriage U-turn detours when GPS points bounce slightly near divided roads
    const isPhantomLoop = legRoadKm > Math.max(0.45, directKm * 2.1);

    if (isPhantomLoop || legSteps.length === 0) {
      bridgedLegs++;
      totalKm += directKm;
      const startRaw = wpA.__rawIdx ?? 0;
      const endRaw = wpB.__rawIdx ?? validPoints.length - 1;
      for (let r = startRaw; r <= endRaw; r++) {
        const rp = validPoints[r];
        if (rp && Number.isFinite(Number(rp.latitude)) && Number.isFinite(Number(rp.longitude))) {
          pushCoordUnique(stitchedCoords, Number(rp.latitude), Number(rp.longitude));
        }
      }
      steps.push({
        index: stepIdx++,
        roadName: wpB.address || wpA.address || `${Number(wpB.latitude).toFixed(4)}, ${Number(wpB.longitude).toFixed(4)}`,
        maneuver: 'Local / Direct Path',
        distanceKm: Number(directKm.toFixed(3)),
        distanceMeters: Math.round(directKm * 1000),
        durationMin: Number(Math.max(0.1, (directKm / 12) * 60).toFixed(1)),
        latitude: Number(wpB.latitude),
        longitude: Number(wpB.longitude),
      });
    } else {
      keptRoadLegs++;
      totalKm += legRoadKm;
      totalMin += legDurMin;
      legSteps.forEach((st) => {
        const gCoords = st?.geometry?.coordinates;
        if (Array.isArray(gCoords)) {
          gCoords.forEach(([lng, lat]) => pushCoordUnique(stitchedCoords, Number(lat), Number(lng)));
        }
        const distM = Number(st?.distance || 0);
        if (distM < 5 && st?.maneuver?.type === 'arrive' && legIdx < legs.length - 1) return;
        const loc = Array.isArray(st?.maneuver?.location) ? st.maneuver.location : null;
        steps.push({
          index: stepIdx++,
          roadName:
            (st?.name && String(st.name).trim()) ||
            (st?.ref && String(st.ref).trim()) ||
            'Local Road / Unnamed',
          maneuver: formatManeuverLabel(st?.maneuver),
          distanceKm: Number((distM / 1000).toFixed(3)),
          distanceMeters: Math.round(distM),
          durationMin: Number((Number(st?.duration || 0) / 60).toFixed(1)),
          latitude: loc ? Number(loc[1]) : Number(wpA.latitude),
          longitude: loc ? Number(loc[0]) : Number(wpA.longitude),
        });
      });
    }
  }

  return {
    coordinates: stitchedCoords,
    distanceKm: Number(totalKm.toFixed(2)),
    durationMin: Number(Math.max(1, totalMin).toFixed(1)),
    steps,
    keptRoadLegs,
    bridgedLegs,
  };
}

/**
 * Fetch road-following geometry & turn segments without an API key via public OSRM mirrors.
 * Automatically rejects phantom expressway U-turn loops per leg and falls back cleanly offline.
 */
export async function fetchKeylessRoadRoute(points, { signal } = {}) {
  const validPoints = (Array.isArray(points) ? points : []).filter(
    (p) => Number.isFinite(Number(p?.latitude)) && Number.isFinite(Number(p?.longitude))
  );
  const rawCoords = validPoints.map((p) => [Number(p.latitude), Number(p.longitude)]);

  const waypoints = simplifyWaypoints(validPoints, 65);
  if (waypoints.length < 2) {
    return {
      ok: false,
      coordinates: rawCoords,
      distanceKm: null,
      durationMin: null,
      steps: [],
      provider: 'GPS Direct',
      fallbackReason: 'stationary',
    };
  }

  const totalDirectKm = waypoints.slice(1).reduce((sum, pt, i) => {
    const prev = waypoints[i];
    return sum + haversineKm(Number(prev.latitude), Number(prev.longitude), Number(pt.latitude), Number(pt.longitude));
  }, 0);

  if (totalDirectKm < 0.025) {
    return {
      ok: false,
      coordinates: rawCoords,
      distanceKm: null,
      durationMin: null,
      steps: [],
      provider: 'GPS Direct',
      fallbackReason: 'stationary',
    };
  }

  const coordStr = waypoints
    .map((p) => `${Number(p.longitude).toFixed(6)},${Number(p.latitude).toFixed(6)}`)
    .join(';');

  for (const endpoint of ROUTING_ENDPOINTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    const onOuterAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        return {
          ok: false,
          coordinates: rawCoords,
          distanceKm: null,
          durationMin: null,
          steps: [],
          provider: 'GPS Direct',
          fallbackReason: 'aborted',
        };
      }
      signal.addEventListener('abort', onOuterAbort, { once: true });
    }

    try {
      const res = await fetch(endpoint.buildUrl(coordStr), { signal: controller.signal });
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onOuterAbort);

      if (!res.ok) continue;
      const json = await res.json();
      const route = json?.code === 'Ok' ? json.routes?.[0] : null;
      const guarded = buildGuardedRouteFromOsrm(route, waypoints, validPoints);
      if (!guarded || guarded.coordinates.length < 2) continue;

      return {
        ok: true,
        coordinates: guarded.coordinates,
        distanceKm: guarded.distanceKm,
        durationMin: guarded.durationMin,
        steps: guarded.steps,
        keptRoadLegs: guarded.keptRoadLegs,
        bridgedLegs: guarded.bridgedLegs,
        provider: guarded.keptRoadLegs > 0 ? endpoint.name : 'GPS Local Guard',
        fallbackReason: null,
      };
    } catch {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onOuterAbort);
      if (signal?.aborted) {
        return {
          ok: false,
          coordinates: rawCoords,
          distanceKm: null,
          durationMin: null,
          steps: [],
          provider: 'GPS Direct',
          fallbackReason: 'aborted',
        };
      }
    }
  }

  return {
    ok: false,
    coordinates: rawCoords,
    distanceKm: null,
    durationMin: null,
    steps: [],
    provider: 'GPS Direct',
    fallbackReason: 'offline',
  };
}

export function computePointMetrics(points) {
  if (!Array.isArray(points) || points.length === 0) return [];
  let cumulativeKm = 0;

  return points.map((pt, idx) => {
    const lat = Number(pt.latitude);
    const lng = Number(pt.longitude);
    let segKm = 0;
    let deltaSec = 0;

    if (idx > 0) {
      const prev = points[idx - 1];
      const rawSeg = haversineKm(Number(prev.latitude), Number(prev.longitude), lat, lng);
      segKm = rawSeg >= 0.015 ? rawSeg : 0;
      cumulativeKm += segKm;

      const tPrev = prev.captured_at ? Date.parse(String(prev.captured_at).replace(' ', 'T')) : NaN;
      const tCurr = pt.captured_at ? Date.parse(String(pt.captured_at).replace(' ', 'T')) : NaN;
      if (Number.isFinite(tPrev) && Number.isFinite(tCurr) && tCurr >= tPrev) {
        deltaSec = Math.round((tCurr - tPrev) / 1000);
      }
    }

    const spd = pt.speed_kmh != null ? Number(pt.speed_kmh) : 0;
    return {
      ...pt,
      seq: idx + 1,
      segKm: Number(segKm.toFixed(3)),
      cumKm: Number(cumulativeKm.toFixed(2)),
      deltaSec,
      motionState: segKm === 0 && spd < 1.5 && idx > 0 ? 'Stationary' : 'Moving',
    };
  });
}

export function exportRowsToCsv(filename, headers, rows) {
  const escCsv = (val) => {
    const str = String(val ?? '');
    return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csvLines = [
    headers.map(escCsv).join(','),
    ...rows.map((r) => r.map(escCsv).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
