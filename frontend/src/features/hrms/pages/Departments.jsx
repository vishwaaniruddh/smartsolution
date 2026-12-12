import { useState, useEffect, useCallback } from 'react';
import { apiBaseUrl } from '../../../utils/env.js';
import { isManagementRole } from '../../../utils/roles.js';
import { useHRMS } from '../context/HRMSContext';
import { Plus, Edit3, Trash2, Building, Briefcase, Users } from 'lucide-react';
import { Card, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Select } from '../../../components/ui/select';
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { useI18n } from '../../../i18n/I18nContext';

const Departments = () => {
  const { t: _t } = useI18n();
  const { toast, tenantId, activeRole } = useHRMS();

  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('departments');
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('department'); // 'department' or 'designation'
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', department_id: '' });

  const fetchData = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch(`${apiBaseUrl}/hrms/departments?tenant_id=${tenantId}`).then(r => r.json()),
      fetch(`${apiBaseUrl}/hrms/designations?tenant_id=${tenantId}`).then(r => r.json()),
    ]).then(([deptRes, desRes]) => {
      if (deptRes.success) setDepartments(deptRes.data || []);
      if (desRes.success) setDesignations(desRes.data || []);
    }).finally(() => setLoading(false));
  }, [tenantId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const openAddModal = (type) => {
    setModalType(type);
    setEditingItem(null);
    setForm({ name: '', description: '', department_id: '' });
    setShowModal(true);
  };

  const openEditModal = (type, item) => {
    setModalType(type);
    setEditingItem(item);
    setForm({
      name: item.name || '',
      description: item.description || '',
      department_id: item.department_id || ''
    });
    setShowModal(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name) { toast.error(_t("Name is required.")); return; }

    const url = modalType === 'department'
      ? `${apiBaseUrl}/hrms/departments`
      : `${apiBaseUrl}/hrms/designations`;

    const payload = { ...form, tenant_id: tenantId };
    if (editingItem) payload.id = editingItem.id;

    fetch(url, {
      method: editingItem ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(r => r.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          setShowModal(false);
          fetchData();
        } else {
          toast.error(data.error || 'Failed.');
        }
      });
  };

  const handleDelete = (type, id) => {
    if (!confirm(`Delete this ${type}?`)) return;
    const url = type === 'department'
      ? `${apiBaseUrl}/hrms/departments?id=${id}&tenant_id=${tenantId}`
      : `${apiBaseUrl}/hrms/designations?id=${id}&tenant_id=${tenantId}`;

    fetch(url, { method: 'DELETE' })
      .then(r => r.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          fetchData();
        } else {
          toast.error(data.error || 'Delete failed.');
        }
      });
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50">
      {/* Top Header & Navigation */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {_t("Departments & Designations")}
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            {_t("Organize company structure, organizational hierarchies, and job titles.")}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Segmented Switcher */}
          <div className="inline-flex items-center p-1 bg-neutral-100 dark:bg-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-700/60">
            <button
              onClick={() => setActiveTab('departments')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                activeTab === 'departments'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              <Building size={14} />
              {_t("Departments")}
              <Badge variant="outline" className="ml-1 text-[10px] py-0 px-1 bg-neutral-50 dark:bg-neutral-800">
                {departments.length}
              </Badge>
            </button>
            <button
              onClick={() => setActiveTab('designations')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                activeTab === 'designations'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              <Briefcase size={14} />
              {_t("Designations")}
              <Badge variant="outline" className="ml-1 text-[10px] py-0 px-1 bg-neutral-50 dark:bg-neutral-800">
                {designations.length}
              </Badge>
            </button>
          </div>

          {isManagementRole(activeRole) && (
            <Button
              onClick={() => openAddModal(activeTab === 'departments' ? 'department' : 'designation')}
              className="gap-1.5 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900"
            >
              <Plus size={15} />
              {_t("Add")} {activeTab === 'departments' ? _t("Department") : _t("Designation")}
            </Button>
          )}
        </div>
      </div>

      {/* Departments Grid View */}
      {activeTab === 'departments' && (
        <div>
          {loading ? (
            <div className="text-center py-12 text-xs text-neutral-400">{_t("Loading departments...")}</div>
          ) : departments.length === 0 ? (
            <Card className="border-dashed py-12 text-center">
              <Building className="mx-auto h-9 w-9 text-neutral-400 mb-2 opacity-50" />
              <p className="text-xs text-neutral-500 font-medium">{_t("No departments configured yet.")}</p>
              <p className="text-[11px] text-neutral-400 mt-0.5">{_t("Click \"Add Department\" to start structuring your organization.")}</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {departments.map(dept => (
                <Card key={dept.id} className="border border-neutral-200/80 dark:border-neutral-800 shadow-2xs hover:shadow-sm transition-shadow">
                  <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-700 dark:text-neutral-300 shrink-0 border border-neutral-200 dark:border-neutral-700">
                          <Building size={18} />
                        </div>
                        <div>
                          <h4 className="text-sm font-semibold text-neutral-900 dark:text-white leading-tight">
                            {dept.name}
                          </h4>
                          {dept.description && (
                            <p className="text-xs text-neutral-500 mt-1 line-clamp-2">
                              {dept.description}
                            </p>
                          )}
                        </div>
                      </div>

                      {isManagementRole(activeRole) && (
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditModal('department', dept)}
                            className="h-7 w-7 text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                          >
                            <Edit3 size={13} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete('department', dept.id)}
                            className="h-7 w-7 text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400"
                          >
                            <Trash2 size={13} />
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs text-neutral-500">
                      <span className="flex items-center gap-1.5 font-medium text-neutral-700 dark:text-neutral-300">
                        <Users size={14} className="text-neutral-400" />
                        {dept.employee_count || 0} {_t("Employees")}
                      </span>
                      {dept.head_name && (
                        <span className="text-[11px] truncate max-w-[140px]">
                          {_t("Head:")} <strong className="text-neutral-800 dark:text-neutral-200">{dept.head_name}</strong>
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Designations Table View */}
      {activeTab === 'designations' && (
        <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50/75 dark:bg-neutral-800/40 text-neutral-500 border-b border-neutral-200 dark:border-neutral-800">
                <tr>
                  <th className="py-3 px-4 font-semibold">{_t("Designation Title")}</th>
                  <th className="py-3 px-4 font-semibold">{_t("Department")}</th>
                  <th className="py-3 px-4 font-semibold text-right">{_t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {loading ? (
                  <tr>
                    <td colSpan={3} className="text-center py-10 text-neutral-400">{_t("Loading designations...")}</td>
                  </tr>
                ) : designations.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center py-10 text-neutral-400">{_t("No designations configured yet.")}</td>
                  </tr>
                ) : (
                  designations.map(des => (
                    <tr key={des.id} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-800/30 transition-colors">
                      <td className="py-3 px-4 font-medium text-neutral-900 dark:text-neutral-100">
                        {des.name}
                      </td>
                      <td className="py-3 px-4 text-neutral-600 dark:text-neutral-400">
                        {des.department_name ? (
                          <Badge variant="outline" className="font-normal text-[11px]">
                            {des.department_name}
                          </Badge>
                        ) : (
                          <span className="text-neutral-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isManagementRole(activeRole) ? (
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditModal('designation', des)}
                              className="h-7 w-7 text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                            >
                              <Edit3 size={13} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete('designation', des.id)}
                              className="h-7 w-7 text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 size={13} />
                            </Button>
                          </div>
                        ) : (
                          <span className="text-neutral-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Add / Edit Modal */}
      {showModal && (
        <Dialog isOpen={showModal} onClose={() => setShowModal(false)} maxWidth="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingItem ? _t("Edit") : _t("Add")} {modalType === 'department' ? _t("Department") : _t("Designation")}
            </DialogTitle>
            <DialogDescription>
              {modalType === 'department'
                ? _t("Create a department unit to group teams and assign heads.")
                : _t("Define job designation roles associated with a department.")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                {modalType === 'department' ? _t("Department Name") : _t("Designation Title")} *
              </label>
              <Input
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder={modalType === 'department' ? _t("e.g. Engineering, Sales, Marketing") : _t("e.g. Senior Frontend Engineer")}
                required
              />
            </div>

            {modalType === 'department' && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  {_t("Description")}
                </label>
                <textarea
                  className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-neutral-400 min-h-[60px]"
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  placeholder={_t("Brief summary of department responsibilities...")}
                />
              </div>
            )}

            {modalType === 'designation' && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  {_t("Department")}
                </label>
                <Select
                  value={form.department_id}
                  onChange={e => setForm({ ...form, department_id: e.target.value })}
                >
                  <option value="">{_t("Select Department")}</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </Select>
              </div>
            )}

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                {_t("Cancel")}
              </Button>
              <Button type="submit" className="bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900">
                {editingItem ? _t("Update") : _t("Create")}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      )}
    </div>
  );
};

export default Departments;