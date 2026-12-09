import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {
  Upload,
  Download,
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
  FileSpreadsheet,
  Warehouse,
  RefreshCw,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import {
  Card,
  Badge,
  Button,
  FieldInput,
  KpiCard,
  SegmentedControl,
} from '../../../src/components/ui/Primitives';
import {
  parseCsvText,
  generateProductCodes,
  isInventoryManager,
} from '../../../src/constants/inventory';
import { exportCsvContent, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type BulkMode = 'products' | 'stocktake';

export default function InventoryBulkOperationsScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isManager = isInventoryManager(user?.role);

  const [mode, setMode] = useState<BulkMode>('products');

  // Product CSV state
  const [parsedProducts, setParsedProducts] = useState<any[]>([]);
  const [pasteMode, setPasteMode] = useState(false);
  const [rawCsv, setRawCsv] = useState('');
  const [productResult, setProductResult] = useState<{ imported: number; errors: string[] } | null>(null);
  const [importingProducts, setImportingProducts] = useState(false);

  // Stocktake state
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [selectedWhId, setSelectedWhId] = useState('');
  const [stockRows, setStockRows] = useState<any[]>([]);
  const [countsMap, setCountsMap] = useState<Record<number, string>>({});
  const [loadingStock, setLoadingStock] = useState(false);
  const [submittingAudit, setSubmittingAudit] = useState(false);
  const [auditResult, setAuditResult] = useState<{ reconciled: number; errors: string[] } | null>(null);

  const loadWarehouses = useCallback(async () => {
    try {
      const res = await apiFetch('/inventory/warehouses');
      if (res.success && Array.isArray(res.data)) {
        const active = res.data.filter((w: any) => w.status === 'Active');
        setWarehouses(active);
        if (active.length > 0 && !selectedWhId) setSelectedWhId(String(active[0].id));
      }
    } catch {
      // ignore
    }
  }, [selectedWhId]);

  useEffect(() => {
    if (isManager) loadWarehouses();
  }, [isManager, loadWarehouses]);

  const loadWarehouseStock = useCallback(async (whId: string) => {
    if (!whId) return;
    setLoadingStock(true);
    try {
      const res = await apiFetch(`/inventory/stock?warehouse_id=${whId}`);
      if (res.success && Array.isArray(res.data)) {
        setStockRows(res.data);
        const initCounts: Record<number, string> = {};
        res.data.forEach((r: any) => {
          initCounts[Number(r.product_id)] = String(r.quantity ?? 0);
        });
        setCountsMap(initCounts);
        setAuditResult(null);
      }
    } catch {
      // ignore
    } finally {
      setLoadingStock(false);
    }
  }, []);

  useEffect(() => {
    if (isManager && mode === 'stocktake' && selectedWhId) {
      loadWarehouseStock(selectedWhId);
    }
  }, [isManager, mode, selectedWhId, loadWarehouseStock]);

  if (!isManager) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 20 }}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
          <ShieldAlert size={36} color={colors.warning} />
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Restricted Access")}</Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>
            {_t("Bulk Product Import and Warehouse Stocktake Audits require Inventory Manager or Admin permissions.")}
          </Text>
          <Button title={_t("Back to Inventory")} onPress={() => router.replace('/(app)/inventory' as any)} />
        </Card>
      </View>
    );
  }

  /* ── Products CSV Import ── */
  const parseAndValidateProducts = (text: string) => {
    const rows = parseCsvText(text);
    if (rows.length === 0) {
      notify(_t("Empty CSV"), _t("No product rows detected."));
      return;
    }
    const validated = rows.map((r, idx) => {
      const name = r.name || r.productname || '';
      const sku = r.sku || r.productsku || '';
      const reasons: string[] = [];
      if (!name) reasons.push('Missing name');
      if (!sku) reasons.push('Missing sku');
      const codes = generateProductCodes(sku);
      return {
        rowNum: idx + 1,
        isValid: reasons.length === 0,
        error: reasons.join(', '),
        record: {
          name,
          sku,
          barcode: r.barcode || codes.barcode,
          rfid_tag: r.rfidtag || r.rfid || codes.rfid_tag,
          category: r.category || 'General',
          description: r.description || '',
          cost_price: parseFloat(r.costprice || r.cost || '0') || 0,
          sale_price: parseFloat(r.saleprice || r.price || '0') || 0,
          reorder_level: parseInt(r.reorderlevel || r.reorder || '10', 10) || 10,
        },
      };
    });
    setParsedProducts(validated);
    setProductResult(null);
  };

  const handleDownloadProductTemplate = async () => {
    const csv = [
      'name,sku,category,description,cost_price,sale_price,reorder_level',
      'Wireless Ergonomic Mouse,SKU-M100,Electronics,2.4GHz silent wireless mouse,450,999,15',
      'USB-C Docking Hub,SKU-HUB8,Accessories,8-in-1 4K HDMI USB-C hub,1200,2499,10',
    ].join('\n');
    await exportCsvContent('bulk_products_template.csv', csv);
  };

  const handlePickProductsCsv = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/plain', 'text/comma-separated-values', '*/*'],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets || !picked.assets[0]) return;
      const text = await fetch(picked.assets[0].uri).then((r) => r.text());
      parseAndValidateProducts(text);
    } catch (err: any) {
      notify(_t("File Error"), err?.message || 'Unable to read CSV file.');
    }
  };

  const handleImportProducts = async () => {
    const valid = parsedProducts.filter((r) => r.isValid).map((r) => r.record);
    if (valid.length === 0) {
      notify(_t("Nothing Valid"), _t("Fix or remove invalid CSV rows before importing."));
      return;
    }
    setImportingProducts(true);
    try {
      const res = await apiFetch('/inventory/bulk?type=products', {
        method: 'POST',
        body: JSON.stringify({ products: valid }),
      });
      if (res.success) {
        const imported = Number(res.imported ?? valid.length);
        const errors = Array.isArray(res.errors) ? res.errors : [];
        setProductResult({ imported, errors });
        notify(_t("Import Complete"), res.message || `Imported ${imported} products.`);
      } else {
        notify(_t("Import Error"), res.error || 'Bulk product import failed.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    } finally {
      setImportingProducts(false);
    }
  };

  /* ── Stocktake Audit ── */
  const handleDownloadStocktakeSheet = async () => {
    if (!selectedWhId) {
      notify(_t("Select Warehouse"), _t("Pick an active warehouse first."));
      return;
    }
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      'product_id,product_name,product_sku,current_system_quantity,actual_counted_quantity',
      ...stockRows.map((r) =>
        [r.product_id, esc(r.product_name), esc(r.product_sku), r.quantity ?? 0, countsMap[Number(r.product_id)] ?? r.quantity ?? 0].join(',')
      ),
    ];
    await exportCsvContent(`stocktake_wh_${selectedWhId}.csv`, rows.join('\n'));
  };

  const handlePickStocktakeCsv = async () => {
    if (!selectedWhId) {
      notify(_t("Select Warehouse"), _t("Pick a target warehouse before uploading an audit sheet."));
      return;
    }
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/plain', 'text/comma-separated-values', '*/*'],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets || !picked.assets[0]) return;
      const text = await fetch(picked.assets[0].uri).then((r) => r.text());
      const rows = parseCsvText(text);
      if (rows.length === 0) {
        notify(_t("Empty CSV"), _t("No audit rows detected."));
        return;
      }
      const updatedMap: Record<number, string> = { ...countsMap };
      let matched = 0;
      rows.forEach((r) => {
        const pid = parseInt(r.productid || r.id || '0', 10);
        const rawActual = r.actualcountedquantity ?? r.actualquantity ?? r.quantity ?? r.counted;
        if (pid > 0 && rawActual !== undefined && rawActual !== '') {
          const parsed = Math.max(0, parseInt(String(rawActual), 10) || 0);
          updatedMap[pid] = String(parsed);
          matched++;
        }
      });
      setCountsMap(updatedMap);
      notify(_t("Sheet Loaded"), `Applied ${matched} physical counts from CSV. Review discrepancies and commit below.`);
    } catch (err: any) {
      notify(_t("File Error"), err?.message || 'Unable to parse stocktake CSV.');
    }
  };

  const discrepancies = stockRows.filter((r) => {
    const sys = Number(r.quantity ?? 0);
    const counted = parseInt(countsMap[Number(r.product_id)] ?? String(sys), 10);
    return !Number.isNaN(counted) && counted !== sys;
  });

  const handleSubmitStocktake = async () => {
    if (!selectedWhId) {
      notify(_t("Validation"), _t("Please select an active warehouse."));
      return;
    }
    if (discrepancies.length === 0) {
      notify(_t("No Variance"), _t("All physical counts already match system inventory."));
      return;
    }
    setSubmittingAudit(true);
    try {
      const stockPayload = discrepancies.map((r) => ({
        warehouse_id: Number(selectedWhId),
        product_id: Number(r.product_id),
        quantity: Math.max(0, parseInt(countsMap[Number(r.product_id)] ?? '0', 10) || 0),
      }));
      const res = await apiFetch('/inventory/bulk?type=stock', {
        method: 'POST',
        body: JSON.stringify({ stock: stockPayload }),
      });
      if (res.success) {
        const reconciled = Number(res.reconciled ?? stockPayload.length);
        const errors = Array.isArray(res.errors) ? res.errors : [];
        setAuditResult({ reconciled, errors });
        notify(_t("Audit Reconciled"), res.message || `Reconciled ${reconciled} SKUs with ADJUSTMENT ledger logs.`);
        loadWarehouseStock(selectedWhId);
      } else {
        notify(_t("Error"), res.error || 'Stocktake reconciliation failed.');
      }
    } catch (err: any) {
      notify(_t("Error"), err?.message || 'Network error.');
    } finally {
      setSubmittingAudit(false);
    }
  };

  const validCount = parsedProducts.filter((r) => r.isValid).length;
  const invalidCount = parsedProducts.length - validCount;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 36 }}
    >
      <View>
        <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("Bulk Import & Stocktake")}</Text>
        <Text style={{ fontSize: 12, color: colors.textMuted }}>
          {_t("Batch catalog onboarding & physical warehouse reconciliation")}
        </Text>
      </View>

      <SegmentedControl
        options={[
          { key: 'products', label: 'Products CSV' },
          { key: 'stocktake', label: 'Stocktake Audit' },
        ]}
        value={mode}
        onChange={setMode}
      />

      {mode === 'products' ? (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <KpiCard
              label={_t("Parsed Rows")}
              value={parsedProducts.length}
              tone="info"
              icon={<FileSpreadsheet size={15} color={colors.info} />}
            />
            <KpiCard
              label={_t("Valid Ready")}
              value={validCount}
              tone="success"
              icon={<CheckCircle2 size={15} color={colors.success} />}
            />
          </View>

          <Card style={{ gap: 10 }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>{_t("1. Prepare & Upload CSV")}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {_t("Required columns: `name`, `sku`. Optional: `category`, `description`, `cost_price`, `sale_price`, `reorder_level`.")}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title={_t("Template CSV")}
                variant="outline"
                style={{ flex: 1, height: 38 }}
                icon={<Download size={14} color={colors.text} />}
                onPress={handleDownloadProductTemplate}
              />
              <Button
                title={_t("Pick CSV File")}
                style={{ flex: 1, height: 38 }}
                icon={<Upload size={14} color={colors.primaryText} />}
                onPress={handlePickProductsCsv}
              />
            </View>
            <TouchableOpacity onPress={() => setPasteMode((p) => !p)}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accent }}>
                {pasteMode ? 'Hide Paste Box' : 'Or paste raw CSV text directly →'}
              </Text>
            </TouchableOpacity>
            {pasteMode ? (
              <View style={{ gap: 8 }}>
                <FieldInput
                  value={rawCsv}
                  onChangeText={setRawCsv}
                  multiline
                  numberOfLines={4}
                  style={{ height: 96, textAlignVertical: 'top', paddingTop: 10 }}
                  placeholder={_t("name,sku,category,cost_price,sale_price,reorder_level")}
                />
                <Button
                  title={_t("Parse Pasted CSV")}
                  variant="outline"
                  onPress={() => parseAndValidateProducts(rawCsv)}
                />
              </View>
            ) : null}
          </Card>

          {parsedProducts.length > 0 ? (
            <Card style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                  {_t("2. Validation Preview (")}{parsedProducts.length})
                </Text>
                {invalidCount > 0 ? <Badge label={`${invalidCount} invalid`} tone="danger" /> : <Badge label={_t("All Valid")} tone="success" />}
              </View>
              {parsedProducts.slice(0, 12).map((row) => (
                <View
                  key={row.rowNum}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingVertical: 6,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.borderSubtle,
                    gap: 8,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }}>
                      #{row.rowNum} {row.record.name || 'Unnamed'} ({row.record.sku || 'No SKU'})
                    </Text>
                    <Text style={{ fontSize: 11, color: row.isValid ? colors.textMuted : colors.danger }}>
                      {row.isValid
                        ? `${row.record.category} • Sale ${row.record.sale_price} • Min ${row.record.reorder_level}`
                        : row.error}
                    </Text>
                  </View>
                  <Badge label={row.isValid ? 'OK' : 'Error'} tone={row.isValid ? 'success' : 'danger'} />
                </View>
              ))}
              {parsedProducts.length > 12 ? (
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                  +{parsedProducts.length - 12} {_t("more rows queued...")}
                </Text>
              ) : null}
              <Button
                title={`Import ${validCount} Valid Products`}
                loading={importingProducts}
                disabled={validCount === 0}
                onPress={handleImportProducts}
              />
            </Card>
          ) : null}

          {productResult ? (
            <Card style={{ backgroundColor: colors.successBg, borderColor: colors.successBorder, gap: 6 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: colors.success }}>
                {_t("Imported")} {productResult.imported} {_t("products successfully")}
              </Text>
              {productResult.errors.map((e, i) => (
                <Text key={i} style={{ fontSize: 11.5, color: colors.danger }}>
                  • {e}
                </Text>
              ))}
            </Card>
          ) : null}
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <KpiCard
              label={_t("Warehouse SKUs")}
              value={stockRows.length}
              tone="info"
              icon={<Warehouse size={15} color={colors.info} />}
            />
            <KpiCard
              label={_t("Discrepancies")}
              value={discrepancies.length}
              tone={discrepancies.length > 0 ? 'warning' : 'success'}
              icon={<ClipboardCheck size={15} color={discrepancies.length > 0 ? colors.warning : colors.success} />}
            />
          </View>

          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>{_t("1. Target Warehouse")}</Text>
              <TouchableOpacity onPress={() => selectedWhId && loadWarehouseStock(selectedWhId)}>
                <RefreshCw size={15} color={colors.accent} />
              </TouchableOpacity>
            </View>
            {warehouses.length === 0 ? (
              <Text style={{ fontSize: 12.5, color: colors.danger }}>{_t("No Active warehouses found.")}</Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {warehouses.map((w) => (
                  <Button
                    key={w.id}
                    title={w.name}
                    variant={selectedWhId === String(w.id) ? 'primary' : 'outline'}
                    style={{ height: 34, paddingHorizontal: 12 }}
                    onPress={() => setSelectedWhId(String(w.id))}
                  />
                ))}
              </ScrollView>
            )}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title={_t("Export Audit CSV")}
                variant="outline"
                style={{ flex: 1, height: 36 }}
                icon={<Download size={14} color={colors.text} />}
                onPress={handleDownloadStocktakeSheet}
              />
              <Button
                title={_t("Upload Audit CSV")}
                variant="outline"
                style={{ flex: 1, height: 36 }}
                icon={<Upload size={14} color={colors.text} />}
                onPress={handlePickStocktakeCsv}
              />
            </View>
          </Card>

          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                {_t("2. Physical Count Sheet")}
              </Text>
              <Badge
                label={loadingStock ? 'Loading...' : `${discrepancies.length} variances`}
                tone={discrepancies.length > 0 ? 'warning' : 'success'}
              />
            </View>

            {stockRows.length === 0 ? (
              <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
                {loadingStock ? 'Loading warehouse stock levels...' : 'No catalog products found.'}
              </Text>
            ) : (
              stockRows.map((row, idx) => {
                const pid = Number(row.product_id);
                const sysQty = Number(row.quantity ?? 0);
                const rawVal = countsMap[pid] ?? String(sysQty);
                const actualQty = parseInt(rawVal || '0', 10) || 0;
                const diff = actualQty - sysQty;
                return (
                  <View
                    key={String(pid)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      paddingTop: idx > 0 ? 8 : 0,
                      borderTopWidth: idx > 0 ? 1 : 0,
                      borderTopColor: colors.borderSubtle,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                        {row.product_name}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        {row.product_sku} {_t("• System:")} {sysQty}
                      </Text>
                    </View>
                    {diff !== 0 ? (
                      <Badge
                        label={diff > 0 ? `+${diff}` : `${diff}`}
                        tone={diff > 0 ? 'success' : 'danger'}
                      />
                    ) : null}
                    <View style={{ width: 78 }}>
                      <FieldInput
                        value={rawVal}
                        onChangeText={(txt) =>
                          setCountsMap((prev) => ({
                            ...prev,
                            [pid]: txt.replace(/[^0-9]/g, ''),
                          }))
                        }
                        keyboardType="numeric"
                        style={{ height: 36, textAlign: 'center' }}
                      />
                    </View>
                  </View>
                );
              })
            )}

            <Button
              title={`Reconcile ${discrepancies.length} Variances`}
              loading={submittingAudit}
              disabled={discrepancies.length === 0}
              onPress={handleSubmitStocktake}
            />
          </Card>

          {auditResult ? (
            <Card style={{ backgroundColor: colors.successBg, borderColor: colors.successBorder, gap: 6 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: colors.success }}>
                {_t("Reconciled")} {auditResult.reconciled} {_t("stock lines cleanly")}
              </Text>
              {auditResult.errors.map((e, i) => (
                <Text key={i} style={{ fontSize: 11.5, color: colors.danger }}>
                  • {e}
                </Text>
              ))}
            </Card>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}
