import React from 'react';
import {
  Briefcase,
  Users,
  Package,
  MapPin,
  ShieldCheck,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import { basePath, apiBaseUrl } from '../../utils/env.js';
import { useSettings } from '../SettingsContext';
import { useI18n } from '../../i18n/I18nContext';
import LanguageSwitcher from '../LanguageSwitcher';

/**
 * Geometric SVG flagship emblem used when no custom tenant logo image is configured,
 * matching the executive Obsidian + SAR tricolor brand mark.
 */
export function BrandMarkSvg({ className = 'h-9 w-9' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1024 1024"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="1024" height="1024" rx="224" fill="#FAF7F0" />
      <rect x="224" y="224" width="272" height="576" fill="#18181B" />
      <path d="M520 224 A288 288 0 0 1 808 512 H520 Z" fill="#DC2626" />
      <circle cx="664" cy="656" r="144" fill="#1D4ED8" />
    </svg>
  );
}

const PILLARS = [
  {
    icon: Briefcase,
    tint: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    title: 'CRM & Revenue',
    desc: 'Lead velocity, territories & deal governance',
  },
  {
    icon: Users,
    tint: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    title: 'HRMS & Payroll',
    desc: 'Attendance, leaves, shifts & compliance',
  },
  {
    icon: Package,
    tint: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    title: 'Inventory & Supply',
    desc: 'Warehouses, purchase orders & logistics',
  },
  {
    icon: MapPin,
    tint: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    title: 'Live Field GPS',
    desc: 'Scheduled intervals & verified route trails',
  },
];

/**
 * Shared split-stage layout for Web authentication routes (Login & Reset Password).
 */
export default function AuthSplitShell({ children, subtitle }) {
  const { settings } = useSettings();
  const { t } = useI18n();

  const brandName = settings?.software_name || 'Dhurandhar Setu';
  const customLogo = settings?.logo_url
    ? `${apiBaseUrl}/${settings.logo_url.replace(/^\/?api\//, '')}`
    : null;

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden bg-[#f8fafc] text-neutral-900 font-sans">
      <div className="min-h-full w-full flex flex-col lg:flex-row min-w-0">
        {/* Left Stage: Executive Dark Obsidian Brand Architecture */}
        <aside className="hidden lg:flex lg:w-[46%] xl:w-[48%] bg-[#09090b] text-white relative overflow-hidden flex-col justify-between p-12 xl:p-14 border-r border-zinc-800/80 select-none">
          {/* Subtle architectural dot & grid backdrop */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none opacity-45"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
              backgroundSize: '44px 44px',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute -top-36 -left-36 w-[520px] h-[520px] rounded-full blur-3xl pointer-events-none"
            style={{ background: 'radial-gradient(circle, rgba(37,99,235,0.18) 0%, transparent 65%)' }}
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-40 -right-32 w-[480px] h-[480px] rounded-full blur-3xl pointer-events-none"
            style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.12) 0%, transparent 65%)' }}
          />

          {/* Top Brand Lockup */}
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {customLogo ? (
                <div className="h-11 w-11 rounded-xl bg-white/95 border border-zinc-700/60 p-1.5 flex items-center justify-center shadow-sm">
                  <img src={customLogo} alt={brandName} className="max-h-full max-w-full object-contain" />
                </div>
              ) : (
                <BrandMarkSvg className="h-11 w-11 shadow-sm" />
              )}
              <div>
                <div className="text-base font-bold tracking-tight text-white leading-tight">
                  {brandName}
                </div>
                <div className="text-[11px] font-medium text-zinc-400">
                  {t('Enterprise Portal')}
                </div>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-900/90 border border-zinc-800 text-[11px] font-medium text-zinc-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>{t('Cloud Operational')}</span>
            </span>
          </div>

          {/* Center Editorial Value Narrative + Capability Bento */}
          <div className="relative z-10 my-auto py-10 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[11px] font-semibold uppercase tracking-wider text-zinc-300 mb-5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>{t('Multi-Tenant Operations Suite')}</span>
            </div>

            <h1 className="text-3xl xl:text-[38px] font-bold tracking-tight text-white leading-[1.14]">
              {t('Command every team, pipeline, and route from one workspace.')}
            </h1>

            <p className="mt-4 text-sm xl:text-[15px] text-zinc-400 leading-relaxed max-w-lg">
              {subtitle ||
                t(
                  'Unified operations for the modern enterprise. Secure, seamless, and built for scale.'
                )}
            </p>

            {/* 2x2 Architectural Capability Matrix */}
            <div className="mt-8 grid grid-cols-2 gap-3.5">
              {PILLARS.map((item) => {
                const IconComp = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl bg-zinc-900/75 border border-zinc-800/90 p-4 transition-colors hover:border-zinc-700"
                  >
                    <div
                      className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border mb-3 ${item.tint}`}
                    >
                      <IconComp className="h-4 w-4" />
                    </div>
                    <div className="text-xs font-semibold text-zinc-100">{t(item.title)}</div>
                    <div className="mt-1 text-[11.5px] text-zinc-400 leading-snug">
                      {t(item.desc)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Security & Copyright Footer */}
          <div className="relative z-10 pt-6 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-zinc-500">
            <div className="flex items-center gap-4 text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>{t('2-Step OTP Verified')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-sky-400" />
                <span>{t('Session Guarded')}</span>
              </span>
            </div>
            <div>
              © {new Date().getFullYear()} {t('SAR Software Solutions. All rights reserved.')}
            </div>
          </div>
        </aside>

        {/* Right Stage: Clean Executive Form Canvas */}
        <main className="flex-1 min-w-0 w-full flex flex-col min-h-full relative bg-[#f8fafc]">
          {/* Subtle top dot-grid texture */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none opacity-45"
            style={{
              backgroundImage: 'radial-gradient(#cbd5e1 0.85px, transparent 0.85px)',
              backgroundSize: '22px 22px',
            }}
          />

          {/* Top Bar: Mobile/Tablet Brand + Language Selector */}
          <header className="relative z-20 flex items-center justify-between gap-3 px-5 sm:px-8 pt-5 pb-2">
            <div className="flex items-center gap-2.5 lg:hidden">
              {customLogo ? (
                <div className="h-9 w-9 rounded-xl bg-white border border-neutral-200 p-1.5 flex items-center justify-center shadow-2xs">
                  <img src={customLogo} alt={brandName} className="max-h-full max-w-full object-contain" />
                </div>
              ) : (
                <BrandMarkSvg className="h-9 w-9" />
              )}
              <div>
                <div className="text-sm font-bold text-neutral-900 leading-tight">{brandName}</div>
                <div className="text-[10.5px] font-medium text-neutral-500">
                  {t('Enterprise Portal')}
                </div>
              </div>
            </div>

            <div className="hidden lg:flex items-center gap-2 text-xs font-medium text-neutral-500">
              <Lock className="h-3.5 w-3.5 text-emerald-600" />
              <span>{t('TLS Encrypted Enterprise Access')}</span>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <LanguageSwitcher variant="auth" />
            </div>
          </header>

          {/* Main Centered Auth Content */}
          <div className="relative z-10 flex-1 flex items-center justify-center px-5 py-6 sm:px-8">
            <div className="w-full max-w-[432px]">{children}</div>
          </div>

          {/* Quiet Right Footer */}
          <footer className="relative z-10 px-6 pb-5 pt-2 flex items-center justify-center gap-2 text-[11.5px] text-neutral-500">
            <ShieldCheck className="h-3.5 w-3.5 text-neutral-400" />
            <span>{t('Powered by SAR Cryptographic Engine')}</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
