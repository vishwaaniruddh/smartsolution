import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import Constants from 'expo-constants';
import { io, Socket } from 'socket.io-client';
import { apiFetch, getDefaultSocketUrl } from '../api/client';
import { useAuth } from './AuthContext';
import { getStorageItem, setStorageItem, removeStorageItem } from '../utils/storage';

export const BG_LOCATION_TASK = 'dhurandhar-background-location-task';
const QUEUE_KEY = 'crm_location_offline_queue';

export interface LocationTrackingConfig {
  tenant_id: number;
  user_id?: number;
  tracking_interval_seconds: number;
  tenant_default_interval_seconds?: number;
  user_override_interval_seconds?: number | null;
  min_distance_meters: number;
  require_background: number;
  tracking_enabled?: number;
  pending_ping_request?: { request_id: string; requested_at: string } | null;
  updated_at?: string | null;
}

export interface CapturedPoint {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  altitude?: number | null;
  speed?: number | null;
  heading?: number | null;
  address?: string | null;
  source: 'foreground' | 'background' | 'manual' | 'on_demand' | 'offline_sync';
  request_id?: string | null;
  app_state?: string;
  device_os?: string;
  captured_at: string;
}

const DEFAULT_CONFIG: LocationTrackingConfig = {
  tenant_id: 1,
  tracking_interval_seconds: 300,
  min_distance_meters: 25,
  require_background: 1,
  tracking_enabled: 1,
};

