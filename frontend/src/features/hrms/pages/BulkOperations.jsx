import { useState } from 'react';
import { useHRMS } from '../context/HRMSContext';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { ERP_ROLE_OPTIONS, APP_OPTIONS } from '../../../utils/roles.js';
import * as XLSX from 'xlsx';
import { 
  Upload, FileSpreadsheet, Download, CheckCircle, AlertTriangle, 
  XCircle, ChevronRight, RefreshCw, Info, ArrowLeft, Users, 
  Clock, Wallet, CalendarRange, Lock
} from 'lucide-react';
import { Card, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { useI18n } from '../../../i18n/I18nContext';

const BulkOperations = () => {
  const { t: _t } = useI18n();
  const { toast, tenantId } = useHRMS();

  // View state: 'menu' (4-grid directory) or 'employee-upload'
  const [activeView, setActiveView] = useState('menu');

  // Employee upload states
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [parsedRecords, setParsedRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState(null);
  const [createLoginForBatch, setCreateLoginForBatch] = useState(true);
  const [batchUserRole, setBatchUserRole] = useState('Employee');
  const [batchAssignedApps, setBatchAssignedApps] = useState(['hrms']);
  const [sendBatchEmails, setSendBatchEmails] = useState(false);

  const toggleBatchApp = (appId) => {
    setBatchAssignedApps((prev) =>
      prev.includes(appId) ? prev.filter((a) => a !== appId) : [...prev, appId]
    );
  };

  const downloadCSVTemplate = () => {
    const headers = [
      'first_name', 'last_name', 'email', 'phone', 'gender', 'date_of_joining',
      'employment_type', 'department', 'designation', 'address', 'bank_name',
      'account_number', 'ifsc_code', 'pan_number'
    ];
    
    const sampleRow = [
      'John', 'Doe', 'john.doe@example.com', '+919876543210', 'Male', '2026-06-15',
      'Full-time', 'Engineering', 'Software Engineer', '123 Tech Park, Mumbai', 
      'HDFC Bank', '50100200300400', 'HDFC0000123', 'ABCDE1234F'
    ];

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), sampleRow.join(',')].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "bulk_employee_import_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(_t("CSV template downloaded!"));
  };

  const normalizeKey = (key) => {
    const normalized = key.toLowerCase().replace(/[\s_\-]/g, '');
    if (normalized === 'firstname' || normalized === 'first') return 'first_name';
    if (normalized === 'lastname' || normalized === 'last') return 'last_name';
    if (normalized === 'emailid' || normalized === 'emailaddress') return 'email';
    if (normalized === 'phonenumber' || normalized === 'contact' || normalized === 'contactno') return 'phone';
    if (normalized === 'dateofjoining' || normalized === 'joiningdate') return 'date_of_joining';
    if (normalized === 'employmenttype' || normalized === 'type') return 'employment_type';
    if (normalized === 'bankname') return 'bank_name';
    if (normalized === 'accountnumber' || normalized === 'accountno') return 'account_number';
    if (normalized === 'ifsccode' || normalized === 'ifsc') return 'ifsc_code';
    if (normalized === 'pannumber' || normalized === 'pan') return 'pan_number';
    return normalized;
  };

  const processFile = (fileObject) => {
    setLoading(true);
    setFile(fileObject);
    setImportSummary(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        
        const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
        
        if (rawRows.length === 0) {
          toast.error(_t("The selected file contains no records."));
          setLoading(false);
          return;
        }

        const formatted = rawRows.map((row, idx) => {
          const mapped = {};
          Object.keys(row).forEach(k => {
            mapped[normalizeKey(k)] = String(row[k]).trim();
          });

          const rowErrors = [];
          if (!mapped.first_name) rowErrors.push("First name is required.");
          if (!mapped.last_name) rowErrors.push("Last name is required.");
          if (!mapped.email) {
            rowErrors.push("Email is required.");
          } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mapped.email)) {
            rowErrors.push("Invalid email format.");
          }

          if (mapped.phone && !/^[+0-9\s\-()]{7,18}$/.test(mapped.phone)) {
            rowErrors.push("Invalid phone format.");
          }

          return {
            data: {
              first_name: mapped.first_name || '',
              last_name: mapped.last_name || '',
              email: mapped.email || '',
              phone: mapped.phone || '',
              gender: mapped.gender || 'Other',
              date_of_joining: mapped.date_of_joining || '',
              employment_type: mapped.employment_type || 'Full-time',
              department: mapped.department || '',
              designation: mapped.designation || '',
              address: mapped.address || '',
              bank_name: mapped.bank_name || '',
              account_number: mapped.account_number || '',
              ifsc_code: mapped.ifsc_code || '',
              pan_number: mapped.pan_number || ''
            },
            errors: rowErrors,
            isValid: rowErrors.length === 0,
            rowNum: idx + 2
          };
        });

        setParsedRecords(formatted);
        toast.success(`Successfully parsed ${formatted.length} records.`);
      } catch (err) {
        console.error("File processing error:", err);
        toast.error(_t("Failed to parse file. Please verify format and contents."));
      } finally {
        setLoading(false);
      }
    };

    reader.readAsArrayBuffer(fileObject);
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragging(true);
    } else if (e.type === "dragleave") {
      setDragging(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      const ext = droppedFile.name.split('.').pop().toLowerCase();
      if (['csv', 'xlsx', 'xls'].includes(ext)) {
        processFile(droppedFile);
      } else {
        toast.error(_t("Unsupported file type. Please upload CSV or Excel."));
      }
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const handleConfirmImport = () => {
    const validRecords = parsedRecords.filter(r => r.isValid).map(r => r.data);
    
    if (validRecords.length === 0) {
      toast.error(_t("No valid records to import."));
      return;
    }

    setImporting(true);

    crmFetch(`${apiBaseUrl}/hrms/bulk?tenant_id=${tenantId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        employees: validRecords,
        create_login: createLoginForBatch,
        user_role: batchUserRole,
        assigned_apps: batchAssignedApps.length > 0 ? batchAssignedApps : ['hrms'],
        send_welcome_emails: sendBatchEmails
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message || `Successfully imported ${data.imported} employees!`);
          setImportSummary({
            success: true,
            imported: data.imported,
            usersCreated: data.users_created || 0,
            usersLinked: data.users_linked || 0,
            errorsCount: data.errors?.length || 0,
            errorDetails: data.errors || []
          });
          setFile(null);
          setParsedRecords([]);
        } else {
          toast.error(data.error || "Import failed.");
          setImportSummary({
            success: false,
            error: data.error
          });
        }
      })
      .catch(err => {
        console.error("Import error:", err);
        toast.error(_t("Network or server error during import."));
      })
      .finally(() => {
        setImporting(false);
      });
  };

  const handleClear = () => {
    setFile(null);
    setParsedRecords([]);
    setImportSummary(null);
  };

  const validCount = parsedRecords.filter(r => r.isValid).length;
  const invalidCount = parsedRecords.length - validCount;

  // Render Directory Menu View
  if (activeView === 'menu') {
    return (
      <div className="space-y-6 pb-12 animate-in fade-in-50">
        
        {/* Intro */}
        <div>
          <h2 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            {_t("Bulk Operations Hub")}
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            {_t("Execute batch actions, raw spreadsheet imports, and workforce data migrations.")}
          </p>
        </div>

        {/* 4-Grid Operations */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Card 1: Bulk Employee Upload (Active) */}
          <Card 
            onClick={() => setActiveView('employee-upload')}
            className="border border-neutral-200/80 dark:border-neutral-800 shadow-2xs hover:shadow-md hover:border-neutral-400 dark:hover:border-neutral-600 transition-all cursor-pointer group"
          >
            <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700">
                  <Users size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-neutral-900 dark:text-white group-hover:text-neutral-950 dark:group-hover:text-white">
                    {_t("Bulk Employee Import")}
                  </h4>
                  <p className="text-xs text-neutral-500 mt-1.5 leading-relaxed">
                    {_t("Batch onboard your team. Upload CSV/Excel templates, validate rows, resolve designations, and seed leave structures.")}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs font-semibold text-neutral-900 dark:text-white group-hover:translate-x-0.5 transition-transform">
                <span>{_t("Launch Operation")}</span>
                <ChevronRight size={14} />
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Bulk Attendance Logs (Planned) */}
          <Card className="border border-neutral-200/60 dark:border-neutral-800 shadow-2xs opacity-60 relative">
            <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-400 border border-neutral-200 dark:border-neutral-700">
                    <Clock size={20} />
                  </div>
                  <Badge variant="outline" className="text-[10px] gap-1 text-neutral-500">
                    <Lock size={10} /> {_t("Planned")}
                  </Badge>
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-neutral-600 dark:text-neutral-400">
                    {_t("Bulk Attendance Logs")}
                  </h4>
                  <p className="text-xs text-neutral-400 mt-1.5 leading-relaxed">
                    {_t("Sync biometric punch files. Automate daily attendance statuses, late calculations, and overtime computations.")}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 3: Bulk Payroll Runs (Planned) */}
          <Card className="border border-neutral-200/60 dark:border-neutral-800 shadow-2xs opacity-60 relative">
            <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-400 border border-neutral-200 dark:border-neutral-700">
                    <Wallet size={20} />
                  </div>
                  <Badge variant="outline" className="text-[10px] gap-1 text-neutral-500">
                    <Lock size={10} /> {_t("Planned")}
                  </Badge>
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-neutral-600 dark:text-neutral-400">
                    {_t("Batch Payroll Calculations")}
                  </h4>
                  <p className="text-xs text-neutral-400 mt-1.5 leading-relaxed">
                    {_t("Process monthly pay slips. Batch audit deductions, allowances, and compile structural payroll registers.")}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 4: Bulk Leave Allocations (Planned) */}
          <Card className="border border-neutral-200/60 dark:border-neutral-800 shadow-2xs opacity-60 relative">
            <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-400 border border-neutral-200 dark:border-neutral-700">
                    <CalendarRange size={20} />
                  </div>
                  <Badge variant="outline" className="text-[10px] gap-1 text-neutral-500">
                    <Lock size={10} /> {_t("Planned")}
                  </Badge>
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-neutral-600 dark:text-neutral-400">
                    {_t("Leave Calendar Reset")}
                  </h4>
                  <p className="text-xs text-neutral-400 mt-1.5 leading-relaxed">
                    {_t("Adjust leave balances, run calendar renewals, and apply company holiday allocations for the entire workforce.")}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

        </div>
      </div>
    );
  }

  // Render Employee Upload Sub-View
  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50">
      
      {/* Navigation & Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline"
              size="sm"
              onClick={() => { setActiveView('menu'); handleClear(); }}
              className="h-8 gap-1.5 text-xs text-neutral-600 dark:text-neutral-300"
            >
              <ArrowLeft size={13} />
              {_t("Operations")}
            </Button>
            <h2 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
              {_t("Bulk Employee Import")}
            </h2>
          </div>
          <p className="text-xs text-neutral-500 mt-1">
            {_t("Fill out the employee parameters in Excel/CSV layout and import them in one operation.")}
          </p>
        </div>

        <Button 
          variant="outline"
          size="sm"
          onClick={downloadCSVTemplate}
          className="gap-1.5 text-xs font-medium"
        >
          <Download size={13} />
          {_t("Download CSV Template")}
        </Button>
      </div>

      {/* Upload Dropzone Card */}
      <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-2xs">
        <CardContent className="p-6 space-y-5">
          {!file ? (
            <div 
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={() => document.getElementById('bulk-file-input').click()}
              className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 ${
                dragging
                  ? 'border-neutral-900 bg-neutral-100/50 dark:border-white dark:bg-neutral-800/50'
                  : 'border-neutral-300 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-600 bg-neutral-50/50 dark:bg-neutral-900/50'
              }`}
            >
              <input 
                id="bulk-file-input"
                type="file" 
                accept=".csv, .xlsx, .xls" 
                className="hidden"
                onChange={handleFileInput}
              />
              <div className="w-12 h-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                <Upload size={22} />
              </div>
              <div>
                <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                  {_t("Drag and drop your file here, or")} <span className="font-semibold underline underline-offset-2">{_t("browse")}</span>
                </p>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {_t("Supports CSV, XLSX, XLS files up to 10MB")}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between p-4 bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-neutral-200/70 dark:bg-neutral-700 flex items-center justify-center text-neutral-800 dark:text-neutral-100">
                  <FileSpreadsheet size={20} />
                </div>
                <div>
                  <span className="text-sm font-semibold text-neutral-900 dark:text-white block">{file.name}</span>
                  <span className="text-xs text-neutral-500">{(file.size / 1024).toFixed(1)} {_t("KB")}</span>
                </div>
              </div>
              <Button 
                variant="outline"
                size="sm"
                onClick={handleClear}
                disabled={loading || importing}
                className="text-xs"
              >
                {_t("Clear File")}
              </Button>
            </div>
          )}

          {/* Import Summary Results */}
          {importSummary && (
            <div className={`p-4 rounded-lg border text-xs space-y-2 ${
              importSummary.success 
                ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
            }`}>
              <div className="flex items-center gap-2 font-semibold">
                {importSummary.success ? (
                  <CheckCircle size={16} className="text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <XCircle size={16} className="text-rose-600 dark:text-rose-400" />
                )}
                <span>{importSummary.success ? _t("Import Completed Successfully") : _t("Import Failed")}</span>
              </div>
              {importSummary.success ? (
                <div>
                  <p>
                    {_t("Successfully imported")} <strong>{importSummary.imported}</strong> {_t("employees.")}
                    {(importSummary.usersCreated > 0 || importSummary.usersLinked > 0) && (
                      <span className="ml-2">
                        ({importSummary.usersCreated} {_t("login accounts created")}, {importSummary.usersLinked} {_t("linked")})
                      </span>
                    )}
                  </p>
                  {importSummary.errorsCount > 0 && (
                    <div className="mt-2 pt-2 border-t border-emerald-200 dark:border-emerald-800 space-y-1">
                      <span className="font-semibold text-amber-700 dark:text-amber-400">
                        {_t("⚠️ Warning:")} {importSummary.errorsCount} {_t("rows had errors and were skipped:")}
                      </span>
                      <div className="max-h-24 overflow-y-auto space-y-0.5 text-[11px] opacity-90">
                        {importSummary.errorDetails.map((err, idx) => (
                          <div key={idx}>• {err}</div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p>{_t("Error:")} {importSummary.error}</p>
              )}
            </div>
          )}

          {/* Stats Bar */}
          {parsedRecords.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-neutral-200 dark:border-neutral-800">
              <div className="p-3 bg-neutral-50 dark:bg-neutral-800/50 rounded-lg border border-neutral-200 dark:border-neutral-700">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-neutral-500 block">{_t("Total Rows")}</span>
                <span className="text-xl font-bold text-neutral-900 dark:text-white mt-0.5 block">{parsedRecords.length}</span>
              </div>
              <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-lg border border-emerald-200 dark:border-emerald-800/60">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-emerald-700 dark:text-emerald-400 block">{_t("Valid Rows")}</span>
                <span className="text-xl font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 block">{validCount}</span>
              </div>
              <div className={`p-3 rounded-lg border ${
                invalidCount > 0 
                  ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/60' 
                  : 'bg-neutral-50 dark:bg-neutral-800/50 border-neutral-200 dark:border-neutral-700'
              }`}>
                <span className={`text-[11px] uppercase tracking-wider font-semibold block ${invalidCount > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-neutral-500'}`}>
                  {_t("Invalid Rows")}
                </span>
                <span className={`text-xl font-bold mt-0.5 block ${invalidCount > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-neutral-900 dark:text-white'}`}>
                  {invalidCount}
                </span>
              </div>
            </div>
          )}

          {/* Action Confirmation Bar */}
          {parsedRecords.length > 0 && (
            <div className="space-y-3 pt-3 border-t border-neutral-200 dark:border-neutral-800">
              <div className="p-3.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 font-semibold text-neutral-800 dark:text-neutral-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createLoginForBatch}
                      onChange={(e) => setCreateLoginForBatch(e.target.checked)}
                      className="h-4 w-4 rounded border-neutral-300"
                    />
                    <span>{_t("Provision System Login Accounts for imported employees")}</span>
                  </label>
                  {createLoginForBatch && (
                    <label className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sendBatchEmails}
                        onChange={(e) => setSendBatchEmails(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-neutral-300"
                      />
                      <span>{_t("Send Welcome Emails")}</span>
                    </label>
                  )}
                </div>

                {createLoginForBatch && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-500 mb-1">{_t("Default Login Role")}</span>
                      <select
                        value={batchUserRole}
                        onChange={(e) => setBatchUserRole(e.target.value)}
                        className="w-full h-8 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 text-xs text-neutral-900 dark:text-neutral-100"
                      >
                        {ERP_ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-500 mb-1">{_t("Application Access")}</span>
                      <div className="flex flex-wrap gap-1.5">
                        {APP_OPTIONS.map((app) => {
                          const active = batchAssignedApps.includes(app.id);
                          return (
                            <button
                              key={app.id}
                              type="button"
                              onClick={() => toggleBatchApp(app.id)}
                              className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                                active
                                  ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900 dark:border-white'
                                  : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 border-neutral-300 dark:border-neutral-700'
                              }`}
                            >
                              {app.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2">
                <Button 
                  variant="outline"
                  size="sm"
                  onClick={handleClear}
                  disabled={importing}
                  className="text-xs"
                >
                  {_t("Cancel")}
                </Button>
                <Button 
                  size="sm"
                  onClick={handleConfirmImport}
                  disabled={validCount === 0 || importing}
                  className="gap-1.5 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900 font-medium"
                >
                  {importing ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      {_t("Importing Employees...")}
                    </>
                  ) : (
                    <>
                      <CheckCircle size={13} />
                      {_t("Confirm Import (")}{validCount} {_t("Valid Rows)")}
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Validation Table View */}
      {parsedRecords.length > 0 && (
        <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
              {_t("Import Preview & Validation Summary")}
            </h4>
            <span className="text-[11px] text-neutral-500">
              {_t("Showing")} {parsedRecords.length} {_t("parsed items")}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50/75 dark:bg-neutral-800/40 text-neutral-500 border-b border-neutral-200 dark:border-neutral-800">
                <tr>
                  <th className="py-2.5 px-3 font-semibold w-12">{_t("Row")}</th>
                  <th className="py-2.5 px-3 font-semibold">{_t("Status")}</th>
                  <th className="py-2.5 px-3 font-semibold">{_t("Employee Name")}</th>
                  <th className="py-2.5 px-3 font-semibold">{_t("Email Address")}</th>
                  <th className="py-2.5 px-3 font-semibold">{_t("Contact Info")}</th>
                  <th className="py-2.5 px-3 font-semibold">{_t("Department / Designation")}</th>
                  <th className="py-2.5 px-3 font-semibold">{_t("Validation Messages")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:border-neutral-800">
                {parsedRecords.map((record, index) => (
                  <tr 
                    key={index}
                    className={`transition-colors ${
                      record.isValid 
                        ? 'hover:bg-neutral-50/50 dark:hover:bg-neutral-800/30' 
                        : 'bg-rose-50/40 dark:bg-rose-950/20 hover:bg-rose-50/60 dark:hover:bg-rose-950/30'
                    }`}
                  >
                    <td className="py-2.5 px-3 text-neutral-500 font-medium text-[11px]">
                      #{record.rowNum}
                    </td>
                    <td className="py-2.5 px-3">
                      {record.isValid ? (
                        <Badge variant="success" className="text-[10px] py-0 px-1.5 font-medium">
                          {_t("Valid")}
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="text-[10px] py-0 px-1.5 font-medium">
                          {_t("Invalid")}
                        </Badge>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-neutral-900 dark:text-neutral-100">
                      {record.data.first_name || '—'} {record.data.last_name || '—'}
                    </td>
                    <td className={`py-2.5 px-3 ${record.data.email ? 'text-neutral-600 dark:text-neutral-400' : 'text-rose-600 font-medium'}`}>
                      {record.data.email || 'Missing email'}
                    </td>
                    <td className="py-2.5 px-3 text-neutral-600 dark:text-neutral-400">
                      <div>{record.data.phone || '—'}</div>
                      <div className="text-[10px] text-neutral-400">{_t("Type:")} {record.data.employment_type}</div>
                    </td>
                    <td className="py-2.5 px-3 text-neutral-600 dark:text-neutral-400">
                      <div className="font-medium text-neutral-800 dark:text-neutral-200">{record.data.department || '—'}</div>
                      <div className="text-[10px] text-neutral-400">{record.data.designation || '—'}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      {record.isValid ? (
                        <span className="text-neutral-400 text-[11px]">{_t("Ready to import")}</span>
                      ) : (
                        <div className="space-y-0.5">
                          {record.errors.map((err, errIdx) => (
                            <span key={errIdx} className="text-rose-600 dark:text-rose-400 flex items-center gap-1 text-[11px] font-medium">
                              <AlertTriangle size={11} className="shrink-0" />
                              {err}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

    </div>
  );
};

export default BulkOperations;