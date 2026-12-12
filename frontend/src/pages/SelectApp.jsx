import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutGrid, Sparkles, Users, Wallet, Package, LogOut,
  Lock, ShieldCheck, ArrowRight, Headphones, Send,
  RefreshCw, CheckCircle2, ChevronRight
} from 'lucide-react';
import { basePath, apiBaseUrl } from '../utils/env.js';
import { isStaffRole } from '../utils/roles.js';
import { useToast } from '../components/NotificationContext';
import { useSettings } from '../components/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import ImpersonationBanner from '../components/layout/ImpersonationBanner';
import { Card, CardContent } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';

const appVisuals = {
  'crm': {
    icon: Sparkles,
    accent: 'text-sky-400',
    borderHover: 'hover:border-sky-500/50',
    launchPath: '/feature/leads'
  },
  'hrms': {
    icon: Users,
    accent: 'text-blue-400',
    borderHover: 'hover:border-blue-500/50',
    launchPath: '/feature/hrms'
  },
  'accounting': {
    icon: Wallet,
    accent: 'text-purple-400',
    borderHover: 'hover:border-purple-500/50',
    launchPath: '/feature/accounting'
  },
  'inventory': {
    icon: Package,
    accent: 'text-amber-400',
    borderHover: 'hover:border-amber-500/50',
    launchPath: '/feature/inventory'
  },
  'servicedesk': {
    icon: Headphones,
    accent: 'text-indigo-400',
    borderHover: 'hover:border-indigo-500/50',
    launchPath: '/feature/servicedesk'
  },
  'messaging': {
    icon: Send,
    accent: 'text-emerald-400',
    borderHover: 'hover:border-emerald-500/50',
    launchPath: '/feature/messaging'
  }
};

