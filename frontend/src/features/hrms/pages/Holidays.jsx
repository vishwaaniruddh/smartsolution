import { useState, useEffect, useCallback } from 'react';
import { apiBaseUrl } from '../../../utils/env.js';
import { useHRMS } from '../context/HRMSContext';
import { Plus, Edit3, Trash2, ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { Card, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { useI18n } from '../../../i18n/I18nContext';

const Holidays = () => {
  const { t: _t } = useI18n();
  const { toast, tenantId } = useHRMS();

  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [year, setYear] = useState(new Date().getFullYear());
  const [showModal, setShowModal] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState(null);
  const [form, setForm] = useState({ name: '', date: '' });

  const fetchHolidays = useCallback(() => {
    setLoading(true);
    fetch(`${apiBaseUrl}/hrms/holidays?tenant_id=${tenantId}&year=${year}`)
      .then(r => r.json())
      .then(data => { if (data.success) setHolidays(data.data || []); })
      .finally(() => setLoading(false));
  }, [tenantId, year]);

  useEffect(() => { fetchHolidays(); }, [fetchHolidays]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name || !form.date) { toast.error(_t("Name and date are required.")); return; }

    const payload = { ...form, tenant_id: tenantId };
    if (editingHoliday) payload.id = editingHoliday.id;

    fetch(`${apiBaseUrl}/hrms/holidays`, {
      method: editingHoliday ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(r => r.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          setShowModal(false);
          setEditingHoliday(null);
          setForm({ name: '', date: '' });
          fetchHolidays();
        } else {
          toast.error(data.error || 'Failed.');
        }
      });
  };

  const handleDelete = (id) => {
    if (!confirm('Delete this holiday?')) return;
    fetch(`${apiBaseUrl}/hrms/holidays?id=${id}&tenant_id=${tenantId}`, { method: 'DELETE' })
      .then(r => r.json())
      .then(data => {
        if (data.success) { toast.success(data.message); fetchHolidays(); }
        else toast.error(data.error || 'Delete failed.');
      });
  };

  // Group holidays by month
  const groupedByMonth = {};
  holidays.forEach(h => {
    const month = new Date(h.date).toLocaleDateString('en-US', { month: 'long' });
    if (!groupedByMonth[month]) groupedByMonth[month] = [];
    groupedByMonth[month].push(h);
  });

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50">
      {/* Top Header & Year Filter */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {_t("Company Holiday Calendar")}
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            {_t("Configure public and designated organizational paid holidays for leave calculations.")}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Year Navigator */}
          <div className="inline-flex items-center bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg p-1 shadow-2xs">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setYear(year - 1)}
              className="h-7 w-7 text-neutral-600 dark:text-neutral-400"
            >
              <ChevronLeft size={15} />
            </Button>
            <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100 min-w-[50px] text-center px-1">
              {year}
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setYear(year + 1)}
              className="h-7 w-7 text-neutral-600 dark:text-neutral-400"
            >
              <ChevronRight size={15} />
            </Button>
          </div>

          <Badge variant="outline" className="text-xs py-1 px-2.5 font-normal text-neutral-600 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-800">
            {holidays.length} {_t("holidays")}
          </Badge>

          <Button
            onClick={() => { setEditingHoliday(null); setForm({ name: '', date: '' }); setShowModal(true); }}
            className="gap-1.5 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900"
          >
            <Plus size={15} />
            {_t("Add Holiday")}
          </Button>
        </div>
      </div>

      {/* Holidays List */}
      {loading ? (
        <div className="text-center py-12 text-xs text-neutral-400">{_t("Loading holidays...")}</div>
      ) : holidays.length === 0 ? (
        <Card className="border-dashed py-12 text-center">
          <CalendarIcon className="mx-auto h-9 w-9 text-neutral-400 mb-2 opacity-50" />
          <p className="text-xs text-neutral-500 font-medium">{_t("No holidays configured for")} {year}.</p>
          <p className="text-[11px] text-neutral-400 mt-0.5">{_t("Click \"Add Holiday\" to establish the yearly holiday list.")}</p>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedByMonth).map(([month, items]) => (
            <div key={month} className="space-y-3">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                  {month}
                </h3>
                <span className="text-[11px] text-neutral-400">
                  ({items.length} {items.length === 1 ? 'day' : 'days'})
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {items.map(h => {
                  const d = new Date(h.date);
                  const dayName = d.toLocaleDateString('en-US', { weekday: 'long' });
                  const dayNum = d.getDate();
                  const isPast = d < new Date(new Date().toDateString());

                  return (
                    <Card
                      key={h.id}
                      className={`border border-neutral-200/80 dark:border-neutral-800 shadow-2xs transition-all ${
                        isPast ? 'opacity-60 bg-neutral-50/50 dark:bg-neutral-900/50' : 'bg-white dark:bg-neutral-900 hover:shadow-xs'
                      }`}
                    >
                      <CardContent className="p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex flex-col items-center justify-center border border-neutral-200 dark:border-neutral-700 shrink-0">
                            <span className="text-sm font-bold text-neutral-900 dark:text-white leading-none">
                              {dayNum}
                            </span>
                            <span className="text-[9px] uppercase font-semibold text-neutral-500 tracking-tighter mt-0.5">
                              {d.toLocaleDateString('en-US', { month: 'short' })}
                            </span>
                          </div>

                          <div>
                            <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 leading-snug">
                              {h.name}
                            </div>
                            <div className="text-[11px] text-neutral-500 mt-0.5">
                              {dayName} · {d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => { setEditingHoliday(h); setForm({ name: h.name, date: h.date }); setShowModal(true); }}
                            className="h-7 w-7 text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                          >
                            <Edit3 size={13} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(h.id)}
                            className="h-7 w-7 text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400"
                          >
                            <Trash2 size={13} />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Holiday Dialog */}
      {showModal && (
        <Dialog isOpen={showModal} onClose={() => setShowModal(false)} maxWidth="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editingHoliday ? _t("Edit Holiday") : _t("Add Holiday")}</DialogTitle>
            <DialogDescription>
              {_t("Record an official recognized organization holiday.")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                {_t("Holiday Name *")}
              </label>
              <Input
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder={_t("e.g. Diwali, Independence Day, Christmas")}
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                {_t("Date *")}
              </label>
              <Input
                type="date"
                value={form.date}
                onChange={e => setForm({ ...form, date: e.target.value })}
                required
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                {_t("Cancel")}
              </Button>
              <Button type="submit" className="bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900">
                {editingHoliday ? _t("Update") : _t("Add Holiday")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}
    </div>
  );
};

export default Holidays;