function formatMySqlDateTime(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

async function readOfflineQueue(): Promise<CapturedPoint[]> {
  try {
    const raw = await getStorageItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function enqueueOfflinePoints(pts: CapturedPoint[]): Promise<number> {
  const cur = await readOfflineQueue();
  const merged = [...cur, ...pts].slice(-500);
  await setStorageItem(QUEUE_KEY, JSON.stringify(merged));
  return merged.length;
}

async function uploadPointsWithQueue(newPts: CapturedPoint[]): Promise<{
  uploaded: boolean;
  queueCount: number;
  config?: LocationTrackingConfig;
}> {
  const token = await getStorageItem('crm_token');
  if (!token) {
    return { uploaded: false, queueCount: 0 };
  }
  const queued = await readOfflineQueue();
  const batch = [
    ...queued.map((p) => ({ ...p, source: 'offline_sync' as const })),
    ...newPts,
  ];
  if (batch.length === 0) {
    return { uploaded: true, queueCount: 0 };
  }

  try {
    const res = await apiFetch('/location-tracking', {
      method: 'POST',
      body: JSON.stringify({ points: batch }),
      timeoutMs: 10000,
    });
    if (res?.success) {
      if (queued.length > 0) {
        await removeStorageItem(QUEUE_KEY);
      }
      return { uploaded: true, queueCount: 0, config: res.config };
    }
  } catch {
    // Offline or timeout — retain in persistent queue
  }

  const count = await enqueueOfflinePoints(newPts);
  return { uploaded: false, queueCount: count };
}

if (Platform.OS !== 'web') {
  try {
    if (!TaskManager.isTaskDefined(BG_LOCATION_TASK)) {
      TaskManager.defineTask(BG_LOCATION_TASK, async ({ data, error }) => {
        if (error || !data) return;
        const { locations } = data as { locations?: Location.LocationObject[] };
        if (!Array.isArray(locations) || locations.length === 0) return;
        const pts: CapturedPoint[] = locations
          .filter(
            (loc) =>
              Math.abs(loc.coords.latitude) >= 0.0001 || Math.abs(loc.coords.longitude) >= 0.0001
          )
          .map((loc) => ({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            accuracy: loc.coords.accuracy ?? null,
            altitude: loc.coords.altitude ?? null,
            speed: loc.coords.speed ?? null,
            heading: loc.coords.heading ?? null,
            source: 'background',
            app_state: 'background',
            device_os: Platform.OS,
            captured_at: formatMySqlDateTime(loc.timestamp || Date.now()),
          }));
        if (pts.length > 0) {
          await uploadPointsWithQueue(pts);
        }
      });
    }
  } catch {
    // Non-fatal in Expo Go / unsupported runtimes
  }
}

interface LocationContextValue {
  servicesEnabled: boolean;
  fgPermission: 'granted' | 'denied' | 'undetermined';
  fgCanAskAgain: boolean;
  bgPermission: 'granted' | 'denied' | 'undetermined';
  bgCanAskAgain: boolean;
  isExpoGo: boolean;
  isGateBlocked: boolean;
  isChecking: boolean;
  config: LocationTrackingConfig;
  lastPoint: CapturedPoint | null;
  lastSyncAt: string | null;
  offlineQueueCount: number;
  capturing: boolean;
  refreshStatus: () => Promise<void>;
  enableGps: () => Promise<void>;
  requestForeground: () => Promise<void>;
  requestBackground: () => Promise<void>;
  openOsSettings: () => Promise<void>;
  captureNow: (source?: 'foreground' | 'manual' | 'on_demand', requestId?: string | null) => Promise<boolean>;
  updateServerConfig: (next: Partial<LocationTrackingConfig>) => Promise<boolean>;
  updateUserSchedule: (targetUserId: number, payload: { tracking_interval_seconds?: number | null; min_distance_meters?: number | null; tracking_enabled?: number }) => Promise<boolean>;
  emitSocketPingRequest: (targetUserId: number, requestId: string) => void;
}

const LocationTrackingContext = createContext<LocationContextValue>({
  servicesEnabled: true,
  fgPermission: 'undetermined',
  fgCanAskAgain: true,
  bgPermission: 'undetermined',
  bgCanAskAgain: true,
  isExpoGo: false,
  isGateBlocked: false,
  isChecking: false,
  config: DEFAULT_CONFIG,
  lastPoint: null,
  lastSyncAt: null,
  offlineQueueCount: 0,
  capturing: false,
  refreshStatus: async () => {},
  enableGps: async () => {},
  requestForeground: async () => {},
  requestBackground: async () => {},
  openOsSettings: async () => {},
  captureNow: async () => false,
  updateServerConfig: async () => false,
  updateUserSchedule: async () => false,
  emitSocketPingRequest: () => {},
});

export const useLocationTracking = () => useContext(LocationTrackingContext);

export const LocationTrackingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const isExpoGo = Platform.OS !== 'web' && Constants.appOwnership === 'expo';

  const [servicesEnabled, setServicesEnabled] = useState(true);
  const [fgPermission, setFgPermission] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const [fgCanAskAgain, setFgCanAskAgain] = useState(true);
  const [bgPermission, setBgPermission] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const [bgCanAskAgain, setBgCanAskAgain] = useState(true);
  const [isChecking, setIsChecking] = useState(true);

  const [config, setConfig] = useState<LocationTrackingConfig>(DEFAULT_CONFIG);
  const [lastPoint, setLastPoint] = useState<CapturedPoint | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const [capturing, setCapturing] = useState(false);

  const lastUploadMsRef = useRef<number>(0);
  const lastGeoAddressRef = useRef<{ lat: number; lng: number; address: string } | null>(null);
  const watchSubRef = useRef<Location.LocationSubscription | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const fulfilledReqIdsRef = useRef<Set<string>>(new Set());
  const captureNowRef = useRef<(source?: 'foreground' | 'manual' | 'on_demand', requestId?: string | null) => Promise<boolean>>(async () => false);

  useEffect(() => {
    if (user?.location_config) {
      setConfig(user.location_config);
    }
  }, [user?.location_config]);

  const handleServerConfigUpdate = useCallback((cfg: LocationTrackingConfig) => {
    setConfig((prev) =>
      prev.tracking_interval_seconds === cfg.tracking_interval_seconds &&
      prev.min_distance_meters === cfg.min_distance_meters &&
      prev.require_background === cfg.require_background &&
      prev.tracking_enabled === cfg.tracking_enabled &&
      prev.user_override_interval_seconds === cfg.user_override_interval_seconds
        ? prev
        : cfg
    );

    const pendingId = cfg.pending_ping_request?.request_id;
    if (pendingId && !fulfilledReqIdsRef.current.has(pendingId)) {
      fulfilledReqIdsRef.current.add(pendingId);
      captureNowRef.current('on_demand', pendingId);
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    if (Platform.OS === 'web') {
      setServicesEnabled(true);
      setFgPermission('granted');
      setBgPermission('granted');
      setIsChecking(false);
      return;
    }

    try {
      const [svc, fg, bg, q] = await Promise.all([
        Location.hasServicesEnabledAsync(),
        Location.getForegroundPermissionsAsync(),
        Location.getBackgroundPermissionsAsync().catch(() => ({
          status: 'undetermined' as const,
          canAskAgain: true,
        })),
        readOfflineQueue(),
      ]);

      setServicesEnabled(Boolean(svc));
      setFgPermission(
        fg.status === 'granted' ? 'granted' : fg.status === 'denied' ? 'denied' : 'undetermined'
      );
      setFgCanAskAgain(fg.canAskAgain ?? true);
      setBgPermission(
        bg.status === 'granted' ? 'granted' : bg.status === 'denied' ? 'denied' : 'undetermined'
      );
      setBgCanAskAgain(bg.canAskAgain ?? true);
      setOfflineQueueCount(q.length);
    } catch {
      setServicesEnabled(false);
    } finally {
      setIsChecking(false);
    }
  }, []);

  const syncServerConfig = useCallback(async () => {
    if (!user?.id) return;
    try {
      const res = await apiFetch('/location-tracking?action=config');
      if (res?.success && res.config) {
        handleServerConfigUpdate(res.config);
      }
    } catch {
      // ignore offline
    }
  }, [user?.id, handleServerConfigUpdate]);

  const isGateBlocked =
    Boolean(user) &&
    Platform.OS !== 'web' &&
    (!servicesEnabled ||
      fgPermission !== 'granted' ||
      (!isExpoGo && config.require_background === 1 && bgPermission !== 'granted'));

  useEffect(() => {
    refreshStatus();
    if (user?.id) syncServerConfig();

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refreshStatus();
        if (user?.id) syncServerConfig();
      }
    });
    return () => sub.remove();
  }, [refreshStatus, syncServerConfig, user?.id]);

  // Foreground 10s heartbeat to pick up Admin schedule changes or on-demand ping requests promptly even without sockets
  useEffect(() => {
    if (!user?.id || Platform.OS === 'web') return;
    const id = setInterval(() => {
      if (AppState.currentState === 'active') {
        syncServerConfig();
      }
    }, 10000);
    return () => clearInterval(id);
  }, [user?.id, syncServerConfig]);

  // Real-time Socket.io listener for instant sub-second Admin on-demand location requests
  useEffect(() => {
    if (!user?.id || Platform.OS === 'web') {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    let mounted = true;
    getStorageItem('crm_token').then((token) => {
      if (!mounted || !token) return;
      const sock = io(getDefaultSocketUrl(), {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 3000,
      });
      socketRef.current = sock;
      sock.on('location:ping-requested', (payload: any) => {
        const reqId = payload?.requestId ? String(payload.requestId) : `sock_${Date.now()}`;
        if (!fulfilledReqIdsRef.current.has(reqId)) {
          fulfilledReqIdsRef.current.add(reqId);
          captureNowRef.current('on_demand', payload?.requestId || null);
        }
      });
    });

    return () => {
      mounted = false;
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [user?.id]);

  useEffect(() => {
    if (!isGateBlocked) return;
    const id = setInterval(() => {
      refreshStatus();
    }, 3500);
    return () => clearInterval(id);
  }, [isGateBlocked, refreshStatus]);

  const openOsSettings = useCallback(async () => {
    try {
      await Linking.openSettings();
    } catch {
      // ignore
    }
  }, []);

  const enableGps = useCallback(async () => {
    if (Platform.OS === 'android') {
      try {
        await Location.enableNetworkProviderAsync();
      } catch {
        // ignore decline
      }
      await refreshStatus();
      const stillOff = !(await Location.hasServicesEnabledAsync().catch(() => false));
      if (stillOff) {
        await openOsSettings();
      }
      return;
    }
    await openOsSettings();
  }, [refreshStatus, openOsSettings]);

  const requestForeground = useCallback(async () => {
    if (Platform.OS === 'web') return;
    try {
      const res = await Location.requestForegroundPermissionsAsync();
      await refreshStatus();
      if (res.status !== 'granted' && !res.canAskAgain) {
        await openOsSettings();
      }
    } catch {
      await openOsSettings();
    }
  }, [refreshStatus, openOsSettings]);

  const requestBackground = useCallback(async () => {
    if (Platform.OS === 'web') return;
    try {
      const fg = await Location.getForegroundPermissionsAsync();
      if (fg.status !== 'granted') {
        const reqFg = await Location.requestForegroundPermissionsAsync();
        if (reqFg.status !== 'granted') {
          await refreshStatus();
          if (!reqFg.canAskAgain) await openOsSettings();
          return;
        }
      }
      const res = await Location.requestBackgroundPermissionsAsync();
      await refreshStatus();
      if (res.status !== 'granted' && !res.canAskAgain) {
        await openOsSettings();
      }
    } catch {
      await openOsSettings();
    }
  }, [refreshStatus, openOsSettings]);

  const resolveOptionalAddress = useCallback(async (lat: number, lng: number): Promise<string | null> => {
    const cached = lastGeoAddressRef.current;
    if (cached) {
      const dLat = Math.abs(cached.lat - lat);
      const dLng = Math.abs(cached.lng - lng);
      if (dLat < 0.001 && dLng < 0.001) {
        return cached.address;
      }
    }
    try {
      const list = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      if (list && list[0]) {
        const p = list[0];
        const parts = [p.name, p.street, p.district || p.subregion, p.city].filter(Boolean);
        const addr = parts.slice(0, 3).join(', ').slice(0, 220);
        if (addr) {
          lastGeoAddressRef.current = { lat, lng, address: addr };
          return addr;
        }
      }
    } catch {
      // ignore
    }
    return null;
  }, []);

  const recordLocationObject = useCallback(
    async (
      loc: Location.LocationObject,
      source: 'foreground' | 'manual' | 'on_demand',
      requestId: string | null = null
    ) => {
      if (Math.abs(loc.coords.latitude) < 0.0001 && Math.abs(loc.coords.longitude) < 0.0001) {
        return false;
      }
      const now = Date.now();
      const addr = await resolveOptionalAddress(loc.coords.latitude, loc.coords.longitude);
      const pt: CapturedPoint = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        accuracy: loc.coords.accuracy ?? null,
        altitude: loc.coords.altitude ?? null,
        speed: loc.coords.speed ?? null,
        heading: loc.coords.heading ?? null,
        address: addr,
        source,
        request_id: requestId,
        app_state: AppState.currentState || 'active',
        device_os: Platform.OS,
        captured_at: formatMySqlDateTime(loc.timestamp || now),
      };
      setLastPoint(pt);
      lastUploadMsRef.current = now;

      const result = await uploadPointsWithQueue([pt]);
      setOfflineQueueCount(result.queueCount);
      if (result.uploaded) {
        setLastSyncAt(pt.captured_at);
        if (socketRef.current?.connected) {
          socketRef.current.emit('location:report', { point: pt, requestId });
        }
      }
      if (result.config) {
        handleServerConfigUpdate(result.config);
      }
      return result.uploaded;
    },
    [resolveOptionalAddress, handleServerConfigUpdate]
  );

  const captureNow = useCallback(
    async (
      source: 'foreground' | 'manual' | 'on_demand' = 'manual',
      requestId: string | null = null
    ): Promise<boolean> => {
      if (!user?.id || Platform.OS === 'web') return false;
      setCapturing(true);
      try {
        const svc = await Location.hasServicesEnabledAsync();
        const fg = await Location.getForegroundPermissionsAsync();
        if (!svc || fg.status !== 'granted') {
          await refreshStatus();
          return false;
        }
        const pos = await Location.getCurrentPositionAsync({
          accuracy:
            source === 'on_demand' || source === 'manual'
              ? Location.Accuracy.BestForNavigation
              : Location.Accuracy.High,
        });
        return await recordLocationObject(pos, source, requestId);
      } catch {
        return false;
      } finally {
        setCapturing(false);
      }
    },
    [user?.id, refreshStatus, recordLocationObject]
  );

  useEffect(() => {
    captureNowRef.current = captureNow;
  }, [captureNow]);

  // Scheduled periodic capture + distance watcher + background service (respects per-user interval & enabled toggle)
  useEffect(() => {
    if (!user?.id || Platform.OS === 'web' || isGateBlocked || config.tracking_enabled === 0) {
      if (watchSubRef.current) {
        watchSubRef.current.remove();
        watchSubRef.current = null;
      }
      if (Platform.OS !== 'web') {
        Location.hasStartedLocationUpdatesAsync(BG_LOCATION_TASK)
          .then((started) => {
            if (started) return Location.stopLocationUpdatesAsync(BG_LOCATION_TASK);
          })
          .catch(() => {});
      }
      return;
    }

    const intervalMs = Math.max(15000, (config.tracking_interval_seconds || 300) * 1000);
    const distanceM = Math.max(5, config.min_distance_meters || 25);

    captureNow('foreground');

    const timer = setInterval(() => {
      captureNow('foreground');
    }, intervalMs);

    let cancelled = false;
    Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: intervalMs,
        distanceInterval: distanceM,
      },
      (loc) => {
        if (cancelled) return;
        const elapsed = Date.now() - lastUploadMsRef.current;
        if (elapsed >= Math.max(15000, intervalMs * 0.75)) {
          recordLocationObject(loc, 'foreground');
        }
      }
    )
      .then((sub) => {
        if (cancelled) sub.remove();
        else watchSubRef.current = sub;
      })
      .catch(() => {});

    if (bgPermission === 'granted') {
      Location.startLocationUpdatesAsync(BG_LOCATION_TASK, {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: intervalMs,
        distanceInterval: distanceM,
        deferredUpdatesInterval: intervalMs,
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: 'Dhurandhar ERP Tracking Active',
          notificationBody: `Capturing GPS every ${
            config.tracking_interval_seconds >= 60
              ? `${Math.round(config.tracking_interval_seconds / 60)} min`
              : `${config.tracking_interval_seconds} sec`
          }`,
        },
      }).catch(() => {});
    }

    return () => {
      cancelled = true;
      clearInterval(timer);
      if (watchSubRef.current) {
        watchSubRef.current.remove();
        watchSubRef.current = null;
      }
    };
  }, [
    user?.id,
    isGateBlocked,
    bgPermission,
    config.tracking_interval_seconds,
    config.min_distance_meters,
    config.tracking_enabled,
    captureNow,
    recordLocationObject,
  ]);

  useEffect(() => {
    if (user?.id || Platform.OS === 'web') return;
    Location.hasStartedLocationUpdatesAsync(BG_LOCATION_TASK)
      .then((started) => {
        if (started) return Location.stopLocationUpdatesAsync(BG_LOCATION_TASK);
      })
      .catch(() => {});
  }, [user?.id]);

  const updateServerConfig = useCallback(
    async (next: Partial<LocationTrackingConfig>): Promise<boolean> => {
      try {
        const res = await apiFetch('/location-tracking?action=config', {
          method: 'POST',
          body: JSON.stringify({
            tracking_interval_seconds: next.tracking_interval_seconds ?? config.tracking_interval_seconds,
            min_distance_meters: next.min_distance_meters ?? config.min_distance_meters,
            require_background: next.require_background ?? config.require_background,
          }),
        });
        if (res?.success && res.config) {
          handleServerConfigUpdate(res.config);
          return true;
        }
      } catch {
        // ignore
      }
      return false;
    },
    [config, handleServerConfigUpdate]
  );

  const updateUserSchedule = useCallback(
    async (
      targetUserId: number,
      payload: {
        tracking_interval_seconds?: number | null;
        min_distance_meters?: number | null;
        tracking_enabled?: number;
      }
    ): Promise<boolean> => {
      try {
        const res = await apiFetch('/location-tracking?action=user-config', {
          method: 'POST',
          body: JSON.stringify({ user_id: targetUserId, ...payload }),
        });
        if (res?.success) {
          if (targetUserId === user?.id && res.config) {
            handleServerConfigUpdate(res.config);
          }
          return true;
        }
      } catch {
        // ignore
      }
      return false;
    },
    [user?.id, handleServerConfigUpdate]
  );

  const emitSocketPingRequest = useCallback((targetUserId: number, requestId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('location:request-ping', { targetUserId, requestId });
    }
  }, []);

  return (
    <LocationTrackingContext.Provider
      value={{
        servicesEnabled,
        fgPermission,
        fgCanAskAgain,
        bgPermission,
        bgCanAskAgain,
        isExpoGo,
        isGateBlocked,
        isChecking,
        config,
        lastPoint,
        lastSyncAt,
        offlineQueueCount,
        capturing,
        refreshStatus,
        enableGps,
        requestForeground,
        requestBackground,
        openOsSettings,
        captureNow,
        updateServerConfig,
        updateUserSchedule,
        emitSocketPingRequest,
      }}
    >
      {children}
    </LocationTrackingContext.Provider>
  );
};
