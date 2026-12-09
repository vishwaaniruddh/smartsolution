import React, { useState, useMemo } from 'react';
import { Globe, Check, Search, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

const LanguageSwitcher = ({ variant = 'header', className = '' }) => {
  const { language, languageInfo, languages, setLanguage, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return languages;
    return languages.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [languages, query]);

  const handleSelect = async (code) => {
    await setLanguage(code);
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      {variant === 'card' ? (
        <div className={`space-y-3 ${className}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="relative flex-1 max-w-xs">
              <Search className="h-3.5 w-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('Search language...')}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/15"
              />
            </div>
            <span className="text-xs font-medium text-neutral-500">
              {languageInfo.nativeName} ({languageInfo.name})
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {filtered.map((lang) => {
              const active = lang.code === language;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'border-neutral-900 bg-neutral-900 text-white shadow-xs'
                      : 'border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-[11px] font-bold shrink-0 ${
                        active ? 'bg-white/15 text-white' : 'bg-neutral-100 text-neutral-700'
                      }`}
                    >
                      {lang.shortCode}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{lang.nativeName}</div>
                      <div className={`text-[11px] truncate ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
                        {lang.name} {lang.dir === 'rtl' ? '• RTL' : ''}
                      </div>
                    </div>
                  </div>
                  {active && <Check className="h-4 w-4 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          title={t('Change Language')}
          className={
            variant === 'auth'
              ? `inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white/95 hover:bg-neutral-50 text-neutral-700 text-xs font-semibold shadow-xs transition-all cursor-pointer ${className}`
              : `flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 hover:border-neutral-300 text-neutral-700 text-xs font-medium transition-all shadow-xs cursor-pointer ${className}`
          }
        >
          <Globe className="h-3.5 w-3.5 text-neutral-500" />
          <span className="font-semibold">{languageInfo.shortCode}</span>
          <span className="hidden md:inline text-neutral-600">{languageInfo.nativeName}</span>
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-[1050] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-neutral-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-700">
                  <Globe className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-900">{t('Select Language')}</h3>
                  <p className="text-[11px] text-neutral-500">
                    {t('Applies immediately and syncs with your profile')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 border-b border-neutral-100 bg-neutral-50/70">
              <div className="relative">
                <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('Search language...')}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-neutral-200 bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/15"
                />
              </div>
            </div>

            <div className="p-4 grid grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto">
              {filtered.map((lang) => {
                const active = lang.code === language;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => handleSelect(lang.code)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-neutral-900 bg-neutral-900 text-white shadow-sm'
                        : 'border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-[11px] font-bold shrink-0 ${
                          active ? 'bg-white/15 text-white' : 'bg-neutral-100 text-neutral-700'
                        }`}
                      >
                        {lang.shortCode}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{lang.nativeName}</div>
                        <div className={`text-[11px] truncate ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
                          {lang.name}
                          {lang.dir === 'rtl' ? ' • RTL' : ''}
                        </div>
                      </div>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
              {filtered.length === 0 && (
                <div className="col-span-2 py-8 text-center text-xs text-neutral-500">
                  {t('No matching language found.')}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default LanguageSwitcher;
