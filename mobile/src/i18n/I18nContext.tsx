import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { I18nManager } from 'react-native';
import languagesMeta from './languages.json';
import enLocale from './locales/en.json';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api/client';
import { getStorageItem, setStorageItem } from '../utils/storage';

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  shortCode: string;
  dir: 'ltr' | 'rtl' | string;
  bcp47: string;
}

const STORAGE_KEY = 'crm_language';
const LANGUAGES: LanguageOption[] = languagesMeta as LanguageOption[];
const VALID_CODES = new Set(LANGUAGES.map((l) => l.code));

function requireLocaleBundle(code: string): Record<string, string> {
  switch (code) {
    case 'hi':
      return require('./locales/hi.json');
    case 'mr':
      return require('./locales/mr.json');
    case 'gu':
      return require('./locales/gu.json');
    case 'ar':
      return require('./locales/ar.json');
    case 'pa':
      return require('./locales/pa.json');
    case 'ta':
      return require('./locales/ta.json');
    case 'te':
      return require('./locales/te.json');
    case 'kn':
      return require('./locales/kn.json');
    case 'ml':
      return require('./locales/ml.json');
    case 'mwr':
      return require('./locales/mwr.json');
    case 'bn':
      return require('./locales/bn.json');
    case 'en':
    default:
      return enLocale as Record<string, string>;
  }
}

const loadedDicts: Record<string, Record<string, string>> = {
  en: (enLocale || {}) as Record<string, string>,
};

function decodeHtmlEntities(str: string): string {
  if (!str.includes('&')) return str;
  return str
    .replace(/&amp;/g, '&')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&times;/g, '×');
}

function normalizeKey(str: unknown): string {
  return decodeHtmlEntities(String(str ?? '')).replace(/\s+/g, ' ').trim();
}

function buildLowerMap(dict: Record<string, string>): Map<string, string> {
  const map = new Map<string, string>();
  if (!dict) return map;
  for (const [k, v] of Object.entries(dict)) {
    if (typeof v === 'string' && v.trim()) {
      const lower = k.toLowerCase();
      if (!map.has(lower)) map.set(lower, v);
    }
  }
  return map;
}

function applyVars(str: string, vars?: Record<string, unknown>): string {
  if (!vars) return str;
  return str.replace(/\{\{?(\w+)\}?\}/g, (full, name) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name] ?? '') : full
  );
}

export function normalizeLangCode(code?: string | null): string {
  const clean = String(code || '').trim().toLowerCase();
  return VALID_CODES.has(clean) ? clean : 'en';
}

export function translateWithDict(
  dict: Record<string, string> | undefined,
  lowerMap: Map<string, string> | undefined,
  language: string,
  rawInput: unknown,
  vars?: Record<string, unknown>
): string {
  if (rawInput === null || rawInput === undefined) return '';
  const rawStr = String(rawInput);
  if (!rawStr.trim()) return rawStr;

  const isRTL = language === 'ar';
  const normalized = normalizeKey(rawStr);

  if (language === 'en' || !dict) {
    return applyVars(normalized, vars);
  }

  let translated: string | undefined = dict[normalized];
  if (!translated) {
    const match = normalized.match(/^(.*?)(\s*(?:\.\.\.|[:*•→←.!?]+))$/);
    if (match && match[1]) {
      const core = match[1].trim();
      let suffix = match[2];
      if (isRTL) suffix = suffix.replace(/→/g, '←');
      const coreHit = dict[core] || (lowerMap && lowerMap.get(core.toLowerCase()));
      if (coreHit) translated = `${coreHit}${suffix}`;
    }
  }

  if (!translated && lowerMap) {
    translated = lowerMap.get(normalized.toLowerCase());
  }

  return applyVars(translated || normalized, vars);
}

let activeStaticState: {
  language: string;
  bcp47: string;
  dict: Record<string, string>;
  lowerMap: Map<string, string>;
} = {
  language: 'en',
  bcp47: 'en-IN',
  dict: loadedDicts.en,
  lowerMap: buildLowerMap(loadedDicts.en),
};

export function translateStatic(rawInput: unknown, vars?: Record<string, unknown>): string {
  return translateWithDict(
    activeStaticState.dict,
    activeStaticState.lowerMap,
    activeStaticState.language,
    rawInput,
    vars
  );
}

export function getActiveLanguageCode(): string {
  return activeStaticState.language;
}

export function getActiveLocaleBcp47(): string {
  return activeStaticState.bcp47;
}

interface I18nContextValue {
  language: string;
  languageInfo: LanguageOption;
  languages: LanguageOption[];
  dir: 'ltr' | 'rtl';
  isRTL: boolean;
  setLanguage: (code: string) => Promise<void>;
  t: (rawInput: unknown, vars?: Record<string, unknown>) => string;
  formatDate: (val: unknown, opts?: Intl.DateTimeFormatOptions) => string;
  formatNumber: (val: unknown, opts?: Intl.NumberFormatOptions) => string;
}

