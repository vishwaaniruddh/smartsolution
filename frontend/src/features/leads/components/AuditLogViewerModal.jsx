import React, { useState, useEffect, useMemo } from 'react';
import { 
  ShieldCheck, 
  Search, 
  Filter, 
  Clock, 
  User, 
  Download, 
  Calendar,
  X,
  FileSpreadsheet
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { Dialog, DialogHeader, DialogTitle, DialogFooter, Button, Input } from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const AuditLogViewerModal = ({ isOpen, onClose }) => {
  const { t: _t } = useI18n();
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      crmFetch(`${apiBaseUrl}/activities`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            setActivities(data.data);
          } else {
            setActivities([]);
          }
        })
        .catch(() => setActivities([]))
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  const uniqueTypes = useMemo(() => {
    const s = new Set();
    activities.forEach(a => { if (a.activity_type) s.add(a.activity_type); });
    return Array.from(s).sort();
  }, [activities]);

  const filtered = useMemo(() => {
    return activities.filter(a => {
      const term = searchTerm.toLowerCase();
      const matchesSearch = 
        (a.details || '').toLowerCase().includes(term) ||
        (a.agent_name || '').toLowerCase().includes(term) ||
        (a.activity_type || '').toLowerCase().includes(term);

      const matchesType = typeFilter === 'All' || a.activity_type === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [activities, searchTerm, typeFilter]);

  const exportAuditCSV = () => {
    if (filtered.length === 0) return;
    const headers = ['#', 'Activity Type', 'Actor / Performer', 'Details / Note', 'Timestamp'];
    const rows = filtered.map((a, idx) => [
      idx + 1,
      `"${a.activity_type || ''}"`,
      `"${a.agent_name || 'System'}"`,
      `"${(a.details || '').replace(/"/g, '""')}"`,
      `"${a.logged_at || ''}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `workspace_audit_log_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onClose={onClose} maxWidth="3xl">
      <div className="space-y-4">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-xl bg-neutral-900 text-white shadow-xs">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-neutral-900">
                  {_t("Workspace Audit Log & Activity Trail")}
                </DialogTitle>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {_t("Append-only immutable audit history of lead changes, actions, proposals, and stage moves")}
                </p>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={exportAuditCSV}
              className="text-xs gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{_t("Export CSV")}</span>
            </Button>
          </div>
        </DialogHeader>

        {/* Filter Bar */}
        <div className="flex items-center gap-2.5 bg-neutral-50 p-2.5 rounded-xl border border-neutral-200">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400" />
            <Input
              type="text"
              placeholder={_t("Search by performer, details, or change...")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 h-8 text-xs bg-white"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-8 px-2.5 text-xs font-medium rounded-lg border border-neutral-200 bg-white text-neutral-700 outline-none cursor-pointer"
          >
            <option value="All">{_t("All Event Types")}</option>
            {uniqueTypes.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        {/* Activity Trail Feed */}
        <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
          {loading ? (
            <div className="py-16 text-center text-xs text-neutral-400">{_t("Loading audit events...")}</div>
          ) : filtered.length > 0 ? (
            <div className="relative pl-6 space-y-3.5 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-neutral-200">
              {filtered.map((item) => (
                <div key={item.id} className="relative group">
                  <div className="absolute -left-[21px] top-1 h-3 w-3 rounded-full bg-neutral-900 border-2 border-white ring-1 ring-neutral-300" />
                  <div className="p-3 rounded-xl bg-white border border-neutral-200 shadow-2xs hover:border-neutral-300 transition-colors text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-neutral-900">{item.activity_type}</span>
                        <span className="text-[11px] font-medium text-neutral-500 flex items-center gap-1">
                          <User className="h-3 w-3 text-neutral-400" />
                          <span>{item.agent_name || 'System'}</span>
                        </span>
                      </div>
                      <span className="font-mono text-[10.5px] text-neutral-400 flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(item.logged_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-neutral-700 text-xs bg-neutral-50/80 p-2 rounded border border-neutral-200/60 leading-relaxed">
                      {item.details}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-14 text-center text-xs text-neutral-400 bg-neutral-50 rounded-xl border border-dashed border-neutral-200">
              {_t("No audit logs matched your query.")}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="text-xs">
            {_t("Close")}
          </Button>
        </DialogFooter>
      </div>
    </Dialog>
  );
};

export default AuditLogViewerModal;

