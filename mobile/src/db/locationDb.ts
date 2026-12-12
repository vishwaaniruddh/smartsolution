import { Platform } from 'react-native';
import * as SQLite from 'expo-sqlite';
import { getStorageItem, removeStorageItem } from '../utils/storage';

const LEGACY_QUEUE_KEY = 'crm_location_offline_queue';
const MAX_QUEUED_POINTS = 10000;
const MAX_QUEUED_EVENTS = 1000;

export interface QueuedPointInput {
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
  permission_mode: 'always' | 'while_using' | 'denied';
  captured_at: string;
  ts_ms: number;
}

export interface StoredLocationPointRow extends QueuedPointInput {
  id: number;
  user_id: number;
  attempts: number;
  created_at: number;
}

export type TelemetryEventType =
  | 'gps_off'
  | 'gps_on'
  | 'permission_denied'
  | 'permission_while_using'
  | 'permission_always';

export interface StatusEventInput {
  event_type: TelemetryEventType;
  permission_mode: 'always' | 'while_using' | 'denied';
  services_enabled: boolean;
  details?: string | null;
  occurred_at: string;
  ts_ms: number;
}

export interface StoredStatusEventRow {
  id: number;
  user_id: number;
  event_type: string;
  permission_mode: string;
  services_enabled: number;
  details: string | null;
  occurred_at: string;
  ts_ms: number;
}

let dbPromise: Promise<SQLite.SQLiteDatabase | null> | null = null;
let legacyMigrated = false;

async function initDb(): Promise<SQLite.SQLiteDatabase | null> {
  if (Platform.OS === 'web') return null;
  try {
    const db = await SQLite.openDatabaseAsync('dhurandhar_tracking.db');
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS location_points_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        accuracy REAL,
        altitude REAL,
        speed REAL,
        heading REAL,
        address TEXT,
        source TEXT NOT NULL,
        request_id TEXT,
        app_state TEXT,
        device_os TEXT,
        permission_mode TEXT NOT NULL,
        captured_at TEXT NOT NULL,
        ts_ms INTEGER NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_lpq_user_ts ON location_points_queue (user_id, ts_ms, id);

      CREATE TABLE IF NOT EXISTS location_status_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        event_type TEXT NOT NULL,
        permission_mode TEXT NOT NULL,
        services_enabled INTEGER NOT NULL,
        details TEXT,
        occurred_at TEXT NOT NULL,
        ts_ms INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_lse_user_ts ON location_status_events (user_id, ts_ms, id);

      CREATE TABLE IF NOT EXISTS tracking_kv_meta (
        k TEXT PRIMARY KEY,
        v TEXT NOT NULL
      );
    `);
    return db;
  } catch {
    return null;
  }
}

export async function getTrackingDb(): Promise<SQLite.SQLiteDatabase | null> {
  if (!dbPromise) {
    dbPromise = initDb();
  }
  const db = await dbPromise;
  if (!db) {
    dbPromise = null;
    return null;
  }
  return db;
}

export async function setTrackingMeta(key: string, value: string): Promise<void> {
  const db = await getTrackingDb();
  if (!db) return;
  try {
    await db.runAsync(
      'INSERT INTO tracking_kv_meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v',
      [key, value]
    );
  } catch {
    // ignore metadata failure
  }
}

export async function getTrackingMeta(key: string): Promise<string | null> {
  const db = await getTrackingDb();
  if (!db) return null;
  try {
    const row = await db.getFirstAsync<{ v: string }>('SELECT v FROM tracking_kv_meta WHERE k = ? LIMIT 1', [key]);
    return row?.v ?? null;
  } catch {
    return null;
  }
}

export async function migrateLegacyOfflineQueue(userId: number): Promise<void> {
  if (legacyMigrated || Platform.OS === 'web' || userId <= 0) return;
  legacyMigrated = true;
  try {
    const raw = await getStorageItem(LEGACY_QUEUE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const normalized: QueuedPointInput[] = [];
      for (const item of parsed) {
        if (!item || typeof item.latitude !== 'number' || typeof item.longitude !== 'number') continue;
        const parsedMs = item.captured_at ? Date.parse(String(item.captured_at).replace(' ', 'T')) : NaN;
        const tsMs = Number.isFinite(parsedMs) ? parsedMs : Date.now();
        normalized.push({
          latitude: item.latitude,
          longitude: item.longitude,
          accuracy: item.accuracy ?? null,
          altitude: item.altitude ?? null,
          speed: item.speed ?? null,
          heading: item.heading ?? null,
          address: item.address ?? null,
          source: 'offline_sync',
          request_id: item.request_id ?? null,
          app_state: item.app_state ?? 'background',
          device_os: item.device_os ?? Platform.OS,
          permission_mode: item.permission_mode === 'always' || item.permission_mode === 'while_using' || item.permission_mode === 'denied'
            ? item.permission_mode
            : 'while_using',
          captured_at: Number.isFinite(parsedMs) ? String(item.captured_at) : new Date(tsMs).toISOString(),
          ts_ms: tsMs,
        });
      }
      if (normalized.length > 0) {
        await enqueueLocationPoints(userId, normalized);
      }
    }
    await removeStorageItem(LEGACY_QUEUE_KEY);
  } catch {
    // ignore malformed legacy data
  }
}

export async function enqueueLocationPoints(userId: number, points: QueuedPointInput[]): Promise<number> {
  const db = await getTrackingDb();
  if (!db || userId <= 0 || points.length === 0) return 0;

  const now = Date.now();
  await db.withTransactionAsync(async () => {
    for (const p of points) {
      await db.runAsync(
        `INSERT INTO location_points_queue (
          user_id, latitude, longitude, accuracy, altitude, speed, heading,
          address, source, request_id, app_state, device_os, permission_mode,
          captured_at, ts_ms, attempts, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          userId,
          p.latitude,
          p.longitude,
          p.accuracy ?? null,
          p.altitude ?? null,
          p.speed ?? null,
          p.heading ?? null,
          p.address ?? null,
          p.source,
          p.request_id ?? null,
          p.app_state ?? null,
          p.device_os ?? Platform.OS,
          p.permission_mode,
          p.captured_at,
          p.ts_ms,
          now,
        ]
      );
    }

    // Cap offline table cleanly without dropping newest travel fixes
    await db.runAsync(
      `DELETE FROM location_points_queue
       WHERE user_id = ? AND id NOT IN (
         SELECT id FROM location_points_queue WHERE user_id = ? ORDER BY ts_ms DESC, id DESC LIMIT ?
       )`,
      [userId, userId, MAX_QUEUED_POINTS]
    );
  });

  return getPendingPointCount(userId);
}

