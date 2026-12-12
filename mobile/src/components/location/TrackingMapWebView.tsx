import React, { useMemo } from 'react';
import { View, Text, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { useTheme } from '../../context/ThemeContext';

export interface MapMarkerItem {
  id: number | string;
  title: string;
  subtitle?: string;
  latitude: number;
  longitude: number;
  isLive?: boolean;
  capturedAt?: string;
  accuracy?: number | null;
  distanceKm?: number;
  speedKmh?: number | null;
  intervalLabel?: string;
}

export interface TrailPointItem {
  latitude: number;
  longitude: number;
  captured_at: string;
  accuracy?: number | null;
  speed_kmh?: number | null;
  address?: string | null;
}

export interface TrailStopItem {
  index: number;
  latitude: number;
  longitude: number;
  address?: string | null;
  arrived_at: string;
  departed_at: string;
  duration_minutes: number;
  ping_count: number;
}

export interface ActiveSubjectInfo {
  name: string;
  subtitle?: string;
  latitude?: number | null;
  longitude?: number | null;
  isLive?: boolean;
  emptyLabel?: string;
}

export function TrackingMapWebView({
  mode,
  markers,
  trail,
  stops = [],
  tileStyle = 'clean',
  routeMode = 'road',
  focusPoint = null,
  activeSubject = null,
  loading = false,
  recenterSeq = 0,
  height = 360,
  isDark = false,
}: {
  mode: 'live' | 'trail';
  markers: MapMarkerItem[];
  trail: TrailPointItem[];
  stops?: TrailStopItem[];
  tileStyle?: 'clean' | 'osm' | 'satellite';
  routeMode?: 'road' | 'direct';
  focusPoint?: { latitude: number; longitude: number; zoom?: number } | null;
  activeSubject?: ActiveSubjectInfo | null;
  loading?: boolean;
  recenterSeq?: number;
  height?: number;
  isDark?: boolean;
}) {
  const { colors } = useTheme();

  const html = useMemo(() => {
    const safeMarkers = JSON.stringify(
      markers.filter((m) => Number.isFinite(m.latitude) && Number.isFinite(m.longitude))
    );
    const safeTrail = JSON.stringify(
      trail.filter((p) => Number.isFinite(p.latitude) && Number.isFinite(p.longitude))
    );
    const safeStops = JSON.stringify(
      stops.filter((s) => Number.isFinite(s.latitude) && Number.isFinite(s.longitude))
    );
    const safeFocus = JSON.stringify(focusPoint || null);
    const safeSubject = JSON.stringify(activeSubject || null);

    // Keyless map tile providers (Esri World Street Map replaces Carto apikey-gated tiles)
    const esriStreetUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
    const tileUrl =
      tileStyle === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : tileStyle === 'osm'
          ? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
          : esriStreetUrl;
    const tileAttr =
      tileStyle === 'osm' ? '&copy; OpenStreetMap contributors' : 'Tiles &copy; Esri';

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: ${isDark ? '#0f172a' : '#f1f5f9'}; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .leaflet-popup-content { font-size: 12px; line-height: 1.5; margin: 10px 12px; }
    .route-bar { position: absolute; top: 10px; right: 10px; z-index: 500; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; justify-content: flex-end; max-width: 78%; }
    .route-pill { background: rgba(255,255,255,0.95); color: #0f172a; padding: 4px 8px; border-radius: 6px; font-size: 10.5px; font-weight: 700; box-shadow: 0 2px 6px rgba(0,0,0,0.18); border: 1px solid rgba(0,0,0,0.08); }
    .replay-btn { background: #2563eb; color: #fff; padding: 4px 9px; border-radius: 6px; font-size: 10.5px; font-weight: 700; border: 0; box-shadow: 0 2px 6px rgba(0,0,0,0.22); }
    .fit-btn { background: #0f172a; color: #fff; padding: 4px 8px; border-radius: 6px; font-size: 10.5px; font-weight: 700; border: 0; box-shadow: 0 2px 6px rgba(0,0,0,0.22); }
    .hud-card { position: absolute; bottom: 10px; left: 10px; z-index: 500; background: rgba(255,255,255,0.94); color: #0f172a; padding: 6px 10px; border-radius: 10px; font-size: 11px; line-height: 1.35; max-width: 76%; box-shadow: 0 3px 10px rgba(0,0,0,0.2); border: 1px solid rgba(0,0,0,0.08); }
    .loading-pill { position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); z-index: 600; background: rgba(15,23,42,0.88); color: #fff; padding: 7px 14px; border-radius: 999px; font-size: 11.5px; font-weight: 700; box-shadow: 0 4px 12px rgba(0,0,0,0.28); }
  </style>
</head>
<body>
  <div id="map"></div>
  <div id="route-bar" class="route-bar" style="display:flex;">
    <button id="fit-btn" class="fit-btn" type="button" style="display:none;">Fit</button>
    <button id="replay-btn" class="replay-btn" type="button" style="display:none;">Replay</button>
    <div id="route-status" class="route-pill" style="display:none;"></div>
  </div>
  <div id="hud-card" class="hud-card" style="display:none;"></div>
  ${loading ? '<div class="loading-pill">Loading route...</div>' : ''}
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const mode = ${JSON.stringify(mode)};
    const routeMode = ${JSON.stringify(routeMode)};
    const markers = ${safeMarkers};
    const trail = ${safeTrail};
    const stops = ${safeStops};
    const focusPoint = ${safeFocus};
    const subject = ${safeSubject};
    const _recenterSeq = ${Number(recenterSeq) || 0};
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const barEl = document.getElementById('route-bar');
    const statusEl = document.getElementById('route-status');
    const replayBtn = document.getElementById('replay-btn');
    const fitBtn = document.getElementById('fit-btn');
    const hudEl = document.getElementById('hud-card');

    const map = L.map('map', { zoomControl: true }).setView([20.5937, 78.9629], 5);
    let activeTile = L.tileLayer(${JSON.stringify(tileUrl)}, {
      maxZoom: 19,
      attribution: ${JSON.stringify(tileAttr)}
    }).addTo(map);

    let tileErrors = 0;
    let switchedFallback = false;
    activeTile.on('tileerror', () => {
      tileErrors++;
      if (!switchedFallback && tileErrors >= 6 && ${JSON.stringify(tileUrl)} !== ${JSON.stringify(esriStreetUrl)}) {
        switchedFallback = true;
        map.removeLayer(activeTile);
        activeTile = L.tileLayer(${JSON.stringify(esriStreetUrl)}, {
          maxZoom: 19,
          attribution: 'Tiles &copy; Esri'
        }).addTo(map);
      }
    });

    const routeGroup = L.layerGroup().addTo(map);
    const replayGroup = L.layerGroup().addTo(map);
    const bounds = [];
    let currentPrimaryCoords = [];

    function haversineM(aLat, aLng, bLat, bLng) {
      const toRad = (d) => (d * Math.PI) / 180;
      const dLat = toRad(bLat - aLat);
      const dLon = toRad(bLng - aLng);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
      return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    function simplifyWaypoints(pts, maxPts) {
      if (pts.length <= 1) return [];
      const indexed = pts
        .map((p, i) => ({ ...p, __idx: i }))
        .filter((p) => p.accuracy == null || Number(p.accuracy) <= 180 || pts.length <= 3);
      if (indexed.length <= 1) return [];
      const clean = [indexed[0]];
      for (let i = 1; i < indexed.length; i++) {
        const prev = clean[clean.length - 1];
        const curr = indexed[i];
        const d = haversineM(prev.latitude, prev.longitude, curr.latitude, curr.longitude);
        if (d >= 25 || (i === indexed.length - 1 && d >= 2)) clean.push(curr);
      }
      if (clean.length <= maxPts) return clean;
      const sampled = [clean[0]];
      const step = (clean.length - 2) / (maxPts - 2);
      for (let i = 1; i < maxPts - 1; i++) {
        const idx = Math.min(clean.length - 2, Math.max(1, Math.round(i * step)));
        if (sampled[sampled.length - 1] !== clean[idx]) sampled.push(clean[idx]);
      }
      sampled.push(clean[clean.length - 1]);
      return sampled;
    }

    function pushCoordUnique(arr, lat, lng) {
      const last = arr[arr.length - 1];
      if (last && Math.abs(last[0] - lat) < 1e-6 && Math.abs(last[1] - lng) < 1e-6) return;
      arr.push([lat, lng]);
    }

    function drawRoutePath(coords, rawCoords) {
      currentPrimaryCoords = coords;
      routeGroup.clearLayers();
      if (rawCoords && coords !== rawCoords) {
        L.polyline(rawCoords, { color: '#64748b', weight: 2, opacity: 0.4, dashArray: '4 6' }).addTo(routeGroup);
      }
      L.polyline(coords, { color: '#ffffff', weight: 7, opacity: 0.92 }).addTo(routeGroup);
      L.polyline(coords, { color: '#2563eb', weight: 4.5, opacity: 0.92 }).addTo(routeGroup);
      if (coords.length >= 2) {
        const count = Math.min(6, Math.max(1, Math.floor(coords.length / 8)));
        const stride = Math.max(1, Math.floor((coords.length - 1) / (count + 1)));
        for (let i = stride; i < coords.length - 1; i += stride) {
          const p1 = coords[i];
          const p2 = coords[Math.min(coords.length - 1, i + 1)];
          const ang = (Math.atan2((p2[1] - p1[1]) * Math.cos((p1[0] * Math.PI) / 180), p2[0] - p1[0]) * 180) / Math.PI;
          const icon = L.divIcon({
            className: '',
            iconSize: [16, 16],
            iconAnchor: [8, 8],
            html: '<div style="width:16px;height:16px;display:flex;align-items:center;justify-content:center;transform:rotate(' + ang.toFixed(1) + 'deg);color:#1d4ed8;text-shadow:0 0 3px #fff,0 0 3px #fff;font-size:12px;font-weight:900;">&#9650;</div>'
          });
          L.marker(p1, { icon: icon, interactive: false }).addTo(routeGroup);
        }
      }
    }

    async function tryRoadRoute(rawLatLngs) {
      const wps = simplifyWaypoints(trail, 55);
      if (wps.length < 2) {
        statusEl.style.display = 'block';
        statusEl.textContent = 'Stationary';
        return;
      }
      statusEl.style.display = 'block';
      statusEl.textContent = 'Snapping road...';
      const coordStr = wps.map(p => Number(p.longitude).toFixed(6) + ',' + Number(p.latitude).toFixed(6)).join(';');
      const urls = [
        'https://router.project-osrm.org/route/v1/driving/' + coordStr + '?overview=full&geometries=geojson&steps=true',
        'https://routing.openstreetmap.de/routed-car/route/v1/driving/' + coordStr + '?overview=full&geometries=geojson&steps=true'
      ];
      for (let i = 0; i < urls.length; i++) {
        try {
          const r = await fetch(urls[i]);
          if (!r.ok) continue;
          const j = await r.json();
          const rt = j && j.code === 'Ok' && j.routes && j.routes[0];
          const legs = rt && rt.legs;
          if (!Array.isArray(legs) || legs.length === 0) continue;
          const stitched = [];
          let totalKm = 0;
          let totalMin = 0;
          for (let li = 0; li < legs.length && li + 1 < wps.length; li++) {
            const a = wps[li], b = wps[li + 1];
            const directKm = haversineM(a.latitude, a.longitude, b.latitude, b.longitude) / 1000;
            const roadKm = (legs[li].distance || 0) / 1000;
            if (roadKm > Math.max(0.45, directKm * 2.1) || !legs[li].steps) {
              totalKm += directKm;
              for (let ri = a.__idx; ri <= b.__idx; ri++) {
                pushCoordUnique(stitched, trail[ri].latitude, trail[ri].longitude);
              }
            } else {
              totalKm += roadKm;
              totalMin += (legs[li].duration || 0) / 60;
              legs[li].steps.forEach((st) => {
                if (st.geometry && Array.isArray(st.geometry.coordinates)) {
                  st.geometry.coordinates.forEach((c) => pushCoordUnique(stitched, c[1], c[0]));
                }
              });
            }
          }
          if (stitched.length >= 2) {
            drawRoutePath(stitched, rawLatLngs);
            stitched.forEach((c) => bounds.push(c));
            if (!focusPoint) fitSafeBounds(bounds, 16);
            statusEl.textContent = 'Route: ' + totalKm.toFixed(2) + ' km';
            return;
          }
        } catch (e) {}
      }
      statusEl.textContent = 'GPS Direct Path';
    }

    let playTimer = null;
    let playStep = 0;
    function renderReplayStep(idx) {
      replayGroup.clearLayers();
      if (!currentPrimaryCoords || currentPrimaryCoords.length === 0) return;
      const clamped = Math.min(currentPrimaryCoords.length - 1, Math.max(0, idx));
      const slice = currentPrimaryCoords.slice(0, clamped + 1);
      if (slice.length >= 2) {
        L.polyline(slice, { color: '#ffffff', weight: 8, opacity: 0.9 }).addTo(replayGroup);
        L.polyline(slice, { color: '#f97316', weight: 5, opacity: 1 }).addTo(replayGroup);
      }
      const p = currentPrimaryCoords[clamped];
      const pNext = currentPrimaryCoords[Math.min(currentPrimaryCoords.length - 1, clamped + 1)];
      const pPrev = currentPrimaryCoords[Math.max(0, clamped - 1)];
      let ang = 0;
      if (pNext && pNext !== p) {
        ang = (Math.atan2((pNext[1] - p[1]) * Math.cos((p[0] * Math.PI) / 180), pNext[0] - p[0]) * 180) / Math.PI;
      } else if (pPrev && pPrev !== p) {
        ang = (Math.atan2((p[1] - pPrev[1]) * Math.cos((pPrev[0] * Math.PI) / 180), p[0] - pPrev[0]) * 180) / Math.PI;
      }
      const icon = L.divIcon({
        className: '',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: '<div style="width:26px;height:26px;border-radius:50%;background:#ea580c;border:2.5px solid #fff;box-shadow:0 0 0 5px rgba(249,115,22,0.3);display:flex;align-items:center;justify-content:center;"><span style="display:inline-block;transform:rotate(' + ang.toFixed(1) + 'deg);color:#fff;font-size:12px;font-weight:900;">&#9650;</span></div>'
      });
      L.marker(p, { icon: icon, zIndexOffset: 2500 }).addTo(replayGroup);
      if (!map.getBounds().pad(-0.15).contains(p)) map.panTo(p, { animate: true, duration: 0.2 });
    }

    replayBtn.addEventListener('click', () => {
      if (playTimer) {
        clearInterval(playTimer);
        playTimer = null;
        replayBtn.textContent = 'Replay';
        return;
      }
      if (!currentPrimaryCoords || currentPrimaryCoords.length < 2) return;
      if (playStep >= currentPrimaryCoords.length - 1) playStep = 0;
      replayBtn.textContent = 'Pause';
      const stepStride = Math.max(1, Math.floor(currentPrimaryCoords.length / 45));
      renderReplayStep(playStep);
      playTimer = setInterval(() => {
        playStep += stepStride;
        if (playStep >= currentPrimaryCoords.length - 1) {
          playStep = currentPrimaryCoords.length - 1;
          renderReplayStep(playStep);
          clearInterval(playTimer);
          playTimer = null;
          replayBtn.textContent = 'Replay';
          return;
        }
        renderReplayStep(playStep);
      }, 220);
    });

    function fitSafeBounds(b, maxZ) {
      if (!b || b.length === 0) return;
      map.invalidateSize({ pan: false });
      let minLat = b[0][0], maxLat = b[0][0], minLng = b[0][1], maxLng = b[0][1];
      for (let i = 1; i < b.length; i++) {
        if (b[i][0] < minLat) minLat = b[i][0];
        if (b[i][0] > maxLat) maxLat = b[i][0];
        if (b[i][1] < minLng) minLng = b[i][1];
        if (b[i][1] > maxLng) maxLng = b[i][1];
      }
      if (b.length === 1 || (maxLat - minLat < 0.00075 && maxLng - minLng < 0.00075)) {
        map.setView([(minLat + maxLat) / 2, (minLng + maxLng) / 2], Math.min(maxZ || 16, 16), { animate: false });
      } else {
        map.fitBounds(b, { padding: [38, 42], maxZoom: maxZ || 16, animate: false });
      }
    }

    fitBtn.addEventListener('click', () => {
      fitSafeBounds(bounds, mode === 'trail' ? 16 : 15);
    });

    if (mode === 'trail' && trail.length > 0) {
      const latlngs = trail.map(p => [Number(p.latitude), Number(p.longitude)]);
      latlngs.forEach(ll => bounds.push(ll));

      let minLa = latlngs[0][0], maxLa = latlngs[0][0], minLn = latlngs[0][1], maxLn = latlngs[0][1];
      for (let i = 1; i < latlngs.length; i++) {
        if (latlngs[i][0] < minLa) minLa = latlngs[i][0];
        if (latlngs[i][0] > maxLa) maxLa = latlngs[i][0];
        if (latlngs[i][1] < minLn) minLn = latlngs[i][1];
        if (latlngs[i][1] > maxLn) maxLn = latlngs[i][1];
      }
      if (maxLa - minLa < 0.0005 && maxLn - minLn < 0.0005) {
        L.circle([(minLa + maxLa) / 2, (minLn + maxLn) / 2], {
          radius: 42,
          color: '#2563eb',
          weight: 1.5,
          dashArray: '4 4',
          fillColor: '#3b82f6',
          fillOpacity: 0.14
        }).addTo(map);
      }

      drawRoutePath(latlngs, null);
      if (trail.length >= 2) {
        replayBtn.style.display = 'inline-block';
      }
      if (routeMode === 'road' && trail.length >= 2) {
        tryRoadRoute(latlngs);
      } else if (trail.length >= 2) {
        statusEl.style.display = 'block';
        statusEl.textContent = 'GPS Direct Path';
      }

      let lastPlotted = null;
      trail.forEach((pt, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === trail.length - 1;
        const lat = Number(pt.latitude), lng = Number(pt.longitude);
        if (!isFirst && !isLast && lastPlotted && haversineM(lastPlotted[0], lastPlotted[1], lat, lng) < 4) return;
        lastPlotted = [lat, lng];

        const color = isLast ? '#ef4444' : isFirst ? '#10b981' : '#3b82f6';
        const radius = isLast || isFirst ? 8.5 : 3.5;
        const popup = '<b>' + (isLast ? 'Latest Point' : isFirst ? 'Trip Start' : 'Ping #' + (idx + 1)) + '</b><br/>'
          + esc(pt.captured_at)
          + (pt.address ? '<br/>' + esc(pt.address) : '')
          + (pt.speed_kmh != null ? '<br/>Speed: <b>' + esc(pt.speed_kmh) + ' km/h</b>' : '')
          + (pt.accuracy != null ? '<br/>Accuracy: ±' + Math.round(pt.accuracy) + 'm' : '');
        L.circleMarker([lat, lng], {
          radius: radius,
          color: '#ffffff',
          weight: isLast || isFirst ? 2.5 : 1,
          fillColor: color,
          fillOpacity: 1
        }).bindPopup(popup).addTo(map);
      });

      stops.forEach((st) => {
        const icon = L.divIcon({
          className: '',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: '<div style="width:24px;height:24px;border-radius:50%;background:#f59e0b;color:#fff;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);">S' + st.index + '</div>'
        });
        const popup = '<b>Stop #' + st.index + ' (' + st.duration_minutes + ' min)</b><br/>'
          + esc(st.arrived_at) + ' → ' + esc(st.departed_at)
          + (st.address ? '<br/>' + esc(st.address) : '');
        L.marker([st.latitude, st.longitude], { icon: icon, zIndexOffset: 200 }).bindPopup(popup).addTo(map);
      });
    } else if (mode === 'trail' && subject && subject.latitude != null && subject.longitude != null) {
      const ll = [Number(subject.latitude), Number(subject.longitude)];
      bounds.push(ll);
      const icon = L.divIcon({
        className: '',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        html: '<div style="width:30px;height:30px;border-radius:50%;background:' + (subject.isLive ? '#10b981' : '#f59e0b') + ';color:#fff;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 0 0 5px rgba(59,130,246,0.22),0 2px 8px rgba(0,0,0,0.3);">' + esc((subject.name || 'U').trim().split(/\\s+/).map(p => p[0] || '').join('').slice(0,2).toUpperCase()) + '</div>'
      });
      L.marker(ll, { icon: icon }).bindPopup('<b>' + esc(subject.name) + '</b><br/>' + esc(subject.emptyLabel || 'Last known location')).addTo(map);
    } else if (markers.length > 0) {
      markers.forEach((m) => {
        bounds.push([m.latitude, m.longitude]);
        const bg = m.isLive ? '#10b981' : '#f59e0b';
        const parts = (m.title || 'U').trim().split(/\\s+/);
        const initials = ((parts[0] || 'U')[0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
        const halo = m.isLive ? 'box-shadow:0 0 0 5px rgba(16,185,129,0.25), 0 2px 8px rgba(0,0,0,0.35);' : 'box-shadow:0 2px 8px rgba(0,0,0,0.3);';
        const icon = L.divIcon({
          className: '',
          iconSize: [32, 32],
          iconAnchor: [16, 16],
          html: '<div style="width:30px;height:30px;border-radius:50%;background:' + bg + ';color:#fff;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;' + halo + '">' + esc(initials) + '</div>'
        });
        const popup = '<b>' + esc(m.title) + '</b>'
          + (m.subtitle ? ' (' + esc(m.subtitle) + ')' : '')
          + (m.intervalLabel ? '<br/>Schedule: <b>' + esc(m.intervalLabel) + '</b>' : '')
          + (m.capturedAt ? '<br/>Updated: ' + esc(m.capturedAt) : '')
          + (m.speedKmh != null ? '<br/>Speed: ' + esc(m.speedKmh) + ' km/h' : '')
          + (m.distanceKm != null ? '<br/>Today: ' + esc(m.distanceKm) + ' km' : '');
        L.marker([m.latitude, m.longitude], { icon: icon }).bindPopup(popup).addTo(map);
      });
    }

    if (bounds.length > 0) {
      fitBtn.style.display = 'inline-block';
    }
    if (subject && subject.name) {
      hudEl.style.display = 'block';
      hudEl.innerHTML = '<b>' + esc(subject.name) + '</b>'
        + (subject.subtitle ? ' <span style="color:#64748b;">• ' + esc(subject.subtitle) + '</span>' : '')
        + (subject.emptyLabel ? '<br/><span style="color:#b45309;">' + esc(subject.emptyLabel) + '</span>' : '');
    }

    if (focusPoint && focusPoint.latitude != null && focusPoint.longitude != null) {
      map.setView([focusPoint.latitude, focusPoint.longitude], focusPoint.zoom || 16);
    } else if (bounds.length > 0) {
      fitSafeBounds(bounds, mode === 'trail' ? 16 : 15);
    }
  </script>
</body>
</html>`;
  }, [mode, routeMode, markers, trail, stops, tileStyle, focusPoint, activeSubject, loading, recenterSeq, isDark]);

  if (Platform.OS === 'web') {
    return (
      <View
        style={{
          height,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.cardMuted,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
        }}
      >
        <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
          Use the Web Live Map page when running in desktop browser.
        </Text>
      </View>
    );
  }

  return (
    <View
      style={{
        height,
        borderRadius: 14,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.cardMuted,
      }}
    >
      <WebView
        source={{ html, baseUrl: 'https://workforce.sarsspl.com' }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        style={{ flex: 1, backgroundColor: 'transparent' }}
      />
    </View>
  );
}
