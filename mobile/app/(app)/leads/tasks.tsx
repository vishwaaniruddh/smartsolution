import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import {
  Plus,
  Check,
  Calendar,
  AlertCircle,
  Clock,
  CheckCircle2,
  Trash2,
  Link2,
  ListTodo,
  Edit3,
  X,
  UserCheck,
} from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard, KeyboardModal } from '../../../src/components/ui/Primitives';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

type TaskFilterTab = 'Pending' | 'Overdue' | 'Completed' | 'All';

const formatDateIso = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const isTaskOverdue = (dueDate?: string | null, status?: string) => {
  if (status === 'Completed' || !dueDate) return false;
  const todayStr = formatDateIso(0);
  return dueDate.slice(0, 10) < todayStr;
};

export default function CRMTasksScreen() {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const fullName = `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || 'Sales Associate';
  const isManager = ['Superadmin', 'Admin', 'Manager'].includes(user?.role || '');

  const [tasks, setTasks] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [agents, setAgents] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterTab, setFilterTab] = useState<TaskFilterTab>('Pending');
  const [agentFilter, setAgentFilter] = useState<string>('All');
  const [search, setSearch] = useState('');

  // Create / Edit Task Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(formatDateIso(0));
  const [leadId, setLeadId] = useState<string>('');
  const [assignedAgent, setAssignedAgent] = useState<string>(fullName);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, lRes, uRes] = await Promise.all([
        apiFetch('/tasks').catch(() => ({ success: false })),
        apiFetch('/leads').catch(() => ({ success: false })),
        isManager ? apiFetch('/users').catch(() => ({ success: false })) : Promise.resolve({ success: false }),
      ]);

      if (tRes?.success && Array.isArray(tRes.data)) setTasks(tRes.data);
      if (lRes?.success && Array.isArray(lRes.data)) {
        const usable = lRes.data.filter((l: any) => l.delegation_status !== 'Rejected');
        setLeads(usable);
      }
      if (uRes && (uRes as any).success && Array.isArray((uRes as any).data)) {
        const list = (uRes as any).data
          .filter((u: any) => ['Sales Associate', 'Manager', 'Admin'].includes(u.role))
          .map((u: any) => `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email);
        setAgents(list);
      }
    } finally {
      setLoading(false);
    }
  }, [isManager]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const counts = useMemo(() => {
    const overdue = tasks.filter((t) => isTaskOverdue(t.due_date, t.status)).length;
    const completed = tasks.filter((t) => t.status === 'Completed').length;
    const pending = tasks.filter((t) => t.status !== 'Completed').length;
    return { total: tasks.length, pending, overdue, completed };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const overdue = isTaskOverdue(t.due_date, t.status);
      if (filterTab === 'Completed' && t.status !== 'Completed') return false;
      if (filterTab === 'Pending' && t.status === 'Completed') return false;
      if (filterTab === 'Overdue' && !overdue) return false;
      if (isManager && agentFilter !== 'All' && (t.agent_name || '') !== agentFilter) return false;
      if (!q) return true;
      return (
        (t.title || '').toLowerCase().includes(q) ||
        (t.lead_name || '').toLowerCase().includes(q) ||
        (t.agent_name || '').toLowerCase().includes(q)
      );
    });
  }, [tasks, filterTab, isManager, agentFilter, search]);

  const openCreateModal = () => {
    setEditingTask(null);
    setTitle('');
    setDueDate(formatDateIso(0));
    setLeadId('');
    setAssignedAgent(fullName);
    setModalOpen(true);
  };

  const openEditModal = (t: any) => {
    setEditingTask(t);
    setTitle(t.title || '');
    setDueDate((t.due_date || formatDateIso(0)).slice(0, 10));
    setLeadId(t.lead_id ? String(t.lead_id) : '');
    setAssignedAgent(t.agent_name || fullName);
    setModalOpen(true);
  };

  const handleSaveTask = async () => {
    if (!title.trim()) {
      notify(_t("Validation"), _t("Please enter a task title."));
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate.trim())) {
      notify(_t("Validation"), _t("Due date must be in YYYY-MM-DD format."));
      return;
    }
    setSaving(true);
    try {
      if (editingTask) {
        const res = await apiFetch('/tasks', {
          method: 'PUT',
          body: JSON.stringify({
            id: editingTask.id,
            title: title.trim(),
            due_date: dueDate.trim(),
          }),
        });
        if (res.success) {
          notify(_t("Updated"), _t("Task updated successfully."));
          setModalOpen(false);
          loadAll();
        } else {
          notify(_t("Error"), res.error || 'Could not update task.');
        }
      } else {
        const res = await apiFetch('/tasks', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            due_date: dueDate.trim(),
            lead_id: leadId ? Number(leadId) : null,
            agent_name: assignedAgent || fullName,
            status: 'Pending',
          }),
        });
        if (res.success) {
          notify(_t("Created"), _t("Follow-up task added."));
          setModalOpen(false);
          loadAll();
        } else {
          notify(_t("Error"), res.error || 'Could not create task.');
        }
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (t: any) => {
    const nextStatus = t.status === 'Completed' ? 'Pending' : 'Completed';
    try {
      const res = await apiFetch('/tasks', {
        method: 'PUT',
        body: JSON.stringify({ id: t.id, status: nextStatus }),
      });
      if (res.success) {
        notify(_t("Updated"), nextStatus === 'Completed' ? 'Task completed!' : 'Moved back to Pending.');
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Update failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const handleDelete = async (t: any) => {
    const ok = await confirmAction(_t("Delete Task"), `Delete "${t.title}"?`, 'Delete', true);
    if (!ok) return;
    try {
      const res = await apiFetch(`/tasks?id=${t.id}`, { method: 'DELETE' });
      if (res.success) {
        notify(_t("Deleted"), _t("Task removed."));
        loadAll();
      } else {
        notify(_t("Error"), res.error || 'Delete failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={filteredTasks}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAll} />}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {/* Header */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("Follow-up Tasks")}</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>
                  {_t("Schedule deal follow-ups, reminders & overdue alerts")}
                </Text>
              </View>
              <TouchableOpacity
                onPress={openCreateModal}
                style={{
                  height: 38,
                  paddingHorizontal: 14,
                  borderRadius: 10,
                  backgroundColor: colors.primary,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Plus size={16} color={colors.primaryText} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primaryText }}>{_t("New Task")}</Text>
              </TouchableOpacity>
            </View>

            {/* 4 KPI Cards */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("Total Tasks")}
                value={counts.total}
                subtitle={_t("All scheduled")}
                icon={<ListTodo size={16} color={colors.info} />}
              />
              <KpiCard
                label={_t("Pending")}
                value={counts.pending}
                subtitle={_t("Open follow-ups")}
                icon={<Clock size={16} color={colors.warning} />}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <KpiCard
                label={_t("Overdue Alerts")}
                value={counts.overdue}
                subtitle={_t("Past due date")}
                icon={<AlertCircle size={16} color={colors.danger} />}
              />
              <KpiCard
                label={_t("Completed")}
                value={counts.completed}
                subtitle={_t("Done tasks")}
                icon={<CheckCircle2 size={16} color={colors.success} />}
              />
            </View>

            {/* Search */}
            <FieldInput
              value={search}
              onChangeText={setSearch}
              placeholder={_t("Search task title, linked lead, or assignee...")}
            />

            {/* 4 Filter Tabs */}
            <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {(
                [
                  { id: 'Pending', label: `Pending (${counts.pending})` },
                  { id: 'Overdue', label: `Overdue (${counts.overdue})` },
                  { id: 'Completed', label: `Completed (${counts.completed})` },
                  { id: 'All', label: `All Tasks (${counts.total})` },
                ] as { id: TaskFilterTab; label: string }[]
              ).map((tab) => {
                const active = filterTab === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    onPress={() => setFilterTab(tab.id)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active ? colors.primary : colors.card,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: active ? colors.primaryText : colors.text }}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Optional Rep Filter for Managers */}
            {isManager && agents.length > 0 ? (
              <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {['All', ...agents].map((ag) => {
                  const active = agentFilter === ag;
                  return (
                    <TouchableOpacity
                      key={ag}
                      onPress={() => setAgentFilter(ag)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: active ? colors.info : colors.border,
                        backgroundColor: active ? `${colors.info}18` : colors.card,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '600', color: active ? colors.info : colors.textMuted }}>
                        {ag === 'All' ? 'All Reps' : ag}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <Card>
            <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 20 }}>
              {_t("No tasks in \"")}{filterTab}{_t("\" view.")}
            </Text>
          </Card>
        }
        renderItem={({ item }) => {
          const isCompleted = item.status === 'Completed';
          const overdue = isTaskOverdue(item.due_date, item.status);

          return (
            <Card style={{ gap: 10, opacity: isCompleted ? 0.78 : 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <TouchableOpacity
                  onPress={() => handleToggleStatus(item)}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 13,
                    borderWidth: 2,
                    borderColor: isCompleted ? colors.success : overdue ? colors.danger : colors.border,
                    backgroundColor: isCompleted ? colors.success : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 2,
                  }}
                >
                  {isCompleted ? <Check size={14} color="#ffffff" /> : null}
                </TouchableOpacity>

                <View style={{ flex: 1, gap: 4 }}>
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: '700',
                      color: colors.text,
                      textDecorationLine: isCompleted ? 'line-through' : 'none',
                    }}
                  >
                    {item.title}
                  </Text>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                    <Badge
                      label={overdue ? `Overdue (${item.due_date})` : `Due ${item.due_date || '—'}`}
                      tone={overdue ? 'danger' : isCompleted ? 'success' : 'warning'}
                    />
                    {item.lead_name ? <Badge label={`Lead: ${item.lead_name}`} tone="info" /> : null}
                    {item.agent_name ? <Badge label={item.agent_name} tone="neutral" /> : null}
                  </View>
                </View>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'flex-end',
                  gap: 8,
                  paddingTop: 6,
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                }}
              >
                <Button
                  title={isCompleted ? _t("Reopen") : _t("Complete")}
                  variant="outline"
                  style={{ height: 32, paddingHorizontal: 10 }}
                  icon={<Check size={12} color={colors.text} />}
                  onPress={() => handleToggleStatus(item)}
                />
                <Button
                  title={_t("Edit")}
                  variant="outline"
                  style={{ height: 32, paddingHorizontal: 10 }}
                  icon={<Edit3 size={12} color={colors.text} />}
                  onPress={() => openEditModal(item)}
                />
                <Button
                  title={_t("Delete")}
                  variant="danger"
                  style={{ height: 32, paddingHorizontal: 10 }}
                  icon={<Trash2 size={12} color="#ffffff" />}
                  onPress={() => handleDelete(item)}
                />
              </View>
            </Card>
          );
        }}
      />

      {/* Create / Edit Task Modal */}
      <KeyboardModal visible={modalOpen} onRequestClose={() => setModalOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                {editingTask ? _t("Edit Follow-up Task") : _t("New Follow-up Task")}
              </Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
              <FieldInput
                label={_t("Task Title *")}
                value={title}
                onChangeText={setTitle}
                placeholder={_t("e.g. Call client to finalize revised pricing")}
              />

              <View style={{ gap: 6 }}>
                <FieldInput
                  label={_t("Due Date (YYYY-MM-DD) *")}
                  value={dueDate}
                  onChangeText={setDueDate}
                  placeholder="2026-12-15"
                />
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  {[
                    { label: 'Today', offset: 0 },
                    { label: 'Tomorrow', offset: 1 },
                    { label: '+3 Days', offset: 3 },
                    { label: '+1 Week', offset: 7 },
                  ].map((q) => (
                    <TouchableOpacity
                      key={q.label}
                      onPress={() => setDueDate(formatDateIso(q.offset))}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: colors.cardMuted,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Calendar size={11} color={colors.textMuted} />
                      <Text style={{ fontSize: 11, fontWeight: '600', color: colors.text }}>{q.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {!editingTask ? (
                <>
                  {/* Link to Deal / Lead */}
                  <View style={{ gap: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Link2 size={13} color={colors.textMuted} />
                      <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                        {_t("Link to Lead (Optional)")}
                      </Text>
                    </View>
                    <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                      <TouchableOpacity
                        onPress={() => setLeadId('')}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: leadId === '' ? colors.primary : colors.border,
                          backgroundColor: leadId === '' ? colors.primary : colors.card,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: leadId === '' ? colors.primaryText : colors.text }}>
                          {_t("None / General")}
                        </Text>
                      </TouchableOpacity>
                      {leads.slice(0, 30).map((l) => {
                        const active = String(l.id) === leadId;
                        return (
                          <TouchableOpacity
                            key={String(l.id)}
                            onPress={() => setLeadId(String(l.id))}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 6,
                              borderRadius: 8,
                              borderWidth: 1,
                              borderColor: active ? colors.primary : colors.border,
                              backgroundColor: active ? colors.primary : colors.card,
                            }}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '700', color: active ? colors.primaryText : colors.text }}>
                              {l.name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  {/* Assignee Picker for Admin/Manager */}
                  {isManager && agents.length > 0 ? (
                    <View style={{ gap: 6 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <UserCheck size={13} color={colors.textMuted} />
                        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                          {_t("Assign To")}
                        </Text>
                      </View>
                      <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                        {agents.map((ag) => {
                          const active = assignedAgent === ag;
                          return (
                            <TouchableOpacity
                              key={ag}
                              onPress={() => setAssignedAgent(ag)}
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 8,
                                borderWidth: 1,
                                borderColor: active ? colors.primary : colors.border,
                                backgroundColor: active ? colors.primary : colors.card,
                              }}
                            >
                              <Text style={{ fontSize: 11, fontWeight: '700', color: active ? colors.primaryText : colors.text }}>
                                {ag}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  ) : null}
                </>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <Button title={_t("Cancel")} variant="outline" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
                <Button
                  title={editingTask ? _t("Save Changes") : _t("Create Task")}
                  onPress={handleSaveTask}
                  loading={saving}
                  style={{ flex: 1 }}
                />
              </View>
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
