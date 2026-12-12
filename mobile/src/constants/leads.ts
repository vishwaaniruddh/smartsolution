export type PipelineStage = 'New' | 'Contacted' | 'Qualified' | 'Closed' | 'Lost';

export const PIPELINE_STAGES: PipelineStage[] = ['New', 'Contacted', 'Qualified', 'Closed', 'Lost'];

export const INITIAL_LEAD_STAGES: PipelineStage[] = ['New', 'Contacted'];

export const STAGE_TRANSITIONS: Record<PipelineStage, PipelineStage[]> = {
  New: ['Contacted', 'Lost'],
  Contacted: ['Qualified', 'Lost', 'New'],
  Qualified: ['Closed', 'Lost', 'Contacted'],
  Closed: ['New'],
  Lost: ['New'],
};

export const STAGE_WIN_PROBABILITY: Record<PipelineStage, number> = {
  New: 10,
  Contacted: 30,
  Qualified: 60,
  Closed: 100,
  Lost: 0,
};

export const STAGE_LABELS: Record<PipelineStage, string> = {
  New: 'New Lead',
  Contacted: 'Contacted',
  Qualified: 'Qualified',
  Closed: 'Closed-Won',
  Lost: 'Closed-Lost',
};

export function normalizeStage(raw?: string | null): PipelineStage {
  if (!raw) return 'New';
  const s = String(raw).trim().toLowerCase();
  if (s === 'new') return 'New';
  if (s === 'contacted') return 'Contacted';
  if (s === 'qualified') return 'Qualified';
  if (s === 'closed' || s === 'won' || s === 'closed-won' || s === 'closed won') return 'Closed';
  if (s === 'lost' || s === 'closed-lost' || s === 'closed lost') return 'Lost';
  return 'New';
}

export function getStageTone(stage?: string | null): 'info' | 'warning' | 'success' | 'danger' | 'neutral' {
  const norm = normalizeStage(stage);
  switch (norm) {
    case 'New':
      return 'info';
    case 'Contacted':
      return 'warning';
    case 'Qualified':
      return 'info';
    case 'Closed':
      return 'success';
    case 'Lost':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function getAllowedNextStages(current?: string | null): PipelineStage[] {
  const norm = normalizeStage(current);
  return STAGE_TRANSITIONS[norm] || ['Contacted', 'Lost'];
}

export function getLeadPhone(lead: any): string {
  return String(lead?.contact_number || lead?.phone || '').trim();
}

export function getLeadValue(lead: any): number {
  return parseFloat(String(lead?.value ?? lead?.deal_value ?? 0)) || 0;
}

export function getScoreTier(score?: number | null): { label: 'Hot' | 'Warm' | 'Cold'; tone: 'danger' | 'warning' | 'info' } {
  const n = Number(score ?? 0);
  if (n >= 70) return { label: 'Hot', tone: 'danger' };
  if (n >= 40) return { label: 'Warm', tone: 'warning' };
  return { label: 'Cold', tone: 'info' };
}

export function getDaysSinceUpdate(lead: any): number {
  const ts = lead?.last_activity_at || lead?.updated_at || lead?.created_at;
  if (!ts) return 0;
  const d = new Date(String(ts).replace(' ', 'T'));
  if (isNaN(d.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24)));
}

export function parseTagsList(raw: any): string[] {
  if (Array.isArray(raw)) return raw.map((t) => String(t).trim()).filter(Boolean);
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

const leadSavedListeners = new Set<() => void>();

/**
 * Notify mounted CRM screens whenever a lead is created or updated globally.
 */
export function emitLeadSaved(): void {
  leadSavedListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore listener error
    }
  });
}

/**
 * Subscribe a CRM screen reload callback to global lead create/update events.
 */
export function subscribeLeadSaved(cb: () => void): () => void {
  leadSavedListeners.add(cb);
  return () => {
    leadSavedListeners.delete(cb);
  };
}

/**
 * Deduplicate and trim string option arrays while preserving order and excluding reserved keys.
 */
export function uniqueCleanNames(items: unknown, exclude: string[] = []): string[] {
  if (!Array.isArray(items)) return [];
  const skip = new Set(exclude.map((x) => x.trim().toLowerCase()).filter(Boolean));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const val = String(item ?? '').trim();
    if (!val) continue;
    const key = val.toLowerCase();
    if (skip.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(val);
  }
  return out;
}

const CRM_REP_ROLES = new Set(['Sales Associate', 'Manager', 'Admin']);

/**
 * Extract unique CRM sales rep display names from a /users API payload.
 * Excludes HR-only Employees, disabled accounts, and non-Admin users without CRM access.
 */
export function extractAgentNames(users: unknown): string[] {
  if (!Array.isArray(users)) return [];
  const names = users
    .filter((u: any) => {
      if (!u) return false;
      if (u.is_active !== undefined && u.is_active !== null && Number(u.is_active) === 0) return false;
      if (!CRM_REP_ROLES.has(u.role)) return false;
      if (u.role === 'Admin') return true;
      if (Array.isArray(u.assigned_apps) && u.assigned_apps.length > 0) {
        return u.assigned_apps.includes('crm');
      }
      return true;
    })
    .map((u: any) => `${u.first_name || ''} ${u.last_name || ''}`.trim() || String(u.email || '').trim());
  return uniqueCleanNames(names, ['All', 'Unassigned']);
}

export function formatMoney(amount: any, symbol = '₹'): string {
  const n = parseFloat(String(amount ?? 0)) || 0;
  return `${symbol}${Math.round(n).toLocaleString()}`;
}

