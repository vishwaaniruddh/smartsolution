import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Linking,
} from 'react-native';
import {
  Database,
  Server,
  HardDrive,
  RefreshCw,
  Table as TableIcon,
  Columns,
  ArrowRightLeft,
  Wrench,
  Plus,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  X,
} from 'lucide-react-native';
import { apiFetch, getDefaultApiBaseUrl } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type TargetEnv = 'dev' | 'prod';
type DbTab = 'schema' | 'columns' | 'data' | 'diagnostics';

export default function SuperadminDbSyncScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [targetEnv, setTargetEnv] = useState<TargetEnv>('dev');
  const [activeTab, setActiveTab] = useState<DbTab>('schema');
  const [searchTerm, setSearchTerm] = useState('');
  const [mismatchOnly, setMismatchOnly] = useState(false);

  const [connInfo, setConnInfo] = useState<any>(null);
  const [comparison, setComparison] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [syncingKey, setSyncingKey] = useState<string | null>(null);
  const [expandedTable, setExpandedTable] = useState<string | null>(null);

  // Data Sync Confirmation Modal
  const [dataModal, setDataModal] = useState<{
    open: boolean;
    table: string;
    direction: 'remote_to_local' | 'local_to_remote';
    mode: 'insert_ignore' | 'replace';
  }>({
    open: false,
    table: '',
    direction: 'remote_to_local',
    mode: 'insert_ignore',
  });

  const loadAll = useCallback(async (env: TargetEnv = targetEnv) => {
    setLoading(true);
    try {
      const [cRes, cmpRes] = await Promise.all([
        apiFetch(`/superadmin/db-sync?action=test_connection&env=${env}`),
        apiFetch(`/superadmin/db-sync?action=get_comparison&env=${env}`),
      ]);
      setConnInfo(cRes);
      if (cmpRes.success) {
        setComparison(cmpRes);
      } else {
        setComparison({ error: cmpRes.error || 'Could not compare schemas.' });
      }
    } catch (e: any) {
      setComparison({ error: e?.message || 'Network error contacting DB Sync API.' });
    } finally {
      setLoading(false);
    }
  }, [targetEnv]);

  useEffect(() => {
    loadAll(targetEnv);
  }, [targetEnv, loadAll]);

  const postSyncAction = async (key: string, payload: Record<string, any>) => {
    setSyncingKey(key);
    try {
      const res = await apiFetch('/superadmin/db-sync', {
        method: 'POST',
        body: JSON.stringify({ env: targetEnv, ...payload }),
      });
      if (res.success) {
        notify(_t("Sync Complete"), res.message || 'Operation finished successfully.');
        await loadAll(targetEnv);
      } else {
        notify(_t("Sync Failed"), res.error || 'Operation failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error during sync."));
    } finally {
      setSyncingKey(null);
    }
  };

  const handleSyncTable = async (tableName: string) => {
    const ok = await confirmAction(
      _t("Create Remote Table"),
      `Create table '${tableName}' on ${targetEnv.toUpperCase()} server using local schema?`,
      'Create Table'
    );
    if (!ok) return;
    await postSyncAction(`table:${tableName}`, { action: 'sync_table', table: tableName });
  };

  const handleSyncAllMissingTables = async () => {
    const missing = comparison?.missing_in_remote || [];
    if (missing.length === 0) return;
    const ok = await confirmAction(
      _t("Sync All Missing Tables"),
      `Create ALL ${missing.length} missing tables on ${targetEnv.toUpperCase()} server?`,
      'Sync All'
    );
    if (!ok) return;
    await postSyncAction('all_tables', { action: 'sync_all_missing_tables' });
  };

  const handleSyncColumn = async (table: string, column: string) => {
    const ok = await confirmAction(
      _t("Add Remote Column"),
      `Add column '${column}' to '${table}' on ${targetEnv.toUpperCase()} server?`,
      'Add Column'
    );
    if (!ok) return;
    await postSyncAction(`col:${table}:${column}`, { action: 'sync_column', table, column });
  };

  const handleSyncAllColumns = async (table: string) => {
    const ok = await confirmAction(
      _t("Sync Missing Columns"),
      `Sync all missing local columns for '${table}' to ${targetEnv.toUpperCase()}?`,
      'Sync All'
    );
    if (!ok) return;
    await postSyncAction(`all_cols:${table}`, { action: 'sync_all_columns', table });
  };

  const handleSyncIndex = async (table: string, indexKey: string) => {
    const ok = await confirmAction(
      _t("Add Index"),
      `Add index '${indexKey}' to '${table}' on ${targetEnv.toUpperCase()}?`,
      'Sync Index'
    );
    if (!ok) return;
    await postSyncAction(`idx:${table}:${indexKey}`, { action: 'sync_index', table, index_key: indexKey });
  };

  const handleExecuteDataSync = async () => {
    const ok =
      dataModal.mode === 'replace'
        ? await confirmAction(
            _t("Destructive Truncate Warning"),
            `Replace mode truncates '${dataModal.table}' on the destination before inserting. Continue?`,
            'Execute Replace',
            true
          )
        : true;
    if (!ok) return;

    await postSyncAction(`data:${dataModal.table}`, {
      action: 'sync_data',
      table: dataModal.table,
      direction: dataModal.direction,
      mode: dataModal.mode,
    });
    setDataModal((prev) => ({ ...prev, open: false }));
  };

  const summary = comparison?.summary || {};
  const missingInRemote: string[] = comparison?.missing_in_remote || [];
  const missingInLocal: string[] = comparison?.missing_in_local || [];

  const filteredTables = useMemo(() => {
    const list = Array.isArray(comparison?.tables) ? comparison.tables : [];
    const q = searchTerm.toLowerCase();
    return list.filter((t: any) => {
      if (q && !(t.name || '').toLowerCase().includes(q)) return false;
      if (mismatchOnly) {
        if (activeTab === 'data') return Boolean(t.has_row_diff);
        return t.status === 'mismatch' || t.has_col_diff || t.has_idx_diff;
      }
      if (activeTab === 'columns') {
        return Boolean(t.has_col_diff || t.has_idx_diff);
      }
      return true;
    });
  }, [comparison, searchTerm, mismatchOnly, activeTab]);

  const legacyBase = getDefaultApiBaseUrl().replace(/\/api$/, '');

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => loadAll(targetEnv)} />}
      >
        {/* Environment Switcher + Refresh */}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Button
            title={_t("DEV Server")}
            variant={targetEnv === 'dev' ? 'primary' : 'outline'}
            style={{ flex: 1, height: 38 }}
            onPress={() => setTargetEnv('dev')}
          />
          <Button
            title={_t("PROD Server")}
            variant={targetEnv === 'prod' ? 'danger' : 'outline'}
            style={{ flex: 1, height: 38 }}
            onPress={() => setTargetEnv('prod')}
          />
          <TouchableOpacity
            onPress={() => loadAll(targetEnv)}
            style={{
              height: 38,
              width: 38,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.card,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RefreshCw size={15} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Connection Health Cards */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Card style={{ flex: 1, gap: 6, padding: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <HardDrive size={15} color={colors.textMuted} />
              <Badge
                label={connInfo?.local?.connected ? _t("Local Online") : _t("Offline")}
                tone={connInfo?.local?.connected ? 'success' : 'danger'}
              />
            </View>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
              {connInfo?.local?.database || 'crm_lead'}
            </Text>
            <Text style={{ fontSize: 11, color: colors.textSubtle }}>
              {connInfo?.local?.tables_count ?? 0} {_t("tables")}
            </Text>
          </Card>

          <Card style={{ flex: 1, gap: 6, padding: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Server size={15} color={colors.textMuted} />
              <Badge
                label={connInfo?.remote?.connected ? `${targetEnv.toUpperCase()} Online` : _t("Offline")}
                tone={connInfo?.remote?.connected ? 'success' : 'danger'}
              />
            </View>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }} numberOfLines={1}>
              {connInfo?.remote?.database || (targetEnv === 'prod' ? 'u444388293_crm_lead' : 'u444388293_crm_lead_dev')}
            </Text>
            <Text style={{ fontSize: 11, color: colors.textSubtle }}>
              {connInfo?.remote?.tables_count ?? 0} {_t("tables")}
            </Text>
          </Card>
        </View>

        {/* Summary KPI Strip */}
        {comparison?.summary ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <KpiCard
              label={_t("Missing Remote")}
              value={summary.missing_in_remote_count ?? 0}
              icon={<AlertTriangle size={16} color={colors.warning} />}
            />
            <KpiCard
              label={_t("Col / Idx Diffs")}
              value={(summary.tables_with_column_diffs ?? 0) + (summary.tables_with_index_diffs ?? 0)}
              icon={<Columns size={16} color={colors.danger} />}
            />
          </View>
        ) : null}

        {comparison?.error ? (
          <Card style={{ borderColor: colors.danger, backgroundColor: colors.dangerBg }}>
            <Text style={{ fontSize: 12, color: colors.danger, fontWeight: '600' }}>{comparison.error}</Text>
          </Card>
        ) : null}

        {/* 4 Functional Tabs */}
        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {[
            { key: 'schema' as DbTab, label: 'Schema Tables', icon: TableIcon },
            { key: 'columns' as DbTab, label: 'Column Diffs', icon: Columns },
            { key: 'data' as DbTab, label: 'Data Sync', icon: ArrowRightLeft },
            { key: 'diagnostics' as DbTab, label: 'Diagnostics', icon: Wrench },
          ].map((tab) => {
            const IconComp = tab.icon;
            const active = activeTab === tab.key;
            return (
              <Button
                key={tab.key}
                title={tab.label}
                variant={active ? 'primary' : 'outline'}
                style={{ height: 35, paddingHorizontal: 12 }}
                icon={<IconComp size={13} color={active ? colors.primaryText : colors.text} />}
                onPress={() => setActiveTab(tab.key)}
              />
            );
          })}
        </ScrollView>

        {/* Search & Mismatch Filter */}
        {activeTab !== 'diagnostics' ? (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <FieldInput value={searchTerm} onChangeText={setSearchTerm} placeholder={_t("Filter table name...")} />
            </View>
            <Button
              title={mismatchOnly ? 'Mismatches' : 'All'}
              variant={mismatchOnly ? 'primary' : 'outline'}
              style={{ height: 44, paddingHorizontal: 12 }}
              onPress={() => setMismatchOnly((v) => !v)}
            />
          </View>
        ) : null}

        {/* TAB 1: SCHEMA TABLES */}
        {activeTab === 'schema' ? (
          <View style={{ gap: 12 }}>
            {missingInRemote.length > 0 ? (
              <Card style={{ gap: 10, borderColor: colors.warning }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.warning }}>
                    {_t("Missing on")} {targetEnv.toUpperCase()} ({missingInRemote.length})
                  </Text>
                  <Button
                    title={_t("Sync All")}
                    style={{ height: 32, paddingHorizontal: 10 }}
                    loading={syncingKey === 'all_tables'}
                    onPress={handleSyncAllMissingTables}
                  />
                </View>
                {missingInRemote.map((tbl) => (
                  <View
                    key={tbl}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingVertical: 6,
                      borderTopWidth: 1,
                      borderTopColor: colors.border,
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{tbl}</Text>
                    <Button
                      title={_t("Create Table")}
                      variant="outline"
                      style={{ height: 30, paddingHorizontal: 10 }}
                      loading={syncingKey === `table:${tbl}`}
                      icon={<Plus size={12} color={colors.text} />}
                      onPress={() => handleSyncTable(tbl)}
                    />
                  </View>
                ))}
              </Card>
            ) : null}

            {missingInLocal.length > 0 ? (
              <Card style={{ gap: 6 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textMuted }}>
                  {_t("Only on")} {targetEnv.toUpperCase()} {_t("Server (")}{missingInLocal.length})
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {missingInLocal.map((tbl) => (
                    <Badge key={tbl} label={tbl} tone="neutral" />
                  ))}
                </View>
              </Card>
            ) : null}

            {filteredTables.map((t: any) => {
              const onlyLocalCols = Object.keys(t.columns?.only_local || {});
              const onlyLocalIdx = Object.keys(t.indexes?.only_local || {});
              const isExpanded = expandedTable === t.name;

              return (
                <Card key={t.name} style={{ gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => setExpandedTable(isExpanded ? null : t.name)}
                    style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{t.name}</Text>
                      <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                        {_t("Rows: Local")} {t.rows?.local ?? 0} {_t("• Remote")} {t.rows?.remote ?? 0}
                      </Text>
                    </View>
                    <Badge
                      label={t.status === 'mismatch' ? 'Diff Detected' : 'Synced'}
                      tone={t.status === 'mismatch' ? 'warning' : 'success'}
                    />
                  </TouchableOpacity>

                  {onlyLocalCols.length > 0 ? (
                    <Button
                      title={`Sync ${onlyLocalCols.length} Missing Column(s)`}
                      variant="outline"
                      style={{ height: 32 }}
                      loading={syncingKey === `all_cols:${t.name}`}
                      onPress={() => handleSyncAllColumns(t.name)}
                    />
                  ) : null}

                  {isExpanded ? (
                    <View style={{ gap: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
                      {onlyLocalCols.map((c) => (
                        <View key={c} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 12, color: colors.text }}>{_t("Col:")} {c}</Text>
                          <Button
                            title={_t("Add Column")}
                            variant="outline"
                            style={{ height: 28, paddingHorizontal: 8 }}
                            loading={syncingKey === `col:${t.name}:${c}`}
                            onPress={() => handleSyncColumn(t.name, c)}
                          />
                        </View>
                      ))}
                      {onlyLocalIdx.map((idxKey) => (
                        <View key={idxKey} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 12, color: colors.text }}>{_t("Index:")} {idxKey}</Text>
                          <Button
                            title={_t("Sync Index")}
                            variant="outline"
                            style={{ height: 28, paddingHorizontal: 8 }}
                            loading={syncingKey === `idx:${t.name}:${idxKey}`}
                            onPress={() => handleSyncIndex(t.name, idxKey)}
                          />
                        </View>
                      ))}
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>
        ) : null}

        {/* TAB 2: COLUMN & INDEX DIFFS */}
        {activeTab === 'columns' ? (
          <View style={{ gap: 12 }}>
            {filteredTables.length === 0 ? (
              <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
                <CheckCircle2 size={24} color={colors.success} />
                <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 6 }}>
                  {_t("No column or index discrepancies found!")}
                </Text>
              </Card>
            ) : (
              filteredTables.map((t: any) => {
                const onlyLocalCols = Object.keys(t.columns?.only_local || {});
                const onlyRemoteCols = Object.keys(t.columns?.only_remote || {});
                const typeMismatches = Object.entries(t.columns?.type_mismatch || {});
                const onlyLocalIdx = Object.keys(t.indexes?.only_local || {});

                return (
                  <Card key={t.name} style={{ gap: 10 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{t.name}</Text>
                      {onlyLocalCols.length > 0 ? (
                        <Button
                          title={_t("Sync All Cols")}
                          style={{ height: 30, paddingHorizontal: 10 }}
                          loading={syncingKey === `all_cols:${t.name}`}
                          onPress={() => handleSyncAllColumns(t.name)}
                        />
                      ) : null}
                    </View>

                    {onlyLocalCols.map((col) => (
                      <View
                        key={col}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: 8,
                          borderRadius: 8,
                          backgroundColor: colors.cardMuted,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>
                          {_t("Missing on Remote:")} {col}
                        </Text>
                        <Button
                          title={_t("Add Column")}
                          variant="outline"
                          style={{ height: 28, paddingHorizontal: 8 }}
                          loading={syncingKey === `col:${t.name}:${col}`}
                          onPress={() => handleSyncColumn(t.name, col)}
                        />
                      </View>
                    ))}

                    {onlyLocalIdx.map((idxKey) => (
                      <View
                        key={idxKey}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: 8,
                          borderRadius: 8,
                          backgroundColor: colors.cardMuted,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>
                          {_t("Missing Index:")} {idxKey}
                        </Text>
                        <Button
                          title={_t("Sync Index")}
                          variant="outline"
                          style={{ height: 28, paddingHorizontal: 8 }}
                          loading={syncingKey === `idx:${t.name}:${idxKey}`}
                          onPress={() => handleSyncIndex(t.name, idxKey)}
                        />
                      </View>
                    ))}

                    {onlyRemoteCols.map((col) => (
                      <Text key={col} style={{ fontSize: 11, color: colors.warning }}>
                        {_t("Extra on Remote only:")} {col}
                      </Text>
                    ))}

                    {typeMismatches.map(([col, info]: [string, any]) => (
                      <Text key={col} style={{ fontSize: 11, color: colors.info }}>
                        {_t("Type mismatch on")} {col}: Local ({info.local}) vs Remote ({info.remote})
                      </Text>
                    ))}
                  </Card>
                );
              })
            )}
          </View>
        ) : null}

        {/* TAB 3: DATA SYNC */}
        {activeTab === 'data' ? (
          <View style={{ gap: 10 }}>
            {filteredTables.map((t: any) => (
              <Card key={t.name} style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{t.name}</Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      {_t("Local:")} {t.rows?.local ?? 0} {_t("rows • Remote:")} {t.rows?.remote ?? 0} {_t("rows")}
                    </Text>
                  </View>
                  <Badge
                    label={t.has_row_diff ? `Diff: ${t.rows?.diff}` : 'Matched'}
                    tone={t.has_row_diff ? 'warning' : 'success'}
                  />
                </View>

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    title={`Pull ${targetEnv.toUpperCase()} → Local`}
                    variant="outline"
                    style={{ flex: 1, height: 34 }}
                    icon={<Download size={13} color={colors.text} />}
                    onPress={() =>
                      setDataModal({
                        open: true,
                        table: t.name,
                        direction: 'remote_to_local',
                        mode: 'insert_ignore',
                      })
                    }
                  />
                  <Button
                    title={`Push Local → ${targetEnv.toUpperCase()}`}
                    variant="outline"
                    style={{ flex: 1, height: 34 }}
                    icon={<Upload size={13} color={colors.text} />}
                    onPress={() =>
                      setDataModal({
                        open: true,
                        table: t.name,
                        direction: 'local_to_remote',
                        mode: 'insert_ignore',
                      })
                    }
                  />
                </View>
              </Card>
            ))}
          </View>
        ) : null}

        {/* TAB 4: DIAGNOSTICS */}
        {activeTab === 'diagnostics' ? (
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Database size={18} color={colors.accent} />
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                {_t("Environment Diagnostics & Legacy Tools")}
              </Text>
            </View>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {_t("Local DB:")} {connInfo?.local?.host || 'localhost'} / {connInfo?.local?.database || 'crm_lead'} (
              {connInfo?.local?.version || 'MySQL'})
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              {_t("Remote Target (")}{targetEnv.toUpperCase()}): {connInfo?.remote?.host || '193.203.184.112'} /{' '}
              {connInfo?.remote?.database}
            </Text>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title={_t("Dev Legacy Script")}
                variant="outline"
                style={{ flex: 1, height: 36 }}
                icon={<ExternalLink size={13} color={colors.text} />}
                onPress={() => Linking.openURL(`${legacyBase}/sync_db.php`).catch(() => {})}
              />
              <Button
                title={_t("Prod Legacy Script")}
                variant="outline"
                style={{ flex: 1, height: 36 }}
                icon={<ExternalLink size={13} color={colors.text} />}
                onPress={() => Linking.openURL(`${legacyBase}/sync_db_prod.php`).catch(() => {})}
              />
            </View>
          </Card>
        ) : null}
      </ScrollView>

      {/* DATA SYNC CONFIRMATION MODAL */}
      <KeyboardModal
        visible={dataModal.open}
        onRequestClose={() => setDataModal((p) => ({ ...p, open: false }))}
      >
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, gap: 14, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("Synchronize Table Data")}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>{_t("Table:")} {dataModal.table}</Text>
              </View>
              <TouchableOpacity onPress={() => setDataModal((p) => ({ ...p, open: false }))}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Transfer Direction")}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title={`Pull (${targetEnv.toUpperCase()} → Local)`}
                variant={dataModal.direction === 'remote_to_local' ? 'primary' : 'outline'}
                style={{ flex: 1, height: 36 }}
                onPress={() => setDataModal((p) => ({ ...p, direction: 'remote_to_local' }))}
              />
              <Button
                title={`Push (Local → ${targetEnv.toUpperCase()})`}
                variant={dataModal.direction === 'local_to_remote' ? 'primary' : 'outline'}
                style={{ flex: 1, height: 36 }}
                onPress={() => setDataModal((p) => ({ ...p, direction: 'local_to_remote' }))}
              />
            </View>

            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Merge Strategy")}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title={_t("Insert Ignore (Safe)")}
                variant={dataModal.mode === 'insert_ignore' ? 'primary' : 'outline'}
                style={{ flex: 1, height: 36 }}
                onPress={() => setDataModal((p) => ({ ...p, mode: 'insert_ignore' }))}
              />
              <Button
                title={_t("Replace (Truncate)")}
                variant={dataModal.mode === 'replace' ? 'danger' : 'outline'}
                style={{ flex: 1, height: 36 }}
                onPress={() => setDataModal((p) => ({ ...p, mode: 'replace' }))}
              />
            </View>

            <Button
              title={_t("Execute Data Sync")}
              loading={syncingKey === `data:${dataModal.table}`}
              onPress={handleExecuteDataSync}
            />
          </Card>
      </KeyboardModal>
    </View>
  );
}
