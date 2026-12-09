import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import languagesMeta from './languages.json';
import enLocale from './locales/en.json';
import { useAuth } from '../context/AuthContext';
import { apiBaseUrl } from '../utils/env.js';

const STORAGE_KEY = 'crm_language';
const localeLoaders = import.meta.glob(['./locales/*.json', '!./locales/en.json']);
const loadedDicts = { en: enLocale || {} };

function decodeHtmlEntities(str) {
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

function normalizeKey(str) {
  return decodeHtmlEntities(String(str ?? '')).replace(/\s+/g, ' ').trim();
}

function buildLowerMap(dict) {
  const map = new Map();
  if (!dict) return map;
  for (const [k, v] of Object.entries(dict)) {
    if (typeof v === 'string' && v.trim()) {
      const lower = k.toLowerCase();
      if (!map.has(lower)) map.set(lower, v);
    }
  }
  return map;
}

function applyVars(str, vars) {
  if (!vars) return str;
  return str.replace(/\{\{?(\w+)\}?\}/g, (full, name) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name] ?? '') : full
  );
}

export function translateWithDict(dict, lowerMap, language, rawInput, vars) {
  if (rawInput === null || rawInput === undefined) return '';
  const rawStr = String(rawInput);
  if (!rawStr.trim()) return rawStr;

  const isRTL = language === 'ar';
  const normalized = normalizeKey(rawStr);

  if (language === 'en' || !dict) {
    return applyVars(normalized, vars);
  }

  let translated = dict[normalized];
  if (!translated) {
    const match = normalized.match(/^(.*?)(\s*(?:\.\.\.|[:*•→←.!?]+))$/);
    if (match && match[1]) {
      const core = match[1].trim();
      let suffix = match[2];
      if (isRTL) {
        suffix = suffix.replace(/→/g, '←');
      }
      const coreHit = dict[core] || (lowerMap && lowerMap.get(core.toLowerCase()));
      if (coreHit) {
        translated = `${coreHit}${suffix}`;
      }
    }
  }

  if (!translated && lowerMap) {
    translated = lowerMap.get(normalized.toLowerCase());
  }

  return applyVars(translated || normalized, vars);
}

let activeStaticState = {
  language: 'en',
  bcp47: 'en-IN',
  dict: loadedDicts.en,
  lowerMap: buildLowerMap(loadedDicts.en),
};

export function translateStatic(rawInput, vars) {
  return translateWithDict(
    activeStaticState.dict,
    activeStaticState.lowerMap,
    activeStaticState.language,
    rawInput,
    vars
  );
}

export function getActiveLanguageCode() {
  return activeStaticState.language;
}

export function getActiveLocaleBcp47() {
  return activeStaticState.bcp47;
}

const VALID_CODES = new Set(languagesMeta.map((l) => l.code));

export function normalizeLangCode(code) {
  const clean = String(code || '').trim().toLowerCase();
  return VALID_CODES.has(clean) ? clean : 'en';
}

const I18nContext = createContext({
  language: 'en',
  languageInfo: languagesMeta[0],
  languages: languagesMeta,
  dir: 'ltr',
  isRTL: false,
  ready: true,
  setLanguage: async () => {},
  t: (text, vars) => translateStatic(text, vars),
  formatDate: (val, opts) => String(val ?? ''),
  formatNumber: (val) => String(val ?? ''),
});

export const useI18n = () => useContext(I18nContext);
export const useTranslation = useI18n;

export const I18nProvider = ({ children }) => {
  const { user } = useAuth();
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? normalizeLangCode(saved) : 'en';
    } catch {
      return 'en';
    }
  });
  const [dictVersion, setDictVersion] = useState(0);
  const [lastSyncedUserId, setLastSyncedUserId] = useState(null);

  const languageInfo = useMemo(
    () => languagesMeta.find((l) => l.code === language) || languagesMeta[0],
    [language]
  );

  const loadLocale = useCallback(async (code) => {
    const clean = normalizeLangCode(code);
    if (loadedDicts[clean]) return loadedDicts[clean];
    const loader = localeLoaders[`./locales/${clean}.json`];
    if (loader) {
      try {
        const mod = await loader();
        loadedDicts[clean] = mod.default || mod || {};
        setDictVersion((v) => v + 1);
        return loadedDicts[clean];
      } catch {
        return {};
      }
    }
    return {};
  }, []);

  // Load initial saved locale bundle on mount
  useEffect(() => {
    loadLocale(language);
  }, [language, loadLocale]);

  // Apply HTML lang + dir attributes + update module-level static state
  useEffect(() => {
    const dict = loadedDicts[language] || {};
    const lowerMap = buildLowerMap(dict);
    activeStaticState = {
      language,
      bcp47: languageInfo.bcp47,
      dict,
      lowerMap,
    };
    if (typeof document !== 'undefined') {
      document.documentElement.lang = languageInfo.code;
      document.documentElement.dir = languageInfo.dir;
    }
  }, [language, languageInfo, dictVersion]);

  const persistServerLanguage = useCallback(async (code) => {
    const token = localStorage.getItem('crm_token');
    if (!token) return;
    try {
      await fetch(`${apiBaseUrl}/user-language`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ language: code }),
      });
    } catch {
      // Non-fatal offline/network failure; localStorage still persists choice
    }
  }, []);

  // Sync user.preferred_language when user signs in
  useEffect(() => {
    if (!user?.id) {
      setLastSyncedUserId(null);
      return;
    }
    if (lastSyncedUserId === user.id) return;
    setLastSyncedUserId(user.id);

    const serverLang = user.preferred_language ? normalizeLangCode(user.preferred_language) : null;
    const localLang = localStorage.getItem(STORAGE_KEY) ? normalizeLangCode(localStorage.getItem(STORAGE_KEY)) : null;

    if (localLang && localLang !== 'en' && (!serverLang || serverLang === 'en')) {
      // Respect a language explicitly picked on Login screen and sync it to user profile
      persistServerLanguage(localLang);
    } else if (serverLang && serverLang !== language) {
      loadLocale(serverLang).then(() => {
        try {
          localStorage.setItem(STORAGE_KEY, serverLang);
        } catch {}
        setLanguageState(serverLang);
      });
    }
  }, [user, lastSyncedUserId, language, loadLocale, persistServerLanguage]);

  const setLanguage = useCallback(
    async (nextCode) => {
      const clean = normalizeLangCode(nextCode);
      await loadLocale(clean);
      try {
        localStorage.setItem(STORAGE_KEY, clean);
      } catch {}
      setLanguageState(clean);
      await persistServerLanguage(clean);
    },
    [loadLocale, persistServerLanguage]
  );

  const lowerMap = useMemo(() => {
    void dictVersion;
    return buildLowerMap(loadedDicts[language] || {});
  }, [language, dictVersion]);

  const t = useCallback(
    (rawInput, vars) => {
      void dictVersion;
      return translateWithDict(loadedDicts[language], lowerMap, language, rawInput, vars);
    },
    [language, lowerMap, dictVersion]
  );

  const formatDate = useCallback(
    (val, opts) => {
      if (!val) return '—';
      const d = val instanceof Date ? val : new Date(val);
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
    (val, opts) => {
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

  const value = useMemo(
    () => ({
      language,
      languageInfo,
      languages: languagesMeta,
      dir: languageInfo.dir,
      isRTL: languageInfo.dir === 'rtl',
      ready: true,
      setLanguage,
      t,
      formatDate,
      formatNumber,
    }),
    [language, languageInfo, setLanguage, t, formatDate, formatNumber]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};
