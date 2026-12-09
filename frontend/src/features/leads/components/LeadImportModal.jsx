import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { 
  Upload, 
  FileSpreadsheet, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  Users, 
  ShieldCheck, 
  Sparkles,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Clock,
  History,
  Check,
  Layers,
  Settings2,
  HelpCircle,
  RefreshCw,
  Trash2,
  FileText,
  AlertTriangle
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Button,
  Badge
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const SAMPLE_CSV = `Name,Email,Contact Number,Source,Value,Status,Remarks,Tags
Acme Corp,alice@acme.com,+91 9876543210,Website,50000,New,Interested in Enterprise plan,VIP
Beta Technologies,bob@beta.io,+91 9876543211,Referral,25000,Contacted,Demo scheduled for next week,Enterprise
Cyber Dynamics,info@cyberdyn.com,+91 9876543212,LinkedIn,80000,Qualified,Decision maker meeting confirmed,High Budget
Global Logistics,contact@globallog.com,+91 9876543213,Inbound,15000,New,Inquired via contact form,Urgent`;

const CRM_FIELDS = [
  { key: 'name', label: 'Lead Name / Client', required: true, desc: 'Individual or Company name' },
  { key: 'email', label: 'Email Address', required: false, desc: 'Used for communication & duplicate matching' },
  { key: 'contact_number', label: 'Contact Number / Phone', required: false, desc: 'Phone for calling/SMS & duplicate matching' },
  { key: 'value', label: 'Deal Value (Amount)', required: false, desc: 'Numeric potential deal amount' },
  { key: 'source', label: 'Lead Source', required: false, desc: 'Channel (Website, Referral, LinkedIn)' },
  { key: 'status', label: 'Pipeline Stage', required: false, desc: 'Status stage (New, Contacted, Qualified)' },
  { key: 'agent', label: 'Assigned Agent', required: false, desc: 'Sales rep responsible for deal' },
  { key: 'remarks', label: 'Remarks / Notes', required: false, desc: 'Contextual notes or requirements' },
  { key: 'tags', label: 'Tags / Categories', required: false, desc: 'Labels separated by comma' },
];

export const LeadImportModal = ({
  isOpen,
  onClose,
  onSuccess,
  agentsList = ['Unassigned'],
  currencySymbol = '₹'
}) => {
  const { t: _t } = useI18n();
  // Tabs: 'import' or 'history'
  const [activeTab, setActiveTab] = useState('import');

  // Wizard Steps: 1: 'upload' -> 2: 'mapping' -> 3: 'preview' -> 4: 'importing' -> 5: 'complete'
  const [step, setStep] = useState('upload');

  // File & Raw Data State
  const [file, setFile] = useState(null);
  const [rawHeaders, setRawHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]); // array of objects with raw header keys
  const [columnMapping, setColumnMapping] = useState({});

  // Import Configuration
  const [duplicateMode, setDuplicateMode] = useState('skip'); // 'skip', 'update', 'allow'
  const [defaultAgent, setDefaultAgent] = useState('Unassigned');
  const [defaultSource, setDefaultSource] = useState('Import');
  const [defaultStatus, setDefaultStatus] = useState('New');
  const [batchTag, setBatchTag] = useState('');

  // Validation & Progress State
  const [isValidating, setIsValidating] = useState(false);
  const [validationReport, setValidationReport] = useState(null);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [importReport, setImportReport] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  // History State
  const [historyList, setHistoryList] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [revertingBatchId, setRevertingBatchId] = useState(null);

  // Load history whenever history tab is selected or modal opens
  const fetchImportHistory = () => {
    setLoadingHistory(true);
    crmFetch(`${apiBaseUrl}/leads?action=import_history`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setHistoryList(data.data);
        }
      })
      .catch(err => console.warn('Error fetching import history:', err))
      .finally(() => setLoadingHistory(false));
  };

  useEffect(() => {
    if (isOpen && activeTab === 'history') {
      fetchImportHistory();
    }
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  // Handle Download Sample CSV Template
  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'leads_import_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Handle Download Sample Excel Template (.xlsx)
  const handleDownloadExcelSample = () => {
    try {
      const rows = [
        { Name: 'Acme Corp', Email: 'alice@acme.com', 'Contact Number': '+91 9876543210', Source: 'Website', Value: 50000, Status: 'New', Remarks: 'Enterprise interest', Tags: 'VIP' },
        { Name: 'Beta Technologies', Email: 'bob@beta.io', 'Contact Number': '+91 9876543211', Source: 'Referral', Value: 25000, Status: 'Contacted', Remarks: 'Demo next week', Tags: 'Enterprise' },
        { Name: 'Cyber Dynamics', Email: 'info@cyberdyn.com', 'Contact Number': '+91 9876543212', Source: 'LinkedIn', Value: 80000, Status: 'Qualified', Remarks: 'Decision maker meeting', Tags: 'High Budget' },
      ];
      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Leads');
      XLSX.writeFile(workbook, 'leads_import_template.xlsx');
    } catch (e) {
      console.warn('Excel generation fallback to CSV:', e);
      handleDownloadSample();
    }
  };

  // Heuristic column auto-mapping generator
  const guessMapping = (detectedHeaders) => {
    const mapping = {};
    CRM_FIELDS.forEach(field => {
      mapping[field.key] = '';
    });

    detectedHeaders.forEach(header => {
      const h = header.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!mapping.name && (h.includes('name') || h.includes('client') || h.includes('company') || h.includes('customer') || h.includes('lead'))) {
        mapping.name = header;
      } else if (!mapping.email && (h.includes('email') || h.includes('mail'))) {
        mapping.email = header;
      } else if (!mapping.contact_number && (h.includes('phone') || h.includes('mobile') || h.includes('contact') || h.includes('cell') || h.includes('tel') || h.includes('number'))) {
        mapping.contact_number = header;
      } else if (!mapping.value && (h.includes('value') || h.includes('amount') || h.includes('deal') || h.includes('budget') || h.includes('price') || h.includes('worth'))) {
        mapping.value = header;
      } else if (!mapping.source && (h.includes('source') || h.includes('channel') || h.includes('origin'))) {
        mapping.source = header;
      } else if (!mapping.status && (h.includes('status') || h.includes('stage') || h.includes('state'))) {
        mapping.status = header;
      } else if (!mapping.agent && (h.includes('agent') || h.includes('rep') || h.includes('owner') || h.includes('assigned'))) {
        mapping.agent = header;
      } else if (!mapping.remarks && (h.includes('remark') || h.includes('note') || h.includes('desc') || h.includes('comment'))) {
        mapping.remarks = header;
      } else if (!mapping.tags && (h.includes('tag') || h.includes('label') || h.includes('segment'))) {
        mapping.tags = header;
      }
    });

    // If name is still empty, default to the first column
    if (!mapping.name && detectedHeaders.length > 0) {
      mapping.name = detectedHeaders[0];
    }
    return mapping;
  };

  // Process File Reading (CSV or XLSX)
  const processFile = (selectedFile) => {
    if (!selectedFile) return;
    setFile(selectedFile);
    setImportReport(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawJson = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        if (!rawJson || rawJson.length < 2) {
          alert('The uploaded spreadsheet appears empty or missing data rows.');
          return;
        }

        const headers = rawJson[0].map(h => String(h || '').trim()).filter(Boolean);
        setRawHeaders(headers);

        // Convert data rows into objects keyed by header
        const rows = [];
        for (let i = 1; i < rawJson.length; i++) {
          const rowData = rawJson[i];
          if (!rowData || rowData.length === 0) continue;
          const rowObj = {};
          let hasContent = false;
          headers.forEach((h, cIdx) => {
            const val = rowData[cIdx];
            const strVal = val !== undefined && val !== null ? String(val).trim() : '';
            if (strVal) hasContent = true;
            rowObj[h] = strVal;
          });
          if (hasContent) {
            rows.push(rowObj);
          }
        }

        setRawRows(rows);
        const guessed = guessMapping(headers);
        setColumnMapping(guessed);
        setStep('mapping');
      } catch (err) {
        console.error('Error parsing spreadsheet:', err);
        alert('Failed to parse file. Please verify it is a valid CSV or Excel file.');
      }
    };
    reader.readAsArrayBuffer(selectedFile);
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  // Convert raw rows using current columnMapping into normalized lead objects
  const getMappedLeads = () => {
    return rawRows.map(row => {
      const getVal = (fieldKey) => {
        const headerName = columnMapping[fieldKey];
        return headerName ? (row[headerName] || '') : '';
      };

      const name = getVal('name');
      const email = getVal('email');
      const contact_number = getVal('contact_number');
      const valueStr = getVal('value');
      const value = parseFloat(valueStr.replace(/[^0-9.]/g, '')) || 0.00;
      const source = getVal('source') || defaultSource;
      const status = getVal('status') || defaultStatus;
      const agent = getVal('agent') || defaultAgent;
      const remarks = getVal('remarks');
      
      let tags = getVal('tags');
      if (batchTag.trim()) {
        tags = tags ? `${tags}, ${batchTag.trim()}` : batchTag.trim();
      }

      return {
        name,
        email,
        contact_number,
        value,
        source,
        status,
        agent,
        remarks,
        tags: tags || 'Imported'
      };
    }).filter(lead => lead.name); // require non-empty name
  };

  // Step 2 -> Step 3: Run Validation check against database
  const handleProceedToPreview = async () => {
    if (!columnMapping.name) {
      alert('Please map the "Lead Name" column before continuing.');
      return;
    }

    const mapped = getMappedLeads();
    if (mapped.length === 0) {
      alert('No valid rows found where Lead Name is populated.');
      return;
    }

    setIsValidating(true);
    setStep('preview');

    try {
      const res = await crmFetch(`${apiBaseUrl}/leads?action=validate_import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leads: mapped })
      });
      const data = await res.json();
      if (data.success) {
        setValidationReport(data);
      }
    } catch (err) {
      console.warn('Validation check failed, continuing to preview:', err);
    } finally {
      setIsValidating(false);
    }
  };

  // Step 3 -> Step 4 & 5: Execute Bulk Import with animated progress bar
  const handleStartImport = async () => {
    const mapped = getMappedLeads();
    if (mapped.length === 0) return;

    setStep('importing');
    setIsProcessing(true);
    setProgressPercent(15);
    setProgressMessage('Reading records and validating column values...');

    const timer1 = setTimeout(() => {
      setProgressPercent(45);
      setProgressMessage('Checking duplicate emails and phone numbers...');
    }, 400);

    const timer2 = setTimeout(() => {
      setProgressPercent(75);
      setProgressMessage('Writing lead records and calculating lead scores...');
    }, 800);

    try {
      const res = await crmFetch(`${apiBaseUrl}/leads?action=bulk_import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leads: mapped,
          file_name: file ? file.name : 'leads_import.csv',
          duplicate_mode: duplicateMode,
          default_agent: defaultAgent
        })
      });

      clearTimeout(timer1);
      clearTimeout(timer2);

      setProgressPercent(100);
      setProgressMessage('Import completed successfully!');

      const data = await res.json();

      setTimeout(() => {
        setIsProcessing(false);
        if (data.success) {
          setImportReport({
            batch_uuid: data.batch_uuid,
            file_name: file ? file.name : 'leads_import.csv',
            imported: data.imported,
            updated: data.updated || 0,
            skipped: data.skipped,
            duplicates: data.duplicates || 0,
            errors: data.errors || []
          });
          setStep('complete');
          if (onSuccess) onSuccess();
        } else {
          alert(data.error || 'Failed to complete import.');
          setStep('preview');
        }
      }, 300);
    } catch (err) {
      console.error('Import error:', err);
      alert('Network error while processing bulk import.');
      setIsProcessing(false);
      setStep('preview');
    }
  };

  // Revert / Undo a specific import batch
  const handleUndoImport = async (batchUuid, fileName) => {
    if (!window.confirm(`Are you sure you want to revert import batch "${fileName || batchUuid}"? All leads created in this batch will be safely removed.`)) {
      return;
    }

    setRevertingBatchId(batchUuid);
    try {
      const res = await crmFetch(`${apiBaseUrl}/leads?action=undo_import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batch_uuid: batchUuid })
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message || 'Import batch successfully reverted.');
        fetchImportHistory();
        if (onSuccess) onSuccess();
        if (importReport && importReport.batch_uuid === batchUuid) {
          setImportReport(null);
          resetAll();
        }
      } else {
        alert(data.error || 'Failed to revert import batch.');
      }
    } catch (err) {
      console.error('Error undoing import:', err);
      alert('Network error while reverting import batch.');
    } finally {
      setRevertingBatchId(null);
    }
  };

  const resetAll = () => {
    setFile(null);
    setRawHeaders([]);
    setRawRows([]);
    setColumnMapping({});
    setValidationReport(null);
    setImportReport(null);
    setProgressPercent(0);
    setStep('upload');
  };

  const mappedLeadsPreview = getMappedLeads();

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
        <div className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-3xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-3.5 border-b border-neutral-100 bg-neutral-50/70">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-neutral-900 text-white rounded-lg shadow-xs">
                <FileSpreadsheet className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-neutral-900">{_t("Lead Bulk Import Engine")}</h2>
                <p className="text-xs text-neutral-500">{_t("CSV & Excel import with field mapping, duplicate detection, and full undo capability")}</p>
              </div>
            </div>

            {/* Navigation Tabs (Wizard vs. History) */}
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-100 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveTab('import')}
                  className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                    activeTab === 'import' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {_t("Import Wizard")}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={`px-3 py-1 rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeTab === 'history' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  <History className="h-3.5 w-3.5 text-neutral-500" />
                  <span>{_t("Import History")}</span>
                </button>
              </div>
              <button 
                onClick={onClose} 
                className="text-neutral-400 hover:text-neutral-700 p-1.5 rounded-md transition-colors cursor-pointer ml-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Stepper Progress Indicator (when on Import tab) */}
          {activeTab === 'import' && step !== 'complete' && (
            <div className="px-6 py-2.5 bg-neutral-50/40 border-b border-neutral-100 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[11px] ${
                  step === 'upload' ? 'bg-neutral-900 text-white' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {step !== 'upload' ? <Check className="h-3 w-3" /> : '1'}
                </span>
                <span className={step === 'upload' ? 'font-bold text-neutral-900' : 'text-neutral-600'}>{_t("Upload File")}</span>
              </div>

              <div className="w-8 h-px bg-neutral-200" />

              <div className="flex items-center gap-2">
                <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[11px] ${
                  step === 'mapping' ? 'bg-neutral-900 text-white' : (['preview', 'importing'].includes(step) ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600')
                }`}>
                  {['preview', 'importing'].includes(step) ? <Check className="h-3 w-3" /> : '2'}
                </span>
                <span className={step === 'mapping' ? 'font-bold text-neutral-900' : 'text-neutral-600'}>{_t("Map Columns")}</span>
              </div>

              <div className="w-8 h-px bg-neutral-200" />

              <div className="flex items-center gap-2">
                <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[11px] ${
                  step === 'preview' ? 'bg-neutral-900 text-white' : (step === 'importing' ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600')
                }`}>
                  {step === 'importing' ? <Check className="h-3 w-3" /> : '3'}
                </span>
                <span className={step === 'preview' ? 'font-bold text-neutral-900' : 'text-neutral-600'}>{_t("Preview & Validate")}</span>
              </div>

              <div className="w-8 h-px bg-neutral-200" />

              <div className="flex items-center gap-2">
                <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[11px] ${
                  step === 'importing' ? 'bg-neutral-900 text-white animate-pulse' : 'bg-neutral-200 text-neutral-600'
                }`}>
                  4
                </span>
                <span className={step === 'importing' ? 'font-bold text-neutral-900' : 'text-neutral-500'}>{_t("Import")}</span>
              </div>
            </div>
          )}

          {/* Modal Body */}
          <div className="p-6 space-y-5 overflow-y-auto flex-1">
            {/* VIEW A: IMPORT HISTORY TAB */}
            {activeTab === 'history' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900">{_t("Workspace Import Log")}</h3>
                    <p className="text-xs text-neutral-500">{_t("Every bulk import batch is logged here with full rollback capability")}</p>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={fetchImportHistory} 
                    disabled={loadingHistory}
                    className="gap-1.5 h-8 text-xs"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
                    <span>{_t("Refresh")}</span>
                  </Button>
                </div>

                {loadingHistory ? (
                  <div className="py-12 text-center text-xs text-neutral-500">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto text-neutral-400 mb-2" />
                    {_t("Loading past import batches...")}
                  </div>
                ) : historyList.length === 0 ? (
                  <div className="p-8 text-center border-2 border-dashed border-neutral-200 rounded-xl">
                    <History className="h-8 w-8 text-neutral-300 mx-auto mb-2" />
                    <p className="text-xs font-semibold text-neutral-700">{_t("No import history found")}</p>
                    <p className="text-[11px] text-neutral-500 mt-0.5">{_t("Leads imported via CSV or Excel will appear here with an undo option.")}</p>
                  </div>
                ) : (
                  <div className="border border-neutral-200 rounded-lg overflow-x-auto">
                    <table className="w-full text-left text-xs whitespace-nowrap">
                      <thead className="bg-neutral-50 text-neutral-600 font-semibold border-b border-neutral-200">
                        <tr>
                          <th className="p-2.5">{_t("Date & Time")}</th>
                          <th className="p-2.5">{_t("File Name / Batch")}</th>
                          <th className="p-2.5">{_t("Imported By")}</th>
                          <th className="p-2.5 text-center">{_t("Imported")}</th>
                          <th className="p-2.5 text-center">{_t("Duplicates")}</th>
                          <th className="p-2.5 text-center">{_t("Status")}</th>
                          <th className="p-2.5 text-right">{_t("Actions")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {historyList.map(item => (
                          <tr key={item.id} className="hover:bg-neutral-50/60">
                            <td className="p-2.5 text-neutral-600 font-mono text-[11px]">
                              {item.created_at}
                            </td>
                            <td className="p-2.5">
                              <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                                <FileSpreadsheet className="h-3.5 w-3.5 text-neutral-500" />
                                <span>{item.file_name}</span>
                              </div>
                              <span className="text-[10px] text-neutral-400 font-mono">{item.batch_uuid}</span>
                            </td>
                            <td className="p-2.5 text-neutral-700">{item.created_by}</td>
                            <td className="p-2.5 text-center font-bold font-mono text-emerald-700">
                              {item.imported_count}
                            </td>
                            <td className="p-2.5 text-center font-mono text-neutral-500">
                              {item.duplicate_count || 0}
                            </td>
                            <td className="p-2.5 text-center">
                              {item.status === 'Completed' ? (
                                <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] py-0">
                                  {_t("Completed")}
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="bg-neutral-100 text-neutral-600 border-neutral-300 text-[10px] py-0">
                                  {_t("Reverted (")}{item.reverted_at?.slice(0, 10)})
                                </Badge>
                              )}
                            </td>
                            <td className="p-2.5 text-right">
                              {item.status === 'Completed' ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleUndoImport(item.batch_uuid, item.file_name)}
                                  disabled={revertingBatchId === item.batch_uuid}
                                  className="h-7 px-2 text-[11px] text-rose-700 border-rose-200 hover:bg-rose-50 hover:border-rose-300 gap-1 cursor-pointer"
                                  title={_t("Rollback all leads created by this batch")}
                                >
                                  <RotateCcw className={`h-3 w-3 ${revertingBatchId === item.batch_uuid ? 'animate-spin' : ''}`} />
                                  <span>{_t("Undo Import")}</span>
                                </Button>
                              ) : (
                                <span className="text-[11px] text-neutral-400 italic">{_t("Undone")}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* VIEW B: IMPORT WIZARD */}
            {activeTab === 'import' && (
              <>
                {/* STEP 1: UPLOAD */}
                {step === 'upload' && (
                  <div className="space-y-4">
                    <div 
                      onDragEnter={handleDrag}
                      onDragLeave={handleDrag}
                      onDragOver={handleDrag}
                      onDrop={handleDrop}
                      className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
                        dragActive 
                          ? 'border-neutral-900 bg-neutral-50/80 scale-[0.99]' 
                          : 'border-neutral-300 hover:border-neutral-400 bg-neutral-50/40'
                      }`}
                    >
                      <Upload className="h-9 w-9 mx-auto text-neutral-400 mb-2.5" />
                      <p className="text-sm font-bold text-neutral-800">
                        {_t("Drag and drop your lead list here")}
                      </p>
                      <p className="text-xs text-neutral-500 mt-1 mb-4">
                        {_t("Supports CSV (.csv) or Microsoft Excel (.xlsx, .xls) files up to 10MB")}
                      </p>
                      <label className="inline-flex">
                        <input 
                          type="file" 
                          accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel" 
                          className="hidden" 
                          onChange={handleFileChange}
                        />
                        <span className="px-4 py-2 bg-neutral-900 text-white rounded-lg text-xs font-semibold hover:bg-neutral-800 cursor-pointer shadow-xs transition-colors">
                          {_t("Browse Files")}
                        </span>
                      </label>
                    </div>

                    {/* Download Sample Templates Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-neutral-50 rounded-lg border border-neutral-200 text-xs">
                      <div className="text-neutral-600">
                        <span className="font-semibold text-neutral-800">{_t("Need a pre-formatted template?")}</span>
                        <p className="text-[11px] text-neutral-500">{_t("Download our sample files with ready-to-use column headers.")}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleDownloadSample}
                          className="h-7 text-xs gap-1.5 bg-white shadow-2xs"
                        >
                          <Download className="h-3 w-3 text-neutral-500" />
                          <span>{_t("Sample CSV")}</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleDownloadExcelSample}
                          className="h-7 text-xs gap-1.5 bg-white shadow-2xs text-emerald-800 border-emerald-200 hover:bg-emerald-50"
                        >
                          <Download className="h-3 w-3 text-emerald-600" />
                          <span>{_t("Sample Excel (.xlsx)")}</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 2: COLUMN MAPPING UI */}
                {step === 'mapping' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3 bg-neutral-50 rounded-lg border border-neutral-200">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileSpreadsheet className="h-5 w-5 text-neutral-700 flex-shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-neutral-900 truncate">{file?.name}</div>
                          <div className="text-[11px] text-neutral-500 font-mono">
                            {rawRows.length} {_t("total rows detected •")} {rawHeaders.length} {_t("columns in file")}
                          </div>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" onClick={resetAll} className="h-7 text-xs text-neutral-500 hover:text-red-600">
                        {_t("Change File")}
                      </Button>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-xs font-bold text-neutral-900 uppercase tracking-wider">{_t("Map File Columns to CRM Fields")}</h4>
                        <span className="text-[11px] text-neutral-500">{_t("We automatically matched recognized headers")}</span>
                      </div>

                      <div className="border border-neutral-200 rounded-lg overflow-hidden">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-neutral-100 text-neutral-700 font-semibold border-b border-neutral-200">
                            <tr>
                              <th className="p-2.5 w-1/3">{_t("CRM Lead Field")}</th>
                              <th className="p-2.5 w-1/3">{_t("File Column Mapping")}</th>
                              <th className="p-2.5 w-1/3">{_t("Sample Value (Row 1)")}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-100">
                            {CRM_FIELDS.map(field => {
                              const selectedHeader = columnMapping[field.key] || '';
                              const sampleVal = selectedHeader && rawRows[0] ? rawRows[0][selectedHeader] : '';

                              return (
                                <tr key={field.key} className="hover:bg-neutral-50/80">
                                  <td className="p-2.5">
                                    <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                                      <span>{field.label}</span>
                                      {field.required && (
                                        <span className="text-rose-600 font-bold" title={_t("Required")}>*</span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-neutral-500">{field.desc}</div>
                                  </td>

                                  <td className="p-2.5">
                                    <select
                                      className="w-full h-8 px-2 bg-white border border-neutral-200 rounded-md text-xs font-medium focus:ring-1 focus:ring-neutral-900"
                                      value={selectedHeader}
                                      onChange={(e) => {
                                        const newHeader = e.target.value;
                                        setColumnMapping(prev => ({ ...prev, [field.key]: newHeader }));
                                      }}
                                    >
                                      <option value="">{_t("— Do Not Import (Skip) —")}</option>
                                      {rawHeaders.map(h => (
                                        <option key={h} value={h}>{h}</option>
                                      ))}
                                    </select>
                                  </td>

                                  <td className="p-2.5 font-mono text-[11px] text-neutral-600 truncate max-w-[200px]">
                                    {sampleVal ? (
                                      <span className="bg-neutral-100 px-1.5 py-0.5 rounded text-neutral-800">{String(sampleVal)}</span>
                                    ) : (
                                      <span className="text-neutral-400 italic">{_t("none")}</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 3: PREVIEW, DUPLICATE STRATEGY & DEFAULTS */}
                {step === 'preview' && (
                  <div className="space-y-4">
                    {/* Validation Alert Card */}
                    {validationReport && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                        <div className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-lg">
                          <div className="font-bold text-sm text-neutral-900 font-mono">{validationReport.total}</div>
                          <div className="text-[11px] text-neutral-500">{_t("Rows in File")}</div>
                        </div>
                        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg">
                          <div className="font-bold text-sm text-emerald-800 font-mono">{validationReport.valid_count}</div>
                          <div className="text-[11px] text-emerald-700">{_t("Ready to Import")}</div>
                        </div>
                        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg">
                          <div className="font-bold text-sm text-amber-800 font-mono">{validationReport.duplicates}</div>
                          <div className="text-[11px] text-amber-700">{_t("Duplicates Detected")}</div>
                        </div>
                        <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg">
                          <div className="font-bold text-sm text-rose-800 font-mono">{validationReport.invalid_names}</div>
                          <div className="text-[11px] text-rose-700">{_t("Missing Name (Skipped)")}</div>
                        </div>
                      </div>
                    )}

                    {/* Duplicate Strategy & Defaults Card */}
                    <div className="p-3.5 bg-neutral-50/70 rounded-xl border border-neutral-200 space-y-3 text-xs">
                      <div className="font-bold text-neutral-900 flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-neutral-700" />
                        <span>{_t("Duplicate Detection & Resolution Strategy")}</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <label className={`p-2.5 rounded-lg border cursor-pointer transition-all ${
                          duplicateMode === 'skip' ? 'bg-white border-neutral-900 ring-1 ring-neutral-900 shadow-xs' : 'bg-white/60 border-neutral-200 hover:bg-white'
                        }`}>
                          <input 
                            type="radio" 
                            name="dupMode" 
                            value="skip" 
                            checked={duplicateMode === 'skip'} 
                            onChange={() => setDuplicateMode('skip')}
                            className="hidden"
                          />
                          <div className="font-bold text-neutral-900">{_t("🛡️ Skip Duplicates")}</div>
                          <div className="text-[11px] text-neutral-500 mt-0.5">{_t("Ignore incoming rows matching existing Email or Phone")}</div>
                        </label>

                        <label className={`p-2.5 rounded-lg border cursor-pointer transition-all ${
                          duplicateMode === 'update' ? 'bg-white border-neutral-900 ring-1 ring-neutral-900 shadow-xs' : 'bg-white/60 border-neutral-200 hover:bg-white'
                        }`}>
                          <input 
                            type="radio" 
                            name="dupMode" 
                            value="update" 
                            checked={duplicateMode === 'update'} 
                            onChange={() => setDuplicateMode('update')}
                            className="hidden"
                          />
                          <div className="font-bold text-neutral-900">{_t("🔄 Update Existing")}</div>
                          <div className="text-[11px] text-neutral-500 mt-0.5">{_t("Enrich existing leads with this file's latest values")}</div>
                        </label>

                        <label className={`p-2.5 rounded-lg border cursor-pointer transition-all ${
                          duplicateMode === 'allow' ? 'bg-white border-neutral-900 ring-1 ring-neutral-900 shadow-xs' : 'bg-white/60 border-neutral-200 hover:bg-white'
                        }`}>
                          <input 
                            type="radio" 
                            name="dupMode" 
                            value="allow" 
                            checked={duplicateMode === 'allow'} 
                            onChange={() => setDuplicateMode('allow')}
                            className="hidden"
                          />
                          <div className="font-bold text-neutral-900">{_t("➕ Allow Duplicates")}</div>
                          <div className="text-[11px] text-neutral-500 mt-0.5">{_t("Create brand-new lead records for every single row")}</div>
                        </label>
                      </div>

                      {/* Default Fallbacks */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-neutral-200/60">
                        <div>
                          <label className="block text-[11px] font-semibold text-neutral-700 mb-1">{_t("Default Assigned Agent")}</label>
                          <select 
                            className="w-full h-8 px-2 bg-white border border-neutral-200 rounded-md text-xs font-medium"
                            value={defaultAgent}
                            onChange={(e) => setDefaultAgent(e.target.value)}
                          >
                            {agentsList.map(a => <option key={a} value={a}>{a}</option>)}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-neutral-700 mb-1">{_t("Default Pipeline Stage")}</label>
                          <select 
                            className="w-full h-8 px-2 bg-white border border-neutral-200 rounded-md text-xs font-medium"
                            value={defaultStatus}
                            onChange={(e) => setDefaultStatus(e.target.value)}
                          >
                            <option value="New">{_t("New")}</option>
                            <option value="Contacted">{_t("Contacted")}</option>
                            <option value="Qualified">{_t("Qualified")}</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-neutral-700 mb-1">{_t("Batch Tag (Optional)")}</label>
                          <input 
                            type="text"
                            placeholder={_t("e.g. Q4-Expo-2026")}
                            className="w-full h-8 px-2 bg-white border border-neutral-200 rounded-md text-xs"
                            value={batchTag}
                            onChange={(e) => setBatchTag(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Preview Table */}
                    <div>
                      <div className="text-xs font-semibold text-neutral-700 mb-1.5 flex items-center justify-between">
                        <span>{_t("Preview (First 5 of")} {mappedLeadsPreview.length} {_t("records):")}</span>
                        <span className="text-neutral-500 font-normal">{_t("Ready for database commit")}</span>
                      </div>
                      <div className="border border-neutral-200 rounded-lg overflow-x-auto max-h-44">
                        <table className="w-full text-left text-xs whitespace-nowrap">
                          <thead className="bg-neutral-100 text-neutral-600 font-semibold border-b border-neutral-200">
                            <tr>
                              <th className="p-2">{_t("Name")}</th>
                              <th className="p-2">{_t("Email")}</th>
                              <th className="p-2">{_t("Phone")}</th>
                              <th className="p-2">{_t("Source")}</th>
                              <th className="p-2">{_t("Value")}</th>
                              <th className="p-2">{_t("Stage")}</th>
                              <th className="p-2">{_t("Agent")}</th>
                              <th className="p-2">{_t("Tags")}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-100">
                            {mappedLeadsPreview.slice(0, 5).map((r, i) => (
                              <tr key={i} className="hover:bg-neutral-50/80">
                                <td className="p-2 font-semibold text-neutral-900">{r.name}</td>
                                <td className="p-2 text-neutral-600 font-mono text-[11px]">{r.email || '—'}</td>
                                <td className="p-2 text-neutral-600 font-mono text-[11px]">{r.contact_number || '—'}</td>
                                <td className="p-2 text-neutral-700">{r.source}</td>
                                <td className="p-2 font-mono text-neutral-700">{currencySymbol}{r.value}</td>
                                <td className="p-2">
                                  <Badge variant="outline" className="text-[10px] py-0">{r.status}</Badge>
                                </td>
                                <td className="p-2 text-neutral-700">{r.agent}</td>
                                <td className="p-2 text-neutral-500 text-[11px]">{r.tags}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 4: IMPORTING IN PROGRESS */}
                {step === 'importing' && (
                  <div className="py-12 px-6 text-center space-y-4">
                    <div className="h-12 w-12 bg-neutral-900 text-white rounded-full flex items-center justify-center mx-auto shadow-md">
                      <FileSpreadsheet className="h-6 w-6 animate-pulse" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-neutral-900">{_t("Importing Lead Records")}</h3>
                      <p className="text-xs text-neutral-500 mt-1">{progressMessage}</p>
                    </div>

                    <div className="max-w-md mx-auto space-y-2">
                      <div className="w-full bg-neutral-100 h-2.5 rounded-full overflow-hidden border border-neutral-200">
                        <div 
                          className="bg-neutral-900 h-full transition-all duration-300 rounded-full"
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] text-neutral-500 font-mono">
                        <span>{_t("Processing")} {mappedLeadsPreview.length} {_t("rows")}</span>
                        <span>{progressPercent}%</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 5: IMPORT COMPLETE SUMMARY */}
                {step === 'complete' && importReport && (
                  <div className="space-y-5 py-4 text-center">
                    <div className="h-12 w-12 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-neutral-900">{_t("Import Batch Completed!")}</h3>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {_t("Your workspace database has been updated with batch")} <code className="bg-neutral-100 px-1.5 py-0.5 rounded font-mono text-neutral-800">{importReport.batch_uuid}</code>
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-w-lg mx-auto">
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                        <div className="text-2xl font-bold text-emerald-700 font-mono">{importReport.imported}</div>
                        <div className="text-[11px] text-emerald-800 font-semibold mt-0.5">{_t("Leads Created")}</div>
                      </div>
                      <div className="p-3 bg-sky-50 border border-sky-200 rounded-lg">
                        <div className="text-2xl font-bold text-sky-700 font-mono">{importReport.updated}</div>
                        <div className="text-[11px] text-sky-800 font-semibold mt-0.5">{_t("Leads Updated")}</div>
                      </div>
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                        <div className="text-2xl font-bold text-amber-700 font-mono">{importReport.skipped}</div>
                        <div className="text-[11px] text-amber-800 font-semibold mt-0.5">{_t("Skipped Dups")}</div>
                      </div>
                      <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg">
                        <div className="text-2xl font-bold text-neutral-700 font-mono">{importReport.duplicates}</div>
                        <div className="text-[11px] text-neutral-700 font-semibold mt-0.5">{_t("Total Matches")}</div>
                      </div>
                    </div>

                    {/* Instant Rollback / Undo Capability */}
                    <div className="max-w-md mx-auto p-3.5 bg-neutral-50 rounded-xl border border-neutral-200 text-left flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-neutral-900">{_t("Accidentally imported incorrect data?")}</div>
                        <div className="text-[11px] text-neutral-500">{_t("You can instantly revert this batch and delete all created leads.")}</div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleUndoImport(importReport.batch_uuid, importReport.file_name)}
                        disabled={revertingBatchId === importReport.batch_uuid}
                        className="text-xs text-rose-700 border-rose-200 hover:bg-rose-50 hover:border-rose-300 gap-1.5 whitespace-nowrap"
                      >
                        <RotateCcw className={`h-3.5 w-3.5 ${revertingBatchId === importReport.batch_uuid ? 'animate-spin' : ''}`} />
                        <span>{_t("Undo Import")}</span>
                      </Button>
                    </div>

                    <div className="pt-2 flex justify-center gap-2">
                      <Button variant="outline" size="sm" onClick={resetAll}>{_t("Import Another File")}</Button>
                      <Button size="sm" onClick={onClose}>{_t("Done & Close")}</Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer Controls for Wizard Navigation */}
          {activeTab === 'import' && step !== 'importing' && step !== 'complete' && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-neutral-100 bg-neutral-50/70">
              <div>
                {step === 'mapping' && (
                  <Button variant="outline" size="sm" onClick={() => setStep('upload')} className="gap-1.5 text-xs">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{_t("Back")}</span>
                  </Button>
                )}
                {step === 'preview' && (
                  <Button variant="outline" size="sm" onClick={() => setStep('mapping')} className="gap-1.5 text-xs">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{_t("Back to Mapping")}</span>
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={onClose}>
                  {_t("Cancel")}
                </Button>

                {step === 'mapping' && (
                  <Button 
                    size="sm" 
                    onClick={handleProceedToPreview} 
                    className="gap-1.5 text-xs"
                    disabled={!columnMapping.name}
                  >
                    <span>{_t("Validate & Preview")}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                )}

                {step === 'preview' && (
                  <Button 
                    size="sm" 
                    onClick={handleStartImport} 
                    disabled={mappedLeadsPreview.length === 0 || isProcessing}
                    className="gap-1.5 text-xs bg-neutral-900 text-white"
                  >
                    <span>{_t("Import")} {mappedLeadsPreview.length} {_t("Leads")}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
};

export default LeadImportModal;
