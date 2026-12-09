import React, { useState, useEffect } from 'react';
import { 
  Building2, UserCheck, Briefcase, ArrowRight, Check, 
  Sparkles, AlertCircle, Loader2, X, DollarSign, Building, Phone, Mail
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Button,
  Input
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const LeadConvertModal = ({ isOpen, onClose, lead, onConversionSuccess, currencySymbol = '₹' }) => {
  const { t: _t } = useI18n();
  if (!isOpen || !lead) return null;

  const [accountsList, setAccountsList] = useState([]);
  const [contactsList, setContactsList] = useState([]);
  const [loadingLookups, setLoadingLookups] = useState(true);

  // Form states
  const [accountMode, setAccountMode] = useState('new'); // 'new' or 'existing'
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [newAccountName, setNewAccountName] = useState('');
  const [newAccountIndustry, setNewAccountIndustry] = useState('Technology');

  const [contactMode, setContactMode] = useState('new'); // 'new' or 'existing'
  const [selectedContactId, setSelectedContactId] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [jobTitle, setJobTitle] = useState('Decision Maker');

  const [dealName, setDealName] = useState('');
  const [dealValue, setDealValue] = useState('');
  const [dealStage, setDealStage] = useState('Closed'); // 'Closed' (Won) or 'Qualified'

  const [converting, setConverting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successData, setSuccessData] = useState(null);

  // Initialize defaults from lead
  useEffect(() => {
    if (lead) {
      // Parse name into first/last
      const parts = (lead.name || '').trim().split(/\s+/);
      setFirstName(parts[0] || 'Contact');
      setLastName(parts.slice(1).join(' ') || '');

      const probableCompany = lead.company_name || lead.account_name || lead.name;
      setNewAccountName(probableCompany);
      setDealName(`${probableCompany} - Deal`);
      setDealValue(lead.value !== undefined ? String(lead.value) : '0');
      setDealStage('Closed');
      setErrorMsg(null);
      setSuccessData(null);
    }
  }, [lead]);

  // Load accounts and contacts for lookup
  useEffect(() => {
    setLoadingLookups(true);
    Promise.all([
      crmFetch(`${apiBaseUrl}/accounts`).then(r => r.json()).catch(() => ({ success: false })),
      crmFetch(`${apiBaseUrl}/contacts`).then(r => r.json()).catch(() => ({ success: false }))
    ]).then(([accRes, conRes]) => {
      if (accRes.success && Array.isArray(accRes.data)) {
        setAccountsList(accRes.data);
      }
      if (conRes.success && Array.isArray(conRes.data)) {
        setContactsList(conRes.data);
      }
    }).finally(() => {
      setLoadingLookups(false);
    });
  }, [isOpen]);

  const handleConvertSubmit = async (e) => {
    e.preventDefault();
    setConverting(true);
    setErrorMsg(null);

    const payload = {
      lead_id: lead.id,
      account_id: accountMode === 'existing' && selectedAccountId ? parseInt(selectedAccountId) : null,
      company_name: accountMode === 'new' ? newAccountName.trim() : null,
      industry: accountMode === 'new' ? newAccountIndustry : null,
      contact_id: contactMode === 'existing' && selectedContactId ? parseInt(selectedContactId) : null,
      contact_first_name: firstName.trim(),
      contact_last_name: lastName.trim(),
      job_title: jobTitle.trim(),
      deal_name: dealName.trim(),
      deal_value: parseFloat(dealValue) || 0,
      deal_stage: dealStage
    };

    try {
      const res = await crmFetch(`${apiBaseUrl}/leads?action=convert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.success) {
        setSuccessData(data.data);
        if (onConversionSuccess) onConversionSuccess(data.data);
      } else {
        setErrorMsg(data.error || 'Failed to convert lead.');
      }
    } catch (err) {
      setErrorMsg('Network error while converting lead.');
    } finally {
      setConverting(false);
    }
  };

  return (
    <Dialog open={isOpen} onClose={onClose} maxWidth="5xl">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-lg font-bold text-neutral-900">
          <Sparkles className="h-5 w-5 text-amber-500" />
          <span>{_t("Convert Lead:")} {lead.name}</span>
        </DialogTitle>
        <DialogDescription className="text-xs sm:text-sm text-neutral-500">
          {_t("Transform this unqualified lead into linked records: an")} <strong>{_t("Account (Company)")}</strong>, a <strong>{_t("Contact (Person)")}</strong>, and an <strong>{_t("Opportunity (Deal)")}</strong>.
        </DialogDescription>
      </DialogHeader>

      {/* Success View */}
      {successData ? (
        <div className="py-6 px-2 text-center space-y-4 animate-in fade-in zoom-in-95">
          <div className="h-12 w-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
            <Check className="h-6 w-6 stroke-[3]" />
          </div>

          <div>
            <h3 className="text-base font-bold text-neutral-900">{_t("Lead Converted Successfully!")}</h3>
            <p className="text-xs text-neutral-500 mt-1 max-w-md mx-auto">
              {_t("The lead record has been graduated into your primary CRM directory.")}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 max-w-xl mx-auto pt-2 text-left">
            <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200/80">
              <span className="text-[10px] text-neutral-400 font-semibold uppercase tracking-wider block">{_t("🏢 Account")}</span>
              <span className="text-xs font-bold text-neutral-900 block truncate mt-0.5">
                {successData.company_name || 'Associated Account'}
              </span>
              <span className="text-[10px] text-emerald-600 font-medium">{_t("Created / Linked")}</span>
            </div>

            <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200/80">
              <span className="text-[10px] text-neutral-400 font-semibold uppercase tracking-wider block">{_t("👤 Contact")}</span>
              <span className="text-xs font-bold text-neutral-900 block truncate mt-0.5">
                {firstName} {lastName}
              </span>
              <span className="text-[10px] text-emerald-600 font-medium">{_t("Created / Linked")}</span>
            </div>

            <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200/80">
              <span className="text-[10px] text-neutral-400 font-semibold uppercase tracking-wider block">{_t("💼 Deal")}</span>
              <span className="text-xs font-bold text-neutral-900 block truncate mt-0.5">
                {currencySymbol}{parseFloat(successData.deal_value || 0).toLocaleString()}
              </span>
              <span className="text-[10px] text-blue-600 font-medium">{_t("Stage:")} {successData.deal_stage}</span>
            </div>
          </div>

          <div className="pt-4 flex justify-center">
            <Button onClick={onClose} className="text-xs px-6 shadow-xs">
              {_t("Done & Return to Leads")}
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleConvertSubmit} className="space-y-4 pt-2 text-xs">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Architecture Mapping Diagram Preview */}
          <div className="p-3.5 bg-gradient-to-r from-neutral-50 via-blue-50/50 to-neutral-50 rounded-xl border border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-neutral-700">
            <div className="flex items-center gap-2 font-semibold text-xs sm:text-sm">
              <span className="px-2.5 py-1 rounded-lg bg-white border border-neutral-200 text-neutral-900 shadow-2xs">
                {_t("Lead #")}{lead.id}: {lead.name}
              </span>
              <ArrowRight className="h-4 w-4 text-neutral-400" />
            </div>

            <div className="flex items-center gap-2 font-medium text-xs sm:text-sm">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 font-semibold shadow-2xs">
                <Building2 className="h-3.5 w-3.5" /> {_t("Account")}
              </span>
              <span className="text-neutral-400 font-bold">+</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-semibold shadow-2xs">
                <UserCheck className="h-3.5 w-3.5" /> {_t("Contact")}
              </span>
              <span className="text-neutral-400 font-bold">+</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold shadow-2xs">
                <Briefcase className="h-3.5 w-3.5" /> {_t("Deal")}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* STEP 1: ACCOUNT (COMPANY) */}
            <div className="p-4 bg-neutral-50/60 rounded-xl border border-neutral-200 space-y-3.5 shadow-2xs">
              <div className="flex items-center gap-2 font-bold text-neutral-900 border-b border-neutral-200/70 pb-2.5 text-sm">
                <div className="h-6.5 w-6.5 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-xs shadow-2xs">
                  1
                </div>
                <span>{_t("Company / Account")}</span>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAccountMode('new')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                    accountMode === 'new'
                      ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                      : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                  }`}
                >
                  {_t("Create New")}
                </button>
                <button
                  type="button"
                  onClick={() => setAccountMode('existing')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                    accountMode === 'existing'
                      ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                      : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                  }`}
                >
                  {_t("Choose Existing")}
                </button>
              </div>

              {accountMode === 'new' ? (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">{_t("Company Name *")}</label>
                    <Input
                      type="text"
                      required
                      placeholder={_t("e.g. Acme Corp")}
                      value={newAccountName}
                      onChange={(e) => setNewAccountName(e.target.value)}
                      className="text-xs sm:text-sm h-9 bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">{_t("Industry Sector")}</label>
                    <select
                      value={newAccountIndustry}
                      onChange={(e) => setNewAccountIndustry(e.target.value)}
                      className="w-full text-xs sm:text-sm rounded-lg border border-neutral-300 p-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900"
                    >
                      <option value="Technology">{_t("Technology / Software")}</option>
                      <option value="Healthcare">{_t("Healthcare")}</option>
                      <option value="Manufacturing">{_t("Manufacturing")}</option>
                      <option value="Real Estate">{_t("Real Estate")}</option>
                      <option value="Finance & Banking">{_t("Finance & Banking")}</option>
                      <option value="Retail & E-commerce">{_t("Retail & E-commerce")}</option>
                      <option value="Other">{_t("Other Services")}</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">{_t("Select Account *")}</label>
                  <select
                    value={selectedAccountId}
                    onChange={(e) => setSelectedAccountId(e.target.value)}
                    required
                    className="w-full text-xs sm:text-sm rounded-lg border border-neutral-300 p-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900"
                  >
                    <option value="">{_t("-- Choose Account --")}</option>
                    {accountsList.map(a => (
                      <option key={a.id} value={a.id}>{a.name} ({a.city || 'HQ'})</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* STEP 2: CONTACT (PERSON) */}
            <div className="p-4 bg-neutral-50/60 rounded-xl border border-neutral-200 space-y-3.5 shadow-2xs">
              <div className="flex items-center gap-2 font-bold text-neutral-900 border-b border-neutral-200/70 pb-2.5 text-sm">
                <div className="h-6.5 w-6.5 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shadow-2xs">
                  2
                </div>
                <span>{_t("Contact Person")}</span>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setContactMode('new')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                    contactMode === 'new'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                      : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                  }`}
                >
                  {_t("Create New")}
                </button>
                <button
                  type="button"
                  onClick={() => setContactMode('existing')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                    contactMode === 'existing'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                      : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                  }`}
                >
                  {_t("Choose Existing")}
                </button>
              </div>

              {contactMode === 'new' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-xs font-semibold text-neutral-700 block mb-1">{_t("First Name *")}</label>
                      <Input
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="text-xs sm:text-sm h-9 bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-neutral-700 block mb-1">{_t("Last Name")}</label>
                      <Input
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="text-xs sm:text-sm h-9 bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">{_t("Job Title / Designation")}</label>
                    <Input
                      type="text"
                      placeholder={_t("e.g. CTO, Procurement Lead")}
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      className="text-xs sm:text-sm h-9 bg-white"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">{_t("Select Contact *")}</label>
                  <select
                    value={selectedContactId}
                    onChange={(e) => setSelectedContactId(e.target.value)}
                    required
                    className="w-full text-xs sm:text-sm rounded-lg border border-neutral-300 p-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900"
                  >
                    <option value="">{_t("-- Choose Contact --")}</option>
                    {contactsList.map(c => (
                      <option key={c.id} value={c.id}>{c.full_name} ({c.email || c.phone || 'No Contact'})</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* STEP 3: OPPORTUNITY (DEAL) */}
            <div className="p-4 bg-neutral-50/60 rounded-xl border border-neutral-200 space-y-3.5 shadow-2xs">
              <div className="flex items-center gap-2 font-bold text-neutral-900 border-b border-neutral-200/70 pb-2.5 text-sm">
                <div className="h-6.5 w-6.5 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shadow-2xs">
                  3
                </div>
                <span>{_t("Deal / Opportunity")}</span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">{_t("Deal Title *")}</label>
                  <Input
                    type="text"
                    required
                    value={dealName}
                    onChange={(e) => setDealName(e.target.value)}
                    className="text-xs sm:text-sm h-9 bg-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">{_t("Deal Amount (")}{currencySymbol}) *</label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={dealValue}
                    onChange={(e) => setDealValue(e.target.value)}
                    className="text-xs sm:text-sm h-9 bg-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">{_t("Target Stage")}</label>
                  <select
                    value={dealStage}
                    onChange={(e) => setDealStage(e.target.value)}
                    className="w-full text-xs sm:text-sm rounded-lg border border-neutral-300 p-2 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900"
                  >
                    <option value="Closed">{_t("Closed-Won (Converted Customer)")}</option>
                    <option value="Qualified">{_t("Qualified (Active Pipeline Deal)")}</option>
                    <option value="Contacted">{_t("Contacted")}</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200">
            <Button type="button" variant="outline" onClick={onClose} className="px-4 py-2 text-xs sm:text-sm font-semibold">
              {_t("Cancel")}
            </Button>
            <Button type="submit" disabled={converting} className="px-5 py-2 text-xs sm:text-sm font-semibold gap-2 bg-neutral-900 hover:bg-neutral-800 text-white shadow-sm">
              {converting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{_t("Converting Lead...")}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  <span>{_t("Execute Conversion")}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
};

export default LeadConvertModal;

