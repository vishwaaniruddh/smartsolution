import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { getStorageItem, setStorageItem } from '../utils/storage';

const PROD_API_URL = 'https://workforce.sarsspl.com/api';
const PROD_SOCKET_URL = 'https://workforce.sarsspl.com';
const DEV_API_TARGET_KEY = 'dhurandhar_dev_api_target';
let cachedDevTarget: 'auto' | 'prod' | null = null;

export type DevApiTarget = 'auto' | 'prod';

export async function getDevApiTarget(): Promise<DevApiTarget> {
  if (!__DEV__) return 'prod';
  if (cachedDevTarget) return cachedDevTarget;
  try {
    const saved = await getStorageItem(DEV_API_TARGET_KEY);
    cachedDevTarget = saved === 'prod' ? 'prod' : 'auto';
  } catch {
    cachedDevTarget = 'auto';
  }
  return cachedDevTarget;
}

export async function setDevApiTarget(target: DevApiTarget): Promise<void> {
  cachedDevTarget = target;
  await setStorageItem(DEV_API_TARGET_KEY, target).catch(() => {});
}

function isAndroidEmulator(): boolean {
  if (Platform.OS !== 'android') return false;
  const c = (Platform.constants || {}) as Record<string, unknown>;
  const fp = String(c.Fingerprint || '').toLowerCase();
  const model = String(c.Model || '').toLowerCase();
  const brand = String(c.Brand || '').toLowerCase();
  return (
    fp.includes('generic') ||
    fp.includes('emulator') ||
    model.includes('sdk_gphone') ||
    model.includes('emulator') ||
    brand === 'generic'
  );
}

function getDevHostIp(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost;

  if (typeof hostUri === 'string' && hostUri.length > 0) {
    return hostUri.split(':')[0];
  }
  return null;
}

export function getDefaultApiBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/$/, '');
  }

  if (__DEV__ && cachedDevTarget === 'prod') {
    return PROD_API_URL;
  }

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      return 'http://localhost/lead/api';
    }
    return PROD_API_URL;
  }

  if (__DEV__) {
    const hostIp = getDevHostIp();
    if (hostIp && hostIp !== 'localhost' && hostIp !== '127.0.0.1') {
      return `http://${hostIp}/lead/api`;
    }
    if (Platform.OS === 'android') {
      return isAndroidEmulator() ? 'http://10.0.2.2/lead/api' : 'http://localhost/lead/api';
    }
    return 'http://localhost/lead/api';
  }

  return PROD_API_URL;
}

export function getDefaultSocketUrl(): string {
  if (process.env.EXPO_PUBLIC_SOCKET_URL) {
    return process.env.EXPO_PUBLIC_SOCKET_URL.replace(/\/$/, '');
  }
  if (__DEV__ && cachedDevTarget === 'prod') {
    return PROD_SOCKET_URL;
  }
  if (__DEV__) {
    const hostIp = getDevHostIp();
    if (hostIp && hostIp !== 'localhost' && hostIp !== '127.0.0.1') {
      return `http://${hostIp}:3001`;
    }
    if (Platform.OS === 'android') {
      return isAndroidEmulator() ? 'http://10.0.2.2:3001' : 'http://localhost:3001';
    }
    return 'http://localhost:3001';
  }
  return PROD_SOCKET_URL;
}

export async function getApiBaseUrl(): Promise<string> {
  if (__DEV__ && !process.env.EXPO_PUBLIC_API_URL) {
    await getDevApiTarget();
  }
  return getDefaultApiBaseUrl();
}

type AuthRevokedHandler = (code: string, message: string) => void;
let authRevokedHandler: AuthRevokedHandler | null = null;

export function setAuthRevokedHandler(handler: AuthRevokedHandler | null): void {
  authRevokedHandler = handler;
}

export async function getAuthHeaders(customHeaders: Record<string, string> = {}): Promise<Record<string, string>> {
  const [devMod, token, tenantId, sessionId] = await Promise.all([
    import('../utils/deviceInfo').catch(() => null),
    getStorageItem('crm_token'),
    getStorageItem('crm_tenant_id'),
    getStorageItem('crm_session_id'),
  ]);

  const dev = devMod ? await devMod.getDeviceIdentity().catch(() => null) : null;

  const headers: Record<string, string> = {
    'X-Tenant-ID': tenantId || '1',
    ...(dev ? {
      'X-Client-Type': dev.clientType,
      ...(dev.deviceId ? { 'X-Device-ID': dev.deviceId } : {}),
      ...(dev.deviceName ? { 'X-Device-Name': dev.deviceName } : {}),
      ...(dev.deviceBrand ? { 'X-Device-Brand': dev.deviceBrand } : {}),
      ...(dev.deviceModel ? { 'X-Device-Model': dev.deviceModel } : {}),
      ...(dev.osName ? { 'X-Device-OS': dev.osName } : {}),
      ...(dev.osVersion ? { 'X-OS-Version': dev.osVersion } : {}),
      ...(dev.appVersion ? { 'X-App-Version': dev.appVersion } : {}),
    } : {}),
    ...customHeaders,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (sessionId) {
    headers['X-Session-ID'] = sessionId;
  }
  return headers;
}

export async function apiFetch<T = any>(
  endpoint: string,
  options: RequestInit & { skipJsonContentType?: boolean; timeoutMs?: number } = {}
): Promise<T> {
  const baseUrl = await getApiBaseUrl();
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = endpoint.startsWith('http') ? endpoint : `${baseUrl}${normalizedEndpoint}`;

  const { skipJsonContentType, timeoutMs = 15000, signal: externalSignal, ...fetchOptions } = options;

  const isFormData = typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData;
  const baseHeaders: Record<string, string> = {};
  if (!isFormData && !skipJsonContentType) {
    baseHeaders['Content-Type'] = 'application/json';
  }

  const headers = await getAuthHeaders({
    ...baseHeaders,
    ...(fetchOptions.headers as Record<string, string> | undefined),
  });

  const controller = new AbortController();
  let timedOut = false;
  const timer = timeoutMs > 0 ? setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs) : null;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    });
  } catch (err: any) {
    if (timedOut) {
      throw new Error(`Request timed out (${Math.round(timeoutMs / 1000)}s) connecting to ${baseUrl}. Ensure PC & phone share Wi-Fi and XAMPP is running.`);
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
  }

  const text = await response.text();
  try {
    const parsed = JSON.parse(text) as T;
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      ('error_code' in parsed || 'code' in parsed)
    ) {
      const rec = parsed as Record<string, unknown>;
      const code = String(rec.error_code || rec.code || '');
      if (code === 'SESSION_REVOKED' || code === 'DEVICE_LOCKED' || code === 'DEVICE_BLOCKED') {
        authRevokedHandler?.(code, String(rec.error || ''));
      }
    }
    return parsed;
  } catch {
    throw new Error(text || `HTTP ${response.status}`);
  }
}