export interface LeadFilterState {
  status: string;
  conversion: 'all' | 'only_converted' | 'only_unconverted';
  agent: string;
  source: string;
  territory: string;
  datePreset: 'all' | 'today' | '7d' | '30d' | 'month';
  minVal: string;
  maxVal: string;
  scoreTier: 'all' | 'Hot' | 'Warm' | 'Cold';
  staleOnly: boolean;
  tags: string[];
}

export const DEFAULT_LEAD_FILTERS: LeadFilterState = {
  status: 'All',
  conversion: 'all',
  agent: 'All',
  source: 'All',
  territory: 'All',
  datePreset: 'all',
  minVal: '',
  maxVal: '',
  scoreTier: 'all',
  staleOnly: false,
  tags: [],
};

/**
 * Normalize partial or preset-loaded filter payloads so array/string fields never crash UI filters.
 */
export function normalizeLeadFilterState(raw?: Partial<LeadFilterState> | null): LeadFilterState {
  const src: any = raw && typeof raw === 'object' ? raw : {};
  return {
    ...DEFAULT_LEAD_FILTERS,
    ...src,
    status: String(src.status || DEFAULT_LEAD_FILTERS.status),
    conversion:
      src.conversion === 'only_converted' || src.conversion === 'only_unconverted'
        ? src.conversion
        : 'all',
    agent: String(src.agent || DEFAULT_LEAD_FILTERS.agent),
    source: String(src.source || DEFAULT_LEAD_FILTERS.source),
    territory: String(src.territory || DEFAULT_LEAD_FILTERS.territory),
    datePreset: ['all', 'today', '7d', '30d', 'month'].includes(src.datePreset) ? src.datePreset : 'all',
    minVal: src.minVal !== undefined && src.minVal !== null ? String(src.minVal) : '',
    maxVal: src.maxVal !== undefined && src.maxVal !== null ? String(src.maxVal) : '',
    scoreTier: ['all', 'Hot', 'Warm', 'Cold'].includes(src.scoreTier) ? src.scoreTier : 'all',
    staleOnly: Boolean(src.staleOnly),
    tags: uniqueCleanNames(parseTagsList(src.tags), ['All']),
  };
}

export function applyLeadFilters(leads: any[], filters: LeadFilterState, searchQuery = ''): any[] {
  const q = searchQuery.toLowerCase().trim();
  const now = Date.now();
  return leads.filter((l) => {
    const stage = normalizeStage(l.status);
    if (filters.status !== 'All' && stage !== filters.status) return false;
    if (filters.conversion === 'only_converted' && !l.is_converted) return false;
    if (filters.conversion === 'only_unconverted' && Boolean(l.is_converted)) return false;
    if (filters.agent !== 'All' && (l.agent || 'Unassigned') !== filters.agent) return false;
    if (filters.source !== 'All' && (l.source || '') !== filters.source) return false;
    if (filters.territory !== 'All' && (l.territory || '') !== filters.territory) return false;

    const val = getLeadValue(l);
    if (filters.minVal !== '' && val < parseFloat(filters.minVal)) return false;
    if (filters.maxVal !== '' && val > parseFloat(filters.maxVal)) return false;

    if (filters.scoreTier !== 'all') {
      const tier = getScoreTier(l.lead_score ?? l.score).label;
      if (tier !== filters.scoreTier) return false;
    }

    if (filters.staleOnly) {
      const isClosedOrLost = stage === 'Closed' || stage === 'Lost';
      if (isClosedOrLost || getDaysSinceUpdate(l) < 7) return false;
    }

    if (filters.tags.length > 0) {
      const leadTags = parseTagsList(l.tags);
      if (!filters.tags.some((t) => leadTags.includes(t))) return false;
    }

    if (filters.datePreset !== 'all' && l.created_at) {
      const d = new Date(String(l.created_at).replace(' ', 'T')).getTime();
      if (!isNaN(d)) {
        if (filters.datePreset === 'today') {
          const today = new Date().toISOString().slice(0, 10);
          if (!String(l.created_at).startsWith(today)) return false;
        } else if (filters.datePreset === '7d' && now - d > 7 * 86400000) return false;
        else if (filters.datePreset === '30d' && now - d > 30 * 86400000) return false;
        else if (filters.datePreset === 'month') {
          const ym = new Date().toISOString().slice(0, 7);
          if (!String(l.created_at).startsWith(ym)) return false;
        }
      }
    }

    if (q) {
      const blob = `${l.name || ''} ${l.email || ''} ${getLeadPhone(l)} ${l.company_name || ''} ${l.remarks || ''} ${l.tags || ''} ${l.agent || ''}`.toLowerCase();
      if (!blob.includes(q)) return false;
    }
    return true;
  });
}

export function buildLeadsCsv(leads: any[]): string {
  const headers = ['ID', 'Name', 'Email', 'Phone', 'Source', 'Stage', 'Value', 'Agent', 'Territory', 'Tags', 'Remarks', 'Created At'];
  const rows = leads.map((l) => [
    l.id,
    `"${String(l.name || '').replace(/"/g, '""')}"`,
    `"${String(l.email || '').replace(/"/g, '""')}"`,
    `"${getLeadPhone(l).replace(/"/g, '""')}"`,
    `"${String(l.source || '').replace(/"/g, '""')}"`,
    normalizeStage(l.status),
    getLeadValue(l),
    `"${String(l.agent || 'Unassigned').replace(/"/g, '""')}"`,
    `"${String(l.territory || '').replace(/"/g, '""')}"`,
    `"${parseTagsList(l.tags).join(', ').replace(/"/g, '""')}"`,
    `"${String(l.remarks || '').replace(/"/g, '""')}"`,
    `"${String(l.created_at || '')}"`,
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
