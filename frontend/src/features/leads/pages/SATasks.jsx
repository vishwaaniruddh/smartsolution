import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Plus, Check, Calendar, AlertCircle, Clock, CheckCircle2, 
  Trash2, Filter, Link2, Sparkles, Building2, UserCheck
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { useCRM } from '../context/CRMContext';
import { useAuth } from '../../../context/AuthContext';
import { cn } from '../../../utils/cn';

// UI Primitive Components
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Badge } from '../../../components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { useI18n } from '../../../i18n/I18nContext';

const SATasks = () => {
  const { t: _t } = useI18n();
  const { toast, activeAgent } = useCRM();
  const { user } = useAuth();
  
  const currentUserName = user 
    ? `${user.first_name || ''} ${user.last_name || ''}`.trim() 
    : (activeAgent || 'Sales Associate');

  const [tasks, setTasks] = useState([]);
  const [agentLeads, setAgentLeads] = useState([]);
  const [taskFilter, setTaskFilter] = useState('Pending'); // 'Pending', 'Completed', 'Overdue', 'All'
  const [loading, setLoading] = useState(true);

  // New task form state
  const [newTask, setNewTask] = useState({
    title: '',
    due_date: '',
    lead_id: ''
  });
  const [savingTask, setSavingTask] = useState(false);

  // Fetch agent tasks
  const fetchTasks = useCallback(() => {
    setLoading(true);
    crmFetch(`${apiBaseUrl}/tasks?agent_name=${encodeURIComponent(activeAgent)}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setTasks(data.data);
        }
      })
      .catch((err) => {
        console.warn('API error fetching tasks, using fallback mock tasks:', err);
        const mockTasks = [
          { id: 1, title: 'Follow up on onboarding proposal', due_date: '2026-11-02', status: 'Pending', agent_name: activeAgent, lead_name: 'Acme Corp', lead_id: 1 },
          { id: 2, title: 'Send revised contract agreement', due_date: '2026-11-01', status: 'Pending', agent_name: activeAgent, lead_name: 'TechFlow Solutions', lead_id: 2 },
          { id: 3, title: 'Review requirements and SLA draft', due_date: '2026-10-28', status: 'Completed', agent_name: activeAgent, lead_name: 'Apex Group', lead_id: 3 },
          { id: 4, title: 'Call client to schedule demo', due_date: '2026-10-29', status: 'Pending', agent_name: activeAgent, lead_name: 'Sophia Garcia', lead_id: 8 }
        ];
        setTasks(mockTasks);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [activeAgent]);

  // Fetch leads assigned to agent to populate the "Link to Lead" dropdown
  const fetchAgentLeads = useCallback(() => {
    crmFetch(`${apiBaseUrl}/leads`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          const filtered = data.data.filter(l => 
            (l.agent === activeAgent || l.agent === currentUserName) && 
            (l.delegation_status === 'Accepted' || !l.delegation_status)
          );
          setAgentLeads(filtered);
        }
      })
      .catch(() => {
        const mockLeads = [
          { id: 1, name: 'Acme Corp', agent: activeAgent },
          { id: 2, name: 'TechFlow Solutions', agent: activeAgent },
          { id: 3, name: 'Apex Group', agent: activeAgent },
        ];
        setAgentLeads(mockLeads);
      });
  }, [activeAgent, currentUserName]);

  useEffect(() => {
    fetchTasks();
    fetchAgentLeads();
  }, [fetchTasks, fetchAgentLeads]);

  // Check if task is overdue
  const isOverdue = (dueDate, status) => {
    if (status === 'Completed' || !dueDate) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const taskDate = new Date(dueDate);
    taskDate.setHours(0, 0, 0, 0);
    return taskDate < today;
  };

  // Toggle task completion status
  const handleToggleStatus = (task) => {
    const newStatus = task.status === 'Completed' ? 'Pending' : 'Completed';
    const updatedData = {
      id: task.id,
      status: newStatus
    };

    crmFetch(`${apiBaseUrl}/tasks`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedData)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(newStatus === 'Completed' ? 'Task marked as completed!' : 'Task moved back to pending.');
          fetchTasks();
        }
      })
      .catch(() => {
        setTasks(tasks.map(t => t.id === task.id ? { ...t, status: newStatus } : t));
        toast.success(newStatus === 'Completed' ? 'Task marked as completed!' : 'Task moved back to pending.');
      });
  };

  // Delete task
  const handleDeleteTask = (e, taskId) => {
    e.stopPropagation();
    crmFetch(`${apiBaseUrl}/tasks?id=${taskId}`, {
      method: 'DELETE'
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Task deleted."));
          fetchTasks();
        }
      })
      .catch(() => {
        setTasks(tasks.filter(t => t.id !== taskId));
        toast.success(_t("Task deleted."));
      });
  };

  // Submit new task
  const handleTaskSubmit = (e) => {
    e.preventDefault();
    if (!newTask.title.trim() || !newTask.due_date) {
      toast.warning(_t("Please enter a task title and due date."));
      return;
    }

    setSavingTask(true);
    const taskData = {
      agent_name: currentUserName,
      title: newTask.title.trim(),
      due_date: newTask.due_date,
      lead_id: newTask.lead_id || null
    };

    crmFetch(`${apiBaseUrl}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(taskData)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Task created successfully."));
          fetchTasks();
          setNewTask({ title: '', due_date: '', lead_id: '' });
        }
      })
      .catch(() => {
        const selectedLead = agentLeads.find(l => l.id === parseInt(newTask.lead_id));
        const localTask = {
          id: Date.now(),
          title: newTask.title.trim(),
          due_date: newTask.due_date,
          status: 'Pending',
          agent_name: currentUserName,
          lead_id: newTask.lead_id,
          lead_name: selectedLead ? selectedLead.name : ''
        };
        setTasks([localTask, ...tasks]);
        setNewTask({ title: '', due_date: '', lead_id: '' });
        toast.success(_t("Task created locally."));
      })
      .finally(() => {
        setSavingTask(false);
      });
  };

  // Filter tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
      const overdue = isOverdue(t.due_date, t.status);
      if (taskFilter === 'All') return true;
      if (taskFilter === 'Completed') return t.status === 'Completed';
      if (taskFilter === 'Overdue') return overdue;
      if (taskFilter === 'Pending') return t.status === 'Pending' && !overdue;
      return true;
    });
  }, [tasks, taskFilter]);

  // Metrics
  const pendingCount = tasks.filter(t => t.status === 'Pending' && !isOverdue(t.due_date, t.status)).length;
  const overdueCount = tasks.filter(t => isOverdue(t.due_date, t.status)).length;
  const completedCount = tasks.filter(t => t.status === 'Completed').length;

  return (
    <div className="space-y-6 pb-12">

      {/* TOP HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
              {_t("My Tasks & Follow-ups")}
            </h1>
            <Badge variant="outline" className="font-semibold text-xs bg-neutral-100 text-neutral-800">
              {currentUserName}
            </Badge>
          </div>
          <p className="text-sm text-neutral-500 mt-1">
            {_t("Organize customer outreach reminders, follow-up calls, and milestone deadlines.")}
          </p>
        </div>
      </div>

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Total Tasks */}
        <Card className="p-4 bg-white border border-neutral-200 shadow-xs rounded-xl flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">{_t("Total Tasks")}</div>
            <div className="text-xl sm:text-2xl font-bold text-neutral-900 mt-0.5">{tasks.length}</div>
            <div className="text-[11px] text-neutral-400 mt-0.5">{_t("Assigned reminders")}</div>
          </div>
        </Card>

        {/* Pending Tasks */}
        <Card className="p-4 bg-white border border-neutral-200 shadow-xs rounded-xl flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">{_t("Pending Tasks")}</div>
            <div className="text-xl sm:text-2xl font-bold text-amber-600 mt-0.5">{pendingCount}</div>
            <div className="text-[11px] text-neutral-400 mt-0.5">{_t("Upcoming deadlines")}</div>
          </div>
        </Card>

        {/* Overdue Alert */}
        <Card className="p-4 bg-white border border-neutral-200 shadow-xs rounded-xl flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">{_t("Overdue Alerts")}</div>
            <div className="text-xl sm:text-2xl font-bold text-rose-600 mt-0.5 flex items-center gap-2">
              <span>{overdueCount}</span>
              {overdueCount > 0 && <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">{_t("Requires immediate action")}</div>
          </div>
        </Card>

        {/* Completed */}
        <Card className="p-4 bg-white border border-neutral-200 shadow-xs rounded-xl flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">{_t("Completed")}</div>
            <div className="text-xl sm:text-2xl font-bold text-emerald-600 mt-0.5">{completedCount}</div>
            <div className="text-[11px] text-neutral-400 mt-0.5">{_t("Tasks resolved")}</div>
          </div>
        </Card>
      </div>

      {/* MAIN 2-COLUMN RESPONSIVE LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT COLUMN: TASK LIST (col-span-8) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {[
              { id: 'Pending', label: 'Pending', count: pendingCount },
              { id: 'Overdue', label: 'Overdue', count: overdueCount, alert: true },
              { id: 'Completed', label: 'Completed', count: completedCount },
              { id: 'All', label: 'All Tasks', count: tasks.length }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setTaskFilter(tab.id)}
                className={cn(
                  "px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center gap-2 shrink-0",
                  taskFilter === tab.id
                    ? "bg-neutral-900 text-white shadow-xs"
                    : "bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
                )}
              >
                <span>{tab.label}</span>
                <span className={cn(
                  "px-1.5 py-0.2 rounded-full text-[10px] font-bold",
                  taskFilter === tab.id 
                    ? "bg-neutral-700 text-white" 
                    : tab.alert && tab.count > 0 
                      ? "bg-rose-100 text-rose-700" 
                      : "bg-neutral-100 text-neutral-700"
                )}>
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Tasks Container */}
          <Card className="border-neutral-200 shadow-xs overflow-hidden">
            <CardHeader className="p-4 border-b border-neutral-200 bg-neutral-50/50 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold text-neutral-900">
                {_t("Tasks & Reminders (")}{filteredTasks.length})
              </CardTitle>
              <span className="text-xs text-neutral-400">{_t("Click circle to mark completed")}</span>
            </CardHeader>

            <CardContent className="p-4 space-y-2.5">
              {loading ? (
                <div className="py-12 text-center text-xs text-neutral-400">
                  <div className="inline-block animate-spin w-5 h-5 border-2 border-neutral-900 border-t-transparent rounded-full mb-2" />
                  <div>{_t("Loading tasks...")}</div>
                </div>
              ) : filteredTasks.length > 0 ? (
                filteredTasks.map(task => {
                  const overdue = isOverdue(task.due_date, task.status);
                  const isDone = task.status === 'Completed';

                  return (
                    <div
                      key={task.id}
                      onClick={() => handleToggleStatus(task)}
                      className={cn(
                        "p-3.5 rounded-xl border transition-all cursor-pointer flex items-center gap-3.5 group",
                        isDone
                          ? "bg-neutral-50/70 border-neutral-200 opacity-60"
                          : overdue
                            ? "bg-rose-50/20 border-rose-200 hover:border-rose-300 hover:shadow-xs"
                            : "bg-white border-neutral-200 hover:border-neutral-300 hover:shadow-xs"
                      )}
                    >
                      {/* Checkbox Icon */}
                      <div className={cn(
                        "w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors",
                        isDone 
                          ? "bg-emerald-600 border-emerald-600 text-white" 
                          : "border-neutral-300 bg-white group-hover:border-neutral-400"
                      )}>
                        {isDone && <Check size={12} strokeWidth={3} />}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className={cn(
                            "text-xs font-semibold text-neutral-900 truncate",
                            isDone && "line-through text-neutral-400"
                          )}>
                            {task.title}
                          </h4>
                          {overdue && (
                            <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200 text-[10px] px-1.5 py-0">
                              {_t("Overdue")}
                            </Badge>
                          )}
                        </div>

                        <div className="flex items-center gap-3 mt-1 text-[11px] text-neutral-500">
                          {task.lead_name && (
                            <div className="flex items-center gap-1 font-medium text-neutral-700 truncate">
                              <Link2 size={11} className="text-neutral-400 shrink-0" />
                              <span className="truncate">{task.lead_name}</span>
                            </div>
                          )}

                          <div className={cn(
                            "flex items-center gap-1 shrink-0",
                            overdue ? "text-rose-600 font-medium" : "text-neutral-500"
                          )}>
                            <Calendar size={11} />
                            <span>{_t("Due:")} {task.due_date}</span>
                          </div>
                        </div>
                      </div>

                      {/* Delete Action */}
                      <button
                        type="button"
                        onClick={(e) => handleDeleteTask(e, task.id)}
                        className="p-1.5 text-neutral-300 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors opacity-0 group-hover:opacity-100"
                        title={_t("Delete task")}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })
              ) : (
                <div className="py-12 text-center text-xs text-neutral-400 border border-dashed border-neutral-200 rounded-xl">
                  {_t("No tasks matching the selected filter.")}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: CREATE NEW TASK FORM (col-span-4) */}
        <div className="lg:col-span-4">
          <Card className="border-neutral-200 shadow-xs">
            <CardHeader className="p-4 border-b border-neutral-200 bg-neutral-50/50">
              <CardTitle className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
                <Plus size={16} className="text-neutral-700" />
                <span>{_t("Create New Task")}</span>
              </CardTitle>
            </CardHeader>

            <CardContent className="p-4">
              <form onSubmit={handleTaskSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {_t("Task Title")} <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="text"
                    placeholder={_t("e.g. Follow up on contract signature...")}
                    value={newTask.title}
                    onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                    className="h-9 text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {_t("Due Date")} <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="date"
                    value={newTask.due_date}
                    onChange={(e) => setNewTask({ ...newTask, due_date: e.target.value })}
                    className="h-9 text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {_t("Link to Deal / Lead (Optional)")}
                  </label>
                  <select
                    value={newTask.lead_id}
                    onChange={(e) => setNewTask({ ...newTask, lead_id: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-neutral-300 text-xs bg-white text-neutral-900 outline-none"
                  >
                    <option value="">{_t("None (General reminder)")}</option>
                    {agentLeads.map(l => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>

                <Button
                  type="submit"
                  disabled={savingTask || !newTask.title.trim() || !newTask.due_date}
                  className="w-full h-9 text-xs font-semibold bg-neutral-900 hover:bg-neutral-800 text-white shadow-xs cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 mr-1.5" />
                  <span>{savingTask ? _t("Creating...") : _t("Add Task Reminder")}</span>
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

      </div>

    </div>
  );
};

export default SATasks;
