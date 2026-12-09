import React, { useState, useEffect } from 'react';
import { 
  Tag, Plus, Edit2, Trash2, Sparkles, Check, Search, 
  Users, Palette, Info, X, AlertCircle, RefreshCw 
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import {
  Card,
  Button,
  Input,
  Dialog,
  DialogHeader,
  DialogTitle
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const COLOR_PALETTE = [
  { name: 'Red', color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
  { name: 'Orange', color: '#ea580c', bg: '#fff7ed', border: '#fed7aa' },
  { name: 'Amber', color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
  { name: 'Emerald', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
  { name: 'Cyan', color: '#0891b2', bg: '#ecfeff', border: '#a5f3fc' },
  { name: 'Blue', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  { name: 'Indigo', color: '#4f46e5', bg: '#eef2ff', border: '#c7d2fe' },
  { name: 'Violet', color: '#7c3aed', bg: '#f5f3ff', border: '#ddd6fe' },
  { name: 'Pink', color: '#db2777', bg: '#fdf2f8', border: '#fbcfe8' },
  { name: 'Slate', color: '#475569', bg: '#f8fafc', border: '#cbd5e1' }
];

const Tags = () => {
  const { t: _t } = useI18n();
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTag, setEditingTag] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    color: '#3b82f6',
    bg_color: '#eff6ff',
    description: ''
  });

  const fetchTags = async () => {
    setLoading(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/tags`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setTags(data.data);
      } else {
        setTags([]);
      }
    } catch (err) {
      console.error('Error fetching tags:', err);
      setErrorMsg('Failed to fetch tags.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTags();
  }, []);

  const openCreateModal = () => {
    setEditingTag(null);
    setFormData({
      name: '',
      color: '#2563eb',
      bg_color: '#eff6ff',
      description: ''
    });
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const openEditModal = (tag) => {
    setEditingTag(tag);
    setFormData({
      name: tag.name,
      color: tag.color || '#2563eb',
      bg_color: tag.bg_color || '#eff6ff',
      description: tag.description || ''
    });
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handlePaletteSelect = (pal) => {
    setFormData(prev => ({
      ...prev,
      color: pal.color,
      bg_color: pal.bg
    }));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setErrorMsg('Tag name is required.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    const isEdit = !!editingTag;
    const url = `${apiBaseUrl}/tags`;
    const method = isEdit ? 'PUT' : 'POST';
    const payload = isEdit 
      ? { ...formData, id: editingTag.id, name: formData.name.trim() }
      : { ...formData, name: formData.name.trim() };

    try {
      const res = await crmFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg(data.message || (isEdit ? 'Tag updated!' : 'Tag created!'));
        setTimeout(() => setSuccessMsg(null), 3000);
        setIsModalOpen(false);
        fetchTags();
      } else {
        setErrorMsg(data.error || 'Failed to save tag.');
      }
    } catch (err) {
      setErrorMsg('Network error while saving tag.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTag = async (tag) => {
    const confirmMsg = tag.lead_count > 0 
      ? `Are you sure you want to delete the tag "${tag.name}"? It is currently associated with ${tag.lead_count} lead(s).`
      : `Are you sure you want to delete the tag "${tag.name}"?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await crmFetch(`${apiBaseUrl}/tags?id=${tag.id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg(data.message || 'Tag deleted successfully');
        setTimeout(() => setSuccessMsg(null), 3000);
        fetchTags();
      } else {
        setErrorMsg(data.error || 'Failed to delete tag');
      }
    } catch (err) {
      setErrorMsg('Network error while deleting tag');
    }
  };

  const handleLoadPresets = async () => {
    try {
      const res = await crmFetch(`${apiBaseUrl}/tags?action=load_presets`, {
        method: 'POST'
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg(data.message || 'Standard sales tags loaded successfully');
        setTimeout(() => setSuccessMsg(null), 3000);
        fetchTags();
      } else {
        setErrorMsg(data.error || 'Failed to load presets');
      }
    } catch (err) {
      setErrorMsg('Network error loading standard tags');
    }
  };

  const filteredTags = tags.filter(t => 
    t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (t.description && t.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900">
              {_t("Lead Tags & Labels")}
            </h1>
            <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-blue-50 text-blue-700 border border-blue-200">
              {tags.length} {_t("Active Labels")}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            {_t("Categorize leads, segment high-priority deals, and color-code pipelines across your sales workspace.")}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            onClick={handleLoadPresets}
            className="text-xs gap-1.5 bg-white hover:bg-neutral-50 border-neutral-200 shadow-2xs"
            title={_t("Populate standard enterprise tag labels")}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>{_t("Load Standard Tags")}</span>
          </Button>

          <Button
            onClick={openCreateModal}
            className="text-xs gap-1.5 shadow-xs"
          >
            <Plus className="h-4 w-4" />
            <span>{_t("Create Tag")}</span>
          </Button>
        </div>
      </div>

      {/* Notifications */}
      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
          <Check className="h-4 w-4 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Search & Stats Bar */}
      <Card className="p-4 bg-white border border-neutral-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
            <Input
              type="text"
              placeholder={_t("Search tags or descriptions...")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9 text-xs bg-neutral-50/50"
            />
          </div>

          <div className="text-xs text-neutral-500 flex items-center gap-3">
            <span>{_t("Showing")} <strong>{filteredTags.length}</strong> {_t("of")} {tags.length} {_t("tags")}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={fetchTags}
              className="h-8 px-2 text-neutral-500 hover:text-neutral-800"
              title={_t("Refresh tags list")}
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Tags Grid */}
      {loading ? (
        <div className="p-12 text-center text-sm text-neutral-400">
          {_t("Loading tags and labels directory...")}
        </div>
      ) : filteredTags.length === 0 ? (
        <div className="p-12 text-center bg-white border border-neutral-200/80 rounded-xl">
          <Tag className="h-10 w-10 text-neutral-300 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-neutral-800">{_t("No Tags Found")}</h3>
          <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
            {searchTerm ? 'No tags matched your search filter.' : 'Get started by creating custom tags or loading standard sales tags.'}
          </p>
          {!searchTerm && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button size="sm" onClick={handleLoadPresets} variant="outline" className="text-xs gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                {_t("Load Standard Tags")}
              </Button>
              <Button size="sm" onClick={openCreateModal} className="text-xs gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                {_t("Create Tag")}
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredTags.map((tag) => {
            const textColor = tag.color || '#2563eb';
            const bgColor = tag.bg_color || '#eff6ff';

            return (
              <Card 
                key={tag.id}
                className="p-4 bg-white border border-neutral-200/80 hover:border-neutral-300 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span 
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shadow-2xs border"
                      style={{
                        color: textColor,
                        backgroundColor: bgColor,
                        borderColor: `${textColor}33`
                      }}
                    >
                      <Tag className="h-3 w-3" />
                      <span>{tag.name}</span>
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditModal(tag)}
                        className="p-1 text-neutral-400 hover:text-neutral-700 rounded transition-colors cursor-pointer"
                        title={_t("Edit Tag")}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteTag(tag)}
                        className="p-1 text-neutral-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                        title={_t("Delete Tag")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-neutral-600 min-h-[36px] line-clamp-2 mt-1">
                    {tag.description || <span className="text-neutral-400 italic">{_t("No description provided")}</span>}
                  </p>
                </div>

                <div className="pt-3 mt-3 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-500">
                  <div className="flex items-center gap-1.5">
                    <Users className="h-3 w-3 text-neutral-400" />
                    <span><strong>{tag.lead_count || 0}</strong> {_t("deals tagged")}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span 
                      className="h-2 w-2 rounded-full inline-block" 
                      style={{ backgroundColor: textColor }}
                    />
                    <span className="font-mono text-[10px] text-neutral-400">{textColor}</span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT TAG MODAL */}
      <Dialog open={isModalOpen} onClose={() => setIsModalOpen(false)} maxWidth="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-neutral-900">
            <Tag className="h-4 w-4 text-blue-600" />
            <span>{editingTag ? _t("Edit Tag / Label") : _t("Create New Tag / Label")}</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleFormSubmit} className="space-y-4 pt-2">
          {errorMsg && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Tag Name Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-700">
              {_t("Tag Name")} <span className="text-red-500">*</span>
            </label>
            <Input
              type="text"
              required
              placeholder={_t("e.g. VIP, Enterprise, High Budget, Follow-up")}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="text-xs"
            />
          </div>

          {/* Live Preview */}
          <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200/60 flex items-center justify-between">
            <span className="text-xs text-neutral-500 font-medium">{_t("Badge Preview:")}</span>
            <span 
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shadow-2xs border"
              style={{
                color: formData.color,
                backgroundColor: formData.bg_color,
                borderColor: `${formData.color}33`
              }}
            >
              <Tag className="h-3 w-3" />
              <span>{formData.name.trim() || 'Label Preview'}</span>
            </span>
          </div>

          {/* Color Palette Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-700 flex items-center justify-between">
              <span>{_t("Color Theme")}</span>
              <span className="text-[10px] text-neutral-400 lowercase font-normal">{_t("Click a swatch to apply")}</span>
            </label>
            <div className="grid grid-cols-5 gap-2 pt-1">
              {COLOR_PALETTE.map((pal) => {
                const isSelected = formData.color.toLowerCase() === pal.color.toLowerCase();
                return (
                  <button
                    type="button"
                    key={pal.name}
                    onClick={() => handlePaletteSelect(pal)}
                    className={`h-8 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                      isSelected ? 'ring-2 ring-neutral-900 ring-offset-1 scale-105 shadow-xs font-bold' : 'hover:scale-102'
                    }`}
                    style={{
                      backgroundColor: pal.bg,
                      borderColor: pal.border,
                      color: pal.color
                    }}
                    title={pal.name}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" />}
                    {!isSelected && <span className="text-[11px] font-medium">{pal.name}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Hex Color Override */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-neutral-600">{_t("Text & Border Color")}</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  className="h-8 w-10 p-0.5 rounded border border-neutral-300 cursor-pointer bg-white"
                />
                <Input
                  type="text"
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  className="text-xs font-mono h-8"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-neutral-600">{_t("Background Tint")}</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={formData.bg_color}
                  onChange={(e) => setFormData({ ...formData, bg_color: e.target.value })}
                  className="h-8 w-10 p-0.5 rounded border border-neutral-300 cursor-pointer bg-white"
                />
                <Input
                  type="text"
                  value={formData.bg_color}
                  onChange={(e) => setFormData({ ...formData, bg_color: e.target.value })}
                  className="text-xs font-mono h-8"
                />
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-700">
              {_t("Description (Optional)")}
            </label>
            <textarea
              rows="2"
              placeholder={_t("e.g. Leads requiring quotation discounts or customized proposals...")}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full text-xs rounded-lg border border-neutral-300 p-2.5 focus:outline-none focus:ring-1 focus:ring-neutral-900"
            />
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(false)}
              className="text-xs"
            >
              {_t("Cancel")}
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="text-xs"
            >
              {saving ? _t("Saving...") : editingTag ? 'Save Changes' : 'Create Tag'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

export default Tags;

