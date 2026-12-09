import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { getStorageItem } from '../utils/storage';

const PROD_API_URL = 'https://workforce.sarsspl.com/api';
const PROD_SOCKET_URL = 'https://workforce.sarsspl.com';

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
      return 'http://10.0.2.2/lead/api';
    }
    return 'http://localhost/lead/api';
  }

  return PROD_API_URL;
}

export function getDefaultSocketUrl(): string {
  if (process.env.EXPO_PUBLIC_SOCKET_URL) {
    return process.env.EXPO_PUBLIC_SOCKET_URL.replace(/\/$/, '');
  }
  if (__DEV__) {
    const hostIp = getDevHostIp();
    if (hostIp && hostIp !== 'localhost' && hostIp !== '127.0.0.1') {
      return `http://${hostIp}:3001`;
    }
    if (Platform.OS === 'android') {
      return 'http://10.0.2.2:3001';
    }
    return 'http://localhost:3001';
  }
  return PROD_SOCKET_URL;
}

export async function getApiBaseUrl(): Promise<string> {
  return getDefaultApiBaseUrl();
}

export async function getAuthHeaders(customHeaders: Record<string, string> = {}): Promise<Record<string, string>> {
  const [token, tenantId, sessionId] = await Promise.all([
    getStorageItem('crm_token'),
    getStorageItem('crm_tenant_id'),
    getStorageItem('crm_session_id'),
  ]);

  const headers: Record<string, string> = {
    'X-Tenant-ID': tenantId || '1',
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
    return JSON.parse(text) as T;
  } catch {
    throw new Error(text || `HTTP ${response.status}`);
  }
}
