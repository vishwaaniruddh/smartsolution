import { useState, useEffect } from 'react';
import { useInventory } from '../context/InventoryContext';
import { apiBaseUrl } from '../../../utils/env.js';
import * as XLSX from 'xlsx';
import { 
  Upload, 
  FileSpreadsheet, 
  Download, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  ChevronRight, 
  RefreshCw, 
  Info, 
  ArrowLeft, 
  Package, 
  Warehouse, 
  Boxes
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const InventoryBulk = () => {
  const { t: _t } = useI18n();
  const { tenantId, warehouses, toast, refreshSharedData } = useInventory();

  // View state: 'menu', 'product-upload', or 'stocktake-upload'
  const [activeView, setActiveView] = useState('menu');

  // Common upload states
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [parsedRecords, setParsedRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState(null);

  // Stocktake state
  const [selectedWarehouseId, setSelectedWarehouseId] = useState('');
  const [warehouseStock, setWarehouseStock] = useState([]);

  // Fetch current stock for selected warehouse
  useEffect(() => {
    if (activeView === 'stocktake-upload' && selectedWarehouseId) {
      setLoading(true);
      fetch(`${apiBaseUrl}/inventory/stock?warehouse_id=${selectedWarehouseId}&tenant_id=${tenantId}`)
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            setWarehouseStock(data.data || []);
          }
        })
        .catch(err => console.error("Error fetching warehouse stock:", err))
        .finally(() => setLoading(false));
    }
  }, [activeView, selectedWarehouseId, tenantId]);

  // Product template downloader
  const downloadProductTemplate = () => {
    const headers = [
      'name', 'sku', 'category', 'description', 'cost_price', 'sale_price', 'reorder_level'
    ];
    const sampleRow = [
      'Wireless Mouse', 'MS-WRLS-04', 'Electronics', 'High-precision wireless optical mouse', '12.50', '29.99', '15'
    ];

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), sampleRow.join(',')].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "bulk_product_import_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(_t("CSV product template downloaded!"));
  };

  // Stocktake template downloader
  const downloadStocktakeTemplate = () => {
    if (!selectedWarehouseId) {
      toast.error(_t("Please select a warehouse first."));
      return;
    }

    const headers = ['product_id', 'product_name', 'product_sku', 'current_system_quantity', 'actual_counted_quantity'];
    const rows = [headers.join(',')];

    if (warehouseStock.length === 0) {
      rows.push(['1', 'Sample Product SKU', 'SKU-001', '10', '10'].join(','));
    } else {
      warehouseStock.forEach(ws => {
        rows.push([
          ws.product_id,
          `"${(ws.product_name || '').replace(/"/g, '""')}"`,
          ws.product_sku,
          ws.quantity || 0,
          ws.quantity || 0
        ].join(','));
      });
    }

    const csvContent = "data:text/csv;charset=utf-8," + rows.join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    const wName = warehouses.find(w => w.id === parseInt(selectedWarehouseId))?.name || 'warehouse';
    link.setAttribute("download", `stocktake_${wName.toLowerCase().replace(/\s+/g, '_')}_template.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(_t("Stocktake audit CSV template downloaded!"));
  };

  const normalizeKey = (key) => {
    return key.toLowerCase().replace(/[\s_\-]/g, '');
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
          toast.error(_t("The uploaded file contains no data rows."));
          setLoading(false);
          return;
        }

        let formatted = [];
        if (activeView === 'product-upload') {
          formatted = rawRows.map((row, idx) => {
            const mapped = {};
            Object.keys(row).forEach(k => {
              const norm = normalizeKey(k);
              mapped[norm] = String(row[k]).trim();
            });

            const rowErrors = [];
            if (!mapped.name) rowErrors.push("Product name is required.");
            if (!mapped.sku) rowErrors.push("Product SKU is required.");

            return {
              data: {
                name: mapped.name || '',
                sku: mapped.sku || '',
                category: mapped.category || 'General',
                description: mapped.description || '',
                cost_price: parseFloat(mapped.costprice) || 0.00,
                sale_price: parseFloat(mapped.saleprice) || 0.00,
                reorder_level: parseInt(mapped.reorderlevel) || 10
              },
              errors: rowErrors,
              isValid: rowErrors.length === 0,
              rowNum: idx + 2
            };
          });
        } else {
          formatted = rawRows.map((row, idx) => {
            const mapped = {};
            Object.keys(row).forEach(k => {
              const norm = normalizeKey(k);
              mapped[norm] = String(row[k]).trim();
            });

            const rowErrors = [];
            const product_id = parseInt(mapped.productid || mapped.id);
            const counted_qty = parseInt(mapped.actualcountedquantity || mapped.quantity);

            if (isNaN(product_id)) rowErrors.push("Product ID is required.");
            if (isNaN(counted_qty) || counted_qty < 0) rowErrors.push("Actual counted quantity must be a non-negative number.");

            return {
              data: {
                warehouse_id: parseInt(selectedWarehouseId),
                product_id: product_id,
                quantity: counted_qty
              },
              meta: {
                product_name: mapped.productname || 'ID #' + product_id,
                product_sku: mapped.productsku || '',
                system_qty: parseInt(mapped.currentsystemquantity) || 0
              },
              errors: rowErrors,
              isValid: rowErrors.length === 0,
              rowNum: idx + 2
            };
          });
        }

        setParsedRecords(formatted);
        toast.success(`Parsed ${formatted.length} records successfully.`);
      } catch (err) {
        console.error("File parsing error:", err);
        toast.error(_t("Failed to parse spreadsheet. Please verify file format."));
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
        toast.error(_t("Unsupported file format. Please upload CSV or Excel spreadsheet."));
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
      toast.error(_t("No valid records to submit."));
      return;
    }

    setImporting(true);

    const endpoint = activeView === 'product-upload' ? 'products' : 'stock';
    const payloadKey = activeView === 'product-upload' ? 'products' : 'stock';

    fetch(`${apiBaseUrl}/inventory/bulk?type=${endpoint}&tenant_id=${tenantId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ [payloadKey]: validRecords })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(data.message);
          setImportSummary({
            success: true,
            importedCount: data.imported || data.reconciled,
            errorsCount: data.errors?.length || 0,
            errorDetails: data.errors || []
          });
          setFile(null);
          setParsedRecords([]);
          refreshSharedData();
        } else {
          toast.error(data.error || "Bulk action failed.");
          setImportSummary({
            success: false,
            error: data.error
          });
        }
      })
      .catch(err => {
        console.error("Bulk upload error:", err);
        toast.error(_t("Network error during bulk execution."));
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

  // 1. Render main selection hub
  if (activeView === 'menu') {
    return (
      <div className="space-y-6 pb-12 animate-in fade-in-50">
        
        {/* Hub Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
              {_t("Bulk Operations & Spreadsheets Hub")}
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              {_t("Import product master catalogs and run automated warehouse stocktake discrepancy audits via Excel/CSV.")}
            </p>
          </div>
        </div>

        {/* Action Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Card 1: Product Upload */}
          <Card 
            onClick={() => { setActiveView('product-upload'); handleClear(); }}
            className="cursor-pointer border border-neutral-200/80 dark:border-neutral-800 shadow-sm hover:shadow-md hover:border-blue-500 transition-all group"
          >
            <CardContent className="p-6 flex flex-col justify-between h-full space-y-4">
              <div className="space-y-3">
                <div className="h-12 w-12 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-100 dark:border-blue-900/50">
                  <Package className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                    {_t("Bulk Product Catalog Import")}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1.5 leading-relaxed">
                    {_t("Import multiple master items in one upload. Automatically registers SKU codes, categories, cost prices, selling margins, and reorder alerts.")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 group-hover:translate-x-1 transition-transform pt-2">
                <span>{_t("Launch Product Uploader")}</span>
                <ChevronRight className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Stocktake Audit */}
          <Card 
            onClick={() => { setActiveView('stocktake-upload'); handleClear(); setSelectedWarehouseId(''); }}
            className="cursor-pointer border border-neutral-200/80 dark:border-neutral-800 shadow-sm hover:shadow-md hover:border-emerald-500 transition-all group"
          >
            <CardContent className="p-6 flex flex-col justify-between h-full space-y-4">
              <div className="space-y-3">
                <div className="h-12 w-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/50">
                  <Warehouse className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                    {_t("Bulk Stocktake & Discrepancy Audit")}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1.5 leading-relaxed">
                    {_t("Reconcile warehouse inventory against physical cycle counts. The system computes discrepancies and commits stock adjustments automatically.")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 group-hover:translate-x-1 transition-transform pt-2">
                <span>{_t("Launch Stocktake Auditor")}</span>
                <ChevronRight className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

        </div>
      </div>
    );
  }

  // 2. Render Importer screens
  return (
    <div className="space-y-6 pb-12 animate-in fade-in-50">
      
      {/* Back button */}
      <div>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => { setActiveView('menu'); handleClear(); }}
          className="h-8.5 text-xs gap-1.5"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{_t("Back to Bulk Operations Hub")}</span>
        </Button>
      </div>

      {/* Screen Intro */}
      <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm">
        <CardContent className="p-5 flex items-center gap-4">
          <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 border ${
            activeView === 'product-upload'
              ? 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/50'
              : 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/50'
          }`}>
            {activeView === 'product-upload' ? <Package className="h-5 w-5" /> : <Warehouse className="h-5 w-5" />}
          </div>
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              {activeView === 'product-upload' ? _t("Bulk Product Catalog Import") : _t("Bulk Warehouse Stocktake Reconciliation")}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {activeView === 'product-upload' 
                ? _t("Upload your product database. Ensure columns match the standard template format.")
                : _t("Select your target storage facility, download the current stock count sheet, enter physical counts, and re-upload.")}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm">
        <CardContent className="p-6 space-y-5">
          
          {/* Template Section */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 border-b border-neutral-100 dark:border-neutral-800">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4.5 w-4.5 text-cyan-600" />
              <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                {activeView === 'product-upload' ? _t("Standard CSV Template") : _t("Configure Warehouse & Template")}
              </span>
            </div>

            {activeView === 'product-upload' ? (
              <Button 
                variant="outline" 
                size="sm"
                onClick={downloadProductTemplate}
                className="h-8 text-xs gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{_t("Download Sample Template")}</span>
              </Button>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <select 
                  value={selectedWarehouseId}
                  onChange={e => { setSelectedWarehouseId(e.target.value); handleClear(); }}
                  className="h-8 text-xs px-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100"
                >
                  <option value="">{_t("Select Target Warehouse")}</option>
                  {warehouses.filter(w => w.status === 'Active').map(w => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={downloadStocktakeTemplate}
                  disabled={!selectedWarehouseId}
                  className="h-8 text-xs gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{_t("Download Stocktake Sheet")}</span>
                </Button>
              </div>
            )}
          </div>

          {/* Drag Dropzone */}
          {(activeView === 'product-upload' || selectedWarehouseId) && (
            <>
              {!file ? (
                <div 
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => document.getElementById('inventory-bulk-input').click()}
                  className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 ${
                    dragging 
                      ? 'border-blue-500 bg-blue-50/20 dark:bg-blue-950/20' 
                      : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 bg-neutral-50/50 dark:bg-neutral-900/30'
                  }`}
                >
                  <input 
                    id="inventory-bulk-input"
                    type="file" 
                    accept=".csv, .xlsx, .xls" 
                    className="hidden" 
                    onChange={handleFileInput}
                  />
                  <div className="h-12 w-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-500">
                    <Upload className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                      {_t("Drag and drop your spreadsheet here, or")} <span className="text-blue-600 underline">{_t("browse")}</span>
                    </p>
                    <p className="text-[11px] text-neutral-400 mt-1">
                      {_t("Supports CSV, XLSX, and XLS formats up to 10MB")}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <FileSpreadsheet className="h-5 w-5 text-blue-600" />
                    <div>
                      <span className="font-semibold text-neutral-900 dark:text-neutral-100 text-xs block">
                        {file.name}
                      </span>
                      <span className="text-[11px] text-neutral-400 font-mono">
                        {(file.size / 1024).toFixed(1)} {_t("KB")}
                      </span>
                    </div>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={handleClear}
                    disabled={loading || importing}
                    className="h-8 text-xs text-neutral-500 hover:text-neutral-900"
                  >
                    {_t("Clear File")}
                  </Button>
                </div>
              )}
            </>
          )}

          {/* Import Summary */}
          {importSummary && (
            <div className={`p-4 rounded-lg border text-xs space-y-2 ${
              importSummary.success 
                ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/20 dark:border-emerald-900 dark:text-emerald-200' 
                : 'bg-red-50/50 border-red-200 text-red-900 dark:bg-red-950/20 dark:border-red-900 dark:text-red-200'
            }`}>
              <div className="flex items-center gap-2 font-semibold">
                {importSummary.success ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-600" />
                )}
                <span>{importSummary.success ? _t("Bulk Execution Successful") : _t("Execution Failed")}</span>
              </div>
              <p className="text-xs">
                {importSummary.success ? (
                  activeView === 'product-upload' 
                    ? `Successfully registered ${importSummary.importedCount} products into the catalog.`
                    : `Successfully adjusted inventory for ${importSummary.importedCount} products with discrepancies.`
                ) : (
                  `Error Details: ${importSummary.error}`
                )}
              </p>
            </div>
          )}

          {/* Validation Stats */}
          {parsedRecords.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-neutral-100 dark:border-neutral-800">
              <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30">
                <span className="text-[11px] font-medium text-neutral-500 uppercase">{_t("Rows Processed")}</span>
                <span className="text-xl font-bold text-neutral-900 dark:text-neutral-100 block mt-0.5">
                  {parsedRecords.length}
                </span>
              </div>
              <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/30 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 uppercase">{_t("Valid Rows")}</span>
                <span className="text-xl font-bold text-emerald-700 dark:text-emerald-400 block mt-0.5">
                  {validCount}
                </span>
              </div>
              <div className={`p-3 rounded-lg border ${
                invalidCount > 0 
                  ? 'border-red-200 bg-red-50/30 dark:border-red-900/50 dark:bg-red-950/20' 
                  : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30'
              }`}>
                <span className={`text-[11px] font-medium uppercase ${invalidCount > 0 ? 'text-red-700 dark:text-red-400' : 'text-neutral-500'}`}>
                  {_t("Invalid Rows")}
                </span>
                <span className={`text-xl font-bold block mt-0.5 ${invalidCount > 0 ? 'text-red-700 dark:text-red-400' : 'text-neutral-900 dark:text-neutral-100'}`}>
                  {invalidCount}
                </span>
              </div>
            </div>
          )}

          {/* Submit Actions */}
          {parsedRecords.length > 0 && (
            <div className="flex justify-end gap-2 pt-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleClear} 
                disabled={importing}
                className="h-8.5 text-xs"
              >
                {_t("Cancel")}
              </Button>
              <Button 
                size="sm" 
                onClick={handleConfirmImport}
                disabled={validCount === 0 || importing}
                className="h-8.5 px-4 text-xs bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-900 gap-1.5"
              >
                {importing ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    <span>{_t("Committing changes...")}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{_t("Commit (")}{validCount} {_t("Valid Rows)")}</span>
                  </>
                )}
              </Button>
            </div>
          )}

        </CardContent>
      </Card>

      {/* Validation Preview Grid */}
      {parsedRecords.length > 0 && (
        <Card className="border border-neutral-200/80 dark:border-neutral-800 shadow-sm overflow-hidden">
          <CardHeader className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex flex-row items-center justify-between">
            <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              {_t("Parsed Spreadsheet Verification Preview")}
            </CardTitle>
            <span className="text-xs text-neutral-500">
              {_t("Showing")} {parsedRecords.length} {_t("rows")}
            </span>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 dark:bg-neutral-900/60 border-b border-neutral-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                  {activeView === 'product-upload' ? (
                    <tr>
                      <th className="py-2.5 px-4 font-semibold w-12">{_t("Row")}</th>
                      <th className="py-2.5 px-4 font-semibold">{_t("Status")}</th>
                      <th className="py-2.5 px-4 font-semibold">{_t("Product Name")}</th>
                      <th className="py-2.5 px-4 font-semibold">{_t("SKU")}</th>
                      <th className="py-2.5 px-4 font-semibold">{_t("Category")}</th>
                      <th className="py-2.5 px-4 font-semibold">{_t("Cost / Sale Price")}</th>
                      <th className="py-2.5 px-4 font-semibold">{_t("Validation Notes")}</th>
                    </tr>
                  ) : (
                    <tr>
                      <th className="py-2.5 px-4 font-semibold w-12">{_t("Row")}</th>
                      <th className="py-2.5 px-4 font-semibold">{_t("Status")}</th>
                      <th className="py-2.5 px-4 font-semibold">{_t("Product Name")}</th>
                      <th className="py-2.5 px-4 font-semibold">{_t("SKU")}</th>
                      <th className="py-2.5 px-4 font-semibold text-center">{_t("System Stock")}</th>
                      <th className="py-2.5 px-4 font-semibold text-center">{_t("Physical Count")}</th>
                      <th className="py-2.5 px-4 font-semibold text-center">{_t("Discrepancy")}</th>
                      <th className="py-2.5 px-4 font-semibold">{_t("Validation Notes")}</th>
                    </tr>
                  )}
                </thead>
                <tbody className="divide-y divide-neutral-200/60 dark:divide-neutral-800/60 text-neutral-700 dark:text-neutral-300">
                  {parsedRecords.map((record, index) => {
                    const discrepancy = activeView === 'stocktake-upload' 
                      ? record.data.quantity - record.meta.system_qty 
                      : 0;

                    return (
                      <tr 
                        key={index} 
                        className={`hover:bg-neutral-50/60 dark:hover:bg-neutral-900/40 transition-colors ${
                          !record.isValid ? 'bg-red-50/30 dark:bg-red-950/20' : ''
                        }`}
                      >
                        <td className="py-2.5 px-4 font-mono font-medium text-neutral-500">
                          #{record.rowNum}
                        </td>
                        <td className="py-2.5 px-4">
                          <Badge 
                            variant="outline" 
                            className={`text-[10px] px-2 py-0.5 border ${
                              record.isValid 
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800' 
                                : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800'
                            }`}
                          >
                            {record.isValid ? _t("Valid") : _t("Invalid")}
                          </Badge>
                        </td>

                        {activeView === 'product-upload' ? (
                          <>
                            <td className="py-2.5 px-4 font-semibold text-neutral-900 dark:text-neutral-100">
                              {record.data.name || '—'}
                            </td>
                            <td className="py-2.5 px-4 font-mono text-[11px] text-cyan-700 dark:text-cyan-400">
                              {record.data.sku || '—'}
                            </td>
                            <td className="py-2.5 px-4">
                              {record.data.category}
                            </td>
                            <td className="py-2.5 px-4 font-mono">
                              {_t("Cost:")} {record.data.cost_price.toFixed(2)} {_t("| Sale:")} {record.data.sale_price.toFixed(2)}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-2.5 px-4 font-semibold text-neutral-900 dark:text-neutral-100">
                              {record.meta.product_name}
                            </td>
                            <td className="py-2.5 px-4 font-mono text-[11px] text-cyan-700 dark:text-cyan-400">
                              {record.meta.product_sku || '—'}
                            </td>
                            <td className="py-2.5 px-4 text-center font-medium">
                              {record.meta.system_qty}
                            </td>
                            <td className="py-2.5 px-4 text-center font-bold">
                              {record.data.quantity}
                            </td>
                            <td className="py-2.5 px-4 text-center font-bold">
                              <span className={discrepancy > 0 ? 'text-emerald-600' : discrepancy < 0 ? 'text-red-600' : 'text-neutral-400'}>
                                {discrepancy > 0 ? `+${discrepancy}` : discrepancy}
                              </span>
                            </td>
                          </>
                        )}

                        <td className="py-2.5 px-4">
                          {record.isValid ? (
                            <span className="text-neutral-400">{_t("Passed")}</span>
                          ) : (
                            <div className="space-y-0.5">
                              {record.errors.map((err, errIdx) => (
                                <span key={errIdx} className="text-red-600 dark:text-red-400 flex items-center gap-1 font-medium text-[11px]">
                                  <AlertTriangle className="h-3 w-3 shrink-0" />
                                  <span>{err}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

    </div>
  );
};

export default InventoryBulk;