const SelectApp = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { settings } = useSettings();
  const { user, logout } = useAuth();
  const { t } = useI18n();

  const [dbApps, setDbApps] = useState([]);
  const [launchingApp, setLaunchingApp] = useState(null);

  useEffect(() => {
    fetch(`${apiBaseUrl}/apps`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setDbApps(data.data);
        }
      });
  }, []);

  if (!user) return null;

  const appsData = dbApps.map(app => {
    const visuals = appVisuals[app.id] || {
      icon: LayoutGrid,
      accent: 'text-neutral-300',
      borderHover: 'hover:border-neutral-600',
      launchPath: '#'
    };
    return { ...app, ...visuals };
  });

  const userApps = user.apps || [];
  const isSuperadmin = user.role === 'Superadmin';

  const sortedApps = [...appsData].sort((a, b) => {
    const hasA = isSuperadmin || userApps.includes(a.id);
    const hasB = isSuperadmin || userApps.includes(b.id);
    if (hasA && !hasB) return -1;
    if (!hasA && hasB) return 1;
    return 0;
  });

  const handleLaunchApp = (app) => {
    const hasAccess = isSuperadmin || userApps.includes(app.id);
    if (!hasAccess) {
      toast.warning(`Access to ${app.name} is not provisioned for your tenant workspace.`);
      return;
    }

    localStorage.setItem('crm_active_app', app.id);
    setLaunchingApp(app);

    setTimeout(() => {
      if (app.id === 'crm' && isStaffRole(user.role)) {
        localStorage.setItem('crm_active_agent', `${user.first_name} ${user.last_name}`);
        navigate('/feature/leads/sa/dashboard');
      } else {
        navigate(app.launchPath);
      }
    }, 1200);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isImpersonating = !!localStorage.getItem('crm_superadmin_token');

  return (
    <div className="min-h-screen w-full bg-neutral-950 text-neutral-100 flex flex-col justify-between relative overflow-x-hidden font-sans">
      {/* Background Subtle Grid Texture */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(120,119,198,0.12),rgba(255,255,255,0))] pointer-events-none" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f293715_1px,transparent_1px),linear-gradient(to_bottom,#1f293715_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />

      {/* Top Banner if impersonating */}
      <ImpersonationBanner />

      {/* Main Container */}
      <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex-1 flex flex-col justify-center">
        {launchingApp ? (
          /* Sleek Minimal App Launch Transition */
          <div className="flex flex-col items-center justify-center py-20 text-center animate-in fade-in duration-300">
            <div className="relative mb-6">
              <div className="h-16 w-16 rounded-2xl bg-neutral-900 border border-neutral-700 flex items-center justify-center shadow-xl">
                <launchingApp.icon className={`h-8 w-8 ${launchingApp.accent} animate-pulse`} />
              </div>
              <div className="absolute -inset-2 rounded-2xl bg-neutral-800/40 blur-lg -z-10" />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-neutral-100">
              {t("Launching")} {launchingApp.name}
            </h2>
            <p className="text-xs text-neutral-400 mt-1 flex items-center gap-1.5">
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-neutral-400" />
              {t("Preparing your workspace environment...")}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {/* Header Navigation Bar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-neutral-800/80">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-neutral-900 border border-neutral-800 p-1.5 flex items-center justify-center flex-shrink-0">
                  <img
                    src={settings?.logo_url ? `${apiBaseUrl}/${settings.logo_url.replace(/^\/?api\//, '')}` : `${basePath}/sarlogoremovebg.png`}
                    alt="Logo"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-base sm:text-lg font-bold tracking-tight text-neutral-100">
                      {settings?.software_name || 'SAR Enterprise'}
                    </h1>
                    {isImpersonating && (
                      <Badge variant="destructive" className="text-[10px] px-1.5 py-0 uppercase">
                        {t("Impersonating")}
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-neutral-400 mt-0.5 flex items-center gap-1.5">
                    <span>{t("Workspace:")}</span>
                    <span className="font-medium text-neutral-200">
                      {user.tenant_name || (isSuperadmin ? 'Superadmin Console' : 'Default Workspace')}
                    </span>
                  </div>
                </div>
              </div>

              {/* User Action Controls */}
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <LanguageSwitcher variant="auth" />
                {isImpersonating && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const suToken = localStorage.getItem('crm_superadmin_token');
                      localStorage.setItem('crm_token', suToken);
                      localStorage.removeItem('crm_superadmin_token');
                      window.location.href = basePath + '/superadmin/tenants';
                    }}
                    className="h-8 text-xs border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-400 gap-1.5"
                  >
                    <LogOut className="h-3.5 w-3.5" /> {t("Return to Superadmin")}
                  </Button>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLogout}
                  className="h-8 text-xs border-neutral-800 bg-neutral-900/60 hover:bg-neutral-800 text-neutral-300 gap-1.5"
                >
                  <LogOut className="h-3.5 w-3.5" /> {t("Sign Out")}
                </Button>
              </div>
            </div>

            {/* Welcome & Directive */}
            <div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-100">
                {t('Welcome back')}, {user.first_name || t('User')}
              </h2>
              <p className="text-xs sm:text-sm text-neutral-400 mt-1">
                {t('Select an enterprise application to enter your customized module workspace.')}
              </p>
            </div>

            {/* App Grid */}
            {userApps.length === 0 && !isSuperadmin ? (
              <Card className="border-neutral-800 bg-neutral-900/40 p-8 text-center">
                <ShieldCheck className="h-10 w-10 text-neutral-500 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-neutral-200">{t("No Applications Provisioned")}</h3>
                <p className="text-xs text-neutral-400 mt-1 max-w-sm mx-auto">
                  {t("Your tenant account does not have assigned application modules yet. Please contact your organization administrator.")}
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {sortedApps.map(app => {
                  const hasAccess = isSuperadmin || userApps.includes(app.id);
                  const Icon = app.icon;

                  return (
                    <div
                      key={app.id}
                      onClick={() => hasAccess && handleLaunchApp(app)}
                      className={`group relative rounded-xl border p-4 transition-all duration-200 flex flex-col justify-between ${
                        hasAccess
                          ? `border-neutral-800 bg-neutral-900/50 hover:bg-neutral-900 ${app.borderHover} cursor-pointer shadow-sm`
                          : 'border-neutral-800/40 bg-neutral-950/40 opacity-50 cursor-not-allowed'
                      }`}
                    >
                      <div>
                        {/* Top: Icon & Status Badge */}
                        <div className="flex items-center justify-between mb-3">
                          <div className="h-9 w-9 rounded-lg bg-neutral-800/80 border border-neutral-700/60 flex items-center justify-center text-neutral-200 group-hover:border-neutral-600 transition-colors">
                            <Icon className={`h-4.5 w-4.5 ${hasAccess ? app.accent : 'text-neutral-500'}`} />
                          </div>

                          {hasAccess ? (
                            <Badge variant="outline" className="text-[10px] px-2 py-0.5 border-emerald-500/30 text-emerald-400 bg-emerald-500/10">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 mr-1.5 inline-block" />
                              {t("Ready")}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] px-2 py-0.5 border-neutral-700 text-neutral-400 bg-neutral-800/40">
                              <Lock className="h-2.5 w-2.5 mr-1 text-neutral-500 inline-block" />
                              {t("Locked")}
                            </Badge>
                          )}
                        </div>

                        {/* Middle: Title, Category, Description */}
                        <div>
                          <div className="flex items-baseline justify-between">
                            <h3 className="text-sm font-semibold text-neutral-100 group-hover:text-white transition-colors">
                              {app.name}
                            </h3>
                          </div>
                          <span className={`text-[10px] font-medium uppercase tracking-wider block mt-0.5 ${hasAccess ? app.accent : 'text-neutral-500'}`}>
                            {app.category || 'Module'}
                          </span>
                          <p className="text-xs text-neutral-400 mt-2 line-clamp-2 leading-relaxed">
                            {app.description || 'Enterprise workspace module.'}
                          </p>
                        </div>
                      </div>

                      {/* Bottom Action */}
                      <div className="mt-4 pt-3 border-t border-neutral-800/60">
                        {hasAccess ? (
                          <div className="flex items-center justify-between text-xs font-medium text-neutral-300 group-hover:text-neutral-100 transition-colors">
                            <span>{t("Open Workspace")}</span>
                            <ArrowRight className="h-3.5 w-3.5 transform group-hover:translate-x-1 transition-transform" />
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                            <Lock className="h-3 w-3" />
                            <span>{t("Upgrade to access")}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Minimal Footer */}
      <div className="relative z-10 py-4 text-center border-t border-neutral-800/60 text-[11px] text-neutral-400">
        {t("SAR Software Solutions &copy;")} {new Date().getFullYear()} {t("• Multitenant Enterprise Suite")}
      </div>
    </div>
  );
};

export default SelectApp;