export async function enqueueStatusEvent(userId: number, event: StatusEventInput): Promise<void> {
  const db = await getTrackingDb();
  if (!db || userId <= 0) return;

  try {
    // Avoid spamming duplicate consecutive transition events
    const last = await db.getFirstAsync<{ event_type: string; ts_ms: number }>(
      'SELECT event_type, ts_ms FROM location_status_events WHERE user_id = ? ORDER BY id DESC LIMIT 1',
      [userId]
    );
    if (last && last.event_type === event.event_type && Math.abs(event.ts_ms - last.ts_ms) < 60000) {
      return;
    }

    await db.runAsync(
      `INSERT INTO location_status_events (
        user_id, event_type, permission_mode, services_enabled, details, occurred_at, ts_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        event.event_type,
        event.permission_mode,
        event.services_enabled ? 1 : 0,
        event.details ?? null,
        event.occurred_at,
        event.ts_ms,
      ]
    );

    await db.runAsync(
      `DELETE FROM location_status_events
       WHERE user_id = ? AND id NOT IN (
         SELECT id FROM location_status_events WHERE user_id = ? ORDER BY id DESC LIMIT ?
       )`,
      [userId, userId, MAX_QUEUED_EVENTS]
    );
  } catch {
    // ignore sqlite write failure
  }
}

export async function getPendingPointCount(userId: number): Promise<number> {
  const db = await getTrackingDb();
  if (!db || userId <= 0) return 0;
  try {
    const row = await db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM location_points_queue WHERE user_id = ?',
      [userId]
    );
    return Number(row?.cnt || 0);
  } catch {
    return 0;
  }
}

export async function getPendingPointBatch(userId: number, limit = 100): Promise<StoredLocationPointRow[]> {
  const db = await getTrackingDb();
  if (!db || userId <= 0) return [];
  try {
    return await db.getAllAsync<StoredLocationPointRow>(
      'SELECT * FROM location_points_queue WHERE user_id = ? ORDER BY ts_ms ASC, id ASC LIMIT ?',
      [userId, limit]
    );
  } catch {
    return [];
  }
}

export async function getPendingEventBatch(userId: number, limit = 50): Promise<StoredStatusEventRow[]> {
  const db = await getTrackingDb();
  if (!db || userId <= 0) return [];
  try {
    return await db.getAllAsync<StoredStatusEventRow>(
      'SELECT * FROM location_status_events WHERE user_id = ? ORDER BY ts_ms ASC, id ASC LIMIT ?',
      [userId, limit]
    );
  } catch {
    return [];
  }
}

export async function deleteSyncedPoints(ids: number[]): Promise<void> {
  const db = await getTrackingDb();
  if (!db || ids.length === 0) return;
  const placeholders = ids.map(() => '?').join(',');
  await db.runAsync(`DELETE FROM location_points_queue WHERE id IN (${placeholders})`, ids);
}

export async function deleteSyncedEvents(ids: number[]): Promise<void> {
  const db = await getTrackingDb();
  if (!db || ids.length === 0) return;
  const placeholders = ids.map(() => '?').join(',');
  await db.runAsync(`DELETE FROM location_status_events WHERE id IN (${placeholders})`, ids);
}

export async function incrementPointAttempts(ids: number[]): Promise<void> {
  const db = await getTrackingDb();
  if (!db || ids.length === 0) return;
  const placeholders = ids.map(() => '?').join(',');
  await db.runAsync(
    `UPDATE location_points_queue SET attempts = attempts + 1 WHERE id IN (${placeholders})`,
    ids
  );
}
