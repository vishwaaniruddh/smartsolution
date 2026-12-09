import { useState, useEffect, useCallback } from 'react';
import { Plus, Edit2, Trash2, Search } from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { useCRM } from '../context/CRMContext';
import {
  Card,
  Button,
  Input,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const LeadSources = () => {
  const { t: _t } = useI18n();
  const { toast, confirm, tenantId } = useCRM();
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' or 'edit'
  const [currentSource, setCurrentSource] = useState(null);
  
  const [formName, setFormName] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchSources = useCallback(() => {
    setLoading(true);
    crmFetch(`${apiBaseUrl}/lead-sources`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setSources(data.data);
        } else {
          setSources([]);
        }
      })
      .catch(err => {
        console.error('Error fetching lead sources:', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchSources();
  }, [fetchSources]);

  const openAddModal = () => {
    setModalMode('add');
    setCurrentSource(null);
    setFormName('');
    setIsModalOpen(true);
  };

  const openEditModal = (source) => {
    setModalMode('edit');
    setCurrentSource(source);
    setFormName(source.name);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setFormName('');
    setCurrentSource(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      toast.warning(_t("Source name is required."));
      return;
    }

    setSaving(true);
    const payload = {
      tenant_id: tenantId,
      name: formName.trim()
    };

    if (modalMode === 'edit') {
      payload.id = currentSource.id;
    }

    const method = modalMode === 'edit' ? 'PUT' : 'POST';

    crmFetch(`${apiBaseUrl}/lead-sources`, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(modalMode === 'edit' ? 'Lead source updated.' : 'Lead source created.');
          fetchSources();
          closeModal();
        } else {
          toast.error(data.error || 'Failed to save lead source.');
        }
      })
      .catch(err => {
        console.error('Error saving lead source:', err);
        toast.error(_t("Network error while saving."));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  const handleDelete = async (id, name) => {
    const confirmed = await confirm(`Are you sure you want to delete "${name}"?`, 'Delete Lead Source');
    if (!confirmed) {
      return;
    }

    crmFetch(`${apiBaseUrl}/lead-sources?id=${id}`, {
      method: 'DELETE'
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Lead source deleted successfully."));
          fetchSources();
        } else {
          toast.error(data.error || 'Failed to delete lead source.');
        }
      })
      .catch(err => {
        console.error('Error deleting lead source:', err);
        toast.error(_t("Network error while deleting."));
      });
  };

  const filteredSources = sources.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900">{_t("Lead Sources")}</h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">{_t("Manage where your leads come from")}</p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
            <Input
              type="text"
              placeholder={_t("Search sources...")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9 bg-white"
            />
          </div>
          <Button onClick={openAddModal} className="gap-2 h-9">
            <Plus className="h-4 w-4" />
            <span>{_t("Add Source")}</span>
          </Button>
        </div>
      </div>

      {/* Main Content Table Card */}
      <Card className="overflow-hidden border border-neutral-200/80 shadow-xs">
        {loading ? (
          <div className="p-12 text-center text-sm text-neutral-500">
            {_t("Loading lead sources...")}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12 text-center">#</TableHead>
                <TableHead>{_t("Source Name")}</TableHead>
                <TableHead>{_t("Created At")}</TableHead>
                <TableHead className="text-right">{_t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSources.length > 0 ? (
                filteredSources.map((source, idx) => (
                  <TableRow key={source.id}>
                    <TableCell className="font-mono text-xs text-neutral-400 text-center w-12">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="font-medium text-neutral-900">
                      {source.name}
                    </TableCell>
                    <TableCell className="text-neutral-500 text-xs sm:text-sm">
                      {new Date(source.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => openEditModal(source)}
                          title={_t("Edit")}
                          className="h-8 w-8 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => handleDelete(source.id, source.name)}
                          title={_t("Delete")}
                          className="h-8 w-8 text-neutral-500 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="h-32 text-center text-neutral-500 text-sm">
                    {_t("No lead sources found. Add one to get started.")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Add / Edit Dialog */}
      <Dialog open={isModalOpen} onClose={closeModal} maxWidth="sm">
        <DialogHeader>
          <DialogTitle>
            {modalMode === 'add' ? _t("Add Lead Source") : _t("Edit Lead Source")}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-600">
              {_t("Source Name *")}
            </label>
            <Input
              type="text"
              required
              placeholder={_t("e.g. Website, Referral, Partner")}
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="bg-white"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeModal}>
              {_t("Cancel")}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? _t("Saving...") : (modalMode === 'add' ? 'Add Source' : 'Save Changes')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
};

export default LeadSources;
