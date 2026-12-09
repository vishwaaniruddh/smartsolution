import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { 
  Users, 
  TrendingUp, 
  DollarSign, 
  Award, 
  Calendar, 
  ArrowUpRight, 
  ArrowDownRight, 
  Activity, 
  Filter, 
  RotateCw, 
  BarChart3, 
  PieChart, 
  Layers, 
  Clock, 
  CheckCircle2, 
  ChevronRight, 
  ShieldCheck, 
  Zap, 
  Download, 
  Target, 
  Flame, 
  Sparkles, 
  PhoneCall, 
  Mail, 
  Building2, 
  Tag,
  Trophy,
  ArrowRight,
  UserCheck,
  AlertTriangle,
  FileSpreadsheet
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { useCRM } from '../context/CRMContext';
import { useAuth } from '../../../context/AuthContext';
import { cn } from '../../../utils/cn';
import { 
  Card, 
  Button, 
  Badge, 
  Table, 
  TableHeader, 
  TableBody, 
  TableRow, 
  TableHead, 
  TableCell 
} from '../../../components/ui';
import QuotaProgressWidget from '../components/QuotaProgressWidget';
import { useI18n } from '../../../i18n/I18nContext';

// Palette for sources
const SOURCE_PALETTE = {
  Website: { fill: '#3b82f6', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  Referral: { fill: '#10b981', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  LinkedIn: { fill: '#8b5cf6', bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  'Google Ads': { fill: '#f59e0b', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  'Cold Call': { fill: '#ec4899', bg: 'bg-pink-50', text: 'text-pink-700', border: 'border-pink-200' },
  'Web-to-Lead': { fill: '#06b6d4', bg: 'bg-cyan-50', text: 'text-cyan-700', border: 'border-cyan-200' },
  Inbound: { fill: '#6366f1', bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
  Other: { fill: '#64748b', bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200' }
};

const getSourceColor = (src) => SOURCE_PALETTE[src] || SOURCE_PALETTE.Other;

/* ══════════════════════════════════════════════════════════════════════════
   COMPONENT 1: ADVANCED INTERACTIVE REVENUE & PIPELINE TIMELINE CHART
══════════════════════════════════════════════════════════════════════════ */
const InteractiveRevenueChart = ({ monthlyData = [], currencySymbol = '₹' }) => {
  const { t: _t } = useI18n();
  const [metricMode, setMetricMode] = useState('revenue'); // 'revenue', 'pipeline', 'deals'
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const w = 680, h = 240, px = 55, py = 25;
  const chartW = w - px * 2, chartH = h - py * 2;

  // Determine active series based on metricMode
  const seriesValues = monthlyData.map(d => {
    if (metricMode === 'revenue') return d.revenueWon;
    if (metricMode === 'pipeline') return d.pipelineCreated;
    return d.dealsWonCount;
  });

  const secondaryValues = monthlyData.map(d => {
    if (metricMode === 'revenue') return d.pipelineCreated;
    if (metricMode === 'pipeline') return d.revenueWon;
    return d.dealsCreatedCount;
  });

  const maxVal = Math.max(...seriesValues, ...secondaryValues, metricMode === 'deals' ? 10 : 10000);

  const toX = (i) => px + (i / Math.max(1, monthlyData.length - 1)) * chartW;
  const toY = (v) => py + chartH - (v / (maxVal || 1)) * chartH;

  // Primary Path (Curved Area)
  const primaryPath = seriesValues.map((v, i) => `${i === 0 ? 'M' : 'L'}${toX(i)},${toY(v)}`).join(' ');
  const primaryArea = `${primaryPath} L${toX(seriesValues.length - 1)},${h - py} L${px},${h - py} Z`;

  // Secondary Path (Dashed Reference Line)
  const secondaryPath = secondaryValues.map((v, i) => `${i === 0 ? 'M' : 'L'}${toX(i)},${toY(v)}`).join(' ');

  const gridTicks = [0, maxVal * 0.25, maxVal * 0.5, maxVal * 0.75, maxVal];

  const formatAxisLabel = (v) => {
    if (metricMode === 'deals') return Math.round(v).toString();
    if (v === 0) return `${currencySymbol}0`;
    if (v >= 1000000) return `${currencySymbol}${(v / 1000000).toFixed(1)}M`;
    if (v >= 1000) return `${currencySymbol}${(v / 1000).toFixed(0)}K`;
    return `${currencySymbol}${v}`;
  };

  return (
    <div className="space-y-3">
      {/* Chart Header & Metric Selectors */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-neutral-100">
        <div>
          <h3 className="text-xs font-bold text-neutral-900 flex items-center gap-1.5 whitespace-nowrap">
            <span>{_t("Revenue & Pipeline Velocity")}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-blue-50 text-blue-700 border border-blue-200">
              {_t("Interactive Multi-Series")}
            </span>
          </h3>
          <p className="text-[11px] text-neutral-500">{_t("Historical performance trend & monthly deal momentum")}</p>
        </div>

        {/* Metric Switcher Pills */}
        <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-100 p-0.5 shadow-2xs self-start sm:self-auto flex-shrink-0">
          <button
            type="button"
            onClick={() => setMetricMode('revenue')}
            className={cn(
              "px-2 py-0.5 text-[11px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap",
              metricMode === 'revenue' 
                ? "bg-white text-blue-700 shadow-xs" 
                : "text-neutral-600 hover:text-neutral-900"
            )}
          >
            {_t("Closed Revenue ($)")}
          </button>
          <button
            type="button"
            onClick={() => setMetricMode('pipeline')}
            className={cn(
              "px-2 py-0.5 text-[11px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap",
              metricMode === 'pipeline' 
                ? "bg-white text-indigo-700 shadow-xs" 
                : "text-neutral-600 hover:text-neutral-900"
            )}
          >
            {_t("Pipeline Volume ($)")}
          </button>
          <button
            type="button"
            onClick={() => setMetricMode('deals')}
            className={cn(
              "px-2 py-0.5 text-[11px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap",
              metricMode === 'deals' 
                ? "bg-white text-emerald-700 shadow-xs" 
                : "text-neutral-600 hover:text-neutral-900"
            )}
          >
            {_t("Deals Count (#)")}
          </button>
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="relative w-full h-64 overflow-visible">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible select-none">
          <defs>
            <linearGradient id="primaryGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="indigoGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.30" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="emeraldGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.30" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid lines & Y-axis labels */}
          {gridTicks.map((v, i) => (
            <g key={`grid-${i}`}>
              <line
                x1={px}
                y1={toY(v)}
                x2={w - px}
                y2={toY(v)}
                stroke="#f1f5f9"
                strokeWidth="1"
              />
              <text
                x={px - 8}
                y={toY(v) + 3}
                textAnchor="end"
                className="text-[10px] fill-neutral-400 font-mono"
              >
                {formatAxisLabel(v)}
              </text>
            </g>
          ))}

          {/* X-axis month labels */}
          {monthlyData.map((d, i) => (
            <text
              key={`x-axis-${i}`}
              x={toX(i)}
              y={h - 6}
              textAnchor="middle"
              className={cn(
                "text-[11px] font-semibold transition-colors",
                hoveredIdx === i ? "fill-blue-600 font-bold" : "fill-neutral-400"
              )}
            >
              {d.monthLabel}
            </text>
          ))}

          {/* Area Fill */}
          <path
            d={primaryArea}
            fill={metricMode === 'revenue' ? _t("url(#primaryGradient)") : (metricMode === 'pipeline' ? "url(#indigoGradient)" : "url(#emeraldGradient)")}
            className="transition-all duration-300"
          />

          {/* Secondary Reference Line (dashed) */}
          <path
            d={secondaryPath}
            fill="none"
            stroke="#94a3b8"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            opacity="0.6"
          />

          {/* Primary Trend Line */}
          <path
            d={primaryPath}
            fill="none"
            stroke={metricMode === 'revenue' ? "#2563eb" : (metricMode === 'pipeline' ? "#4f46e5" : "#059669")}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Interactive Hover Vertical Crosshair */}
          {hoveredIdx !== null && (
            <line
              x1={toX(hoveredIdx)}
              y1={py}
              x2={toX(hoveredIdx)}
              y2={h - py}
              stroke="#3b82f6"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              pointerEvents="none"
            />
          )}

          {/* Data Points / Circles */}
          {seriesValues.map((v, i) => {
            const isHovered = hoveredIdx === i;
            return (
              <g key={`point-${i}`} pointerEvents="none">
                {isHovered && (
                  <circle
                    cx={toX(i)}
                    cy={toY(v)}
                    r="8"
                    fill="#3b82f6"
                    opacity="0.2"
                  />
                )}
                <circle
                  cx={toX(i)}
                  cy={toY(v)}
                  r={isHovered ? 5.5 : 3.5}
                  fill={isHovered ? "#2563eb" : "#ffffff"}
                  stroke={metricMode === 'revenue' ? "#2563eb" : (metricMode === 'pipeline' ? "#4f46e5" : "#059669")}
                  strokeWidth="2.5"
                  className="transition-all duration-150"
                />
              </g>
            );
          })}

          {/* Interactive invisible hover hitboxes */}
          {monthlyData.map((d, i) => {
            const barW = chartW / Math.max(1, monthlyData.length - 1);
            return (
              <rect
                key={`hitbox-${i}`}
                x={toX(i) - barW / 2}
                y={py}
                width={barW}
                height={chartH}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>

        {/* Floating Tooltip Card */}
        {hoveredIdx !== null && monthlyData[hoveredIdx] && (
          <div 
            className="absolute z-20 pointer-events-none bg-neutral-900 text-white rounded-xl shadow-xl p-3 text-xs space-y-1.5 transition-all duration-75 border border-neutral-700"
            style={{
              left: `${Math.min(Math.max(toX(hoveredIdx) - 80, 10), w - 190)}px`,
              top: `${Math.max(toY(seriesValues[hoveredIdx]) - 95, 5)}px`,
              width: '180px'
            }}
          >
            <div className="flex items-center justify-between border-b border-neutral-700/80 pb-1 font-bold text-neutral-300">
              <span>{monthlyData[hoveredIdx].fullMonth}</span>
              <span className="text-[10px] text-blue-400 font-mono">{_t("Month Stats")}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-400 text-[11px]">{_t("Closed Revenue:")}</span>
              <span className="font-bold text-emerald-400">
                {currencySymbol}{monthlyData[hoveredIdx].revenueWon.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-400 text-[11px]">{_t("Pipeline Created:")}</span>
              <span className="font-bold text-indigo-300">
                {currencySymbol}{monthlyData[hoveredIdx].pipelineCreated.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-400 text-[11px]">{_t("Deals Won / Total:")}</span>
              <span className="font-semibold text-neutral-200">
                {monthlyData[hoveredIdx].dealsWonCount} / {monthlyData[hoveredIdx].dealsCreatedCount}
              </span>
            </div>
            {monthlyData[hoveredIdx].dealsWonCount > 0 && (
              <div className="flex items-center justify-between border-t border-neutral-800 pt-1 text-[10px] text-neutral-400">
                <span>{_t("Avg Deal Size:")}</span>
                <span className="text-white font-mono">
                  {currencySymbol}{Math.round(monthlyData[hoveredIdx].revenueWon / monthlyData[hoveredIdx].dealsWonCount).toLocaleString()}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Chart Legend */}
      <div className="flex items-center justify-center gap-6 pt-1 text-xs text-neutral-600 border-t border-neutral-100">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
          <span className="font-semibold text-neutral-800">
            {metricMode === 'revenue' ? _t("Closed-Won Revenue") : (metricMode === 'pipeline' ? 'Pipeline Created' : 'Deals Won')}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-0.5 w-3 border-t-2 border-dashed border-neutral-400" />
          <span className="text-neutral-500">
            {metricMode === 'revenue' ? _t("Pipeline Volume (Reference)") : (metricMode === 'pipeline' ? 'Realized Revenue' : 'Total Opportunities')}
          </span>
        </div>
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════════════════
   COMPONENT 2: INTERACTIVE PIPELINE STAGE CONVERSION WATERFALL
══════════════════════════════════════════════════════════════════════════ */
const PipelineStageFunnelWaterfall = ({ leads = [], currencySymbol = '₹' }) => {
  const { t: _t } = useI18n();
  const [hoveredStage, setHoveredStage] = useState(null);

  const stageDefs = [
    { key: 'New', label: 'New Leads', color: 'bg-sky-500', barBg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-300' },
    { key: 'Contacted', label: 'Contacted', color: 'bg-amber-500', barBg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-300' },
    { key: 'Qualified', label: 'Qualified', color: 'bg-indigo-500', barBg: 'bg-indigo-100', text: 'text-indigo-700', border: 'border-indigo-300' },
    { key: 'Closed', label: 'Closed-Won', color: 'bg-emerald-500', barBg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-300' }
  ];

  const totalAll = leads.length || 1;

  const funnelData = useMemo(() => {
    return stageDefs.map((def, idx) => {
      let stageLeads = [];
      if (def.key === 'Closed') {
        stageLeads = leads.filter(l => l.status === 'Closed' || l.status === 'Won');
      } else {
        stageLeads = leads.filter(l => l.status === def.key);
      }
      const count = stageLeads.length;
      const value = stageLeads.reduce((sum, l) => sum + parseFloat(l.value || 0), 0);
      const shareOfTotal = Math.round((count / totalAll) * 100);

      return {
        ...def,
        count,
        value,
        shareOfTotal,
        stageIdx: idx
      };
    });
  }, [leads, totalAll]);

  const maxStageCount = Math.max(...funnelData.map(d => d.count), 1);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
        <div>
          <h3 className="text-xs font-bold text-neutral-900 flex items-center gap-1.5 whitespace-nowrap">
            <span>{_t("Pipeline Conversion Waterfall")}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {_t("Stage Velocity")}
            </span>
          </h3>
          <p className="text-[11px] text-neutral-500">{_t("Progression and drop-off rate across active deal stages")}</p>
        </div>
      </div>

      <div className="space-y-2.5 pt-1">
        {funnelData.map((stage, idx) => {
          const widthPercent = Math.max(12, Math.round((stage.count / maxStageCount) * 100));
          const isHovered = hoveredStage === stage.key;

          // Conversion retention from previous stage
          let stepRetention = null;
          if (idx > 0 && funnelData[idx - 1].count > 0) {
            stepRetention = Math.round((stage.count / funnelData[idx - 1].count) * 100);
          }

          return (
            <div 
              key={stage.key}
              onMouseEnter={() => setHoveredStage(stage.key)}
              onMouseLeave={() => setHoveredStage(null)}
              className={cn(
                "p-2.5 rounded-xl border transition-all cursor-pointer relative",
                isHovered ? "bg-neutral-50/90 border-neutral-300 shadow-xs" : "bg-white border-neutral-200/70"
              )}
            >
              <div className="flex items-center justify-between text-xs mb-1.5">
                <div className="flex items-center gap-2">
                  <span className={cn("w-2 h-2 rounded-full", stage.color)} />
                  <span className="font-semibold text-neutral-800">{stage.label}</span>
                  <span className="text-neutral-400 font-mono text-[11px]">({stage.count} {_t("deals)")}</span>
                </div>
                <div className="flex items-center gap-3">
                  {stepRetention !== null && (
                    <span className="text-[10px] font-medium text-neutral-400 flex items-center gap-1">
                      <span>{_t("Retention:")}</span>
                      <strong className={cn(stepRetention >= 50 ? "text-emerald-600" : "text-amber-600")}>
                        {stepRetention}%
                      </strong>
                    </span>
                  )}
                  <span className="font-bold text-neutral-900">
                    {currencySymbol}{stage.value.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </span>
                </div>
              </div>

              {/* Progress Bar Container */}
              <div className="w-full h-3 rounded-full bg-neutral-100 overflow-hidden relative">
                <div 
                  className={cn("h-full rounded-full transition-all duration-500", stage.color)}
                  style={{ width: `${widthPercent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] text-neutral-400 mt-1">
                <span>{stage.shareOfTotal}{_t("% of total opportunities")}</span>
                <span className="font-medium text-neutral-500">
                  {_t("Avg deal:")} {currencySymbol}{stage.count > 0 ? Math.round(stage.value / stage.count).toLocaleString() : 0}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════════════════
   COMPONENT 3: INTERACTIVE SOURCE DISTRIBUTION DONUT WITH CENTRAL DATA
══════════════════════════════════════════════════════════════════════════ */
const InteractiveSourceDonut = ({ leads = [], currencySymbol = '₹' }) => {
  const { t: _t } = useI18n();
  const [hoveredSource, setHoveredSource] = useState(null);

  // Group leads by source
  const sourceStats = useMemo(() => {
    const map = {};
    leads.forEach(l => {
      const src = l.source || 'Other';
      if (!map[src]) {
        map[src] = { count: 0, value: 0 };
      }
      map[src].count++;
      map[src].value += parseFloat(l.value || 0);
    });

    const totalLeads = leads.length || 1;
    return Object.keys(map).map(src => {
      const { count, value } = map[src];
      const pct = Math.round((count / totalLeads) * 100);
      const colorCfg = getSourceColor(src);
      return {
        label: src,
        count,
        value,
        percentage: pct,
        ...colorCfg
      };
    }).sort((a, b) => b.count - a.count);
  }, [leads]);

  // Donut SVG geometry
  const cx = 85, cy = 85, r = 62, strokeW = 20;
  const circumference = 2 * Math.PI * r;
  let accumulatedOffset = 0;

  // Active display metric for center of donut
  const activeItem = hoveredSource 
    ? sourceStats.find(s => s.label === hoveredSource) 
    : null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
        <div>
          <h3 className="text-xs font-bold text-neutral-900 flex items-center gap-1.5 whitespace-nowrap">
            <span>{_t("Lead Sources & Inbound Share")}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              {_t("Channel Attribution")}
            </span>
          </h3>
          <p className="text-[11px] text-neutral-500">{_t("Distribution of leads and dollar value by acquisition source")}</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6 pt-2">
        {/* SVG Donut */}
        <div className="relative w-44 h-44 flex-shrink-0">
          <svg viewBox="0 0 170 170" className="w-full h-full transform -rotate-90">
            {sourceStats.map((d) => {
              const dashLen = (d.percentage / 100) * circumference;
              const dashOff = circumference - dashLen;
              const strokeOffset = -((accumulatedOffset / 100) * circumference);
              accumulatedOffset += d.percentage;
              const isHovered = hoveredSource === d.label;

              return (
                <circle
                  key={d.label}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={d.fill}
                  strokeWidth={isHovered ? strokeW + 4 : strokeW}
                  strokeDasharray={`${dashLen} ${dashOff}`}
                  strokeDashoffset={strokeOffset}
                  className="transition-all duration-200 cursor-pointer"
                  onMouseEnter={() => setHoveredSource(d.label)}
                  onMouseLeave={() => setHoveredSource(null)}
                />
              );
            })}
          </svg>

          {/* Center Dynamic Label */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            {activeItem ? (
              <>
                <span className="text-xs font-bold text-neutral-900 truncate max-w-[90px]">{activeItem.label}</span>
                <span className="text-lg font-extrabold text-blue-600">{activeItem.percentage}%</span>
                <span className="text-[10px] font-mono text-neutral-400">{activeItem.count} {_t("deals")}</span>
              </>
            ) : (
              <>
                <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">{_t("Total")}</span>
                <span className="text-xl font-bold text-neutral-900">{leads.length}</span>
                <span className="text-[10px] text-neutral-500">{_t("Leads")}</span>
              </>
            )}
          </div>
        </div>

        {/* Legend Pills Grid */}
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
          {sourceStats.map((d) => {
            const isHovered = hoveredSource === d.label;
            return (
              <div
                key={d.label}
                onMouseEnter={() => setHoveredSource(d.label)}
                onMouseLeave={() => setHoveredSource(null)}
                className={cn(
                  "p-2 rounded-lg border text-xs flex items-center justify-between transition-all cursor-pointer",
                  isHovered ? "bg-neutral-50 border-neutral-400 shadow-2xs" : "bg-white border-neutral-200/80"
                )}
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: d.fill }} />
                  <span className="font-semibold text-neutral-800 truncate">{d.label}</span>
                </div>
                <div className="flex items-center gap-2 pl-2 flex-shrink-0">
                  <span className="text-neutral-500 text-[11px] font-mono">{d.percentage}%</span>
                  <span className="font-bold text-neutral-900 text-xs">
                    {currencySymbol}{d.value.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════════════════
   COMPONENT 4: SALES AGENTS SCORECARD MATRIX
══════════════════════════════════════════════════════════════════════════ */
const SalesRepsLeaderboardMatrix = ({ leads = [], currencySymbol = '₹' }) => {
  const { t: _t } = useI18n();
  const [sortBy, setSortBy] = useState('revenue'); // 'revenue', 'winRate', 'deals'

  const repStats = useMemo(() => {
    const map = {};
    leads.forEach(l => {
      const rep = l.agent || 'Unassigned';
      if (!map[rep]) {
        map[rep] = { name: rep, total: 0, won: 0, lost: 0, wonRevenue: 0, openPipeline: 0 };
      }
      map[rep].total++;
      const val = parseFloat(l.value || 0);
      if (l.status === 'Closed' || l.status === 'Won') {
        map[rep].won++;
        map[rep].wonRevenue += val;
      } else if (l.status === 'Lost') {
        map[rep].lost++;
      } else {
        map[rep].openPipeline += val;
      }
    });

    const list = Object.values(map).map(r => {
      const decided = r.won + r.lost;
      const winRate = decided > 0 ? ((r.won / decided) * 100).toFixed(1) : '0.0';
      return {
        ...r,
        winRate: parseFloat(winRate)
      };
    });

    if (sortBy === 'revenue') list.sort((a, b) => b.wonRevenue - a.wonRevenue);
    else if (sortBy === 'winRate') list.sort((a, b) => b.winRate - a.winRate);
    else list.sort((a, b) => b.total - a.total);

    return list;
  }, [leads, sortBy]);

  const maxRevenue = Math.max(...repStats.map(r => r.wonRevenue), 1);

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-neutral-100">
        <div>
          <h3 className="text-xs font-bold text-neutral-900 flex items-center gap-1.5 whitespace-nowrap">
            <span>{_t("Sales Representatives Velocity Scorecard")}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-50 text-amber-800 border border-amber-200">
              {_t("Team Attribution")}
            </span>
          </h3>
          <p className="text-[11px] text-neutral-500">{_t("Won revenue, conversion rates, and pipeline distribution by representative")}</p>
        </div>

        {/* Sort Controls */}
        <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-100 p-0.5 shadow-2xs self-start sm:self-auto flex-shrink-0">
          <button
            type="button"
            onClick={() => setSortBy('revenue')}
            className={cn(
              "px-2 py-0.5 text-[11px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap",
              sortBy === 'revenue' ? "bg-white text-neutral-900 shadow-xs" : "text-neutral-600 hover:text-neutral-900"
            )}
          >
            {_t("Sort Revenue")}
          </button>
          <button
            type="button"
            onClick={() => setSortBy('winRate')}
            className={cn(
              "px-2 py-0.5 text-[11px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap",
              sortBy === 'winRate' ? "bg-white text-neutral-900 shadow-xs" : "text-neutral-600 hover:text-neutral-900"
            )}
          >
            {_t("Sort Win Rate")}
          </button>
          <button
            type="button"
            onClick={() => setSortBy('deals')}
            className={cn(
              "px-2 py-0.5 text-[11px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap",
              sortBy === 'deals' ? "bg-white text-neutral-900 shadow-xs" : "text-neutral-600 hover:text-neutral-900"
            )}
          >
            {_t("Sort Deals")}
          </button>
        </div>
      </div>

      {/* Reps Matrix Table */}
      <div className="overflow-x-auto rounded-lg border border-neutral-200/80">
        <Table className="whitespace-nowrap">
          <TableHeader className="bg-neutral-50/70">
            <TableRow>
              <TableHead className="w-10 text-center">#</TableHead>
              <TableHead>{_t("Sales Associate")}</TableHead>
              <TableHead>{_t("Closed Revenue")}</TableHead>
              <TableHead>{_t("Won Deals")}</TableHead>
              <TableHead>{_t("Win Rate")}</TableHead>
              <TableHead>{_t("Open Pipeline")}</TableHead>
              <TableHead className="w-40 text-right pr-4">{_t("Performance Bar")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {repStats.map((rep, idx) => {
              const relPercent = Math.max(5, Math.round((rep.wonRevenue / maxRevenue) * 100));
              const initials = rep.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'SA';

              return (
                <TableRow key={rep.name} className="hover:bg-neutral-50/70 transition-colors">
                  <TableCell className="text-center font-mono text-xs text-neutral-400 font-bold">
                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <div className="h-7 w-7 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold flex items-center justify-center flex-shrink-0">
                        {initials}
                      </div>
                      <span className="font-semibold text-neutral-900 text-xs">{rep.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-bold text-neutral-900 text-xs">
                    {currencySymbol}{rep.wonRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </TableCell>
                  <TableCell className="text-xs">
                    <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      {rep.won} / {rep.total} {_t("deals")}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs">
                    <span className={cn(
                      "font-bold font-mono px-2 py-0.5 rounded-full text-[11px] border",
                      rep.winRate >= 50 
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    )}>
                      {rep.winRate}%
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-neutral-600 font-medium">
                    {currencySymbol}{rep.openPipeline.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </TableCell>
                  <TableCell className="text-right pr-4">
                    <div className="w-full bg-neutral-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-blue-600 h-full rounded-full transition-all duration-300"
                        style={{ width: `${relPercent}%` }}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════════════════
   MAIN COMPONENT: CRM EXECUTIVE DASHBOARD
══════════════════════════════════════════════════════════════════════════ */
const Dashboard = () => {
  const { t: _t } = useI18n();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currencySymbol, toast } = useCRM();

  const [leads, setLeads] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timeRange, setTimeRange] = useState('ALL'); // '30D', '90D', '6M', 'YTD', 'ALL'
  const [showQuotaPacing, setShowQuotaPacing] = useState(false);

  // Fetch Dashboard Core Data
  const fetchDashboardData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const leadsRes = await crmFetch(`${apiBaseUrl}/leads`);
      const leadsData = await leadsRes.json();

      const actRes = await crmFetch(`${apiBaseUrl}/activities`);
      const actData = await actRes.json();

      if (leadsData && leadsData.success && Array.isArray(leadsData.data)) {
        setLeads(leadsData.data);
      }
      if (actData && actData.success && Array.isArray(actData.data)) {
        setActivities(actData.data);
      }
    } catch (err) {
      console.warn('API error in Dashboard:', err);
      toast.error(_t("Failed to load real-time analytics"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Filter Leads based on Time Range
  const filteredLeads = useMemo(() => {
    if (timeRange === 'ALL') return leads;
    const now = new Date();
    let cutoff = new Date();
    if (timeRange === '30D') cutoff.setDate(now.getDate() - 30);
    else if (timeRange === '90D') cutoff.setDate(now.getDate() - 90);
    else if (timeRange === '6M') cutoff.setMonth(now.getMonth() - 6);
    else if (timeRange === 'YTD') cutoff = new Date(now.getFullYear(), 0, 1);

    return leads.filter(l => {
      if (!l.created_at) return true;
      const d = new Date(l.created_at.replace(' ', 'T'));
      return d >= cutoff;
    });
  }, [leads, timeRange]);

  // Executive Metrics Calculations
  const totalLeads = filteredLeads.length;
  const closedWon = filteredLeads.filter(l => l.status === 'Closed' || l.status === 'Won');
  const closedLost = filteredLeads.filter(l => l.status === 'Lost');
  const openLeads = filteredLeads.filter(l => l.status === 'New' || l.status === 'Contacted' || l.status === 'Qualified');

  const wonRevenue = closedWon.reduce((sum, l) => sum + parseFloat(l.value || 0), 0);
  const totalPipelineValue = filteredLeads.reduce((sum, l) => sum + parseFloat(l.value || 0), 0);
  const openPipelineValue = openLeads.reduce((sum, l) => sum + parseFloat(l.value || 0), 0);

  const decidedCount = closedWon.length + closedLost.length;
  const winRate = decidedCount > 0 ? ((closedWon.length / decidedCount) * 100).toFixed(1) : '0.0';
  const avgDealSize = closedWon.length > 0 ? Math.round(wonRevenue / closedWon.length) : 0;

  // Weighted Forecast
  const weightedForecast = useMemo(() => {
    const probMap = { New: 0.1, Contacted: 0.3, Qualified: 0.6, Closed: 1.0, Won: 1.0, Lost: 0.0 };
    return filteredLeads.reduce((sum, l) => {
      const prob = probMap[l.status] ?? 0;
      return sum + ((parseFloat(l.value) || 0) * prob);
    }, 0);
  }, [filteredLeads]);

  // Compute Past 6 Months Revenue Timeline Data
  const monthlyRevenueData = useMemo(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const fullNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const result = [];
    const d = new Date();

    for (let i = 5; i >= 0; i--) {
      const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
      const startOfMonth = new Date(m.getFullYear(), m.getMonth(), 1, 0, 0, 0);
      const endOfMonth = new Date(m.getFullYear(), m.getMonth() + 1, 0, 23, 59, 59);

      const wonInMonth = closedWon.filter(l => {
        if (!l.created_at) return false;
        const c = new Date(l.created_at.replace(' ', 'T'));
        return c >= startOfMonth && c <= endOfMonth;
      });

      const createdInMonth = leads.filter(l => {
        if (!l.created_at) return false;
        const c = new Date(l.created_at.replace(' ', 'T'));
        return c >= startOfMonth && c <= endOfMonth;
      });

      const revWon = wonInMonth.reduce((sum, l) => sum + parseFloat(l.value || 0), 0);
      const pipeCreated = createdInMonth.reduce((sum, l) => sum + parseFloat(l.value || 0), 0);

      result.push({
        monthLabel: monthNames[m.getMonth()],
        fullMonth: `${fullNames[m.getMonth()]} ${m.getFullYear()}`,
        revenueWon: revWon,
        pipelineCreated: pipeCreated,
        dealsWonCount: wonInMonth.length,
        dealsCreatedCount: createdInMonth.length
      });
    }

    return result;
  }, [closedWon, leads]);

  // Export Analytics Spreadsheet
  const handleExportAnalyticsExcel = () => {
    try {
      const wb = XLSX.utils.book_new();

      // Sheet 1: Executive KPI Summary
      const summaryRows = [
        { Metric: 'Total Opportunities', Value: totalLeads },
        { Metric: 'Closed-Won Deals', Value: closedWon.length },
        { Metric: 'Closed-Lost Deals', Value: closedLost.length },
        { Metric: 'Active Open Deals', Value: openLeads.length },
        { Metric: 'Realized Closed Revenue', Value: `${currencySymbol}${wonRevenue.toFixed(2)}` },
        { Metric: 'Sales Pipeline Value', Value: `${currencySymbol}${totalPipelineValue.toFixed(2)}` },
        { Metric: 'Weighted Forecast', Value: `${currencySymbol}${weightedForecast.toFixed(2)}` },
        { Metric: 'Win Rate / Conversion Ratio', Value: `${winRate}%` },
        { Metric: 'Average Deal Size (ACV)', Value: `${currencySymbol}${avgDealSize}` }
      ];
      const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
      XLSX.utils.book_append_sheet(wb, wsSummary, 'Executive KPIs');

      // Sheet 2: Monthly Timeline
      const timelineRows = monthlyRevenueData.map(r => ({
        Month: r.fullMonth,
        'Revenue Won': r.revenueWon,
        'Pipeline Created': r.pipelineCreated,
        'Deals Won': r.dealsWonCount,
        'Deals Created': r.dealsCreatedCount
      }));
      const wsTimeline = XLSX.utils.json_to_sheet(timelineRows);
      XLSX.utils.book_append_sheet(wb, wsTimeline, 'Monthly Revenue Timeline');

      XLSX.writeFile(wb, `CRM_Executive_Analytics_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success(_t("Executive Analytics Spreadsheet exported successfully!"));
    } catch (err) {
      console.error('Export failed:', err);
      toast.error(_t("Failed to export Excel report"));
    }
  };

  return (
    <div className="space-y-4">
      {/* ─── Top Control & Period Header ─── */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5 bg-white p-3.5 sm:p-4 rounded-xl border border-neutral-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-neutral-900 whitespace-nowrap">
              {_t("Executive CRM Analytics Dashboard")}
            </h1>
            <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
              {_t("Live Intelligence")}
            </span>
          </div>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            {_t("Real-time pipeline velocity, conversion ratios, stage waterfall, and agent performance")}
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-1.5 flex-shrink-0">
          {/* Time Range Selector Pills */}
          <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-100 p-0.5 shadow-2xs">
            {['30D', '90D', '6M', 'YTD', 'ALL'].map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => setTimeRange(period)}
                className={cn(
                  "px-2 py-0.5 text-[11px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap",
                  timeRange === period
                    ? "bg-white text-blue-700 shadow-xs font-bold"
                    : "text-neutral-600 hover:text-neutral-900"
                )}
              >
                {period === '30D' ? _t("30 Days") : period === '90D' ? '90 Days' : period === '6M' ? '6 Months' : period === 'YTD' ? 'YTD' : 'All Time'}
              </button>
            ))}
          </div>

          {/* Toggle Quota Pacing */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowQuotaPacing(prev => !prev)}
            className={cn(
              "h-7 text-[11px] px-2.5 gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap",
              showQuotaPacing ? "bg-indigo-600 text-white hover:bg-indigo-700 border-indigo-600" : "bg-white text-neutral-700 border-neutral-200"
            )}
            title={_t("Toggle Quota Pacing & Target Attainment breakdown")}
          >
            <Target className="h-3 w-3" />
            <span>{_t("Quota Pacing")}</span>
          </Button>

          {/* Export Report */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportAnalyticsExcel}
            className="h-7 text-[11px] px-2.5 gap-1.5 bg-white text-neutral-700 hover:text-neutral-900 border-neutral-200 cursor-pointer shadow-2xs whitespace-nowrap"
            title={_t("Export complete analytics report to Excel")}
          >
            <Download className="h-3 w-3 text-neutral-500" />
            <span>{_t("Export Excel")}</span>
          </Button>

          {/* Live Refresh Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => fetchDashboardData(true)}
            className="h-7 w-7 text-neutral-500 hover:text-neutral-900 cursor-pointer"
            title={_t("Refresh Live Analytics Data")}
          >
            <RotateCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin text-blue-600")} />
          </Button>
        </div>
      </div>

      {/* ─── 6 Key Executive Velocity KPI Cards ─── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Card 1: Total Pipeline */}
        <Card className="p-3.5 bg-white border border-neutral-200/80 rounded-xl shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between text-xs text-neutral-500 mb-1">
            <span className="font-semibold text-neutral-600 text-[11px]">{_t("Total Pipeline")}</span>
            <DollarSign className="h-4 w-4 text-blue-500" />
          </div>
          <div className="text-lg font-bold text-neutral-900">
            {currencySymbol}{totalPipelineValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </div>
          <div className="text-[10px] text-neutral-400 mt-1 flex items-center justify-between">
            <span>{totalLeads} {_t("total deals")}</span>
            <span className="text-blue-600 font-semibold">{openLeads.length} {_t("active")}</span>
          </div>
        </Card>

        {/* Card 2: Revenue Closed-Won */}
        <Card className="p-3.5 bg-white border border-neutral-200/80 rounded-xl shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between text-xs text-neutral-500 mb-1">
            <span className="font-semibold text-neutral-600 text-[11px]">{_t("Closed-Won")}</span>
            <Award className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="text-lg font-bold text-emerald-600">
            {currencySymbol}{wonRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </div>
          <div className="text-[10px] text-emerald-700 font-medium mt-1">
            {closedWon.length} {_t("deals won")}
          </div>
        </Card>

        {/* Card 3: Win Rate Ratio */}
        <Card className="p-3.5 bg-white border border-neutral-200/80 rounded-xl shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between text-xs text-neutral-500 mb-1">
            <span className="font-semibold text-neutral-600 text-[11px]">{_t("Win Conversion")}</span>
            <TrendingUp className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="text-lg font-bold text-indigo-600">
            {winRate}%
          </div>
          <div className="text-[10px] text-neutral-400 mt-1">
            {decidedCount} {_t("closed decisions")}
          </div>
        </Card>

        {/* Card 4: Weighted Forecast */}
        <Card className="p-3.5 bg-white border border-neutral-200/80 rounded-xl shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between text-xs text-neutral-500 mb-1">
            <span className="font-semibold text-neutral-600 text-[11px]">{_t("Weighted Forecast")}</span>
            <Target className="h-4 w-4 text-amber-500" />
          </div>
          <div className="text-lg font-bold text-amber-700">
            {currencySymbol}{weightedForecast.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </div>
          <div className="text-[10px] text-amber-600/80 mt-1">
            {_t("Risk-adjusted cash")}
          </div>
        </Card>

        {/* Card 5: Average Deal Size */}
        <Card className="p-3.5 bg-white border border-neutral-200/80 rounded-xl shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between text-xs text-neutral-500 mb-1">
            <span className="font-semibold text-neutral-600 text-[11px]">{_t("Avg Deal (ACV)")}</span>
            <Sparkles className="h-4 w-4 text-purple-500" />
          </div>
          <div className="text-lg font-bold text-neutral-900">
            {currencySymbol}{avgDealSize.toLocaleString()}
          </div>
          <div className="text-[10px] text-neutral-400 mt-1">
            {_t("Per won contract")}
          </div>
        </Card>

        {/* Card 6: Open Pipeline */}
        <Card className="p-3.5 bg-white border border-neutral-200/80 rounded-xl shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between text-xs text-neutral-500 mb-1">
            <span className="font-semibold text-neutral-600 text-[11px]">{_t("In-Flight Cash")}</span>
            <Layers className="h-4 w-4 text-cyan-500" />
          </div>
          <div className="text-lg font-bold text-neutral-900">
            {currencySymbol}{openPipelineValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </div>
          <div className="text-[10px] text-neutral-400 mt-1">
            {_t("Active pipeline")}
          </div>
        </Card>
      </div>

      {/* ─── Quota Pacing Widget (Collapsible) ─── */}
      {showQuotaPacing && (
        <div className="animate-in fade-in slide-in-from-top-2 duration-150">
          <QuotaProgressWidget 
            userRole={user?.role} 
            currencySymbol={currencySymbol} 
          />
        </div>
      )}

      {/* ─── Two-Column Interactive Graphs Row ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column (8 cols): Interactive Revenue & Pipeline Velocity Chart */}
        <div className="lg:col-span-8">
          <Card className="p-4 sm:p-5 bg-white border border-neutral-200/80 rounded-2xl shadow-xs">
            <InteractiveRevenueChart 
              monthlyData={monthlyRevenueData} 
              currencySymbol={currencySymbol} 
            />
          </Card>
        </div>

        {/* Right Column (4 cols): Pipeline Conversion Waterfall */}
        <div className="lg:col-span-4">
          <Card className="p-4 sm:p-5 bg-white border border-neutral-200/80 rounded-2xl shadow-xs h-full flex flex-col justify-between">
            <PipelineStageFunnelWaterfall 
              leads={filteredLeads} 
              currencySymbol={currencySymbol} 
            />
          </Card>
        </div>
      </div>

      {/* ─── Source Distribution & Channel Breakdown Row ─── */}
      <Card className="p-4 sm:p-5 bg-white border border-neutral-200/80 rounded-2xl shadow-xs">
        <InteractiveSourceDonut 
          leads={filteredLeads} 
          currencySymbol={currencySymbol} 
        />
      </Card>

      {/* ─── Sales Representatives Velocity & Performance Matrix ─── */}
      <Card className="p-4 sm:p-5 bg-white border border-neutral-200/80 rounded-2xl shadow-xs">
        <SalesRepsLeaderboardMatrix 
          leads={filteredLeads} 
          currencySymbol={currencySymbol} 
        />
      </Card>

      {/* ─── Bottom Row: Recent Won Deals Spotlight + Live Interaction Stream ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent High-Value Won Deals (6 cols) */}
        <div className="lg:col-span-6">
          <Card className="p-3.5 sm:p-4 bg-white border border-neutral-200/80 rounded-xl shadow-xs">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100 mb-2.5">
              <div>
                <h3 className="text-xs font-bold text-neutral-900 flex items-center gap-1.5 whitespace-nowrap">
                  <span>{_t("Recent Closed-Won Contracts")}</span>
                  <Trophy className="h-3.5 w-3.5 text-amber-500" />
                </h3>
                <p className="text-[11px] text-neutral-500">{_t("Latest realized revenue and closing performers")}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/feature/leads/sales')}
                className="h-6 text-[11px] text-blue-600 hover:text-blue-800 cursor-pointer"
              >
                {_t("View Closed Deals →")}
              </Button>
            </div>

            <div className="space-y-2">
              {closedWon.length > 0 ? (
                closedWon.slice(0, 5).map((deal, idx) => (
                  <div 
                    key={deal.id || idx}
                    className="p-3 rounded-xl border border-neutral-200/70 hover:border-neutral-300 bg-neutral-50/50 hover:bg-neutral-50 transition-all flex items-center justify-between"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-neutral-900 text-xs">{deal.name}</span>
                        <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          {_t("Won")}
                        </span>
                      </div>
                      <div className="text-[11px] text-neutral-500 flex items-center gap-2">
                        <span>{_t("Agent:")} <strong>{deal.agent || 'Unassigned'}</strong></span>
                        <span>·</span>
                        <span>{_t("Source:")} {deal.source || 'Website'}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-emerald-600">
                        {currencySymbol}{parseFloat(deal.value || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </div>
                      <div className="text-[10px] text-neutral-400">
                        {deal.created_at ? new Date(deal.created_at.replace(' ', 'T')).toLocaleDateString() : 'Recent'}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-xs text-neutral-400 italic">
                  {_t("No closed-won deals recorded yet.")}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Live Interaction Activity Stream (6 cols) */}
        <div className="lg:col-span-6">
          <Card className="p-3.5 sm:p-4 bg-white border border-neutral-200/80 rounded-xl shadow-xs">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100 mb-2.5">
              <div>
                <h3 className="text-xs font-bold text-neutral-900 flex items-center gap-1.5 whitespace-nowrap">
                  <span>{_t("Live Interactions & Touchpoints")}</span>
                  <Activity className="h-3.5 w-3.5 text-blue-500" />
                </h3>
                <p className="text-[11px] text-neutral-500">{_t("Real-time engagement activity log across representatives")}</p>
              </div>
            </div>

            <div className="space-y-2">
              {activities.length > 0 ? (
                activities.slice(0, 5).map((act, idx) => (
                  <div 
                    key={idx}
                    className="p-3 rounded-xl border border-neutral-200/70 hover:border-neutral-300 bg-white transition-all flex items-start gap-3"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                      {act.activity_type === 'Call' ? <PhoneCall className="h-3.5 w-3.5" /> : act.activity_type === 'Email' ? <Mail className="h-3.5 w-3.5" /> : <Activity className="h-3.5 w-3.5" />}
                    </div>
                    <div className="flex-1 space-y-0.5 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-xs text-neutral-900 truncate">
                          {act.agent_name || 'System Operator'}
                        </span>
                        <span className="text-[10px] text-neutral-400 flex-shrink-0">
                          {act.logged_at ? new Date(act.logged_at.replace(' ', 'T')).toLocaleDateString() : 'Recent'}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-600 line-clamp-1">
                        <span className="font-semibold text-blue-600 mr-1.5">[{act.activity_type || 'Note'}]</span>
                        {act.details || 'Customer interaction recorded'}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-xs text-neutral-400 italic">
                  {_t("No recent activities recorded. Log interactions in deals to see them here!")}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
