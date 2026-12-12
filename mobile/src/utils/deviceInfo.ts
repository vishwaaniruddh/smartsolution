import { Platform } from 'react-native';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

export interface MobileDeviceIdentity {
  deviceId: string;
  shortDeviceId: string;
  deviceName: string;
  deviceBrand: string;
  deviceModel: string;
  osName: string;
  osVersion: string;
  appVersion: string;
  clientType: 'mobile' | 'web';
}

const FALLBACK_DEVICE_KEY = 'dhurandhar_hw_device_id';
let cachedIdentity: MobileDeviceIdentity | null = null;
let inflightIdentity: Promise<MobileDeviceIdentity> | null = null;

function toTitleBrand(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (s.toUpperCase() === 'OPPO') return 'Oppo';
  if (s.toUpperCase() === 'HTC' || s.toUpperCase() === 'LG') return s.toUpperCase();
  if (s.toLowerCase() === 'oneplus') return 'OnePlus';
  if (s.toLowerCase() === 'realme') return 'Realme';
  if (s.toLowerCase() === 'vivo') return 'Vivo';
  if (s.toLowerCase() === 'xiaomi' || s.toLowerCase() === 'redmi' || s.toLowerCase() === 'poco') {
    return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  }
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function generateFallbackDeviceId(): string {
  const rand = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 8);
  return `${Platform.OS}_${Date.now().toString(36)}_${rand}`;
}

async function readOrCreateFallbackId(): Promise<string> {
  try {
    const existing = await SecureStore.getItemAsync(FALLBACK_DEVICE_KEY);
    if (existing && existing.trim()) return existing.trim();
    const generated = generateFallbackDeviceId();
    await SecureStore.setItemAsync(FALLBACK_DEVICE_KEY, generated);
    return generated;
  } catch {
    return generateFallbackDeviceId();
  }
}

export function formatShortDeviceId(deviceId: string): string {
  const clean = (deviceId || '').replace(/[^a-zA-Z0-9]/g, '');
  if (!clean) return '';
  return clean.length <= 6 ? clean : clean.slice(-4);
}

export async function getDeviceIdentity(): Promise<MobileDeviceIdentity> {
  if (cachedIdentity) return cachedIdentity;
  if (inflightIdentity) return inflightIdentity;

  inflightIdentity = (async () => {
    const appVersion = String(
      Application.nativeApplicationVersion || Constants.expoConfig?.version || '1.0.0'
    ).slice(0, 32);

    if (Platform.OS === 'web') {
      const webId: MobileDeviceIdentity = {
        deviceId: '',
        shortDeviceId: '',
        deviceName: 'Web Browser',
        deviceBrand: 'Web',
        deviceModel: 'Browser',
        osName: 'web',
        osVersion: '',
        appVersion,
        clientType: 'web',
      };
      cachedIdentity = webId;
      return webId;
    }

    const constantsObj = (Platform.constants || {}) as Record<string, unknown>;
    const rawBrand = String(constantsObj.Brand || constantsObj.Manufacturer || (Platform.OS === 'ios' ? 'Apple' : '')).trim();
    const brand = toTitleBrand(rawBrand);
    const model = String(constantsObj.Model || Constants.deviceName || (Platform.OS === 'ios' ? 'iPhone' : 'Android Device')).trim();
    const osVersion = String(constantsObj.Release || Platform.Version || '').trim();

    let deviceName = model;
    if (brand && model && !model.toLowerCase().startsWith(brand.toLowerCase())) {
      deviceName = `${brand} ${model}`.trim();
    } else if (!deviceName) {
      deviceName = brand || (Platform.OS === 'ios' ? 'Apple iPhone' : 'Android Device');
    }

    let deviceId = '';
    if (Platform.OS === 'android') {
      try {
        const androidId = Application.getAndroidId();
        if (androidId && String(androidId).trim()) {
          deviceId = `and_${String(androidId).trim()}`;
        }
      } catch {
        // Fallback below
      }
    } else if (Platform.OS === 'ios') {
      try {
        const idfv = await Application.getIosIdForVendorAsync();
        if (idfv && idfv.trim()) {
          deviceId = `ios_${idfv.trim()}`;
        }
      } catch {
        // Fallback below
      }
    }

    if (!deviceId) {
      deviceId = await readOrCreateFallbackId();
    }

    // Store resilient backup in SecureStore so ID survives minor edge cases
    try {
      const saved = await SecureStore.getItemAsync(FALLBACK_DEVICE_KEY);
      if (!saved) {
        await SecureStore.setItemAsync(FALLBACK_DEVICE_KEY, deviceId);
      }
    } catch {
      // Non-fatal
    }

    const identity: MobileDeviceIdentity = {
      deviceId: deviceId.slice(0, 128),
      shortDeviceId: formatShortDeviceId(deviceId),
      deviceName: deviceName.slice(0, 160),
      deviceBrand: brand.slice(0, 80),
      deviceModel: model.slice(0, 120),
      osName: Platform.OS,
      osVersion: osVersion.slice(0, 32),
      appVersion,
      clientType: 'mobile',
    };

    cachedIdentity = identity;
    return identity;
  })();

  try {
    return await inflightIdentity;
  } finally {
    inflightIdentity = null;
  }
}