const I18nContext = createContext<I18nContextValue>({
  language: 'en',
  languageInfo: LANGUAGES[0],
  languages: LANGUAGES,
  dir: 'ltr',
  isRTL: false,
  setLanguage: async () => {},
  t: (raw, vars) => translateStatic(raw, vars),
  formatDate: (val) => String(val ?? ''),
  formatNumber: (val) => String(val ?? ''),
});

export const useI18n = () => useContext(I18nContext);
export const useTranslation = useI18n;

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [language, setLanguageState] = useState<string>('en');
  const [lastSyncedUserId, setLastSyncedUserId] = useState<number | null>(null);

  const languageInfo = useMemo(
    () => LANGUAGES.find((l) => l.code === language) || LANGUAGES[0],
    [language]
  );

  const ensureLoaded = useCallback((code: string) => {
    const clean = normalizeLangCode(code);
    if (!loadedDicts[clean]) {
      loadedDicts[clean] = requireLocaleBundle(clean) || {};
    }
    return loadedDicts[clean];
  }, []);

  // Load saved local preference on startup
  useEffect(() => {
    let active = true;
    getStorageItem(STORAGE_KEY).then((saved) => {
      if (!active || !saved) return;
      const clean = normalizeLangCode(saved);
      ensureLoaded(clean);
      setLanguageState(clean);
    });
    return () => {
      active = false;
    };
  }, [ensureLoaded]);

  // Synchronize static cache & React Native RTL config
  useEffect(() => {
    const dict = ensureLoaded(language);
    const lowerMap = buildLowerMap(dict);
    activeStaticState = {
      language,
      bcp47: languageInfo.bcp47,
      dict,
      lowerMap,
    };
    const nextRTL = languageInfo.dir === 'rtl';
    try {
      I18nManager.allowRTL(true);
      if (I18nManager.isRTL !== nextRTL) {
        I18nManager.forceRTL(nextRTL);
      }
    } catch {
      // ignore on platforms without native I18nManager restart
    }
  }, [language, languageInfo, ensureLoaded]);

  const persistServerLanguage = useCallback(async (code: string) => {
    const token = await getStorageItem('crm_token');
    if (!token) return;
    try {
      await apiFetch('/user-language', {
        method: 'POST',
        body: JSON.stringify({ language: code }),
      });
    } catch {
      // Offline / network error ignored; storage remains intact
    }
  }, []);

  // Sync with user.preferred_language once logged in
  useEffect(() => {
    if (!user?.id) {
      setLastSyncedUserId(null);
      return;
    }
    if (lastSyncedUserId === user.id) return;
    setLastSyncedUserId(user.id);

    (async () => {
      const savedLocal = await getStorageItem(STORAGE_KEY);
      const localLang = savedLocal ? normalizeLangCode(savedLocal) : null;
      const serverLang = user.preferred_language ? normalizeLangCode(user.preferred_language) : null;

      if (localLang && localLang !== 'en' && (!serverLang || serverLang === 'en')) {
        await persistServerLanguage(localLang);
      } else if (serverLang && serverLang !== language) {
        ensureLoaded(serverLang);
        await setStorageItem(STORAGE_KEY, serverLang);
        setLanguageState(serverLang);
      }
    })();
  }, [user, lastSyncedUserId, language, ensureLoaded, persistServerLanguage]);

  const setLanguage = useCallback(
    async (nextCode: string) => {
      const clean = normalizeLangCode(nextCode);
      ensureLoaded(clean);
      await setStorageItem(STORAGE_KEY, clean);
      setLanguageState(clean);
      await persistServerLanguage(clean);
    },
    [ensureLoaded, persistServerLanguage]
  );

  const lowerMap = useMemo(() => {
    const dict = ensureLoaded(language);
    return buildLowerMap(dict);
  }, [language, ensureLoaded]);

  const t = useCallback(
    (rawInput: unknown, vars?: Record<string, unknown>) =>
      translateWithDict(loadedDicts[language], lowerMap, language, rawInput, vars),
    [language, lowerMap]
  );

  const formatDate = useCallback(
    (val: unknown, opts?: Intl.DateTimeFormatOptions) => {
      if (!val) return '—';
      const d = val instanceof Date ? val : new Date(String(val));
      if (Number.isNaN(d.getTime())) return String(val);
      try {
        return d.toLocaleDateString(languageInfo.bcp47, opts || { dateStyle: 'medium' });
      } catch {
        return d.toLocaleDateString();
      }
    },
    [languageInfo]
  );

  const formatNumber = useCallback(
    (val: unknown, opts?: Intl.NumberFormatOptions) => {
      const n = Number(val);
      if (Number.isNaN(n)) return String(val ?? '');
      try {
        return n.toLocaleString(languageInfo.bcp47, opts);
      } catch {
        return n.toLocaleString();
      }
    },
    [languageInfo]
  );

  const dir: 'ltr' | 'rtl' = languageInfo.dir === 'rtl' ? 'rtl' : 'ltr';

  const value = useMemo(
    () => ({
      language,
      languageInfo,
      languages: LANGUAGES,
      dir,
      isRTL: dir === 'rtl',
      setLanguage,
      t,
      formatDate,
      formatNumber,
    }),
    [language, languageInfo, dir, setLanguage, t, formatDate, formatNumber]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};
