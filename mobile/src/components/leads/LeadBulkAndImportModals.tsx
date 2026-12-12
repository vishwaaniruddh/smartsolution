import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Platform,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {
  X,
  Upload,
  Mail,
  History,
  Send,
  RotateCcw,
  CheckCircle2,
  Download,
} from 'lucide-react-native';
import { apiFetch } from '../../api/client';
import { useTheme } from '../../context/ThemeContext';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../ui/Primitives';
import { confirmAction, exportCsvContent, notify } from '../../utils/feedback';
import { uniqueCleanNames } from '../../constants/leads';
import { useI18n } from '../../i18n/I18nContext';

function parseCsvLines(csvText: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };

  const splitCsvRow = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitCsvRow(lines[0]);
  const rows = lines.slice(1).map((line) => {
    const vals = splitCsvRow(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] || '';
    });
    return obj;
  });
  return { headers, rows };
}

/* ================================================================ */
/* 1. BULK EMAIL MODAL                                              */
/* ================================================================ */
export const BulkEmailModal: React.FC<{
  visible: boolean;
  leadIds: number[];
  onClose: () => void;
  onSent: () => void;
}> = ({ visible, leadIds, onClose, onSent }) => {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [templates, setTemplates] = useState<any[]>([]);
  const [subject, setSubject] = useState('Following up on your inquiry, {{client_name}}');
  const [bodyHtml, setBodyHtml] = useState(
    '<p>Hello <strong>{{client_name}}</strong>,</p><p>Thank you for your interest. Let us know a good time to connect.</p><p>Best regards,<br/>{{agent_name}}</p>'
  );
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!visible) return;
    apiFetch('/email-templates')
      .then((res) => {
        if (res.success && Array.isArray(res.data)) setTemplates(res.data);
      })
      .catch(() => {});
  }, [visible]);

  const handleSendBulk = async () => {
    if (!subject.trim() || !bodyHtml.trim()) {
      notify(_t("Validation"), _t("Subject and email body are required."));
      return;
    }
    setSending(true);
    try {
      const res = await apiFetch('/leads?action=bulk_email', {
        method: 'POST',
        body: JSON.stringify({
          lead_ids: leadIds,
          subject: subject.trim(),
          body_html: bodyHtml.trim(),
        }),
      });
      if (res.success) {
        notify(_t("Dispatched"), res.message || `Sent bulk email to selected leads.`);
        onSent();
        onClose();
      } else {
        notify(_t("Failed"), res.error || 'Bulk email failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '90%', paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Mail size={18} color={colors.accent} />
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {_t("Bulk Email (")}{leadIds.length} {_t("Selected)")}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
            {templates.length > 0 ? (
              <>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Load Email Template")}</Text>
                <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {templates.map((tpl) => (
                    <Button
                      key={tpl.id}
                      title={tpl.name}
                      variant="outline"
                      style={{ height: 32, paddingHorizontal: 10 }}
                      onPress={() => {
                        setSubject(tpl.subject || '');
                        setBodyHtml(tpl.body_html || '');
                      }}
                    />
                  ))}
                </ScrollView>
              </>
            ) : null}

            <FieldInput label={_t("Subject *")} value={subject} onChangeText={setSubject} />
            <FieldInput label={_t("Email Body / HTML *")} value={bodyHtml} onChangeText={setBodyHtml} multiline />

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {['{{client_name}}', '{{agent_name}}', '{{value}}', '{{status}}', '{{date}}'].map((tok) => (
                <TouchableOpacity
                  key={tok}
                  onPress={() => setBodyHtml((prev) => `${prev} ${tok}`)}
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: 6,
                    backgroundColor: colors.cardMuted,
                  }}
                >
                  <Text style={{ fontSize: 11, color: colors.accent, fontWeight: '600' }}>{tok}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Button
              title={`Send to ${leadIds.length} Leads`}
              loading={sending}
              icon={<Send size={14} color={colors.primaryText} />}
              onPress={handleSendBulk}
            />
          </ScrollView>
        </Card>
    </KeyboardModal>
  );
};

/* ================================================================ */
/* 2. LEAD CSV IMPORT & HISTORY MODAL                               */
/* ================================================================ */
export const LeadImportModal: React.FC<{
  visible: boolean;
  agents: string[];
  onClose: () => void;
  onImported: () => void;
}> = ({ visible, agents, onClose, onImported }) => {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [tab, setTab] = useState<'upload' | 'history'>('upload');
  const [fileName, setFileName] = useState('leads_import.csv');
  const [csvText, setCsvText] = useState('');
  const [dupMode, setDupMode] = useState<'skip' | 'allow'>('skip');
  const [defaultAgent, setDefaultAgent] = useState('Unassigned');
  const [validation, setValidation] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  const loadHistory = async () => {
    try {
      const res = await apiFetch('/leads?action=import_history');
      if (res.success && Array.isArray(res.data)) setHistory(res.data);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!visible) return;
    setValidation(null);
    loadHistory();
  }, [visible]);

  const parsedLeads = useMemo(() => {
    if (!csvText.trim()) return [];
    const { rows } = parseCsvLines(csvText);
    return rows.map((r) => {
      const lowerMap: Record<string, string> = {};
      Object.entries(r).forEach(([k, v]) => {
        lowerMap[k.toLowerCase().trim()] = v;
      });
      return {
        name: lowerMap['name'] || lowerMap['client name'] || lowerMap['lead name'] || '',
        email: lowerMap['email'] || lowerMap['email address'] || '',
        contact_number: lowerMap['phone'] || lowerMap['contact_number'] || lowerMap['contact'] || lowerMap['mobile'] || '',
        source: lowerMap['source'] || lowerMap['lead source'] || 'Import',
        value: parseFloat(lowerMap['value'] || lowerMap['deal value'] || '0') || 0,
        status: lowerMap['status'] || 'New',
        remarks: lowerMap['remarks'] || lowerMap['notes'] || '',
      };
    });
  }, [csvText]);

  const handlePickCsv = async () => {
    try {
      const pick = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/plain', 'application/vnd.ms-excel'],
        copyToCacheDirectory: true,
      });
      if (pick.canceled || !pick.assets?.[0]) return;
      const asset = pick.assets[0];
      setFileName(asset.name || 'leads_import.csv');
      if (Platform.OS === 'web' && (asset as any).file) {
        const text = await (asset as any).file.text();
        setCsvText(text);
      } else {
        const resp = await fetch(asset.uri);
        const text = await resp.text();
        setCsvText(text);
      }
      setValidation(null);
    } catch {
      notify(_t("File Error"), _t("Could not read CSV file. You can paste CSV rows below directly."));
    }
  };

  const handleValidate = async () => {
    if (parsedLeads.length === 0) {
      notify(_t("Empty CSV"), _t("Pick a CSV file or paste CSV rows with headers (name,email,phone,source,value)."));
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch('/leads?action=validate_import', {
        method: 'POST',
        body: JSON.stringify({ leads: parsedLeads }),
      });
      if (res.success) setValidation(res);
      else notify(_t("Error"), res.error || 'Validation failed.');
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setBusy(false);
    }
  };

  const handleExecuteImport = async () => {
    if (parsedLeads.length === 0) {
      notify(_t("Empty CSV"), _t("Add CSV data first."));
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch('/leads?action=bulk_import', {
        method: 'POST',
        body: JSON.stringify({
          leads: parsedLeads,
          file_name: fileName,
          duplicate_mode: dupMode,
          skip_duplicates: dupMode === 'skip',
          default_agent: defaultAgent,
        }),
      });
      if (res.success) {
        notify(_t("Imported"), res.message || 'Leads imported successfully.');
        setCsvText('');
        setValidation(null);
        loadHistory();
        onImported();
      } else {
        notify(_t("Import Failed"), res.error || 'Bulk import failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setBusy(false);
    }
  };

  const handleUndoImport = async (batch: any) => {
    const ok = await confirmAction(
      _t("Undo Import Batch"),
      `Revert batch '${batch.file_name}' and remove imported leads?`,
      'Revert Batch',
      true
    );
    if (!ok) return;
    setBusy(true);
    try {
      const res = await apiFetch('/leads?action=undo_import', {
        method: 'POST',
        body: JSON.stringify({ batch_uuid: batch.batch_uuid }),
      });
      if (res.success) {
        notify(_t("Reverted"), res.message || 'Batch reverted.');
        loadHistory();
        onImported();
      } else {
        notify(_t("Error"), res.error || 'Undo failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Upload size={18} color={colors.accent} />
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("CSV Import & History")}</Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
            <Button
              title={_t("Import CSV")}
              variant={tab === 'upload' ? 'primary' : 'outline'}
              style={{ flex: 1, height: 34 }}
              onPress={() => setTab('upload')}
            />
            <Button
              title={`History (${history.length})`}
              variant={tab === 'history' ? 'primary' : 'outline'}
              style={{ flex: 1, height: 34 }}
              onPress={() => setTab('history')}
            />
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 20 }}>
            {tab === 'upload' ? (
              <>
                <Button
                  title={`Choose CSV File (${fileName})`}
                  variant="outline"
                  icon={<Upload size={14} color={colors.text} />}
                  onPress={handlePickCsv}
                />
                <FieldInput
                  label={`Or Paste CSV Data (${parsedLeads.length} rows detected)`}
                  value={csvText}
                  onChangeText={setCsvText}
                  placeholder={'name,email,phone,source,value\nJohn Doe,john@acme.com,9876543210,Website,50000'}
                  multiline
                />

                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Duplicate Strategy")}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    title={_t("Skip Duplicates")}
                    variant={dupMode === 'skip' ? 'primary' : 'outline'}
                    style={{ flex: 1, height: 34 }}
                    onPress={() => setDupMode('skip')}
                  />
                  <Button
                    title={_t("Allow All")}
                    variant={dupMode === 'allow' ? 'primary' : 'outline'}
                    style={{ flex: 1, height: 34 }}
                    onPress={() => setDupMode('allow')}
                  />
                </View>

                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Default Agent")}</Text>
                <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {['Unassigned', ...uniqueCleanNames(agents, ['Unassigned', 'All'])].map((ag) => (
                    <Button
                      key={ag}
                      title={ag}
                      variant={defaultAgent === ag ? 'primary' : 'outline'}
                      style={{ height: 30, paddingHorizontal: 10 }}
                      onPress={() => setDefaultAgent(ag)}
                    />
                  ))}
                </ScrollView>

                {validation ? (
                  <Card style={{ gap: 4, backgroundColor: colors.infoBg, borderColor: colors.info }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                      {_t("Validation:")} {validation.valid_count} {_t("Valid •")} {validation.duplicates} {_t("Duplicates •")}{' '}
                      {validation.invalid_names} {_t("Missing Names")}
                    </Text>
                  </Card>
                ) : null}

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    title={_t("Validate Rows")}
                    variant="outline"
                    style={{ flex: 1 }}
                    loading={busy}
                    onPress={handleValidate}
                  />
                  <Button
                    title={`Import ${parsedLeads.length}`}
                    style={{ flex: 1 }}
                    loading={busy}
                    onPress={handleExecuteImport}
                  />
                </View>
              </>
            ) : history.length === 0 ? (
              <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center', paddingVertical: 20 }}>
                {_t("No import history batches recorded.")}
              </Text>
            ) : (
              history.map((b) => (
                <Card key={b.id} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{b.file_name}</Text>
                    <Badge
                      label={b.status || 'Completed'}
                      tone={b.status === 'Reverted' ? 'warning' : 'success'}
                    />
                  </View>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>
                    {_t("Imported:")} {b.imported_count} {_t("• Skipped:")} {b.skipped_count} {_t("• Duplicates:")} {b.duplicate_count}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                    {_t("By")} {b.created_by} • {b.created_at}
                  </Text>
                  {b.status !== 'Reverted' ? (
                    <Button
                      title={_t("Undo Batch")}
                      variant="outline"
                      style={{ height: 32, marginTop: 4 }}
                      loading={busy}
                      icon={<RotateCcw size={13} color={colors.danger} />}
                      onPress={() => handleUndoImport(b)}
                    />
                  ) : null}
                </Card>
              ))
            )}
          </ScrollView>
        </Card>
    </KeyboardModal>
  );
};

/* ================================================================ */
/* 3. GLOBAL CRM AUDIT LOG VIEWER MODAL                             */
/* ================================================================ */
export const AuditLogViewerModal: React.FC<{
  visible: boolean;
  onClose: () => void;
}> = ({ visible, onClose }) => {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [logs, setLogs] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setLoading(true);
    apiFetch('/activities')
      .then((res) => {
        if (res.success && Array.isArray(res.data)) setLogs(res.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [visible]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return logs.filter((l) => {
      if (typeFilter !== 'All' && String(l.activity_type || '') !== typeFilter) return false;
      if (q) {
        const blob = `${l.details || ''} ${l.agent_name || ''} ${l.activity_type || ''}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }, [logs, search, typeFilter]);

  const handleExportLogs = async () => {
    const headers = ['ID', 'Lead ID', 'Type', 'Agent', 'Details', 'Timestamp'];
    const rows = filtered.map((l) => [
      l.id,
      l.lead_id,
      `"${String(l.activity_type || '').replace(/"/g, '""')}"`,
      `"${String(l.agent_name || '').replace(/"/g, '""')}"`,
      `"${String(l.details || '').replace(/"/g, '""')}"`,
      `"${String(l.logged_at || '')}"`,
    ]);
    await exportCsvContent('crm-audit-logs.csv', [headers.join(','), ...rows.map((r) => r.join(','))].join('\n'));
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '90%', paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <History size={18} color={colors.accent} />
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("CRM Audit Log Trail")}</Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={{ gap: 10, marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <FieldInput value={search} onChangeText={setSearch} placeholder={_t("Search audit logs...")} />
              </View>
              <Button
                title={_t("CSV")}
                variant="outline"
                style={{ height: 44 }}
                icon={<Download size={14} color={colors.text} />}
                onPress={handleExportLogs}
              />
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {['All', 'Note', 'Call', 'Email', 'Status Change', 'Meeting'].map((t) => (
                <Button
                  key={t}
                  title={t}
                  variant={typeFilter === t ? 'primary' : 'outline'}
                  style={{ height: 30, paddingHorizontal: 10 }}
                  onPress={() => setTypeFilter(t)}
                />
              ))}
            </ScrollView>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingBottom: 16 }}>
            {loading ? (
              <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', paddingVertical: 20 }}>
                {_t("Loading audit history...")}
              </Text>
            ) : filtered.length === 0 ? (
              <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', paddingVertical: 20 }}>
                {_t("No activity logs found.")}
              </Text>
            ) : (
              filtered.slice(0, 80).map((l) => (
                <Card key={l.id} style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Badge label={l.activity_type || 'Log'} tone="info" />
                    <Text style={{ fontSize: 10, color: colors.textSubtle }}>{l.logged_at}</Text>
                  </View>
                  <Text style={{ fontSize: 12, color: colors.text }}>{l.details}</Text>
                  <Text style={{ fontSize: 10, color: colors.textSubtle }}>
                    {_t("Lead #")}{l.lead_id} • {l.agent_name}
                  </Text>
                </Card>
              ))
            )}
          </ScrollView>
        </Card>
    </KeyboardModal>
  );
};
