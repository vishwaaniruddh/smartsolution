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

export function TrackingMapWebView({
  mode,
  markers,
  trail,
  stops = [],
  tileStyle = 'clean',
  focusPoint = null,
  height = 360,
  isDark = false,
}: {
  mode: 'live' | 'trail';
  markers: MapMarkerItem[];
  trail: TrailPointItem[];
  stops?: TrailStopItem[];
  tileStyle?: 'clean' | 'osm' | 'satellite';
  focusPoint?: { latitude: number; longitude: number; zoom?: number } | null;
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

    const tileUrl =
      tileStyle === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : tileStyle === 'osm'
          ? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
          : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: ${isDark ? '#0f172a' : '#f1f5f9'}; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .leaflet-popup-content { font-size: 12px; line-height: 1.5; margin: 10px 12px; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const mode = ${JSON.stringify(mode)};
    const markers = ${safeMarkers};
    const trail = ${safeTrail};
    const stops = ${safeStops};
    const focusPoint = ${safeFocus};
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

    const map = L.map('map', { zoomControl: true }).setView([20.5937, 78.9629], 5);
    L.tileLayer(${JSON.stringify(tileUrl)}, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    const bounds = [];

    if (mode === 'trail' && trail.length > 0) {
      const latlngs = trail.map(p => [p.latitude, p.longitude]);
      latlngs.forEach(ll => bounds.push(ll));

      L.polyline(latlngs, { color: '#ffffff', weight: 7, opacity: 0.92 }).addTo(map);
      L.polyline(latlngs, { color: '#2563eb', weight: 4, opacity: 0.95 }).addTo(map);

      trail.forEach((pt, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === trail.length - 1;
        const color = isLast ? '#ef4444' : isFirst ? '#10b981' : '#3b82f6';
        const radius = isLast || isFirst ? 8.5 : 3.5;
        const popup = '<b>' + (isLast ? 'Latest Point' : isFirst ? 'Trip Start' : 'Ping #' + (idx + 1)) + '</b><br/>'
          + esc(pt.captured_at)
          + (pt.address ? '<br/>' + esc(pt.address) : '')
          + (pt.speed_kmh != null ? '<br/>Speed: <b>' + esc(pt.speed_kmh) + ' km/h</b>' : '')
          + (pt.accuracy != null ? '<br/>Accuracy: ±' + Math.round(pt.accuracy) + 'm' : '');
        L.circleMarker([pt.latitude, pt.longitude], {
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
        L.marker([st.latitude, st.longitude], { icon: icon }).bindPopup(popup).addTo(map);
      });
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

    if (focusPoint && focusPoint.latitude != null && focusPoint.longitude != null) {
      map.setView([focusPoint.latitude, focusPoint.longitude], focusPoint.zoom || 16);
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [34, 34], maxZoom: 16 });
    }
  </script>
</body>
</html>`;
  }, [mode, markers, trail, stops, tileStyle, focusPoint, isDark]);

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
        source={{ html }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        style={{ flex: 1, backgroundColor: 'transparent' }}
      />
    </View>
  );
}
