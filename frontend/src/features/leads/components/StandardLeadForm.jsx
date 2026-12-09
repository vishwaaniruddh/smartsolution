import { useAuth } from '../../../context/AuthContext';
import React, { useState, useEffect } from 'react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { AlertCircle, Tag, Check, Sparkles, GitMerge, Sliders, ShieldCheck, ShieldAlert, ShieldX, Percent } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';

const validateEmail = (email) => {
  if (!email) return true;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
};

const validatePhone = (phone) => {
  if (!phone) return true;
  const trimmed = phone.trim();
  const phoneRegex = /^\+?[0-9\s\-()]{7,15}$/;
  if (phoneRegex.test(trimmed)) {
    const digitsOnly = trimmed.replace(/[^0-9]/g, '');
    return digitsOnly.length >= 7 && digitsOnly.length <= 15;
  }
  return false;
};

const PRESET_TAGS = ['VIP', 'Enterprise', 'Urgent', 'Follow-up', 'High Budget', 'Referral'];

const StandardLeadForm = ({
  initialData = null,
  onSubmit,
  onCancel,
  agentsList = ['Unassigned', 'Emily Davis', 'Alex Lee'],
  showAgentAssignment = true,
  currencySymbol = '₹',
  loading = false
}) => {
  const { t: _t } = useI18n();
  const [form, setForm] = useState({
    name: '',
    email: '',
    contact_number: '',
    source: 'Website',
    status: 'New',
    territory: '',
    value: '',
    discount_percent: '',
    credit_terms: 'Standard (Net 30)',
    approval_status: 'None',
    agent: 'Unassigned',
    delegation_status: 'None',
    remarks: '',
    tags: '',
    competitor: ''
  });

  const [errors, setErrors] = useState({});
  const [sources, setSources] = useState([]);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [ignoreDuplicate, setIgnoreDuplicate] = useState(false);
  const [customFieldsDef, setCustomFieldsDef] = useState([]);
  const [customValues, setCustomValues] = useState({});
  const [availableTags, setAvailableTags] = useState([]);
  const [availableTerritories, setAvailableTerritories] = useState([]);

  useEffect(() => {
    crmFetch(`${apiBaseUrl}/territories`)
      .then(res => res.json())
      .then(data => {
        if (data && data.success && Array.isArray(data.data)) {
          setAvailableTerritories(data.data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    crmFetch(`${apiBaseUrl}/tags`)
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.data) && data.data.length > 0) {
          setAvailableTags(data.data);
        }
      })
      .catch(err => console.error('Error fetching tags:', err));
  }, []);

  useEffect(() => {
    crmFetch(`${apiBaseUrl}/custom-fields`)
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.data)) {
          setCustomFieldsDef(data.data);
        }
      })
      .catch(err => console.error('Error fetching custom fields:', err));
  }, []);

  useEffect(() => {
    crmFetch(`${apiBaseUrl}/lead-sources`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data && data.data.length > 0) {
          const names = data.data.map(item => item.name);
          setSources(names);
          if (!initialData) {
            setForm(prev => {
              if (!names.includes(prev.source)) {
                return { ...prev, source: names[0] };
              }
              return prev;
            });
          }
        } else {
          setSources(['Website', 'Referral', 'LinkedIn', 'Partner', 'Cold Call', 'Other']);
        }
      })
      .catch(() => {
        setSources(['Website', 'Referral', 'LinkedIn', 'Partner', 'Cold Call', 'Other']);
      });
  }, [initialData]);

  useEffect(() => {
    if (initialData) {
      setForm({
        name: initialData.name || '',
        email: initialData.email || '',
        contact_number: initialData.contact_number || '',
        source: initialData.source || 'Website',
        status: initialData.status || 'New',
        territory: initialData.territory || '',
        value: initialData.value !== undefined && initialData.value !== null ? initialData.value.toString() : '',
        discount_percent: initialData.discount_percent !== undefined && initialData.discount_percent !== null ? initialData.discount_percent.toString() : '',
        credit_terms: initialData.credit_terms || 'Standard (Net 30)',
        approval_status: initialData.approval_status || 'None',
        agent: initialData.agent || 'Unassigned',
        delegation_status: initialData.delegation_status || 'None',
        remarks: initialData.remarks || '',
        tags: initialData.tags || '',
        competitor: initialData.competitor || ''
      });

      let initialCustom = {};
      if (initialData.custom_fields) {
        if (typeof initialData.custom_fields === 'string') {
          try {
            initialCustom = JSON.parse(initialData.custom_fields) || {};
          } catch (e) {
            initialCustom = {};
          }
        } else if (typeof initialData.custom_fields === 'object') {
          initialCustom = { ...initialData.custom_fields };
        }
      }
      setCustomValues(initialCustom);
    } else {
      setCustomValues({});
    }
  }, [initialData]);

  // Debounced duplicate check when email or phone changes
  useEffect(() => {
    setIgnoreDuplicate(false);
    const emailToTest = (form.email || '').trim();
    const phoneToTest = (form.contact_number || '').trim();

    if (!emailToTest && !phoneToTest) {
      setDuplicateWarning(null);
      return;
    }

    const timer = setTimeout(() => {
      crmFetch(`${apiBaseUrl}/leads?action=check_duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailToTest || null,
          contact_number: phoneToTest || null,
          exclude_id: initialData?.id || 0
        })
      })
        .then(res => res.json())
        .then(data => {
          if (data.success && data.is_duplicate && data.existing_lead) {
            setDuplicateWarning(data.existing_lead);
          } else {
            setDuplicateWarning(null);
          }
        })
        .catch(() => setDuplicateWarning(null));
    }, 400);

    return () => clearTimeout(timer);
  }, [form.email, form.contact_number, initialData?.id]);

  const handleMergeIntoExisting = (existingLeadId) => {
    const payload = {
      name: form.name.trim(),
      email: form.email.trim() || null,
      contact_number: form.contact_number.trim() || null,
      source: form.source,
      status: form.status,
      territory: form.territory ? form.territory.trim() : null,
      value: form.value ? parseFloat(form.value) : 0,
      discount_percent: form.discount_percent ? parseFloat(form.discount_percent) : 0,
      credit_terms: form.credit_terms || 'Standard (Net 30)',
      agent: form.agent,
      delegation_status: form.delegation_status,
      remarks: form.remarks ? form.remarks.trim() : null,
      tags: form.tags ? form.tags.trim() : null,
      competitor: form.competitor ? form.competitor.trim() : null,
      custom_fields: customValues,
      merge_with_existing: true,
      existing_lead_id: existingLeadId
    };
    onSubmit(payload);
  };

  const toggleTag = (tagName) => {
    const existing = form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [];
    let updated;
    const exists = existing.some(t => t.toLowerCase() === tagName.toLowerCase());
    if (exists) {
      updated = existing.filter(t => t.toLowerCase() !== tagName.toLowerCase());
    } else {
      updated = [...existing, tagName];
    }
    setForm({ ...form, tags: updated.join(', ') });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = {};
    if (!form.name || !form.name.trim()) {
      newErrors.name = 'Lead Name is required.';
    }

    if (form.email && !validateEmail(form.email)) {
      newErrors.email = 'Please enter a valid Email Address (e.g. name@domain.com).';
    }

    if (form.contact_number && !validatePhone(form.contact_number)) {
      newErrors.contact_number = 'Please enter a valid Contact Number (7-15 digits).';
    }

    // Validate required custom fields
    for (const field of customFieldsDef) {
      if (field.is_required) {
        const val = customValues[field.field_key];
        const isEmpty = val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0);
        if (isEmpty) {
          newErrors[`custom_${field.field_key}`] = `${field.field_label} is required.`;
        }
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    const payload = {
      name: form.name.trim(),
      email: form.email.trim() || null,
      contact_number: form.contact_number.trim() || null,
      source: form.source,
      status: form.status,
      territory: form.territory ? form.territory.trim() : null,
      value: form.value ? parseFloat(form.value) : 0,
      discount_percent: form.discount_percent ? parseFloat(form.discount_percent) : 0,
      credit_terms: form.credit_terms || 'Standard (Net 30)',
      agent: form.agent,
      delegation_status: form.delegation_status,
      remarks: form.remarks ? form.remarks.trim() : null,
      tags: form.tags ? form.tags.trim() : null,
      competitor: form.competitor ? form.competitor.trim() : null,
      custom_fields: customValues
    };

    onSubmit(payload);
  };

  const currentTags = form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [];

  return (
    <form onSubmit={handleSubmit}>
      <div className="modal-body space-y-4">
        {/* Live Duplicate Warning */}
        {duplicateWarning && !ignoreDuplicate && (
          <div className="p-3.5 bg-amber-50/90 border border-amber-300 rounded-xl text-xs text-amber-950 space-y-2.5 animate-in fade-in duration-150">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="font-bold text-amber-900">{_t("Potential Duplicate Lead Detected")}</div>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  {_t("A lead named")} <strong>"{duplicateWarning.name}"</strong> {_t("already exists with matching contact details (Status:")} <strong>{duplicateWarning.status}</strong>, Deal Value: <strong>{currencySymbol}{duplicateWarning.value || 0}</strong>, Assigned: <strong>{duplicateWarning.agent}</strong>).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-amber-200/60">
              <button
                type="button"
                onClick={() => handleMergeIntoExisting(duplicateWarning.id)}
                className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-md text-[11px] shadow-2xs transition-colors flex items-center gap-1 cursor-pointer"
                title={_t("Merge these values into the existing lead record")}
              >
                <GitMerge className="h-3 w-3" />
                <span>{_t("Merge into Existing Lead")}</span>
              </button>
              <button
                type="button"
                onClick={() => setIgnoreDuplicate(true)}
                className="px-2.5 py-1 bg-white hover:bg-neutral-50 text-neutral-700 border border-neutral-300 font-semibold rounded-md text-[11px] shadow-2xs transition-colors cursor-pointer"
                title={_t("Ignore duplicate warning and proceed with new record")}
              >
                {_t("Create Anyway")}
              </button>
            </div>
          </div>
        )}

        {/* Deal Governance Approval Status Banner */}
        {form.approval_status === 'Pending' && (
          <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-950 flex items-start gap-2.5 animate-in fade-in duration-150">
            <ShieldAlert className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-900">{_t("Managerial Approval Pending")}</span>
              <p className="text-[11px] text-amber-800 mt-0.5">
                {_t("This deal's commercial terms (value / discount / credit terms) are currently awaiting review by a Sales Manager or Admin before it can be converted or closed.")}
              </p>
            </div>
          </div>
        )}
        {form.approval_status === 'Approved' && (
          <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-950 flex items-start gap-2.5 animate-in fade-in duration-150">
            <ShieldCheck className="h-4 w-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-emerald-900">{_t("Deal Terms Approved")}</span>
              <p className="text-[11px] text-emerald-800 mt-0.5">
                {_t("Commercial governance sign-off has been granted by management. This deal is authorized to close.")}
              </p>
            </div>
          </div>
        )}
        {form.approval_status === 'Rejected' && (
          <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-950 flex items-start gap-2.5 animate-in fade-in duration-150">
            <ShieldX className="h-4 w-4 text-rose-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-rose-900">{_t("Deal Terms Rejected")}</span>
              <p className="text-[11px] text-rose-800 mt-0.5">
                {_t("Management rejected the requested discount or terms. Please adjust the terms or consult your manager.")}
              </p>
            </div>
          </div>
        )}

        <div className="form-group">
          <label className="form-label font-medium text-neutral-800 text-xs">
            {_t("Lead / Company Name")} <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            placeholder={_t("e.g. Acme Corporation")}
            className={`form-control ${errors.name ? 'border-red-500 focus:border-red-500' : ''}`}
            value={form.name}
            onChange={(e) => {
              setForm({ ...form, name: e.target.value });
              if (errors.name) setErrors({ ...errors, name: null });
            }}
          />
          {errors.name && <span className="text-xs text-red-500 mt-1 block">{errors.name}</span>}
        </div>

        <div className="form-row">
          <div className="form-group flex-1">
            <label className="form-label font-medium text-neutral-800 text-xs">{_t("Email Address")}</label>
            <input
              type="text"
              placeholder={_t("e.g. contact@acme.com")}
              className={`form-control ${errors.email ? 'border-red-500 focus:border-red-500' : ''}`}
              value={form.email}
              onChange={(e) => {
                setForm({ ...form, email: e.target.value });
                if (errors.email) setErrors({ ...errors, email: null });
              }}
            />
            {errors.email && <span className="text-xs text-red-500 mt-1 block">{errors.email}</span>}
          </div>

          <div className="form-group flex-1">
            <label className="form-label font-medium text-neutral-800 text-xs">{_t("Contact Number")}</label>
            <input
              type="text"
              placeholder="e.g. +91 9876543210"
              className={`form-control ${errors.contact_number ? 'border-red-500 focus:border-red-500' : ''}`}
              value={form.contact_number}
              onChange={(e) => {
                setForm({ ...form, contact_number: e.target.value });
                if (errors.contact_number) setErrors({ ...errors, contact_number: null });
              }}
            />
            {errors.contact_number && <span className="text-xs text-red-500 mt-1 block">{errors.contact_number}</span>}
          </div>
        </div>

        <div className="form-row">
          <div className="form-group flex-1">
            <label className="form-label font-medium text-neutral-800 text-xs">{_t("Lead Source")}</label>
            <select
              className="form-control"
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
            >
              {sources.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
              {form.source && !sources.includes(form.source) && (
                <option value={form.source}>{form.source}</option>
              )}
            </select>
          </div>

          <div className="form-group flex-1">
            <label className="form-label font-medium text-neutral-800 text-xs">{_t("Status / Stage")}</label>
            {(() => {
              const stageMap = {
                New: ['New', 'Contacted', 'Lost'],
                Contacted: ['Contacted', 'Qualified', 'Lost', 'New'],
                Qualified: ['Qualified', 'Closed', 'Lost', 'Contacted'],
                Closed: ['Closed', 'New'],
                Lost: ['Lost', 'New']
              };
              const normCurrent = (initialData?.status === 'Won' || initialData?.status === 'Closed-Won') ? 'Closed' : (initialData?.status === 'Closed-Lost' ? 'Lost' : (initialData?.status || 'New'));
              const validOptions = initialData ? (stageMap[normCurrent] || ['New', 'Contacted', 'Qualified', 'Closed', 'Lost']) : ['New', 'Contacted'];
              return (
                <select
                  className="form-control"
                  value={form.status === 'Won' ? 'Closed' : form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  {validOptions.map((st) => (
                    <option key={st} value={st}>
                      {st === 'Closed' ? _t("Closed-Won") : (st === 'Lost' ? 'Closed-Lost' : st)}
                      {initialData && st === normCurrent ? _t("(Current)") : ''}
                    </option>
                  ))}
                </select>
              );
            })()}
          </div>
        </div>

        <div className="form-row">
          <div className="form-group flex-1">
            <label className="form-label font-medium text-neutral-800 text-xs flex items-center justify-between">
              <span>{_t("Territory / Region")}</span>
              <span className="text-[10px] text-neutral-400 font-normal">{_t("Auto-detected if blank")}</span>
            </label>
            <select
              className="form-control"
              value={form.territory}
              onChange={(e) => setForm({ ...form, territory: e.target.value })}
            >
              <option value="">{_t("Auto-Detect / Select Region...")}</option>
              {availableTerritories.map(t => (
                <option key={t.id || t.code} value={t.code || t.name}>
                  {t.name} ({t.code}) {t.assigned_agent ? `• Rep: ${t.assigned_agent}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group flex-1">
            <label className="form-label font-medium text-neutral-800 text-xs">{_t("Estimated Value (")}{currencySymbol})</label>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="e.g. 25000.00"
              className="form-control"
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
            />
          </div>
        </div>

        {/* Commercial Terms & Governance (Discounts & Credit Terms) */}
        <div className="form-row">
          <div className="form-group flex-1">
            <label className="form-label font-medium text-neutral-800 text-xs flex items-center justify-between">
              <span>{_t("Proposed Discount (%)")}</span>
              <span className="text-[10px] text-neutral-400 font-normal">{_t(">15% triggers sign-off")}</span>
            </label>
            <div className="relative">
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                placeholder="0.0"
                className="form-control pr-7"
                value={form.discount_percent}
                onChange={(e) => setForm({ ...form, discount_percent: e.target.value })}
              />
              <span className="absolute right-2.5 top-2.5 text-xs text-neutral-400">%</span>
            </div>
          </div>

          <div className="form-group flex-1">
            <label className="form-label font-medium text-neutral-800 text-xs flex items-center justify-between">
              <span>{_t("Payment Credit Terms")}</span>
              <span className="text-[10px] text-neutral-400 font-normal">{_t("Extended terms need review")}</span>
            </label>
            <select
              className="form-control"
              value={form.credit_terms}
              onChange={(e) => setForm({ ...form, credit_terms: e.target.value })}
            >
              <option value="Standard (Net 30)">{_t("Standard (Net 30)")}</option>
              <option value="Immediate / Due on Receipt">{_t("Immediate / Due on Receipt")}</option>
              <option value="Net 60 (Manager Approval Required)">{_t("Net 60 (Manager Approval Required)")}</option>
              <option value="Net 90 (Finance Sign-Off Required)">{_t("Net 90 (Finance Sign-Off Required)")}</option>
              <option value="Custom Milestone Terms">{_t("Custom Milestone Terms")}</option>
            </select>
          </div>
        </div>

        {/* Tags / Labels */}
        <div className="form-group">
          <label className="form-label font-medium text-neutral-800 text-xs flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Tag className="h-3 w-3 text-blue-600" />
              {_t("Tags & Labels")}
            </span>
            <span className="text-neutral-400 font-normal">{_t("Click color badges to toggle")}</span>
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {(availableTags.length > 0 ? availableTags : PRESET_TAGS.map(name => ({ name, color: '#2563eb', bg_color: '#eff6ff' }))).map(t => {
              const tagName = typeof t === 'string' ? t : t.name;
              const tagColor = t.color || '#2563eb';
              const tagBg = t.bg_color || '#eff6ff';
              const active = currentTags.some(ct => ct.toLowerCase() === tagName.toLowerCase());

              return (
                <button
                  type="button"
                  key={tagName}
                  onClick={() => toggleTag(tagName)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-all cursor-pointer flex items-center gap-1.5 font-medium ${
                    active 
                      ? 'shadow-xs ring-1 ring-offset-1 font-semibold' 
                      : 'hover:opacity-90 opacity-75'
                  }`}
                  style={{
                    backgroundColor: active ? tagColor : tagBg,
                    color: active ? '#ffffff' : tagColor,
                    borderColor: tagColor
                  }}
                >
                  {active && <Check className="h-3 w-3 stroke-[3]" />}
                  <span>{tagName}</span>
                </button>
              );
            })}
          </div>
          <input
            type="text"
            placeholder={_t("Custom comma-separated tags (e.g. Priority, West Coast)")}
            className="form-control text-xs"
            value={form.tags}
            onChange={(e) => setForm({ ...form, tags: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label className="form-label font-medium text-neutral-800 text-xs">{_t("Remarks / Notes")}</label>
          <textarea
            rows="2"
            placeholder={_t("General remarks, background notes, customer requirements...")}
            className="form-control text-xs"
            style={{ resize: 'vertical' }}
            value={form.remarks || ''}
            onChange={(e) => setForm({ ...form, remarks: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label className="form-label font-medium text-neutral-800 text-xs">{_t("Identified Competitor (Optional)")}</label>
          <input
            type="text"
            placeholder={_t("e.g. Competitor X, Internal Tool, Incumbent Agency")}
            className="form-control text-xs"
            value={form.competitor || ''}
            onChange={(e) => setForm({ ...form, competitor: e.target.value })}
          />
        </div>

        {/* Dynamic Tenant Custom Fields */}
        {customFieldsDef.length > 0 && (
          <div className="pt-3 border-t border-neutral-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-neutral-800 uppercase tracking-wider flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 text-blue-600" />
                {_t("Custom Attributes")}
              </label>
              <span className="text-[11px] text-neutral-400">{_t("Tenant-specific fields")}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {customFieldsDef.map((field) => {
                const key = field.field_key;
                const err = errors[`custom_${key}`];
                const isFullWidth = field.field_type === 'textarea' || field.field_type === 'multiselect';

                return (
                  <div key={field.id || key} className={`form-group ${isFullWidth ? 'col-span-full' : ''}`}>
                    <label className="form-label font-medium text-neutral-800 text-xs flex items-center justify-between mb-1">
                      <span>
                        {field.field_label} {field.is_required ? <span className="text-red-500">*</span> : null}
                      </span>
                      <span className="text-[10px] text-neutral-400 capitalize">{field.field_type}</span>
                    </label>

                    {/* text */}
                    {field.field_type === 'text' && (
                      <input
                        type="text"
                        placeholder={field.placeholder || `Enter ${field.field_label.toLowerCase()}...`}
                        className={`form-control text-xs ${err ? 'border-red-500 focus:border-red-500' : ''}`}
                        value={customValues[key] ?? ''}
                        onChange={(e) => {
                          setCustomValues({ ...customValues, [key]: e.target.value });
                          if (err) setErrors({ ...errors, [`custom_${key}`]: null });
                        }}
                      />
                    )}

                    {/* number */}
                    {field.field_type === 'number' && (
                      <input
                        type="number"
                        step="any"
                        placeholder={field.placeholder || '0'}
                        className={`form-control text-xs ${err ? 'border-red-500 focus:border-red-500' : ''}`}
                        value={customValues[key] ?? ''}
                        onChange={(e) => {
                          setCustomValues({ ...customValues, [key]: e.target.value });
                          if (err) setErrors({ ...errors, [`custom_${key}`]: null });
                        }}
                      />
                    )}

                    {/* date */}
                    {field.field_type === 'date' && (
                      <input
                        type="date"
                        className={`form-control text-xs ${err ? 'border-red-500 focus:border-red-500' : ''}`}
                        value={customValues[key] ?? ''}
                        onChange={(e) => {
                          setCustomValues({ ...customValues, [key]: e.target.value });
                          if (err) setErrors({ ...errors, [`custom_${key}`]: null });
                        }}
                      />
                    )}

                    {/* select */}
                    {field.field_type === 'select' && (
                      <select
                        className={`form-control text-xs ${err ? 'border-red-500 focus:border-red-500' : ''}`}
                        value={customValues[key] ?? ''}
                        onChange={(e) => {
                          setCustomValues({ ...customValues, [key]: e.target.value });
                          if (err) setErrors({ ...errors, [`custom_${key}`]: null });
                        }}
                      >
                        <option value="">{field.placeholder || '-- Select Option --'}</option>
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    )}

                    {/* multiselect */}
                    {field.field_type === 'multiselect' && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {(field.options || []).map((opt) => {
                          const curArr = Array.isArray(customValues[key]) ? customValues[key] : [];
                          const isSel = curArr.includes(opt);
                          return (
                            <button
                              type="button"
                              key={opt}
                              onClick={() => {
                                const next = isSel ? curArr.filter(x => x !== opt) : [...curArr, opt];
                                setCustomValues({ ...customValues, [key]: next });
                                if (err) setErrors({ ...errors, [`custom_${key}`]: null });
                              }}
                              className={`text-xs px-2.5 py-1 rounded-md border transition-all cursor-pointer flex items-center gap-1 ${
                                isSel
                                  ? 'bg-blue-600 text-white border-blue-600 font-medium'
                                  : 'bg-neutral-50 text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                              }`}
                            >
                              {isSel && <Check className="h-3 w-3" />}
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* textarea */}
                    {field.field_type === 'textarea' && (
                      <textarea
                        rows="2"
                        placeholder={field.placeholder || `Enter ${field.field_label.toLowerCase()}...`}
                        className={`form-control text-xs ${err ? 'border-red-500 focus:border-red-500' : ''}`}
                        style={{ resize: 'vertical' }}
                        value={customValues[key] ?? ''}
                        onChange={(e) => {
                          setCustomValues({ ...customValues, [key]: e.target.value });
                          if (err) setErrors({ ...errors, [`custom_${key}`]: null });
                        }}
                      />
                    )}

                    {/* checkbox */}
                    {field.field_type === 'checkbox' && (
                      <label className="flex items-center gap-2 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-neutral-300 text-blue-600 focus:ring-blue-500"
                          checked={!!customValues[key]}
                          onChange={(e) => {
                            setCustomValues({ ...customValues, [key]: e.target.checked });
                            if (err) setErrors({ ...errors, [`custom_${key}`]: null });
                          }}
                        />
                        <span className="text-xs text-neutral-700">{field.placeholder || 'Yes / Enabled'}</span>
                      </label>
                    )}

                    {err && <span className="text-xs text-red-500 mt-1 block">{err}</span>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {showAgentAssignment && (
          <div className="form-row">
            <div className="form-group flex-1">
              <label className="form-label font-medium text-neutral-800 text-xs">{_t("Assign Agent")}</label>
              <select
                className="form-control"
                value={form.agent}
                onChange={(e) => {
                  const agent = e.target.value;
                  const status = agent === 'Unassigned' ? 'None' : 'Pending';
                  setForm({ ...form, agent, delegation_status: status });
                }}
              >
                {agentsList.map(a => <option key={a}>{a}</option>)}
              </select>
            </div>

            {form.agent !== 'Unassigned' && (
              <div className="form-group flex-1">
                <label className="form-label font-medium text-neutral-800 text-xs">{_t("Delegation Status")}</label>
                <select
                  className="form-control"
                  value={form.delegation_status}
                  onChange={(e) => setForm({ ...form, delegation_status: e.target.value })}
                >
                  <option value="Pending">{_t("Pending")}</option>
                  <option value="Accepted">{_t("Accepted")}</option>
                  <option value="Rejected">{_t("Rejected")}</option>
                </select>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="modal-footer flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
        <button type="button" className="modal-btn secondary text-xs" onClick={onCancel}>
          {_t("Cancel")}
        </button>
        <button type="submit" className="modal-btn primary text-xs" disabled={loading}>
          {loading ? _t("Saving...") : initialData ? 'Update Lead' : 'Create Lead'}
        </button>
      </div>
    </form>
  );
};

export default StandardLeadForm;
