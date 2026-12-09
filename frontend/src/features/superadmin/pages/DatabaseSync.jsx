import React, { useState, useEffect } from 'react';
import { 
  Database, RefreshCw, CheckCircle2, AlertTriangle, ArrowRightLeft, 
  ExternalLink, Layers, ArrowUpRight, ArrowDownRight, Server, Shield, 
  Search, Play, Check, AlertCircle, Copy, Info, Terminal, ChevronRight,
  HardDrive, Code, Table as TableIcon, GitCompare, ChevronDown
} from 'lucide-react';
import { apiBaseUrl } from '../../../utils/env.js';
import { useAuth } from '../../../context/AuthContext';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '../../../components/ui/table';
import { useI18n } from '../../../i18n/I18nContext';

export default function DatabaseSync() {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const [targetEnv, setTargetEnv] = useState('dev'); // 'dev' | 'prod'
  const [activeTab, setActiveTab] = useState('schema'); // 'schema' | 'columns' | 'data' | 'diagnostics'
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMismatchOnly, setFilterMismatchOnly] = useState(false);

  // States
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [connectionData, setConnectionData] = useState(null);
  const [comparisonData, setComparisonData] = useState(null);
  const [notification, setNotification] = useState(null);
  const [expandedTable, setExpandedTable] = useState(null);

  // Data sync modal state
  const [syncDataModal, setSyncDataModal] = useState({ open: false, table: null, direction: 'remote_to_local', mode: 'insert_ignore' });

  // Get token helper
  const getAuthHeader = () => {
    const token = localStorage.getItem('token');
    return token ? { 'Authorization': `Bearer ${token}` } : {};
  };

  // Test Connection
  const checkConnections = async (envToTest = targetEnv) => {
    try {
      const res = await fetch(`${apiBaseUrl}/index.php?route=superadmin/db-sync&action=test_connection&env=${envToTest}`, {
        headers: getAuthHeader()
      });
      const data = await res.json();
      if (data.success) {
        setConnectionData(data);
      } else {
        showNotify('error', data.error || 'Failed to connect to database servers');
      }
    } catch (err) {
      showNotify('error', 'Network error connecting to DB Sync API: ' + err.message);
    }
  };

  // Fetch Comparison
  const fetchComparison = async (envToFetch = targetEnv) => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBaseUrl}/index.php?route=superadmin/db-sync&action=get_comparison&env=${envToFetch}`, {
        headers: getAuthHeader()
      });
      const data = await res.json();
      if (data.success) {
        setComparisonData(data);
      } else {
        showNotify('error', data.error || 'Failed to analyze schema differences');
      }
    } catch (err) {
      showNotify('error', 'Failed to fetch comparison analysis: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkConnections(targetEnv);
    fetchComparison(targetEnv);
  }, [targetEnv]);

  const showNotify = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(null);
    }, 6000);
  };

  // Execute sync table creation
  const handleSyncTable = async (tableName) => {
    if (!window.confirm(`Are you sure you want to create table '${tableName}' on the ${targetEnv.toUpperCase()} server?`)) return;
    setActionLoading(`table_${tableName}`);
    try {
      const res = await fetch(`${apiBaseUrl}/index.php?route=superadmin/db-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader()
        },
        body: JSON.stringify({
          action: 'sync_table',
          env: targetEnv,
          table: tableName
        })
      });
      const data = await res.json();
      if (data.success) {
        showNotify('success', data.message || `Table ${tableName} created successfully on server.`);
        fetchComparison();
        checkConnections();
      } else {
        showNotify('error', data.error || 'Failed to sync table schema');
      }
    } catch (err) {
      showNotify('error', 'Execution error: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  // Sync all missing tables
  const handleSyncAllMissingTables = async () => {
    const missing = comparisonData?.missing_in_remote || [];
    if (missing.length === 0) return;
    if (!window.confirm(`Create ALL ${missing.length} missing tables on the ${targetEnv.toUpperCase()} server?\n\nTables: ${missing.join(', ')}`)) return;

    setActionLoading('all_missing_tables');
    try {
      const res = await fetch(`${apiBaseUrl}/index.php?route=superadmin/db-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader()
        },
        body: JSON.stringify({
          action: 'sync_all_missing_tables',
          env: targetEnv
        })
      });
      const data = await res.json();
      if (data.success) {
        showNotify('success', data.message);
        fetchComparison();
        checkConnections();
      } else {
        showNotify('error', data.failed?.join('; ') || data.message || 'Error syncing tables');
      }
    } catch (err) {
      showNotify('error', 'Execution error: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  // Sync single column
  const handleSyncColumn = async (tableName, columnName) => {
    if (!window.confirm(`Add column '${columnName}' to table '${tableName}' on the ${targetEnv.toUpperCase()} server?`)) return;
    setActionLoading(`col_${tableName}_${columnName}`);
    try {
      const res = await fetch(`${apiBaseUrl}/index.php?route=superadmin/db-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader()
        },
        body: JSON.stringify({
          action: 'sync_column',
          env: targetEnv,
          table: tableName,
          column: columnName
        })
      });
      const data = await res.json();
      if (data.success) {
        showNotify('success', data.message);
        fetchComparison();
      } else {
        showNotify('error', data.error || 'Failed to sync column');
      }
    } catch (err) {
      showNotify('error', 'Execution error: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  // Sync all columns for table
  const handleSyncAllColumns = async (tableName, columnsList) => {
    if (!window.confirm(`Sync all ${columnsList.length} missing columns for '${tableName}' to the ${targetEnv.toUpperCase()} server?`)) return;
    setActionLoading(`all_cols_${tableName}`);
    try {
      const res = await fetch(`${apiBaseUrl}/index.php?route=superadmin/db-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader()
        },
        body: JSON.stringify({
          action: 'sync_all_columns',
          env: targetEnv,
          table: tableName,
          columns: columnsList
        })
      });
      const data = await res.json();
      if (data.success) {
        showNotify('success', data.message);
        fetchComparison();
      } else {
        showNotify('error', data.error || data.errors?.join('; ') || 'Failed to sync columns');
      }
    } catch (err) {
      showNotify('error', 'Execution error: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  // Sync index
  const handleSyncIndex = async (tableName, indexKey) => {
    if (!window.confirm(`Add index '${indexKey}' to table '${tableName}' on the ${targetEnv.toUpperCase()} server?`)) return;
    setActionLoading(`idx_${tableName}_${indexKey}`);
    try {
      const res = await fetch(`${apiBaseUrl}/index.php?route=superadmin/db-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader()
        },
        body: JSON.stringify({
          action: 'sync_index',
          env: targetEnv,
          table: tableName,
          index_key: indexKey
        })
      });
      const data = await res.json();
      if (data.success) {
        showNotify('success', data.message);
        fetchComparison();
      } else {
        showNotify('error', data.error || 'Failed to sync index');
      }
    } catch (err) {
      showNotify('error', 'Execution error: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  // Execute Data Sync
  const handleExecuteDataSync = async () => {
    if (!syncDataModal.table) return;
    setActionLoading('data_sync_running');
    try {
      const res = await fetch(`${apiBaseUrl}/index.php?route=superadmin/db-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader()
        },
        body: JSON.stringify({
          action: 'sync_data',
          env: targetEnv,
          table: syncDataModal.table,
          direction: syncDataModal.direction,
          mode: syncDataModal.mode
        })
      });
      const data = await res.json();
      if (data.success) {
        showNotify('success', data.message);
        setSyncDataModal({ open: false, table: null, direction: 'remote_to_local', mode: 'insert_ignore' });
        fetchComparison();
      } else {
        showNotify('error', data.error || 'Failed to sync table records');
      }
    } catch (err) {
      showNotify('error', 'Execution error: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  // Filtered tables list
  const tables = comparisonData?.tables || [];
  const filteredTables = tables.filter(t => {
    if (searchTerm && !t.name.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    if (filterMismatchOnly && t.status === 'synced' && !t.has_row_diff) return false;
    return true;
  });

  const missingInRemote = comparisonData?.missing_in_remote || [];
  const missingInLocal = comparisonData?.missing_in_local || [];
  const summary = comparisonData?.summary || {};

  return (
    <div className="space-y-6 pb-16">
      
      {/* Notifications Banner */}
      {notification && (
        <div className={`p-4 rounded-xl flex items-center justify-between border shadow-xs animate-in ${
          notification.type === 'success' 
            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
            : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
        }`}>
          <div className="flex items-center gap-3">
            {notification.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <span className="text-sm font-medium">{notification.message}</span>
          </div>
          <button 
            onClick={() => setNotification(null)}
            className="text-xs font-semibold px-2 py-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
          >
            {_t("Dismiss")}
          </button>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-2 border-b border-neutral-200/80 dark:border-neutral-800">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs">
                <Database size={19} />
              </div>
              <span>{_t("Database Sync & Schema Comparison")}</span>
            </h1>
            <Badge variant="outline" className="text-xs px-2.5 py-0.5 border-neutral-200 dark:border-neutral-800">
              {_t("Superadmin Tool")}
            </Badge>
          </div>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {_t("Compare and synchronize tables, columns, indexes, and records between your Local XAMPP database and Remote Cloud databases.")}
          </p>
        </div>

        {/* Target Environment Switcher & Quick Refresh */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Target Selector */}
          <div className="flex items-center bg-neutral-100 dark:bg-neutral-800 p-1 rounded-xl border border-neutral-200/80 dark:border-neutral-700">
            <button
              onClick={() => setTargetEnv('dev')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                targetEnv === 'dev'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-2xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
              }`}
            >
              {_t("Development DB")}
            </button>
            <button
              onClick={() => setTargetEnv('prod')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                targetEnv === 'prod'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
              }`}
            >
              {_t("Production DB")}
            </button>
          </div>

          <Button 
            variant="outline" 
            size="sm"
            onClick={() => {
              checkConnections();
              fetchComparison();
            }}
            disabled={loading}
            className="gap-2 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {_t("Refresh Analysis")}
          </Button>

          {/* Standalone Legacy Scripts Tooltip Link */}
          <a
            href={targetEnv === 'prod' ? '/lead/sync_db_prod.php' : '/lead/sync_db.php'}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 transition-colors"
            title={_t("Open legacy standalone sync script")}
          >
            <span>{_t("Legacy URL")}</span>
            <ExternalLink size={13} />
          </a>
        </div>
      </div>

      {/* Server Health Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Local DB Card */}
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs">
          <CardHeader className="p-4 pb-2 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-neutral-500" />
              <CardTitle className="text-sm font-semibold">{_t("Source: Local Database (XAMPP)")}</CardTitle>
            </div>
            {connectionData?.local?.connected ? (
              <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px]">
                <CheckCircle2 size={12} className="mr-1 inline" /> {_t("Online")}
              </Badge>
            ) : (
              <Badge variant="destructive" className="text-[11px]">{_t("Offline")}</Badge>
            )}
          </CardHeader>
          <CardContent className="p-4 text-xs space-y-1.5 font-mono">
            <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
              <span>{_t("Host / Socket:")}</span>
              <span className="font-semibold text-neutral-900 dark:text-neutral-200">{connectionData?.local?.host || 'localhost'}</span>
            </div>
            <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
              <span>{_t("Database Name:")}</span>
              <span className="font-semibold text-neutral-900 dark:text-neutral-200">{connectionData?.local?.database || 'crm_lead'}</span>
            </div>
            <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
              <span>{_t("Total Tables:")}</span>
              <span className="font-semibold text-neutral-900 dark:text-neutral-200">{connectionData?.local?.tables_count || 0} {_t("tables")}</span>
            </div>
            {connectionData?.local?.version && (
              <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                <span>{_t("Engine Version:")}</span>
                <span className="text-[11px] text-neutral-500">{connectionData?.local?.version}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Remote DB Card */}
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs">
          <CardHeader className="p-4 pb-2 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-neutral-500" />
              <CardTitle className="text-sm font-semibold">
                {_t("Target: Remote Server (")}{targetEnv.toUpperCase()})
              </CardTitle>
            </div>
            {connectionData?.remote?.connected ? (
              <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px]">
                <CheckCircle2 size={12} className="mr-1 inline" /> {_t("Online")}
              </Badge>
            ) : (
              <Badge variant="destructive" className="text-[11px]">{_t("Offline / Auth Error")}</Badge>
            )}
          </CardHeader>
          <CardContent className="p-4 text-xs space-y-1.5 font-mono">
            <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
              <span>{_t("Remote IP / Host:")}</span>
              <span className="font-semibold text-neutral-900 dark:text-neutral-200">{connectionData?.remote?.host || '193.203.184.112'}</span>
            </div>
            <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
              <span>{_t("Database Name:")}</span>
              <span className={`font-semibold ${targetEnv === 'prod' ? 'text-rose-600 font-bold' : 'text-neutral-900 dark:text-neutral-200'}`}>
                {connectionData?.remote?.database || (targetEnv === 'prod' ? 'u444388293_crm_lead' : 'u444388293_crm_lead_dev')}
              </span>
            </div>
            <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
              <span>{_t("Total Tables:")}</span>
              <span className="font-semibold text-neutral-900 dark:text-neutral-200">{connectionData?.remote?.tables_count || 0} {_t("tables")}</span>
            </div>
            {connectionData?.remote?.version && (
              <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                <span>{_t("Engine Version:")}</span>
                <span className="text-[11px] text-neutral-500">{connectionData?.remote?.version}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* KPI Stats Row (Matching Dashboard) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
          <span className="text-xs font-semibold text-neutral-500 block mb-1">{_t("Local Tables")}</span>
          <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">{summary.total_local_tables || 0}</div>
          <span className="text-[11px] text-neutral-400">{_t("Canonical reference schema")}</span>
        </div>

        <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
          <span className="text-xs font-semibold text-neutral-500 block mb-1">{_t("Remote Tables")}</span>
          <div className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">{summary.total_remote_tables || 0}</div>
          <span className="text-[11px] text-neutral-400">{_t("On")} {targetEnv.toUpperCase()} {_t("database")}</span>
        </div>

        <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
          <span className="text-xs font-semibold text-neutral-500 block mb-1">{_t("Missing In Server")}</span>
          <div className="flex items-center gap-2">
            <span className={`text-2xl font-bold ${missingInRemote.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
              {missingInRemote.length}
            </span>
            {missingInRemote.length > 0 && (
              <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-none text-[10px]">{_t("Action Required")}</Badge>
            )}
          </div>
          <span className="text-[11px] text-neutral-400">{_t("Tables not created on remote")}</span>
        </div>

        <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
          <span className="text-xs font-semibold text-neutral-500 block mb-1">{_t("Schema Diffs / Mismatches")}</span>
          <div className="flex items-center gap-2">
            <span className={`text-2xl font-bold ${(summary.tables_with_column_diffs || summary.tables_with_index_diffs) ? 'text-amber-600' : 'text-emerald-600'}`}>
              {(summary.tables_with_column_diffs || 0) + (summary.tables_with_index_diffs || 0)}
            </span>
          </div>
          <span className="text-[11px] text-neutral-400">{_t("Column or index variances")}</span>
        </div>
      </div>

      {/* Banner For Missing Tables in Server (With One-Click Sync) */}
      {missingInRemote.length > 0 && (
        <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300 font-semibold text-sm">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <span>{missingInRemote.length} {_t("Local Table(s) Missing on")} {targetEnv.toUpperCase()} {_t("Server:")}</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {missingInRemote.map(t => (
                <span key={t} className="px-2 py-0.5 rounded-md bg-white dark:bg-neutral-900 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 text-xs font-mono font-bold">
                  {t}
                </span>
              ))}
            </div>
          </div>
          <Button
            size="sm"
            onClick={handleSyncAllMissingTables}
            disabled={actionLoading === 'all_missing_tables'}
            className="bg-amber-600 hover:bg-amber-700 text-white shrink-0 text-xs gap-1.5 shadow-xs"
          >
            {actionLoading === 'all_missing_tables' ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {_t("Sync All")} {missingInRemote.length} {_t("Missing Table(s) to Server")}
          </Button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2">
        <button
          onClick={() => setActiveTab('schema')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'schema'
              ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100'
          }`}
        >
          <TableIcon size={14} />
          <span>{_t("Table Schema & Structure")}</span>
          <span className="ml-1 text-[10px] opacity-70">({tables.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('columns')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'columns'
              ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100'
          }`}
        >
          <GitCompare size={14} />
          <span>{_t("Column & Index Diffs")}</span>
          {((summary.tables_with_column_diffs || 0) + (summary.tables_with_index_diffs || 0)) > 0 && (
            <Badge className="bg-amber-500 text-white text-[10px] px-1.5 py-0">
              {(summary.tables_with_column_diffs || 0) + (summary.tables_with_index_diffs || 0)}
            </Badge>
          )}
        </button>

        <button
          onClick={() => setActiveTab('data')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'data'
              ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100'
          }`}
        >
          <ArrowRightLeft size={14} />
          <span>{_t("Record Counts & Data Sync")}</span>
          <span className="ml-1 text-[10px] opacity-70">({summary.tables_with_row_diffs || 0} {_t("diffs)")}</span>
        </button>

        <button
          onClick={() => setActiveTab('diagnostics')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'diagnostics'
              ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100'
          }`}
        >
          <Terminal size={14} />
          <span>{_t("Diagnostics & URLs")}</span>
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <input
            type="text"
            placeholder={_t("Search tables (e.g. users, leads, hrms_attendance)...")}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-white/10"
          />
        </div>

        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filterMismatchOnly}
              onChange={(e) => setFilterMismatchOnly(e.target.checked)}
              className="rounded border-neutral-300 text-neutral-900 focus:ring-0"
            />
            <span>{_t("Show Mismatches & Discrepancies Only")}</span>
          </label>
        </div>
      </div>

      {/* TAB 1: TABLE SCHEMA & STRUCTURE */}
      {activeTab === 'schema' && (
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs">
          <Table>
            <TableHeader className="bg-neutral-50/70 dark:bg-neutral-900/40">
              <TableRow className="border-neutral-200/80 dark:border-neutral-800">
                <TableHead className="w-[40px]"></TableHead>
                <TableHead className="text-xs font-semibold">{_t("Table Name")}</TableHead>
                <TableHead className="text-xs font-semibold">{_t("Schema Status")}</TableHead>
                <TableHead className="text-xs font-semibold text-center">{_t("Missing Columns")}</TableHead>
                <TableHead className="text-xs font-semibold text-center">{_t("Missing Indexes")}</TableHead>
                <TableHead className="text-xs font-semibold text-right">{_t("Row Counts (Local / Remote)")}</TableHead>
                <TableHead className="text-xs font-semibold text-right pr-4">{_t("Action")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {/* First list tables that are missing in remote */}
              {missingInRemote.map(tableName => (
                <TableRow key={tableName} className="bg-amber-50/40 dark:bg-amber-950/20 border-neutral-200/80 dark:border-neutral-800">
                  <TableCell className="text-center">
                    <AlertTriangle size={15} className="text-amber-600" />
                  </TableCell>
                  <TableCell className="font-mono text-xs font-bold text-amber-900 dark:text-amber-200">
                    {tableName}
                  </TableCell>
                  <TableCell>
                    <Badge variant="destructive" className="text-[10px] bg-rose-500">
                      {_t("Missing on Remote")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center font-mono text-xs text-neutral-400">—</TableCell>
                  <TableCell className="text-center font-mono text-xs text-neutral-400">—</TableCell>
                  <TableCell className="text-right font-mono text-xs text-neutral-500">
                    {_t("Local table exists")}
                  </TableCell>
                  <TableCell className="text-right pr-4">
                    <Button
                      size="sm"
                      onClick={() => handleSyncTable(tableName)}
                      disabled={actionLoading === `table_${tableName}`}
                      className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                    >
                      {actionLoading === `table_${tableName}` ? (
                        <RefreshCw className="h-3 w-3 animate-spin" />
                      ) : (
                        <Play className="h-3 w-3" />
                      )}
                      {_t("Sync to Server")}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}

              {filteredTables.map(t => {
                const isExpanded = expandedTable === t.name;
                const onlyLocalCols = Object.keys(t.columns.only_local);
                const onlyLocalIdx = Object.keys(t.indexes.only_local);
                const hasDiscrepancy = t.has_col_diff || t.has_idx_diff;

                return (
                  <React.Fragment key={t.name}>
                    <TableRow 
                      className={`hover:bg-neutral-50/80 dark:hover:bg-neutral-900/50 cursor-pointer border-neutral-200/80 dark:border-neutral-800 transition-colors ${
                        hasDiscrepancy ? 'bg-amber-50/20 dark:bg-amber-950/10' : ''
                      }`}
                      onClick={() => setExpandedTable(isExpanded ? null : t.name)}
                    >
                      <TableCell className="text-center text-neutral-400">
                        <ChevronDown size={14} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                        {t.name}
                      </TableCell>
                      <TableCell>
                        {hasDiscrepancy ? (
                          <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-none text-[10px]">
                            {_t("Schema Variance")}
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-none text-[10px]">
                            <Check size={11} className="mr-0.5 inline" /> {_t("In Sync")}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {onlyLocalCols.length > 0 ? (
                          <Badge variant="destructive" className="text-[10px]">
                            {onlyLocalCols.length} {_t("missing in remote")}
                          </Badge>
                        ) : (
                          <span className="text-neutral-400 font-mono text-xs">0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {onlyLocalIdx.length > 0 ? (
                          <Badge variant="outline" className="text-[10px] border-amber-300 text-amber-700">
                            {onlyLocalIdx.length} {_t("missing in remote")}
                          </Badge>
                        ) : (
                          <span className="text-neutral-400 font-mono text-xs">0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        <span className="text-neutral-800 dark:text-neutral-200 font-bold">{t.rows.local}</span>
                        <span className="text-neutral-400 mx-1.5">/</span>
                        <span className="text-neutral-600 dark:text-neutral-400">{t.rows.remote}</span>
                        {t.rows.diff !== 0 && (
                          <span className={`ml-1.5 text-[10px] ${t.rows.diff > 0 ? 'text-amber-600' : 'text-blue-600'}`}>
                            ({t.rows.diff > 0 ? `+${t.rows.diff}` : t.rows.diff})
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right pr-4" onClick={(e) => e.stopPropagation()}>
                        {onlyLocalCols.length > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleSyncAllColumns(t.name, onlyLocalCols)}
                            disabled={actionLoading === `all_cols_${t.name}`}
                            className="h-7 text-xs gap-1 border-amber-300 text-amber-800 hover:bg-amber-50"
                          >
                            <Play size={11} />
                            {_t("Sync All")} {onlyLocalCols.length} {_t("Col(s)")}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>

                    {/* Expandable Details Drawer */}
                    {isExpanded && (
                      <TableRow className="bg-neutral-50/50 dark:bg-neutral-900/30 border-neutral-200/80 dark:border-neutral-800">
                        <TableCell colSpan={7} className="p-4 pl-12 space-y-3">
                          <div className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                            {_t("Table Structure Details:")} <span className="font-mono text-neutral-600">{t.name}</span>
                          </div>

                          {/* Missing Columns on Remote */}
                          {onlyLocalCols.length > 0 && (
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-semibold text-rose-600 uppercase tracking-wider block">
                                {_t("Columns Missing On Remote Server:")}
                              </span>
                              <div className="flex flex-wrap gap-2">
                                {onlyLocalCols.map(col => (
                                  <div key={col} className="flex items-center gap-2 bg-white dark:bg-neutral-950 px-2.5 py-1 rounded-md border border-rose-200 dark:border-rose-900 text-xs font-mono">
                                    <span className="font-bold text-neutral-900 dark:text-neutral-100">{col}</span>
                                    <span className="text-[11px] text-neutral-500">({t.columns.only_local[col].Type})</span>
                                    <button
                                      onClick={() => handleSyncColumn(t.name, col)}
                                      disabled={actionLoading === `col_${t.name}_${col}`}
                                      className="ml-1 text-[10px] font-sans font-semibold bg-emerald-600 hover:bg-emerald-700 text-white px-1.5 py-0.5 rounded transition"
                                    >
                                      {actionLoading === `col_${t.name}_${col}` ? '...' : _t("Sync")}
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Missing Indexes */}
                          {onlyLocalIdx.length > 0 && (
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-semibold text-amber-600 uppercase tracking-wider block">
                                {_t("Indexes Missing On Remote Server:")}
                              </span>
                              <div className="flex flex-wrap gap-2">
                                {onlyLocalIdx.map(idxKey => (
                                  <div key={idxKey} className="flex items-center gap-2 bg-white dark:bg-neutral-950 px-2.5 py-1 rounded-md border border-amber-200 dark:border-amber-900 text-xs font-mono">
                                    <span className="font-bold text-neutral-900 dark:text-neutral-100">{idxKey}</span>
                                    <span className="text-[11px] text-neutral-500">[{t.indexes.only_local[idxKey].columns.join(', ')}]</span>
                                    <button
                                      onClick={() => handleSyncIndex(t.name, idxKey)}
                                      disabled={actionLoading === `idx_${t.name}_${idxKey}`}
                                      className="ml-1 text-[10px] font-sans font-semibold bg-emerald-600 hover:bg-emerald-700 text-white px-1.5 py-0.5 rounded transition"
                                    >
                                      {actionLoading === `idx_${t.name}_${idxKey}` ? '...' : _t("Sync")}
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Type Mismatches */}
                          {Object.keys(t.columns.type_mismatch).length > 0 && (
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider block">
                                {_t("Column Type Variations:")}
                              </span>
                              <div className="space-y-1">
                                {Object.entries(t.columns.type_mismatch).map(([col, meta]) => (
                                  <div key={col} className="text-xs font-mono text-neutral-700 dark:text-neutral-300">
                                    `{col}{_t("`: Local is")} <span className="font-bold text-emerald-600">{meta.local}</span> {_t("vs Remote is")} <span className="font-bold text-rose-600">{meta.remote}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {!hasDiscrepancy && (
                            <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                              <CheckCircle2 size={13} className="text-emerald-500" />
                              {_t("All column types, keys, and indexes match perfectly between Local and Remote.")}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* TAB 2: COLUMN & INDEX DIFFS */}
      {activeTab === 'columns' && (
        <div className="space-y-4">
          <div className="text-xs text-neutral-500 font-medium">
            {_t("Filtering matching tables that contain active column differences or missing indexes.")}
          </div>

          <div className="space-y-3">
            {tables.filter(t => t.has_col_diff || t.has_idx_diff).map(t => {
              const onlyLocalCols = Object.keys(t.columns.only_local);
              const onlyLocalIdx = Object.keys(t.indexes.only_local);

              return (
                <Card key={t.name} className="border-neutral-200/80 dark:border-neutral-800 shadow-xs">
                  <CardHeader className="p-4 pb-2 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <TableIcon className="h-4 w-4 text-neutral-500" />
                      <span className="font-mono text-sm font-bold text-neutral-900 dark:text-neutral-100">{t.name}</span>
                    </div>
                    {onlyLocalCols.length > 0 && (
                      <Button
                        size="sm"
                        onClick={() => handleSyncAllColumns(t.name, onlyLocalCols)}
                        disabled={actionLoading === `all_cols_${t.name}`}
                        className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                      >
                        <Play size={11} />
                        {_t("Sync All")} {onlyLocalCols.length} {_t("Column(s)")}
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent className="p-4 space-y-3">
                    {/* Columns List */}
                    {onlyLocalCols.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                          {_t("Missing Columns on")} {targetEnv.toUpperCase()} {_t("Server:")}
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                          {onlyLocalCols.map(col => (
                            <div key={col} className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 flex items-center justify-between">
                              <div className="min-w-0 font-mono text-xs">
                                <div className="font-bold text-neutral-900 dark:text-neutral-100 truncate">{col}</div>
                                <div className="text-[11px] text-neutral-500">{t.columns.only_local[col].Type}</div>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleSyncColumn(t.name, col)}
                                disabled={actionLoading === `col_${t.name}_${col}`}
                                className="h-6 text-[10px] px-2 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                              >
                                {_t("Sync")}
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Indexes List */}
                    {onlyLocalIdx.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                        <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                          {_t("Missing Indexes on")} {targetEnv.toUpperCase()} {_t("Server:")}
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                          {onlyLocalIdx.map(idxKey => (
                            <div key={idxKey} className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 flex items-center justify-between">
                              <div className="min-w-0 font-mono text-xs">
                                <div className="font-bold text-neutral-900 dark:text-neutral-100 truncate">{idxKey}</div>
                                <div className="text-[11px] text-neutral-500">[{t.indexes.only_local[idxKey].columns.join(', ')}]</div>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleSyncIndex(t.name, idxKey)}
                                disabled={actionLoading === `idx_${t.name}_${idxKey}`}
                                className="h-6 text-[10px] px-2 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                              >
                                {_t("Sync")}
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}

            {tables.filter(t => t.has_col_diff || t.has_idx_diff).length === 0 && (
              <div className="p-8 text-center text-neutral-400 space-y-2">
                <CheckCircle2 size={32} className="mx-auto text-emerald-500" />
                <div className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                  {_t("Zero Column or Index Discrepancies!")}
                </div>
                <p className="text-xs">{_t("All matching tables have identical column structures and index keys.")}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: RECORD COUNTS & DATA SYNC */}
      {activeTab === 'data' && (
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs">
          <CardHeader className="p-4 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-semibold">{_t("Table Records Ledger")}</CardTitle>
              <CardDescription className="text-xs">
                {_t("Compare actual row counts between local and server database tables. You can pull or push records per table.")}
              </CardDescription>
            </div>
            <div className="text-xs font-mono text-neutral-500">
              {_t("Showing")} {filteredTables.length} {_t("tables")}
            </div>
          </CardHeader>
          <Table>
            <TableHeader className="bg-neutral-50/70 dark:bg-neutral-900/40">
              <TableRow className="border-neutral-200/80 dark:border-neutral-800">
                <TableHead className="text-xs font-semibold">{_t("Table Name")}</TableHead>
                <TableHead className="text-xs font-semibold text-center">{_t("Local Rows")}</TableHead>
                <TableHead className="text-xs font-semibold text-center">{_t("Remote Rows")}</TableHead>
                <TableHead className="text-xs font-semibold text-center">{_t("Difference")}</TableHead>
                <TableHead className="text-xs font-semibold text-right pr-4">{_t("Data Sync Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTables.map(t => (
                <TableRow key={t.name} className="border-neutral-200/80 dark:border-neutral-800 hover:bg-neutral-50/50">
                  <TableCell className="font-mono text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                    {t.name}
                  </TableCell>
                  <TableCell className="text-center font-mono text-xs font-bold text-neutral-800 dark:text-neutral-200">
                    {t.rows.local}
                  </TableCell>
                  <TableCell className="text-center font-mono text-xs text-neutral-600 dark:text-neutral-400">
                    {t.rows.remote}
                  </TableCell>
                  <TableCell className="text-center font-mono text-xs">
                    {t.rows.diff === 0 ? (
                      <span className="text-emerald-600 font-semibold">{_t("Matched (0)")}</span>
                    ) : (
                      <span className={`font-semibold ${t.rows.diff > 0 ? 'text-amber-600' : 'text-blue-600'}`}>
                        {t.rows.diff > 0 ? `+${t.rows.diff} Local` : `${Math.abs(t.rows.diff)} Remote`}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right pr-4 space-x-2">
                    {/* Pull Remote to Local */}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSyncDataModal({ open: true, table: t.name, direction: 'remote_to_local', mode: 'insert_ignore' })}
                      className="h-7 text-xs gap-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                      title={_t("Import data from Server into Local")}
                    >
                      <ArrowDownRight size={12} />
                      {_t("Pull to Local")}
                    </Button>

                    {/* Push Local to Remote */}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSyncDataModal({ open: true, table: t.name, direction: 'local_to_remote', mode: 'insert_ignore' })}
                      className="h-7 text-xs gap-1 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                      title={_t("Export data from Local to Server")}
                    >
                      <ArrowUpRight size={12} />
                      {_t("Push to Server")}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* TAB 4: DIAGNOSTICS & LEGACY TOOLS */}
      {activeTab === 'diagnostics' && (
        <div className="space-y-6">
          <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs">
            <CardHeader className="p-4 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30">
              <CardTitle className="text-base font-semibold">{_t("Direct Browser URLs & Legacy Scripts")}</CardTitle>
              <CardDescription className="text-xs">
                {_t("You previously used standalone PHP scripts in the project root to run database schema differences.")}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-blue-500"></span>
                    <span>{_t("Development DB Sync Script")}</span>
                  </div>
                  <div className="font-mono text-neutral-500 mt-0.5">
                    http://localhost/lead/sync_db.php
                  </div>
                  <p className="text-neutral-500 text-[11px] mt-1">
                    {_t("Compares Local `crm_lead` against Dev `u444388293_crm_lead_dev` on IP `193.203.184.112`.")}
                  </p>
                </div>
                <a
                  href="/lead/sync_db.php"
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white font-medium text-xs inline-flex items-center gap-1.5 shrink-0"
                >
                  <span>{_t("Open Dev Sync")}</span>
                  <ExternalLink size={12} />
                </a>
              </div>

              <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-rose-500"></span>
                    <span>{_t("Production DB Sync Script")}</span>
                  </div>
                  <div className="font-mono text-neutral-500 mt-0.5">
                    http://localhost/lead/sync_db_prod.php
                  </div>
                  <p className="text-neutral-500 text-[11px] mt-1">
                    {_t("Compares Local `crm_lead` against Production `u444388293_crm_lead` on IP `193.203.184.112`.")}
                  </p>
                </div>
                <a
                  href="/lead/sync_db_prod.php"
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-medium text-xs inline-flex items-center gap-1.5 shrink-0"
                >
                  <span>{_t("Open Prod Sync")}</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* DATA SYNC CONFIRMATION MODAL */}
      {syncDataModal.open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 max-w-md w-full p-6 shadow-2xl space-y-4 animate-in">
            <div className="flex items-center gap-3 pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center">
                <ArrowRightLeft size={18} />
              </div>
              <div>
                <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                  {_t("Synchronize Table Data")}
                </h3>
                <span className="text-xs font-mono text-neutral-500">{_t("Table:")} {syncDataModal.table}</span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  {_t("Transfer Direction")}
                </label>
                <select
                  value={syncDataModal.direction}
                  onChange={(e) => setSyncDataModal(prev => ({ ...prev, direction: e.target.value }))}
                  className="w-full p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 font-medium"
                >
                  <option value="remote_to_local">{_t("Pull from")} {targetEnv.toUpperCase()} {_t("Server → Local")}</option>
                  <option value="local_to_remote">{_t("Push from Local →")} {targetEnv.toUpperCase()} {_t("Server")}</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  {_t("Insertion Mode")}
                </label>
                <select
                  value={syncDataModal.mode}
                  onChange={(e) => setSyncDataModal(prev => ({ ...prev, mode: e.target.value }))}
                  className="w-full p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 font-medium"
                >
                  <option value="insert_ignore">{_t("INSERT IGNORE (Safe: Skip duplicate primary keys)")}</option>
                  <option value="replace">{_t("REPLACE (Truncate & Overwrite destination)")}</option>
                </select>
              </div>

              {syncDataModal.mode === 'replace' && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-[11px] flex items-center gap-2">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>{_t("Caution: REPLACE mode will truncate existing destination rows before copying.")}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-neutral-200 dark:border-neutral-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSyncDataModal({ open: false, table: null, direction: 'remote_to_local', mode: 'insert_ignore' })}
                disabled={actionLoading === 'data_sync_running'}
              >
                {_t("Cancel")}
              </Button>
              <Button
                size="sm"
                onClick={handleExecuteDataSync}
                disabled={actionLoading === 'data_sync_running'}
                className="bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 gap-1.5"
              >
                {actionLoading === 'data_sync_running' ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {_t("Execute Sync")}
              </Button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
