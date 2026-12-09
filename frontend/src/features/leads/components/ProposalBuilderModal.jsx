import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Plus, 
  Trash2, 
  Printer, 
  Download, 
  Check, 
  Clock, 
  Send, 
  DollarSign, 
  Building2,
  X
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { Dialog, DialogHeader, DialogTitle, DialogFooter, Button, Input } from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const ProposalBuilderModal = ({ isOpen, onClose, lead, currencySymbol = '₹' }) => {
  const { t: _t } = useI18n();
  const [proposals, setProposals] = useState([]);
  const [loadingProposals, setLoadingProposals] = useState(false);
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'create' or 'preview'
  const [selectedProposal, setSelectedProposal] = useState(null);

  // Proposal Form State
  const [title, setTitle] = useState('Commercial Service Proposal');
  const [items, setItems] = useState([
    { description: 'Core Software Setup & Licensing', qty: 1, rate: parseFloat(lead?.value || 0) * 0.7 },
    { description: 'Implementation & Team Onboarding', qty: 1, rate: parseFloat(lead?.value || 0) * 0.3 }
  ]);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [taxPercent, setTaxPercent] = useState(18); // Default 18% GST
  const [terms, setTerms] = useState('1. 50% advance on signoff, 50% upon delivery.\n2. Standard SLA and 12-month support included.\n3. Quote validity: 30 days from issue.');
  const [saving, setSaving] = useState(false);

  // Fetch proposals for this lead
  const fetchProposals = () => {
    if (!lead?.id) return;
    setLoadingProposals(true);
    crmFetch(`${apiBaseUrl}/proposals?lead_id=${lead.id}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setProposals(data.data);
        } else {
          setProposals([]);
        }
      })
      .catch(() => setProposals([]))
      .finally(() => setLoadingProposals(false));
  };

  useEffect(() => {
    if (isOpen && lead?.id) {
      fetchProposals();
      setViewMode('list');
      // Reset defaults based on lead value
      const val = parseFloat(lead.value || 0);
      setItems([
        { description: 'Core Deliverables / License', qty: 1, rate: val > 0 ? val * 0.75 : 10000 },
        { description: 'Setup, Implementation & Onboarding', qty: 1, rate: val > 0 ? val * 0.25 : 5000 }
      ]);
    }
  }, [isOpen, lead]);

  if (!isOpen) return null;

  // Pricing calculations
  const subtotal = items.reduce((sum, item) => sum + (parseFloat(item.qty || 0) * parseFloat(item.rate || 0)), 0);
  const discountAmount = (subtotal * parseFloat(discountPercent || 0)) / 100;
  const taxable = subtotal - discountAmount;
  const taxAmount = (taxable * parseFloat(taxPercent || 0)) / 100;
  const totalAmount = taxable + taxAmount;

  const handleAddItem = () => {
    setItems([...items, { description: '', qty: 1, rate: 0 }]);
  };

  const handleRemoveItem = (index) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const handleItemChange = (index, field, value) => {
    const updated = [...items];
    updated[index][field] = value;
    setItems(updated);
  };

  const handleSaveProposal = (e) => {
    e.preventDefault();
    setSaving(true);

    const payload = {
      lead_id: lead.id,
      title,
      items: items.map(it => ({
        description: it.description,
        qty: parseFloat(it.qty) || 1,
        rate: parseFloat(it.rate) || 0,
        amount: (parseFloat(it.qty) || 1) * (parseFloat(it.rate) || 0)
      })),
      subtotal,
      discount: discountAmount,
      tax: taxAmount,
      total_amount: totalAmount,
      currency: currencySymbol,
      terms
    };

    crmFetch(`${apiBaseUrl}/proposals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          fetchProposals();
          setViewMode('list');
        } else {
          alert(data.error || 'Failed to save proposal');
        }
      })
      .catch(err => alert(err.message))
      .finally(() => setSaving(false));
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <Dialog open={isOpen} onClose={onClose} maxWidth="3xl">
      <div className="space-y-4">
        {/* Header */}
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-xl bg-neutral-900 text-white shadow-xs">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-neutral-900">
                  {_t("Quote & Commercial Proposal Builder")}
                </DialogTitle>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {_t("Client:")} <strong className="text-neutral-800">{lead?.name}</strong> • {lead?.email || lead?.contact_number || 'Direct Contact'}
                </p>
              </div>
            </div>

            {/* View Mode Tabs */}
            <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-lg border border-neutral-200 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  viewMode === 'list' ? 'bg-white text-neutral-900 shadow-2xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {_t("Saved Quotes (")}{proposals.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('create')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  viewMode === 'create' ? 'bg-white text-neutral-900 shadow-2xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {_t("+ New Proposal")}
              </button>
            </div>
          </div>
        </DialogHeader>

        {/* VIEW 1: PROPOSALS LIST */}
        {viewMode === 'list' && (
          <div className="space-y-3">
            {loadingProposals ? (
              <div className="py-12 text-center text-xs text-neutral-400">{_t("Loading saved proposals...")}</div>
            ) : proposals.length > 0 ? (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {proposals.map((prop) => (
                  <div 
                    key={prop.id} 
                    className="p-3.5 rounded-xl border border-neutral-200 bg-white hover:border-neutral-300 transition-all flex items-center justify-between shadow-2xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-neutral-900">{prop.proposal_number}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          prop.status === 'Accepted' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          prop.status === 'Declined' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                          'bg-amber-50 text-amber-700 border-amber-200'
                        }`}>
                          {prop.status}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-neutral-800">{prop.title}</div>
                      <div className="text-[11px] text-neutral-400">
                        {_t("Issued on")} {new Date(prop.created_at).toLocaleDateString()} {_t("by")} {prop.created_by || 'Admin'}
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="text-[10px] uppercase font-semibold text-neutral-400 block">{_t("Total")}</span>
                        <span className="text-sm font-bold text-neutral-900 font-mono">
                          {prop.currency || currencySymbol}{parseFloat(prop.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => { setSelectedProposal(prop); setViewMode('preview'); }}
                        className="h-8 text-xs gap-1"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>{_t("Preview")}</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 text-center bg-neutral-50 rounded-xl border border-dashed border-neutral-200 space-y-2">
                <FileText className="h-8 w-8 text-neutral-300 mx-auto" />
                <p className="text-xs text-neutral-500 font-medium">{_t("No commercial proposals created for this lead yet.")}</p>
                <Button size="sm" onClick={() => setViewMode('create')} className="text-xs">
                  {_t("Create First Proposal")}
                </Button>
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: CREATE PROPOSAL FORM */}
        {viewMode === 'create' && (
          <form onSubmit={handleSaveProposal} className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
            <div>
              <label className="text-xs font-semibold text-neutral-700 block mb-1">{_t("Proposal Title / Heading")}</label>
              <Input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={_t("e.g. Enterprise CRM Software & Deployment Proposal")}
                className="h-9 text-xs"
              />
            </div>

            {/* Line Items Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                  {_t("Itemized Deliverables & Pricing")}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddItem}
                  className="h-7 text-[11px] gap-1"
                >
                  <Plus className="h-3 w-3" />
                  <span>{_t("Add Line Item")}</span>
                </Button>
              </div>

              <div className="border border-neutral-200 rounded-lg overflow-hidden text-xs">
                <div className="grid grid-cols-12 bg-neutral-50 p-2 font-bold text-neutral-600 border-b border-neutral-200">
                  <div className="col-span-6">{_t("Description / Scope")}</div>
                  <div className="col-span-2 text-center">{_t("Qty")}</div>
                  <div className="col-span-2 text-right">{_t("Unit Rate (")}{currencySymbol})</div>
                  <div className="col-span-2 text-right pr-2">{_t("Total")}</div>
                </div>

                <div className="divide-y divide-neutral-100">
                  {items.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-12 p-2 items-center gap-2">
                      <div className="col-span-6">
                        <input
                          type="text"
                          required
                          value={it.description}
                          onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                          placeholder={_t("Deliverable description...")}
                          className="w-full text-xs p-1.5 border border-neutral-200 rounded focus:outline-none focus:ring-1 focus:ring-neutral-900"
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          min="1"
                          value={it.qty}
                          onChange={(e) => handleItemChange(idx, 'qty', e.target.value)}
                          className="w-full text-xs p-1.5 text-center border border-neutral-200 rounded focus:outline-none focus:ring-1 focus:ring-neutral-900"
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          min="0"
                          value={it.rate}
                          onChange={(e) => handleItemChange(idx, 'rate', e.target.value)}
                          className="w-full text-xs p-1.5 text-right border border-neutral-200 rounded focus:outline-none focus:ring-1 focus:ring-neutral-900 font-mono"
                        />
                      </div>
                      <div className="col-span-2 flex items-center justify-end gap-1.5 pr-1">
                        <span className="font-mono font-bold text-neutral-900">
                          {currencySymbol}{((parseFloat(it.qty) || 0) * (parseFloat(it.rate) || 0)).toLocaleString()}
                        </span>
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="text-neutral-400 hover:text-red-600 p-0.5"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Calculations Summary Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="text-xs font-semibold text-neutral-700 block mb-1">{_t("Commercial Terms & Warranty")}</label>
                <textarea
                  rows={3}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-neutral-200 focus:outline-none focus:ring-1 focus:ring-neutral-900 resize-none font-mono text-neutral-700"
                />
              </div>

              <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200/80 space-y-1.5 text-xs">
                <div className="flex justify-between text-neutral-600">
                  <span>{_t("Subtotal:")}</span>
                  <span className="font-mono font-semibold">{currencySymbol}{subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between items-center text-neutral-600">
                  <span className="flex items-center gap-1">{_t("Discount %:")}</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(e.target.value)}
                    className="w-16 text-xs text-right p-1 border border-neutral-200 rounded bg-white"
                  />
                </div>
                <div className="flex justify-between items-center text-neutral-600">
                  <span>{_t("Tax / GST %:")}</span>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={taxPercent}
                    onChange={(e) => setTaxPercent(e.target.value)}
                    className="w-16 text-xs text-right p-1 border border-neutral-200 rounded bg-white"
                  />
                </div>
                <div className="border-t border-neutral-200 pt-2 flex justify-between text-sm font-bold text-neutral-900">
                  <span>{_t("Grand Total:")}</span>
                  <span className="font-mono text-emerald-600">{currencySymbol}{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setViewMode('list')} className="text-xs">
                {_t("Cancel")}
              </Button>
              <Button type="submit" disabled={saving} className="text-xs">
                {saving ? _t("Generating...") : _t("Save & Issue Proposal")}
              </Button>
            </div>
          </form>
        )}

        {/* VIEW 3: PRINTABLE PREVIEW */}
        {viewMode === 'preview' && selectedProposal && (
          <div className="space-y-4">
            <div className="p-6 bg-white border border-neutral-300 rounded-xl shadow-xs space-y-5 print:border-none print:shadow-none">
              {/* Proposal Header */}
              <div className="flex items-start justify-between border-b pb-4 border-neutral-200">
                <div>
                  <h2 className="text-lg font-bold text-neutral-900">{selectedProposal.title}</h2>
                  <div className="text-xs text-neutral-500 mt-0.5">{_t("Ref:")} <strong className="font-mono text-neutral-800">{selectedProposal.proposal_number}</strong></div>
                  <div className="text-xs text-neutral-400">{_t("Date:")} {new Date(selectedProposal.created_at).toLocaleDateString()}</div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold uppercase tracking-wider text-neutral-400 block">{_t("Prepared For")}</span>
                  <div className="font-bold text-sm text-neutral-900">{lead?.name}</div>
                  <div className="text-xs text-neutral-500">{lead?.email}</div>
                  <div className="text-xs text-neutral-500">{lead?.contact_number}</div>
                </div>
              </div>

              {/* Items Table */}
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 text-left font-bold text-neutral-600">
                    <th className="py-2">{_t("Description")}</th>
                    <th className="py-2 text-center">{_t("Qty")}</th>
                    <th className="py-2 text-right">{_t("Unit Rate")}</th>
                    <th className="py-2 text-right">{_t("Amount")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {Array.isArray(selectedProposal.items) && selectedProposal.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 text-neutral-800 font-medium">{it.description}</td>
                      <td className="py-2 text-center text-neutral-600">{it.qty}</td>
                      <td className="py-2 text-right font-mono text-neutral-600">{selectedProposal.currency}{parseFloat(it.rate).toLocaleString()}</td>
                      <td className="py-2 text-right font-mono font-bold text-neutral-900">{selectedProposal.currency}{(parseFloat(it.qty) * parseFloat(it.rate)).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Total Summary */}
              <div className="flex justify-end border-t border-neutral-200 pt-3">
                <div className="w-56 space-y-1 text-xs">
                  <div className="flex justify-between text-neutral-500">
                    <span>{_t("Subtotal:")}</span>
                    <span className="font-mono font-semibold">{selectedProposal.currency}{parseFloat(selectedProposal.subtotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
                  {parseFloat(selectedProposal.discount) > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>{_t("Discount:")}</span>
                      <span className="font-mono font-semibold">-{selectedProposal.currency}{parseFloat(selectedProposal.discount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-neutral-500">
                    <span>{_t("Tax:")}</span>
                    <span className="font-mono font-semibold">{selectedProposal.currency}{parseFloat(selectedProposal.tax).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="border-t border-neutral-200 pt-1.5 flex justify-between font-bold text-neutral-900 text-sm">
                    <span>{_t("Grand Total:")}</span>
                    <span className="font-mono text-emerald-600">{selectedProposal.currency}{parseFloat(selectedProposal.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>
              </div>

              {/* Terms */}
              {selectedProposal.terms && (
                <div className="border-t border-neutral-200 pt-3 text-[11px] text-neutral-500">
                  <span className="font-bold text-neutral-700 block mb-1">{_t("Terms & Conditions:")}</span>
                  <p className="whitespace-pre-wrap font-mono">{selectedProposal.terms}</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between">
              <Button variant="outline" size="sm" onClick={() => setViewMode('list')} className="text-xs">
                {_t("Back to List")}
              </Button>
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={handlePrint} className="text-xs gap-1.5">
                  <Printer className="h-3.5 w-3.5" />
                  <span>{_t("Print / Export PDF")}</span>
                </Button>
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="text-xs">
            {_t("Close")}
          </Button>
        </DialogFooter>
      </div>
    </Dialog>
  );
};

export default ProposalBuilderModal;

