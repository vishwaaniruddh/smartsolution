export interface CurrencyOption {
  name: string;
  symbol: string;
}

export interface AppModuleOption {
  id: string;
  name: string;
  shortLabel: string;
  desc: string;
}

export const CURRENCIES_LIST: CurrencyOption[] = [
  { name: 'Indian Rupee', symbol: '₹' },
  { name: 'US Dollar', symbol: '$' },
  { name: 'Euro', symbol: '€' },
  { name: 'British Pound', symbol: '£' },
  { name: 'Australian Dollar', symbol: 'A$' },
  { name: 'Canadian Dollar', symbol: 'C$' },
  { name: 'Japanese Yen', symbol: '¥' },
  { name: 'Singapore Dollar', symbol: 'S$' },
];

export const AVAILABLE_APPS_LIST: AppModuleOption[] = [
  {
    id: 'crm',
    name: 'Lead & Sales Intelligence (CRM)',
    shortLabel: 'CRM',
    desc: 'Pipeline management, activity tracking, and deal conversion.',
  },
  {
    id: 'hrms',
    name: 'Human Resource Management (HRMS)',
    shortLabel: 'HRMS',
    desc: 'Employee records, attendance, leaves, and payroll management.',
  },
  {
    id: 'accounting',
    name: 'Double-Entry Financial Ledger',
    shortLabel: 'ACCOUNTING',
    desc: 'Invoicing, bookkeeping accounts, and tax reporting.',
  },
  {
    id: 'inventory',
    name: 'Smart Inventory & Warehouse',
    shortLabel: 'INVENTORY',
    desc: 'Stock levels, barcode cataloging, and purchase orders.',
  },
  {
    id: 'servicedesk',
    name: 'Service Desk & Ticketing',
    shortLabel: 'SERVICEDESK',
    desc: 'Internal ticketing, SLA tracking, and resolution analytics.',
  },
];

export interface TenantAppSelection {
  app_id: string;
  plan_id: number | null;
}

/**
 * Normalize tenant.apps items (strings or {app_id, plan_id}) into uniform objects.
 */
export function normalizeTenantApps(rawApps: any): TenantAppSelection[] {
  if (!Array.isArray(rawApps)) return [];
  return rawApps.map((item) => {
    if (typeof item === 'string') {
      return { app_id: item, plan_id: null };
    }
    return {
      app_id: String(item.app_id || ''),
      plan_id: item.plan_id ? Number(item.plan_id) : null,
    };
  }).filter((a) => Boolean(a.app_id));
}
