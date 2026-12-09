import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Switch,
} from 'react-native';
import {
  Zap,
  Play,
  Users,
  History,
  Settings,
  RefreshCw,
  CheckCircle2,
  Clock,
  X,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import { notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type WorkflowTab = 'rules' | 'agents' | 'logs';

export default function WorkflowsScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [tab, setTab] = useState<WorkflowTab>('rules');
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [stats, setStats] = useState({
    total_workflows: 0,
    active_workflows: 0,
    total_executions: 0,
    recent_24h_runs: 0,
  });
  const [agents, setAgents] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningEngine, setRunningEngine] = useState(false);

  // Configure Modal
  const [editWf, setEditWf] = useState<any>(null);
  const [wfName, setWfName] = useState('');
  const [wfDesc, setWfDesc] = useState('');
  const [inactivityDays, setInactivityDays] = useState('3');
  const [taskPriority, setTaskPriority] = useState('High');
  const [assignmentMode, setAssignmentMode] = useState('round_robin');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [savingWf, setSavingWf] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [wRes, aRes, lRes] = await Promise.all([
        apiFetch('/workflows').catch(() => ({ success: false })),
        apiFetch('/workflows?action=agents').catch(() => ({ success: false })),
        apiFetch('/workflows?action=logs').catch(() => ({ success: false })),
      ]);
      if (wRes?.success) {
        if (Array.isArray(wRes.data)) setWorkflows(wRes.data);
        if (wRes.stats) setStats(wRes.stats);
      }
      if (aRes?.success && Array.isArray(aRes.data)) setAgents(aRes.data);
      if (lRes?.success && Array.isArray(lRes.data)) setLogs(lRes.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRunEngine = async () => {
    setRunningEngine(true);
    try {
      const res = await apiFetch('/workflows?action=run_engine', { method: 'POST' });
      if (res.success) {
        notify(_t("Engine Executed"), res.message || 'Automated workflow engine ran successfully.');
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Could not execute engine.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setRunningEngine(false);
    }
  };

  const handleToggleRule = async (w: any, nextActive: boolean) => {
    try {
      const res = await apiFetch('/workflows', {
        method: 'PUT',
        body: JSON.stringify({ id: w.id, is_active: nextActive ? 1 : 0 }),
      });
      if (res.success) {
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Could not toggle rule.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const openConfigureModal = (w: any) => {
    setEditWf(w);
    setWfName(w.name || '');
    setWfDesc(w.description || '');
    const cond = w.conditions || {};
    const pay = w.payload || {};
    setInactivityDays(String(cond.inactivity_days ?? 3));
    setTaskPriority(pay.priority || 'High');
    setAssignmentMode(pay.assignment_mode || 'round_robin');
    setEmailSubject(pay.email_subject || '');
    setEmailBody(pay.email_body || '');
  };

  const handleSaveConfigure = async () => {
    if (!editWf || !wfName.trim()) {
      notify(_t("Validation"), _t("Workflow Name is required."));
      return;
    }
    setSavingWf(true);
    try {
      const conditions = {
        ...(editWf.conditions || {}),
        ...(editWf.workflow_type === 'auto_reminder' ? { inactivity_days: parseInt(inactivityDays, 10) || 3 } : {}),
      };
      const payload = {
        ...(editWf.payload || {}),
        ...(editWf.workflow_type === 'auto_reminder' ? { priority: taskPriority } : {}),
        ...(editWf.workflow_type === 'assignment_rule' ? { assignment_mode: assignmentMode } : {}),
        ...(editWf.workflow_type === 'trigger_email' ? { email_subject: emailSubject, email_body: emailBody } : {}),
      };
      const res = await apiFetch('/workflows', {
        method: 'PUT',
        body: JSON.stringify({
          id: editWf.id,
          name: wfName.trim(),
          description: wfDesc.trim(),
          conditions,
          payload,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), _t("Workflow configuration updated."));
        setEditWf(null);
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Save failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSavingWf(false);
    }
  };

  const sections = [
    { key: 'auto_reminder', label: 'Phase 1: Auto-Reminders & Inactivity' },
    { key: 'assignment_rule', label: 'Phase 2: Lead Assignment Rules' },
    { key: 'trigger_email', label: 'Phase 3: Automated Email Dispatch' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
      >
        {/* 4 KPIs */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard label={_t("Active Rules")} value={stats.active_workflows} icon={<CheckCircle2 size={16} color={colors.success} />} />
          <KpiCard label={_t("Lifetime Runs")} value={stats.total_executions} icon={<Zap size={16} color={colors.accent} />} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <KpiCard label={_t("Last 24h Runs")} value={stats.recent_24h_runs} icon={<Clock size={16} color={colors.info} />} />
          <KpiCard label={_t("Active Reps Pool")} value={agents.length} icon={<Users size={16} color={colors.warning} />} />
        </View>

        {/* Controls */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            title={_t("Run Workflows Now")}
            style={{ flex: 1, height: 38 }}
            loading={runningEngine}
            icon={<Play size={14} color={colors.primaryText} />}
            onPress={handleRunEngine}
          />
          <TouchableOpacity
            onPress={loadData}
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

        {/* 3 Tabs */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            title={`Rules (${workflows.length})`}
            variant={tab === 'rules' ? 'primary' : 'outline'}
            style={{ flex: 1, height: 34 }}
            onPress={() => setTab('rules')}
          />
          <Button
            title={`Agent Pool (${agents.length})`}
            variant={tab === 'agents' ? 'primary' : 'outline'}
            style={{ flex: 1, height: 34 }}
            onPress={() => setTab('agents')}
          />
          <Button
            title={`Logs (${logs.length})`}
            variant={tab === 'logs' ? 'primary' : 'outline'}
            style={{ flex: 1, height: 34 }}
            onPress={() => setTab('logs')}
          />
        </View>

        {tab === 'rules' ? (
          workflows.length === 0 ? (
            <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
              <Text style={{ fontSize: 13, color: colors.textMuted }}>
                {loading ? 'Loading workflow engines...' : 'No workflow rules found.'}
              </Text>
            </Card>
          ) : (
            <View style={{ gap: 12 }}>
              {sections.map((sec) => {
                const group = workflows.filter((w) => w.workflow_type === sec.key);
                const otherGroup =
                  sec.key === 'trigger_email'
                    ? workflows.filter(
                        (w) => !['auto_reminder', 'assignment_rule', 'trigger_email'].includes(w.workflow_type)
                      )
                    : [];
                const combined = [...group, ...otherGroup];
                if (combined.length === 0) return null;

                return (
                  <View key={sec.key} style={{ gap: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSubtle, textTransform: 'uppercase' }}>
                      {sec.label}
                    </Text>
                    {combined.map((w) => {
                      const active = Number(w.is_active) === 1;
                      return (
                        <Card key={w.id} style={{ gap: 8 }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, flex: 1 }}>{w.name}</Text>
                            <Switch value={active} onValueChange={(v) => handleToggleRule(w, v)} />
                          </View>
                          <Text style={{ fontSize: 12, color: colors.textMuted }}>{w.description}</Text>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                              {_t("Trigger:")} {w.trigger_event} {_t("• Runs:")} {w.execution_count || 0}
                            </Text>
                            <Button
                              title={_t("Configure")}
                              variant="outline"
                              style={{ height: 30, paddingHorizontal: 10 }}
                              icon={<Settings size={12} color={colors.text} />}
                              onPress={() => openConfigureModal(w)}
                            />
                          </View>
                        </Card>
                      );
                    })}
                  </View>
                );
              })}
            </View>
          )
        ) : tab === 'agents' ? (
          agents.map((ag) => (
            <Card key={ag.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                  {ag.first_name} {ag.last_name}
                </Text>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>
                  {ag.role} • {ag.email}
                </Text>
              </View>
              <Badge label={`${ag.active_deals || 0} Deals`} tone="info" />
            </Card>
          ))
        ) : logs.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>{_t("No execution logs recorded yet.")}</Text>
          </Card>
        ) : (
          logs.map((l) => (
            <Card key={l.id} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text, flex: 1 }}>
                  {l.workflow_name || `Workflow #${l.workflow_id}`}
                </Text>
                <Badge label={l.status || 'Executed'} tone={l.status === 'Failed' ? 'danger' : 'success'} />
              </View>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {_t("Lead:")} {l.lead_name || `#${l.lead_id}`} • {l.action_taken || ''}
              </Text>
              {l.details ? <Text style={{ fontSize: 11, color: colors.textSubtle }}>{l.details}</Text> : null}
              <Text style={{ fontSize: 10, color: colors.textSubtle }}>{l.executed_at}</Text>
            </Card>
          ))
        )}
      </ScrollView>

      {/* CONFIGURE WORKFLOW MODAL */}
      <KeyboardModal visible={Boolean(editWf)} onRequestClose={() => setEditWf(null)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("Configure Rule")}</Text>
              <TouchableOpacity onPress={() => setEditWf(null)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
              <FieldInput label={_t("Rule Name *")} value={wfName} onChangeText={setWfName} />
              <FieldInput label={_t("Description")} value={wfDesc} onChangeText={setWfDesc} multiline />

              {editWf?.workflow_type === 'auto_reminder' ? (
                <>
                  <FieldInput
                    label={_t("Inactivity Threshold (Days)")}
                    value={inactivityDays}
                    onChangeText={setInactivityDays}
                    keyboardType="number-pad"
                  />
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Task Priority")}</Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {['Low', 'Medium', 'High'].map((pr) => (
                      <Button
                        key={pr}
                        title={pr}
                        variant={taskPriority === pr ? 'primary' : 'outline'}
                        style={{ flex: 1, height: 32 }}
                        onPress={() => setTaskPriority(pr)}
                      />
                    ))}
                  </View>
                </>
              ) : null}

              {editWf?.workflow_type === 'assignment_rule' ? (
                <>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>{_t("Assignment Mode")}</Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {(['round_robin', 'capacity'] as const).map((am) => (
                      <Button
                        key={am}
                        title={am === 'round_robin' ? 'Round Robin' : 'Load Capacity'}
                        variant={assignmentMode === am ? 'primary' : 'outline'}
                        style={{ flex: 1, height: 34 }}
                        onPress={() => setAssignmentMode(am)}
                      />
                    ))}
                  </View>
                </>
              ) : null}

              {editWf?.workflow_type === 'trigger_email' ? (
                <>
                  <FieldInput label={_t("Email Subject")} value={emailSubject} onChangeText={setEmailSubject} />
                  <FieldInput label={_t("Email Body Template")} value={emailBody} onChangeText={setEmailBody} multiline />
                </>
              ) : null}

              <Button title={_t("Save Rule Configuration")} loading={savingWf} onPress={handleSaveConfigure} />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
