import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { 
  TrendingUp, 
  DollarSign, 
  Users, 
  PieChart, 
  BarChart3, 
  Activity, 
  Download, 
  RotateCw, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  ArrowUpRight, 
  ArrowDownRight, 
  CreditCard, 
  FileSpreadsheet, 
  Clock, 
  Sparkles, 
  Layers, 
  Building2, 
  PhoneCall, 
  Filter,
  Check,
  ChevronRight
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { filterCrmRepUsers } from '../../../utils/roles.js';
import { useCRM } from '../context/CRMContext';
import { cn } from '../../../utils/cn';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

// Palette for charts and agents
const sourcePalette = {
  Website: { bg: 'bg-emerald-500', text: 'text-emerald-600', fill: '#10b981', light: '#ecfdf5' },
  Referral: { bg: 'bg-indigo-500', text: 'text-indigo-600', fill: '#6366f1', light: '#eef2ff' },
  LinkedIn: { bg: 'bg-sky-500', text: 'text-sky-600', fill: '#0ea5e9', light: '#f0f9ff' },
  'Cold Call': { bg: 'bg-amber-500', text: 'text-amber-600', fill: '#f59e0b', light: '#fffbeb' },
  Inbound: { bg: 'bg-violet-500', text: 'text-violet-600', fill: '#8b5cf6', light: '#f5f3ff' },
  Other: { bg: 'bg-slate-500', text: 'text-slate-600', fill: '#64748b', light: '#f8fafc' },
};

const getSourceColor = (src = '') => {
  return sourcePalette[src] || sourcePalette.Other;
};

const Reports = () => {
  const { t: _t } = useI18n();
  const { currencySymbol, toast } = useCRM();

  const [leads, setLeads] = useState([]);
  const [users, setUsers] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Time Range Filter
  const [timeFilter, setTimeFilter] = useState('ALL'); // ALL, 30DAYS, THIS_MONTH, THIS_QUARTER, THIS_YEAR
  // Active Section Tab
  const [activeTab, setActiveTab] = useState('ALL'); // ALL, REVENUE, FUNNEL, AGENTS, SOURCES, COLLECTIONS, ACTIVITIES

  // Fetch all leads, users, and activities
  const fetchAllReportsData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const [leadsRes, usersRes, activitiesRes] = await Promise.all([
        crmFetch(`${apiBaseUrl}/leads`).then(r => r.json()).catch(() => ({ success: false })),
        crmFetch(`${apiBaseUrl}/users`).then(r => r.json()).catch(() => ({ success: false })),
        crmFetch(`${apiBaseUrl}/activities`).then(r => r.json()).catch(() => ({ success: false }))
      ]);

      if (leadsRes.success && Array.isArray(leadsRes.data)) {
        setLeads(leadsRes.data);
      } else {
        // Fallback demo leads if offline / empty
        setLeads([
          { id: 1, name: 'Prabir Dutta', email: 'prabir@gmail.com', value: 40000, received_payment: 0, status: 'Closed', sales_status: 'Pending', source: 'Website', agent: 'Emily Davis', created_at: '2026-06-15 13:00:00' },
          { id: 2, name: 'Acme Corp', email: 'alice@acme.com', value: 5000, received_payment: 5000, status: 'Won', sales_status: 'Delivered', source: 'Website', agent: 'Emily Davis', created_at: '2026-06-10 11:20:00' },
          { id: 3, name: 'TechFlow Solutions', email: 'bob@techflow.io', value: 12500, received_payment: 6250, status: 'Contacted', sales_status: 'Pending', source: 'Referral', agent: 'Emily Davis', created_at: '2026-06-05 09:30:00' },
          { id: 4, name: 'Apex Global', email: 'mbrown@apex.org', value: 8200, received_payment: 0, status: 'Qualified', sales_status: 'Pending', source: 'LinkedIn', agent: 'Unassigned', created_at: '2026-05-20 14:15:00' },
          { id: 5, name: 'Ventures Net', email: 'jtaylor@ventures.net', value: 9500, received_payment: 9500, status: 'Won', sales_status: 'Delivered', source: 'LinkedIn', agent: 'Michael Scott', created_at: '2026-05-12 16:40:00' },
          { id: 6, name: 'Smith Retailers', email: 'daniel@smith.com', value: 11000, received_payment: 0, status: 'Lost', sales_status: 'Cancelled', source: 'Cold Call', agent: 'Michael Scott', created_at: '2026-04-18 10:00:00' },
          { id: 7, name: 'Aniruddh Enterprise', email: 'aniruddh@sarsspl.com', value: 20000, received_payment: 10000, status: 'Won', sales_status: 'In Progress', source: 'Referral', agent: 'Emily Davis', created_at: '2026-04-02 12:00:00' },
        ]);
      }

      if (usersRes.success && Array.isArray(usersRes.data)) {
        setUsers(usersRes.data);
      }
      if (activitiesRes.success && Array.isArray(activitiesRes.data)) {
        setActivities(activitiesRes.data);
      }

      if (isManual) {
        toast.success(_t("Analytics & Reports updated successfully"));
      }
    } catch (err) {
      console.warn('Reports data fetch error:', err);
      if (isManual) toast.error(_t("Failed to update reports data"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAllReportsData();
  }, []);

  // Filter leads based on timeFilter
  const filteredLeads = useMemo(() => {
    if (timeFilter === 'ALL') return leads;
    const now = new Date();
    return leads.filter(l => {
      if (!l.created_at) return true;
      const created = new Date(l.created_at.replace(' ', 'T'));
      if (isNaN(created.getTime())) return true;

      const diffDays = (now - created) / (1000 * 60 * 60 * 24);
      if (timeFilter === '30DAYS') return diffDays <= 30;
      if (timeFilter === 'THIS_MONTH') {
        return created.getMonth() === now.getMonth() && created.getFullYear() === now.getFullYear();
      }
      if (timeFilter === 'THIS_QUARTER') {
        const curQ = Math.floor(now.getMonth() / 3);
        const lQ = Math.floor(created.getMonth() / 3);
        return curQ === lQ && created.getFullYear() === now.getFullYear();
      }
      if (timeFilter === 'THIS_YEAR') {
        return created.getFullYear() === now.getFullYear();
      }
      return true;
    });
  }, [leads, timeFilter]);

  // Executive High-Level KPI Metrics
  const summaryMetrics = useMemo(() => {
    const totalLeads = filteredLeads.length;
    const totalPipelineValue = filteredLeads.reduce((acc, l) => acc + parseFloat(l.value || 0), 0);
    
    const wonLeads = filteredLeads.filter(l => l.status === 'Won' || l.status === 'Closed');
    const wonDealsCount = wonLeads.length;
    const wonRevenue = wonLeads.reduce((acc, l) => acc + parseFloat(l.value || 0), 0);

    const winRate = totalLeads > 0 ? ((wonDealsCount / totalLeads) * 100).toFixed(1) : 0;
    const avgDealSize = wonDealsCount > 0 ? (wonRevenue / wonDealsCount) : 0;

    const totalCollected = filteredLeads.reduce((acc, l) => acc + parseFloat(l.received_payment || 0), 0);
    const totalOutstanding = Math.max(0, totalPipelineValue - totalCollected);
    const collectionRate = totalPipelineValue > 0 ? ((totalCollected / totalPipelineValue) * 100).toFixed(1) : 0;

    return {
      totalLeads,
      totalPipelineValue,
      wonDealsCount,
      wonRevenue,
      winRate,
      avgDealSize,
      totalCollected,
      totalOutstanding,
      collectionRate
    };
  }, [filteredLeads]);

  // Section 1: Monthly Revenue Timeline (Last 6 Months)
  const monthlyRevenueData = useMemo(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const result = [];
    const d = new Date();
    
    for (let i = 5; i >= 0; i--) {
      const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
      const mIdx = m.getMonth();
      const y = m.getFullYear();
      
      const wonInMonth = filteredLeads.filter(l => {
        if (l.status !== 'Won' && l.status !== 'Closed') return false;
        if (!l.created_at) return false;
        const dt = new Date(l.created_at.replace(' ', 'T'));
        return dt.getMonth() === mIdx && dt.getFullYear() === y;
      });

      const leadsCreated = filteredLeads.filter(l => {
        if (!l.created_at) return false;
        const dt = new Date(l.created_at.replace(' ', 'T'));
        return dt.getMonth() === mIdx && dt.getFullYear() === y;
      });

      const revenue = wonInMonth.reduce((acc, l) => acc + parseFloat(l.value || 0), 0);
      const avgDeal = wonInMonth.length > 0 ? revenue / wonInMonth.length : 0;

      result.push({
        label: `${monthNames[mIdx]} ${y.toString().slice(2)}`,
        fullMonth: `${monthNames[mIdx]} ${y}`,
        monthIndex: mIdx,
        year: y,
        dealsWon: wonInMonth.length,
        leadsCreated: leadsCreated.length,
        revenue,
        avgDeal
      });
    }

    // Add MoM growth percentage
    return result.map((item, idx, arr) => {
      let momGrowth = 0;
      if (idx > 0 && arr[idx - 1].revenue > 0) {
        momGrowth = (((item.revenue - arr[idx - 1].revenue) / arr[idx - 1].revenue) * 100).toFixed(1);
      }
      return { ...item, momGrowth };
    });
  }, [filteredLeads]);

  // Section 2: Pipeline Funnel Stages Data
  const funnelStagesData = useMemo(() => {
    const total = filteredLeads.length;
    const stages = [
      { key: 'New', name: 'New Leads', filter: l => l.status === 'New', color: '#3b82f6' },
      { key: 'Contacted', name: 'Contacted / Engaged', filter: l => l.status === 'Contacted', color: '#0ea5e9' },
      { key: 'Qualified', name: 'Sales Qualified', filter: l => l.status === 'Qualified', color: '#8b5cf6' },
      { key: 'Won', name: 'Closed-Won (Converted)', filter: l => l.status === 'Won' || l.status === 'Closed', color: '#10b981' },
      { key: 'Lost', name: 'Closed-Lost / Inactive', filter: l => l.status === 'Lost', color: '#f43f5e' }
    ];

    return stages.map((st) => {
      const match = filteredLeads.filter(st.filter);
      const count = match.length;
      const value = match.reduce((sum, l) => sum + parseFloat(l.value || 0), 0);
      const share = total > 0 ? ((count / total) * 100).toFixed(1) : 0;
      return {
        stage: st.name,
        code: st.key,
        count,
        value,
        share,
        color: st.color
      };
    });
  }, [filteredLeads]);

  // Section 3: Agent & Rep Performance Data
  const agentPerformanceData = useMemo(() => {
    // Collect all unique agents
    let agentNames = Array.from(new Set(filteredLeads.map(l => l.agent).filter(Boolean)));
    if (users.length > 0) {
      const userNames = filterCrmRepUsers(users).map(u => `${u.first_name || ''} ${u.last_name || ''}`.trim()).filter(Boolean);
      agentNames = Array.from(new Set([...agentNames, ...userNames]));
    }
    if (agentNames.length === 0) agentNames = ['Unassigned'];

    return agentNames.map((name) => {
      const agentLeads = filteredLeads.filter(l => (l.agent || 'Unassigned') === name);
      const totalAssigned = agentLeads.length;
      const wonDeals = agentLeads.filter(l => l.status === 'Won' || l.status === 'Closed');
      const lostDeals = agentLeads.filter(l => l.status === 'Lost');
      const openDeals = agentLeads.filter(l => l.status !== 'Won' && l.status !== 'Closed' && l.status !== 'Lost');
      
      const wonRevenue = wonDeals.reduce((sum, l) => sum + parseFloat(l.value || 0), 0);
      const openPipelineValue = openDeals.reduce((sum, l) => sum + parseFloat(l.value || 0), 0);
      const winRate = totalAssigned > 0 ? ((wonDeals.length / totalAssigned) * 100).toFixed(1) : 0;
      const avgDealValue = wonDeals.length > 0 ? wonRevenue / wonDeals.length : 0;

      // Count activities logged by this user if available
      const agentActivities = activities.filter(a => a.logged_by_name === name || a.user_name === name).length;

      return {
        name,
        totalAssigned,
        wonCount: wonDeals.length,
        openCount: openDeals.length,
        lostCount: lostDeals.length,
        wonRevenue,
        openPipelineValue,
        winRate,
        avgDealValue,
        activitiesCount: agentActivities
      };
    }).sort((a, b) => b.wonRevenue - a.wonRevenue);
  }, [filteredLeads, users, activities]);

  // Section 4: Lead Sources ROI & Channel Analytics
  const sourcePerformanceData = useMemo(() => {
    const totalCount = filteredLeads.length;
    const sources = Array.from(new Set(filteredLeads.map(l => l.source || 'General Inbound')));

    return sources.map((source) => {
      const sourceLeads = filteredLeads.filter(l => (l.source || 'General Inbound') === source);
      const count = sourceLeads.length;
      const wonLeads = sourceLeads.filter(l => l.status === 'Won' || l.status === 'Closed');
      const wonCount = wonLeads.length;
      const totalValue = sourceLeads.reduce((sum, l) => sum + parseFloat(l.value || 0), 0);
      const wonRevenue = wonLeads.reduce((sum, l) => sum + parseFloat(l.value || 0), 0);
      const conversionRate = count > 0 ? ((wonCount / count) * 100).toFixed(1) : 0;
      const shareOfLeads = totalCount > 0 ? ((count / totalCount) * 100).toFixed(1) : 0;

      return {
        source,
        count,
        wonCount,
        totalValue,
        wonRevenue,
        conversionRate,
        shareOfLeads
      };
    }).sort((a, b) => b.wonRevenue - a.wonRevenue);
  }, [filteredLeads]);

  // Section 5: Financial Realization & Fulfillment Data
  const fulfillmentData = useMemo(() => {
    return filteredLeads.map((l) => {
      const dealVal = parseFloat(l.value || 0);
      const collected = parseFloat(l.received_payment || 0);
      const balance = Math.max(0, dealVal - collected);
      const paymentStatus = collected >= dealVal && dealVal > 0 
        ? 'Paid' 
        : collected > 0 
          ? 'Partial' 
          : 'Unpaid';
      const salesStatus = l.sales_status || 'Pending';

      return {
        id: l.id,
        name: l.name || 'Unnamed Client',
        email: l.email || 'N/A',
        agent: l.agent || 'Unassigned',
        source: l.source || 'Inbound',
        dealVal,
        collected,
        balance,
        paymentStatus,
        salesStatus
      };
    }).sort((a, b) => b.dealVal - a.dealVal);
  }, [filteredLeads]);

  // Section 6: Activity Matrix / Heatmap Data
  const activityMatrix = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const timeSlots = ['9AM - 11AM', '11AM - 1PM', '1PM - 3PM', '3PM - 5PM', '5PM - 7PM'];
    const matrix = Array(5).fill(0).map(() => Array(5).fill(0));

    const getSlotIndex = (hour) => {
      if (hour < 11) return 0;
      if (hour < 13) return 1;
      if (hour < 15) return 2;
      if (hour < 17) return 3;
      return 4;
    };

    activities.forEach(act => {
      if (!act.logged_at) return;
      const dt = new Date(act.logged_at.replace(' ', 'T'));
      const day = dt.getDay(); // 1=Mon ... 5=Fri
      if (day >= 1 && day <= 5) {
        const slot = getSlotIndex(dt.getHours());
        matrix[slot][day - 1] += 1;
      }
    });

    const maxVal = Math.max(...matrix.map(row => Math.max(...row)), 1);
    return { days, timeSlots, matrix, maxVal };
  }, [activities]);

  // -------------------------------------------------------------
  // EXCEL EXPORT ENGINE (SheetJS XLSX)
  // -------------------------------------------------------------

  // Export Master Complete Excel Workbook (.xlsx)
  const handleExportMasterExcel = () => {
    try {
      const wb = XLSX.utils.book_new();

      // Sheet 1: Executive Overview
      const summaryRows = [
        { KPI: 'Report Title', Value: 'Enterprise CRM & Sales Intelligence Audit' },
        { KPI: 'Generated At', Value: new Date().toLocaleString() },
        { KPI: 'Time Period Filter', Value: timeFilter },
        { KPI: 'Total Pipeline Deals', Value: summaryMetrics.totalLeads },
        { KPI: 'Total Pipeline Volume', Value: `${currencySymbol}${summaryMetrics.totalPipelineValue.toFixed(2)}` },
        { KPI: 'Closed-Won Deals', Value: summaryMetrics.wonDealsCount },
        { KPI: 'Closed-Won Revenue', Value: `${currencySymbol}${summaryMetrics.wonRevenue.toFixed(2)}` },
        { KPI: 'Pipeline Win Rate', Value: `${summaryMetrics.winRate}%` },
        { KPI: 'Average Deal Size', Value: `${currencySymbol}${summaryMetrics.avgDealSize.toFixed(2)}` },
        { KPI: 'Total Realized Collections', Value: `${currencySymbol}${summaryMetrics.totalCollected.toFixed(2)}` },
        { KPI: 'Outstanding Receivables', Value: `${currencySymbol}${summaryMetrics.totalOutstanding.toFixed(2)}` },
        { KPI: 'Collection Realization Rate', Value: `${summaryMetrics.collectionRate}%` }
      ];
      const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
      XLSX.utils.book_append_sheet(wb, wsSummary, 'Executive Summary');

      // Sheet 2: Revenue Timeline
      const revenueRows = monthlyRevenueData.map(r => ({
        Month: r.fullMonth,
        'Leads Created': r.leadsCreated,
        'Deals Won': r.dealsWon,
        [`Closed Revenue (${currencySymbol})`]: r.revenue,
        [`Avg Deal Value (${currencySymbol})`]: Math.round(r.avgDeal),
        'MoM Growth (%)': `${r.momGrowth}%`
      }));
      const wsRevenue = XLSX.utils.json_to_sheet(revenueRows);
      XLSX.utils.book_append_sheet(wb, wsRevenue, 'Monthly Revenue');

      // Sheet 3: Pipeline Stages
      const funnelRows = funnelStagesData.map(f => ({
        'Pipeline Stage': f.stage,
        'Deal Count': f.count,
        [`Stage Value (${currencySymbol})`]: f.value,
        'Share of Total (%)': `${f.share}%`
      }));
      const wsFunnel = XLSX.utils.json_to_sheet(funnelRows);
      XLSX.utils.book_append_sheet(wb, wsFunnel, 'Pipeline Funnel');

      // Sheet 4: Agent Performance Scorecard
      const agentRows = agentPerformanceData.map(a => ({
        'Agent Name': a.name,
        'Total Assigned Deals': a.totalAssigned,
        'Won Deals': a.wonCount,
        'Open Pipeline Deals': a.openCount,
        'Lost Deals': a.lostCount,
        [`Won Revenue (${currencySymbol})`]: a.wonRevenue,
        [`Open Pipeline Value (${currencySymbol})`]: a.openPipelineValue,
        'Win Rate (%)': `${a.winRate}%`,
        [`Avg Deal Size (${currencySymbol})`]: Math.round(a.avgDealValue),
        'Activities Logged': a.activitiesCount
      }));
      const wsAgents = XLSX.utils.json_to_sheet(agentRows);
      XLSX.utils.book_append_sheet(wb, wsAgents, 'Agent Performance');

      // Sheet 5: Lead Sources ROI
      const sourceRows = sourcePerformanceData.map(s => ({
        'Lead Source / Channel': s.source,
        'Total Leads': s.count,
        'Won Deals': s.wonCount,
        'Conversion Rate (%)': `${s.conversionRate}%`,
        'Share of Leads (%)': `${s.shareOfLeads}%`,
        [`Pipeline Value (${currencySymbol})`]: s.totalValue,
        [`Realized Revenue (${currencySymbol})`]: s.wonRevenue
      }));
      const wsSources = XLSX.utils.json_to_sheet(sourceRows);
      XLSX.utils.book_append_sheet(wb, wsSources, 'Source Channel ROI');

      // Sheet 6: Fulfillment & Collections
      const fulfillmentRows = fulfillmentData.map(f => ({
        'Client / Deal Name': f.name,
        'Email Address': f.email,
        'Assigned Agent': f.agent,
        'Lead Source': f.source,
        [`Deal Value (${currencySymbol})`]: f.dealVal,
        [`Collected (${currencySymbol})`]: f.collected,
        [`Outstanding (${currencySymbol})`]: f.balance,
        'Payment Status': f.paymentStatus,
        'Fulfillment Status': f.salesStatus
      }));
      const wsFulfillment = XLSX.utils.json_to_sheet(fulfillmentRows);
      XLSX.utils.book_append_sheet(wb, wsFulfillment, 'Collections & Fulfillment');

      // Write File
      XLSX.writeFile(wb, `Executive-CRM-Reports-Suite-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success(_t("Complete multi-sheet Excel Workbook downloaded successfully!"));
    } catch (err) {
      console.error('Failed to export workbook:', err);
      toast.error('Export failed: ' + err.message);
    }
  };

  // Export Single Section to Excel
  const handleExportSingleSection = (sheetName, data, filename) => {
    try {
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, sheetName);
      XLSX.writeFile(wb, `${filename}-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success(`${sheetName} exported to Excel!`);
    } catch (err) {
      console.error('Failed to export section:', err);
      toast.error('Export failed: ' + err.message);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[350px] gap-3 text-neutral-500">
        <RotateCw className="h-8 w-8 animate-spin text-neutral-400" />
        <p className="text-sm font-medium">{_t("Generating sales intelligence analytics...")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
              {_t("Sales & Leads Analytics Intelligence")}
            </h1>
            <Badge variant="outline" className="text-xs px-2.5 py-0.5 border-neutral-200 dark:border-neutral-800">
              {_t("Live Real-Time")}
            </Badge>
          </div>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            {_t("Interactive visual charts, performance scorecards, and multi-sheet Excel export reporting.")}
          </p>
        </div>

        {/* Global Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          
          {/* Time Filter Dropdown */}
          <div className="flex items-center gap-1.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 px-2.5 py-1 shadow-xs">
            <Calendar className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
            <select
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value)}
              className="bg-transparent text-xs font-medium text-neutral-700 dark:text-neutral-300 focus:outline-none cursor-pointer"
            >
              <option value="ALL">{_t("All Time History")}</option>
              <option value="30DAYS">{_t("Last 30 Days")}</option>
              <option value="THIS_MONTH">{_t("This Month")}</option>
              <option value="THIS_QUARTER">{_t("This Quarter")}</option>
              <option value="THIS_YEAR">{_t("This Year (2026)")}</option>
            </select>
          </div>

          {/* Refresh Action */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchAllReportsData(true)}
            disabled={refreshing}
            className="h-9 px-3 gap-1.5 text-xs font-medium border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <RotateCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            <span>{_t("Refresh")}</span>
          </Button>

          {/* Master Excel Suite Export */}
          <Button
            onClick={handleExportMasterExcel}
            className="h-9 px-3.5 gap-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs rounded-lg transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{_t("Export Complete Excel (.xlsx)")}</span>
          </Button>

        </div>
      </div>

      {/* Top 5 Executive Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        
        {/* Total Pipeline Volume */}
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
              {_t("Total Pipeline Volume")}
            </span>
            <div className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
              {currencySymbol}{summaryMetrics.totalPipelineValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            <p className="text-[11px] text-neutral-500 flex items-center gap-1">
              <span>{summaryMetrics.totalLeads} {_t("total tracked deals")}</span>
            </p>
          </CardContent>
        </Card>

        {/* Closed-Won Revenue */}
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
              {_t("Closed-Won Revenue")}
            </span>
            <div className="text-xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
              {currencySymbol}{summaryMetrics.wonRevenue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            <p className="text-[11px] text-neutral-500 flex items-center gap-1">
              <span className="font-semibold text-emerald-600">{summaryMetrics.winRate}%</span>
              <span>{_t("conversion win rate")}</span>
            </p>
          </CardContent>
        </Card>

        {/* Realized Cash Collections */}
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
              {_t("Realized Collections")}
            </span>
            <div className="text-xl font-bold tracking-tight text-blue-600 dark:text-blue-400">
              {currencySymbol}{summaryMetrics.totalCollected.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            <p className="text-[11px] text-neutral-500">
              <span className="font-semibold text-blue-600">{summaryMetrics.collectionRate}%</span> {_t("realized cash")}
            </p>
          </CardContent>
        </Card>

        {/* Outstanding Receivables */}
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
              {_t("Outstanding Balance")}
            </span>
            <div className={cn(
              "text-xl font-bold tracking-tight",
              summaryMetrics.totalOutstanding > 0 ? "text-amber-600 dark:text-amber-400" : "text-neutral-400"
            )}>
              {currencySymbol}{summaryMetrics.totalOutstanding.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            <p className="text-[11px] text-neutral-500">{_t("Pending collections")}</p>
          </CardContent>
        </Card>

        {/* Average Deal Value */}
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs">
          <CardContent className="p-4 space-y-1">
            <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
              {_t("Avg Deal Size")}
            </span>
            <div className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
              {currencySymbol}{Math.round(summaryMetrics.avgDealSize).toLocaleString()}
            </div>
            <p className="text-[11px] text-neutral-500">
              {_t("From")} {summaryMetrics.wonDealsCount} {_t("won sales")}
            </p>
          </CardContent>
        </Card>

      </div>

      {/* Segmented Section Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-b border-neutral-200/80 dark:border-neutral-800">
        {[
          { id: 'ALL', label: 'All Reports (Executive Dashboard)' },
          { id: 'REVENUE', label: '1. Revenue Velocity' },
          { id: 'FUNNEL', label: '2. Pipeline Funnel' },
          { id: 'AGENTS', label: '3. Agent Performance' },
          { id: 'SOURCES', label: '4. Lead Sources ROI' },
          { id: 'COLLECTIONS', label: '5. Collections & Delivery' },
          { id: 'ACTIVITIES', label: '6. Activity Heatmap' }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "px-3.5 py-2 text-xs font-medium rounded-t-lg transition-colors whitespace-nowrap border-b-2",
              activeTab === tab.id
                ? "border-neutral-900 dark:border-neutral-100 text-neutral-900 dark:text-neutral-100 bg-neutral-100/60 dark:bg-neutral-800/40"
                : "border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900/40"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ========================================================================= */}
      {/* SECTION 1: REVENUE GROWTH & SALES VELOCITY */}
      {/* ========================================================================= */}
      {(activeTab === 'ALL' || activeTab === 'REVENUE') && (
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs overflow-hidden">
          <CardHeader className="p-4 sm:p-5 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {_t("Monthly Revenue Growth & Velocity")}
                </CardTitle>
              </div>
              <CardDescription className="text-xs text-neutral-500 mt-0.5">
                {_t("Graphical timeline of closed-won sales revenue, volume trends, and month-over-month performance.")}
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExportSingleSection(
                'Monthly Revenue',
                monthlyRevenueData.map(r => ({
                  Month: r.fullMonth,
                  'Leads Created': r.leadsCreated,
                  'Deals Won': r.dealsWon,
                  [`Revenue (${currencySymbol})`]: r.revenue,
                  [`Avg Deal (${currencySymbol})`]: Math.round(r.avgDeal),
                  'MoM Growth (%)': `${r.momGrowth}%`
                })),
                'Monthly-Revenue-Report'
              )}
              className="h-8 px-2.5 gap-1.5 text-xs font-medium border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              <span>{_t("Export Section Excel")}</span>
            </Button>
          </CardHeader>

          <CardContent className="p-5 space-y-6">
            
            {/* Graphical Chart: SVG Interactive Area & Trend Line */}
            <div className="h-56 w-full pt-2">
              {(() => {
                const w = 700, h = 210;
                const pxLeft = 60, pxRight = 20, pyTop = 20, pyBottom = 30;
                const chartW = w - pxLeft - pxRight;
                const chartH = h - pyTop - pyBottom;
                const values = monthlyRevenueData.map(d => d.revenue);
                const maxVal = Math.max(...values, 1000);

                const toX = (i) => pxLeft + (i / Math.max(1, values.length - 1)) * chartW;
                const toY = (v) => pyTop + chartH - (v / maxVal) * chartH;

                const path = values.map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toY(v)}`).join(' ');
                const area = `${path} L ${toX(values.length - 1)} ${pyTop + chartH} L ${pxLeft} ${pyTop + chartH} Z`;

                const yTicks = [0, maxVal * 0.33, maxVal * 0.66, maxVal];

                return (
                  <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible">
                    <defs>
                      <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    {/* Y Grid Lines */}
                    {yTicks.map((val, idx) => (
                      <g key={idx}>
                        <line
                          x1={pxLeft}
                          y1={toY(val)}
                          x2={w - pxRight}
                          y2={toY(val)}
                          stroke="currentColor"
                          strokeDasharray="3 3"
                          className="text-neutral-200 dark:text-neutral-800"
                        />
                        <text
                          x={pxLeft - 8}
                          y={toY(val) + 4}
                          textAnchor="end"
                          className="text-[10px] font-medium fill-neutral-400"
                        >
                          {currencySymbol}{val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val.toFixed(0)}
                        </text>
                      </g>
                    ))}

                    {/* Filled Area */}
                    <path d={area} fill="url(#revenueGradient)" />

                    {/* Connecting Line */}
                    <path
                      d={path}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Data Points and X Labels */}
                    {monthlyRevenueData.map((d, i) => {
                      const cx = toX(i);
                      const cy = toY(d.revenue);
                      return (
                        <g key={i}>
                          <circle
                            cx={cx}
                            cy={cy}
                            r="4.5"
                            className="fill-emerald-600 stroke-white dark:stroke-neutral-900 stroke-2"
                          />
                          <text
                            x={cx}
                            y={h - 10}
                            textAnchor="middle"
                            className="text-[11px] font-medium fill-neutral-500"
                          >
                            {d.label}
                          </text>
                          {/* Value tag above dot */}
                          <text
                            x={cx}
                            y={cy - 9}
                            textAnchor="middle"
                            className="text-[10px] font-semibold fill-neutral-800 dark:fill-neutral-200"
                          >
                            {currencySymbol}{d.revenue >= 1000 ? `${(d.revenue / 1000).toFixed(1)}k` : d.revenue}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                );
              })()}
            </div>

            {/* Detailed Excel Breakdown Table */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  {_t("Detailed Month-by-Month Financial Summary")}
                </span>
                <span className="text-[11px] text-neutral-400">{_t("Past 6 months audit trail")}</span>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{_t("Reporting Month")}</TableHead>
                    <TableHead className="text-center">{_t("New Leads")}</TableHead>
                    <TableHead className="text-center">{_t("Won Deals")}</TableHead>
                    <TableHead className="text-right">{_t("Realized Revenue")}</TableHead>
                    <TableHead className="text-right">{_t("Avg Deal Size")}</TableHead>
                    <TableHead className="text-right">{_t("MoM Growth")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {monthlyRevenueData.map((m, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium text-xs text-neutral-900 dark:text-neutral-100">
                        {m.fullMonth}
                      </TableCell>
                      <TableCell className="text-center text-xs text-neutral-600 dark:text-neutral-400">
                        {m.leadsCreated}
                      </TableCell>
                      <TableCell className="text-center text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                        {m.dealsWon}
                      </TableCell>
                      <TableCell className="text-right font-bold text-xs text-emerald-600 dark:text-emerald-400">
                        {currencySymbol}{m.revenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-right text-xs text-neutral-600 dark:text-neutral-400">
                        {currencySymbol}{Math.round(m.avgDeal).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right text-xs font-medium">
                        {Number(m.momGrowth) > 0 ? (
                          <span className="text-emerald-600 inline-flex items-center gap-0.5">
                            <ArrowUpRight className="h-3 w-3" /> +{m.momGrowth}%
                          </span>
                        ) : Number(m.momGrowth) < 0 ? (
                          <span className="text-rose-600 inline-flex items-center gap-0.5">
                            <ArrowDownRight className="h-3 w-3" /> {m.momGrowth}%
                          </span>
                        ) : (
                          <span className="text-neutral-400">0.0%</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

          </CardContent>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* SECTION 2: PIPELINE FUNNEL & STAGE DROP-OFF */}
      {/* ========================================================================= */}
      {(activeTab === 'ALL' || activeTab === 'FUNNEL') && (
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs overflow-hidden">
          <CardHeader className="p-4 sm:p-5 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-blue-600" />
                <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {_t("Lead Conversion Funnel & Pipeline Stages")}
                </CardTitle>
              </div>
              <CardDescription className="text-xs text-neutral-500 mt-0.5">
                {_t("Stage-by-stage progression tracking drop-off rates and pipeline capital concentration.")}
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExportSingleSection(
                'Pipeline Funnel',
                funnelStagesData.map(f => ({
                  Stage: f.stage,
                  'Deals Count': f.count,
                  [`Capital Value (${currencySymbol})`]: f.value,
                  'Share of Pipeline (%)': `${f.share}%`
                })),
                'Pipeline-Funnel-Report'
              )}
              className="h-8 px-2.5 gap-1.5 text-xs font-medium border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-blue-600" />
              <span>{_t("Export Section Excel")}</span>
            </Button>
          </CardHeader>

          <CardContent className="p-5 space-y-6">
            
            {/* Graphical Funnel Visualization */}
            <div className="space-y-3.5 max-w-3xl mx-auto py-2">
              {funnelStagesData.map((st, i) => {
                const totalDeals = summaryMetrics.totalLeads;
                const widthPct = totalDeals > 0 ? Math.max(12, (st.count / totalDeals) * 100) : 20;

                return (
                  <div key={st.code} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ background: st.color }} />
                        {st.stage}
                      </span>
                      <div className="flex items-center gap-3 font-medium">
                        <span className="text-neutral-500">{st.count} {_t("deals (")}{st.share}%)</span>
                        <span className="font-bold text-neutral-900 dark:text-neutral-100">
                          {currencySymbol}{st.value.toLocaleString(undefined, { minimumFractionDigits: 0 })}
                        </span>
                      </div>
                    </div>

                    <div className="w-full bg-neutral-100 dark:bg-neutral-800 h-6 rounded-md overflow-hidden p-0.5">
                      <div 
                        className="h-full rounded-sm flex items-center justify-end pr-2 text-[10px] font-bold text-white transition-all duration-300"
                        style={{ width: `${widthPct}%`, background: st.color }}
                      >
                        {st.share}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Detailed Funnel Table */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  {_t("Stage Realization Breakdown")}
                </span>
                <span className="text-[11px] text-neutral-400">{_t("Comprehensive funnel metrics")}</span>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{_t("Funnel Stage")}</TableHead>
                    <TableHead className="text-center">{_t("Deals Count")}</TableHead>
                    <TableHead className="text-center">{_t("Pipeline Share")}</TableHead>
                    <TableHead className="text-right">{_t("Stage Capital Value")}</TableHead>
                    <TableHead className="text-right">{_t("Avg Deal in Stage")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {funnelStagesData.map((f) => (
                    <TableRow key={f.code}>
                      <TableCell className="font-semibold text-xs text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: f.color }} />
                        {f.stage}
                      </TableCell>
                      <TableCell className="text-center text-xs font-medium text-neutral-700 dark:text-neutral-300">
                        {f.count}
                      </TableCell>
                      <TableCell className="text-center text-xs text-neutral-500">
                        {f.share}%
                      </TableCell>
                      <TableCell className="text-right font-bold text-xs text-neutral-900 dark:text-neutral-100">
                        {currencySymbol}{f.value.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-right text-xs text-neutral-500">
                        {currencySymbol}{f.count > 0 ? (f.value / f.count).toLocaleString(undefined, { maximumFractionDigits: 0 }) : 0}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

          </CardContent>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* SECTION 3: SALES AGENT & TEAM PERFORMANCE SCORECARD */}
      {/* ========================================================================= */}
      {(activeTab === 'ALL' || activeTab === 'AGENTS') && (
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs overflow-hidden">
          <CardHeader className="p-4 sm:p-5 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-violet-600" />
                <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {_t("Sales Representatives & Team Performance Scorecard")}
                </CardTitle>
              </div>
              <CardDescription className="text-xs text-neutral-500 mt-0.5">
                {_t("Conversion benchmarks, revenue realization, and individual activity output per representative.")}
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExportSingleSection(
                'Agent Performance',
                agentPerformanceData.map(a => ({
                  Agent: a.name,
                  'Total Assigned': a.totalAssigned,
                  'Won Deals': a.wonCount,
                  'Open Pipeline': a.openCount,
                  'Lost Deals': a.lostCount,
                  [`Won Revenue (${currencySymbol})`]: a.wonRevenue,
                  [`Open Pipeline Value (${currencySymbol})`]: a.openPipelineValue,
                  'Win Rate (%)': `${a.winRate}%`,
                  [`Avg Deal Size (${currencySymbol})`]: Math.round(a.avgDealValue),
                  'Activities Logged': a.activitiesCount
                })),
                'Agent-Performance-Scorecard'
              )}
              className="h-8 px-2.5 gap-1.5 text-xs font-medium border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-violet-600" />
              <span>{_t("Export Section Excel")}</span>
            </Button>
          </CardHeader>

          <CardContent className="p-5 space-y-6">
            
            {/* Graphical Representation: Horizontal Comparison Bars */}
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-neutral-500 pb-1 border-b border-neutral-100 dark:border-neutral-800">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300">{_t("Sales Representative")}</span>
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" /> {_t("Won Deals")}</span>
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-blue-500" /> {_t("Open Leads")}</span>
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-400" /> {_t("Lost Deals")}</span>
                </div>
              </div>

              {agentPerformanceData.map((agent) => {
                const total = Math.max(1, agent.totalAssigned);
                const wonPct = (agent.wonCount / total) * 100;
                const openPct = (agent.openCount / total) * 100;
                const lostPct = (agent.lostCount / total) * 100;

                return (
                  <div key={agent.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100">{agent.name}</span>
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                          {agent.totalAssigned} {_t("leads")}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {currencySymbol}{agent.wonRevenue.toLocaleString(undefined, { minimumFractionDigits: 0 })}
                        </span>
                        <span className="text-[11px] text-neutral-400 font-mono">
                          {agent.winRate}{_t("% win rate")}
                        </span>
                      </div>
                    </div>

                    <div className="flex h-3 w-full rounded-full overflow-hidden bg-neutral-100 dark:bg-neutral-800">
                      {agent.wonCount > 0 && (
                        <div style={{ width: `${wonPct}%` }} className="bg-emerald-500 transition-all duration-300" title={`Won: ${agent.wonCount}`} />
                      )}
                      {agent.openCount > 0 && (
                        <div style={{ width: `${openPct}%` }} className="bg-blue-500 transition-all duration-300" title={`Open: ${agent.openCount}`} />
                      )}
                      {agent.lostCount > 0 && (
                        <div style={{ width: `${lostPct}%` }} className="bg-rose-400 transition-all duration-300" title={`Lost: ${agent.lostCount}`} />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Detailed Table */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  {_t("Full Representative Performance Registry")}
                </span>
                <span className="text-[11px] text-neutral-400">{_t("Live agent metrics")}</span>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{_t("Agent")}</TableHead>
                    <TableHead className="text-center">{_t("Assigned")}</TableHead>
                    <TableHead className="text-center">{_t("Won")}</TableHead>
                    <TableHead className="text-center">{_t("Open")}</TableHead>
                    <TableHead className="text-center">{_t("Lost")}</TableHead>
                    <TableHead className="text-right">{_t("Won Revenue")}</TableHead>
                    <TableHead className="text-right">{_t("Win Rate")}</TableHead>
                    <TableHead className="text-right">{_t("Avg Deal")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {agentPerformanceData.map((a) => (
                    <TableRow key={a.name}>
                      <TableCell className="font-semibold text-xs text-neutral-900 dark:text-neutral-100">
                        {a.name}
                      </TableCell>
                      <TableCell className="text-center text-xs text-neutral-600 dark:text-neutral-400">
                        {a.totalAssigned}
                      </TableCell>
                      <TableCell className="text-center text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {a.wonCount}
                      </TableCell>
                      <TableCell className="text-center text-xs text-blue-600 dark:text-blue-400">
                        {a.openCount}
                      </TableCell>
                      <TableCell className="text-center text-xs text-rose-500">
                        {a.lostCount}
                      </TableCell>
                      <TableCell className="text-right font-bold text-xs text-emerald-600 dark:text-emerald-400">
                        {currencySymbol}{a.wonRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                        {a.winRate}%
                      </TableCell>
                      <TableCell className="text-right text-xs text-neutral-500">
                        {currencySymbol}{Math.round(a.avgDealValue).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

          </CardContent>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* SECTION 4: LEAD SOURCES & MARKETING ROI */}
      {/* ========================================================================= */}
      {(activeTab === 'ALL' || activeTab === 'SOURCES') && (
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs overflow-hidden">
          <CardHeader className="p-4 sm:p-5 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <PieChart className="h-4 w-4 text-amber-600" />
                <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {_t("Lead Acquisition Channels & Marketing ROI")}
                </CardTitle>
              </div>
              <CardDescription className="text-xs text-neutral-500 mt-0.5">
                {_t("Channel efficiency analysis measuring inbound volume against realized closed revenue.")}
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExportSingleSection(
                'Source Channels ROI',
                sourcePerformanceData.map(s => ({
                  Channel: s.source,
                  'Total Inbound': s.count,
                  'Deals Won': s.wonCount,
                  'Conversion Rate (%)': `${s.conversionRate}%`,
                  'Share of Pipeline (%)': `${s.shareOfLeads}%`,
                  [`Pipeline Value (${currencySymbol})`]: s.totalValue,
                  [`Realized Revenue (${currencySymbol})`]: s.wonRevenue
                })),
                'Lead-Source-ROI-Report'
              )}
              className="h-8 px-2.5 gap-1.5 text-xs font-medium border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-amber-600" />
              <span>{_t("Export Section Excel")}</span>
            </Button>
          </CardHeader>

          <CardContent className="p-5 space-y-6">
            
            {/* Graphical Representation: Source Cards & Contribution Meter */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {sourcePerformanceData.map((src) => {
                const color = getSourceColor(src.source);
                return (
                  <div 
                    key={src.source}
                    className="p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/40 dark:bg-neutral-900/30 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                        <span className={cn("h-2 w-2 rounded-full", color.bg)} />
                        {src.source}
                      </span>
                      <span className="text-[11px] font-semibold text-neutral-500">
                        {src.shareOfLeads}{_t("% share")}
                      </span>
                    </div>

                    <div>
                      <div className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                        {currencySymbol}{src.wonRevenue.toLocaleString(undefined, { minimumFractionDigits: 0 })}
                      </div>
                      <p className="text-[11px] text-neutral-400">{_t("Realized revenue")}</p>
                    </div>

                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-neutral-100 dark:border-neutral-800">
                      <span className="text-neutral-500">{src.count} {_t("total leads")}</span>
                      <span className="font-semibold text-emerald-600">{src.conversionRate}{_t("% win")}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Detailed Table */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  {_t("Channel Performance Audit Table")}
                </span>
                <span className="text-[11px] text-neutral-400">{_t("Marketing channels ranking")}</span>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{_t("Acquisition Channel")}</TableHead>
                    <TableHead className="text-center">{_t("Total Inbound")}</TableHead>
                    <TableHead className="text-center">{_t("Won Deals")}</TableHead>
                    <TableHead className="text-center">{_t("Conversion Rate")}</TableHead>
                    <TableHead className="text-right">{_t("Total Pipeline")}</TableHead>
                    <TableHead className="text-right">{_t("Realized Revenue")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sourcePerformanceData.map((s) => (
                    <TableRow key={s.source}>
                      <TableCell className="font-semibold text-xs text-neutral-900 dark:text-neutral-100">
                        {s.source}
                      </TableCell>
                      <TableCell className="text-center text-xs text-neutral-600 dark:text-neutral-400">
                        {s.count}
                      </TableCell>
                      <TableCell className="text-center text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                        {s.wonCount}
                      </TableCell>
                      <TableCell className="text-center text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {s.conversionRate}%
                      </TableCell>
                      <TableCell className="text-right text-xs text-neutral-500">
                        {currencySymbol}{s.totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-right font-bold text-xs text-emerald-600 dark:text-emerald-400">
                        {currencySymbol}{s.wonRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

          </CardContent>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* SECTION 5: PAYMENT REALIZATION & FULFILLMENT */}
      {/* ========================================================================= */}
      {(activeTab === 'ALL' || activeTab === 'COLLECTIONS') && (
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs overflow-hidden">
          <CardHeader className="p-4 sm:p-5 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-emerald-600" />
                <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {_t("Payment Realization & Fulfillment Audit")}
                </CardTitle>
              </div>
              <CardDescription className="text-xs text-neutral-500 mt-0.5">
                {_t("Financial realization audit comparing billed deal values, collected installments, and delivery status.")}
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExportSingleSection(
                'Collections & Fulfillment',
                fulfillmentData.map(f => ({
                  'Client / Deal': f.name,
                  Email: f.email,
                  Agent: f.agent,
                  Source: f.source,
                  [`Deal Value (${currencySymbol})`]: f.dealVal,
                  [`Collected (${currencySymbol})`]: f.collected,
                  [`Outstanding (${currencySymbol})`]: f.balance,
                  'Payment Status': f.paymentStatus,
                  'Fulfillment Status': f.salesStatus
                })),
                'Collections-Fulfillment-Report'
              )}
              className="h-8 px-2.5 gap-1.5 text-xs font-medium border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              <span>{_t("Export Section Excel")}</span>
            </Button>
          </CardHeader>

          <CardContent className="p-5 space-y-6">
            
            {/* Visual Realization Progress Meters */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Cash Collection Realization */}
              <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                    {_t("Cash Realization Progress")}
                  </span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {summaryMetrics.collectionRate}{_t("% Realized")}
                  </span>
                </div>
                <div className="w-full bg-neutral-200/80 dark:bg-neutral-800 h-2.5 rounded-full overflow-hidden">
                  <div 
                    className="bg-emerald-600 h-2.5 rounded-full transition-all duration-300"
                    style={{ width: `${summaryMetrics.collectionRate}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-neutral-500 pt-1">
                  <span>{_t("Collected:")} <strong className="text-emerald-600">{currencySymbol}{summaryMetrics.totalCollected.toLocaleString()}</strong></span>
                  <span>{_t("Pending:")} <strong className="text-amber-600">{currencySymbol}{summaryMetrics.totalOutstanding.toLocaleString()}</strong></span>
                </div>
              </div>

              {/* Delivery Fulfillment Breakdown */}
              <div className="p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                    {_t("Fulfillment Delivery Status")}
                  </span>
                  <span className="text-neutral-500">
                    {fulfillmentData.filter(f => f.salesStatus === 'Delivered').length} {_t("Delivered")}
                  </span>
                </div>
                <div className="flex h-2.5 rounded-full overflow-hidden bg-neutral-200/80 dark:bg-neutral-800">
                  {(() => {
                    const total = Math.max(1, fulfillmentData.length);
                    const del = (fulfillmentData.filter(f => f.salesStatus === 'Delivered').length / total) * 100;
                    const prog = (fulfillmentData.filter(f => f.salesStatus === 'In Progress').length / total) * 100;
                    const pend = (fulfillmentData.filter(f => f.salesStatus === 'Pending').length / total) * 100;

                    return (
                      <>
                        <div style={{ width: `${del}%` }} className="bg-emerald-500" title={_t("Delivered")} />
                        <div style={{ width: `${prog}%` }} className="bg-blue-500" title={_t("In Progress")} />
                        <div style={{ width: `${pend}%` }} className="bg-amber-400" title={_t("Pending")} />
                      </>
                    );
                  })()}
                </div>
                <div className="flex items-center justify-between text-[11px] text-neutral-500 pt-1">
                  <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> {_t("Delivered")}</span>
                  <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-500" /> {_t("In Progress")}</span>
                  <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-400" /> {_t("Pending")}</span>
                </div>
              </div>

            </div>

            {/* Detailed Table */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  {_t("Individual Deal Receivables Registry")}
                </span>
                <span className="text-[11px] text-neutral-400">{fulfillmentData.length} {_t("records")}</span>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{_t("Client / Deal")}</TableHead>
                    <TableHead>{_t("Assigned Agent")}</TableHead>
                    <TableHead className="text-right">{_t("Total Value")}</TableHead>
                    <TableHead className="text-right">{_t("Collected")}</TableHead>
                    <TableHead className="text-right">{_t("Outstanding")}</TableHead>
                    <TableHead className="text-center">{_t("Payment Status")}</TableHead>
                    <TableHead className="text-center">{_t("Fulfillment")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fulfillmentData.slice(0, 15).map((f) => (
                    <TableRow key={f.id}>
                      <TableCell>
                        <div className="font-semibold text-xs text-neutral-900 dark:text-neutral-100">
                          {f.name}
                        </div>
                        <div className="text-[11px] text-neutral-400 truncate max-w-[160px]">
                          {f.email}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-neutral-600 dark:text-neutral-400">
                        {f.agent}
                      </TableCell>
                      <TableCell className="text-right font-bold text-xs text-neutral-900 dark:text-neutral-100">
                        {currencySymbol}{f.dealVal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-xs text-emerald-600 dark:text-emerald-400">
                        {currencySymbol}{f.collected.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-xs">
                        <span className={f.balance > 0 ? "text-amber-600 dark:text-amber-400" : "text-neutral-400"}>
                          {currencySymbol}{f.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-semibold",
                          f.paymentStatus === 'Paid' 
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : f.paymentStatus === 'Partial'
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                              : "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                        )}>
                          {f.paymentStatus}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                          {f.salesStatus}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

          </CardContent>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* SECTION 6: ACTIVITY & INTERACTION AUDIT */}
      {/* ========================================================================= */}
      {(activeTab === 'ALL' || activeTab === 'ACTIVITIES') && (
        <Card className="border-neutral-200/80 dark:border-neutral-800 shadow-xs overflow-hidden">
          <CardHeader className="p-4 sm:p-5 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-sky-600" />
                <CardTitle className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {_t("Client Interaction & Activity Intensity Matrix")}
                </CardTitle>
              </div>
              <CardDescription className="text-xs text-neutral-500 mt-0.5">
                {_t("Hourly and weekday heat distribution of customer touchpoints (Calls, Meetings, Notes, Tasks).")}
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExportSingleSection(
                'Activity Logs',
                activities.map(a => ({
                  ID: a.id,
                  Lead: a.lead_name || 'N/A',
                  Type: a.type || 'Note',
                  Details: a.details || 'N/A',
                  'Logged By': a.logged_by_name || 'N/A',
                  'Timestamp': a.logged_at || 'N/A'
                })),
                'Activity-Audit-Report'
              )}
              className="h-8 px-2.5 gap-1.5 text-xs font-medium border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-sky-600" />
              <span>{_t("Export Section Excel")}</span>
            </Button>
          </CardHeader>

          <CardContent className="p-5 space-y-6">
            
            {/* Heatmap Grid */}
            <div className="overflow-x-auto pb-2">
              <div className="min-w-[480px] max-w-2xl mx-auto space-y-2">
                <div className="grid grid-cols-6 gap-2 text-center text-xs font-semibold text-neutral-500 pb-1">
                  <div />
                  {activityMatrix.days.map(d => (
                    <div key={d}>{d}</div>
                  ))}
                </div>

                {activityMatrix.matrix.map((row, rIdx) => (
                  <div key={rIdx} className="grid grid-cols-6 gap-2 items-center">
                    <span className="text-[11px] font-medium text-neutral-400 text-right pr-2">
                      {activityMatrix.timeSlots[rIdx]}
                    </span>
                    {row.map((count, cIdx) => {
                      const alpha = count > 0 ? Math.min(1, 0.2 + (count / activityMatrix.maxVal) * 0.8) : 0.05;
                      return (
                        <div
                          key={cIdx}
                          className="h-9 rounded-lg flex items-center justify-center font-bold text-xs transition-transform hover:scale-105 cursor-default"
                          style={{
                            background: count > 0 ? `rgba(14, 165, 233, ${alpha})` : 'rgba(0, 0, 0, 0.03)',
                            color: count > 0 && alpha > 0.5 ? '#ffffff' : count > 0 ? '#0284c7' : '#a3a3a3'
                          }}
                          title={`${activityMatrix.days[cIdx]} ${activityMatrix.timeSlots[rIdx]}: ${count} logged touchpoints`}
                        >
                          {count > 0 ? count : '—'}
                        </div>
                      );
                    })}
                  </div>
                ))}

                <div className="flex items-center justify-end gap-2 text-[11px] text-neutral-400 pt-2">
                  <span>{_t("Low Intensity")}</span>
                  <div className="flex gap-1">
                    <span className="h-3 w-3 rounded-xs bg-sky-200 dark:bg-sky-950" />
                    <span className="h-3 w-3 rounded-xs bg-sky-400" />
                    <span className="h-3 w-3 rounded-xs bg-sky-600" />
                  </div>
                  <span>{_t("High Intensity")}</span>
                </div>
              </div>
            </div>

            {/* Recent Activity Table */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  {_t("Recent Activity Audit Trail")}
                </span>
                <span className="text-[11px] text-neutral-400">{activities.length} {_t("total activities")}</span>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{_t("Type")}</TableHead>
                    <TableHead>{_t("Client / Lead")}</TableHead>
                    <TableHead>{_t("Details & Notes")}</TableHead>
                    <TableHead>{_t("Logged By")}</TableHead>
                    <TableHead className="text-right">{_t("Timestamp")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activities.slice(0, 8).map((act, idx) => (
                    <TableRow key={act.id || idx}>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px] py-0 px-2 font-medium">
                          {act.type || 'Note'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                        {act.lead_name || 'General Client'}
                      </TableCell>
                      <TableCell className="text-xs text-neutral-600 dark:text-neutral-400 max-w-sm truncate">
                        {act.details || 'No details provided'}
                      </TableCell>
                      <TableCell className="text-xs text-neutral-700 dark:text-neutral-300">
                        {act.logged_by_name || 'System'}
                      </TableCell>
                      <TableCell className="text-right text-[11px] font-mono text-neutral-400">
                        {act.logged_at ? new Date(act.logged_at).toLocaleString() : 'N/A'}
                      </TableCell>
                    </TableRow>
                  ))}
                  {activities.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-neutral-400 text-xs">
                        {_t("No activity records found for this period.")}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

          </CardContent>
        </Card>
      )}

    </div>
  );
};

export default Reports;
