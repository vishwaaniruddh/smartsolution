import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import Svg, { Polygon, Line, Circle, Text as SvgText } from 'react-native-svg';
import {
  Scale,
  TrendingUp,
  Layers,
  ShieldAlert,
  Map,
  Check,
  X,
  Info,
  Minus,
  Plus,
} from 'lucide-react-native';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KpiCard } from '../../../src/components/ui/Primitives';
import { useI18n } from '../../../src/i18n/I18nContext';

type PlatformKey = 'sar' | 'hubspot' | 'zoho' | 'odoo';
type MainTab = 'matrix' | 'deepdive' | 'analytics' | 'roadmap';
type MatrixFilter = 'All' | 'Core CRM' | 'Advanced' | 'Security';
type DeepDiveTab = 'payments' | 'webforms' | 'workspace' | 'pricing' | 'security';
type RatingStatus = 'excellent' | 'good' | 'fair' | 'poor';

interface CompetitorCell {
  status: RatingStatus;
  text: string;
}

interface ComparisonFeature {
  id: string;
  category: 'Core CRM' | 'Advanced' | 'Security';
  name: string;
  desc: string;
  sar: CompetitorCell;
  hubspot: CompetitorCell;
  zoho: CompetitorCell;
  odoo: CompetitorCell;
}

const PLATFORM_SCORES: Record<
  PlatformKey,
  {
    name: string;
    color: string;
    lead_mgmt: number;
    value: number;
    ease: number;
    payments: number;
    pipeline: number;
    autonomy: number;
  }
> = {
  sar: { name: 'SAR Workforce', color: '#06b6d4', lead_mgmt: 82, value: 96, ease: 92, payments: 98, pipeline: 90, autonomy: 95 },
  hubspot: { name: 'HubSpot', color: '#ff7a59', lead_mgmt: 98, value: 40, ease: 95, payments: 45, pipeline: 95, autonomy: 85 },
  zoho: { name: 'Zoho CRM', color: '#22c55e', lead_mgmt: 92, value: 78, ease: 70, payments: 50, pipeline: 88, autonomy: 80 },
  odoo: { name: 'Odoo CRM', color: '#a855f7', lead_mgmt: 88, value: 82, ease: 62, payments: 65, pipeline: 85, autonomy: 75 },
};

const COMPARISON_FEATURES: ComparisonFeature[] = [
  {
    id: 'lead-tracking',
    category: 'Core CRM',
    name: 'Lead Tracking & Progression',
    desc: 'Track leads from creation to conversion with customizable pipeline stages and audit logs.',
    sar: { status: 'excellent', text: 'Full Kanban, custom pipelines, logs' },
    hubspot: { status: 'excellent', text: 'Highly visual drag-&-drop' },
    zoho: { status: 'good', text: 'Detailed tracking UI' },
    odoo: { status: 'good', text: 'Basic Kanban, modular setup' },
  },
  {
    id: 'agent-workspace',
    category: 'Core CRM',
    name: 'Agent-Scoped Workspaces',
    desc: 'Role-based access limiting Sales Associates to their own leads, tasks, and pipelines.',
    sar: { status: 'excellent', text: 'Built-in role shielding' },
    hubspot: { status: 'good', text: 'Paid team plans' },
    zoho: { status: 'good', text: 'Configurable via profiles' },
    odoo: { status: 'fair', text: 'Group permissions config' },
  },
  {
    id: 'lead-sources',
    category: 'Core CRM',
    name: 'Lead Source ROI Management',
    desc: 'Track and analyze lead conversion rates and revenue generated per marketing source.',
    sar: { status: 'excellent', text: 'Dynamic sources, direct ROI' },
    hubspot: { status: 'excellent', text: 'Multi-touch attribution' },
    zoho: { status: 'good', text: 'Standard source analytics' },
    odoo: { status: 'fair', text: 'Basic UTM tracking' },
  },
  {
    id: 'b2b-hierarchy',
    category: 'Core CRM',
    name: 'B2B Account & Contact Hierarchy',
    desc: 'Map multiple contacts to a single parent company account with visual structural trees.',
    sar: { status: 'fair', text: 'Schema lookup; manual pairing' },
    hubspot: { status: 'excellent', text: 'Visual account-contact link' },
    zoho: { status: 'excellent', text: 'Accounts & Contacts modules' },
    odoo: { status: 'excellent', text: 'Parent/child contacts' },
  },
  {
    id: 'lead-forms',
    category: 'Core CRM',
    name: 'Embeddable Web Lead Forms',
    desc: 'Visual form builder creating HTML forms to embed on websites and capture leads automatically.',
    sar: { status: 'poor', text: 'No code-free builder' },
    hubspot: { status: 'excellent', text: 'Drag-and-drop creator' },
    zoho: { status: 'excellent', text: 'Web-to-Lead wizard' },
    odoo: { status: 'good', text: 'Website form sync' },
  },
  {
    id: 'round-robin',
    category: 'Core CRM',
    name: 'Auto-Routing & Round-Robin',
    desc: 'Automatic lead assignment to active agents using round-robin, territories, or capacity.',
    sar: { status: 'fair', text: 'Delegation rules' },
    hubspot: { status: 'excellent', text: 'Routing workflows' },
    zoho: { status: 'excellent', text: 'Assignment criteria' },
    odoo: { status: 'good', text: 'Round-robin CRM rules' },
  },
  {
    id: 'email-sync',
    category: 'Core CRM',
    name: 'Two-Way Email Box Sync',
    desc: 'Sync agent Gmail/Outlook via IMAP/OAuth to automatically log email history on lead timelines.',
    sar: { status: 'poor', text: 'No native IMAP/OAuth sync' },
    hubspot: { status: 'excellent', text: 'Gmail/Outlook sync' },
    zoho: { status: 'excellent', text: 'Zoho Mail / IMAP sync' },
    odoo: { status: 'good', text: 'Mail alias tracking' },
  },
  {
    id: 'partial-payments',
    category: 'Advanced',
    name: 'Partial Payment & Milestones',
    desc: 'Record multiple partial payments and track paid vs outstanding amounts per lead.',
    sar: { status: 'excellent', text: 'Native milestone ledger' },
    hubspot: { status: 'poor', text: 'Custom integrations required' },
    zoho: { status: 'fair', text: 'Zoho Books integration' },
    odoo: { status: 'good', text: 'Sales module sync' },
  },
  {
    id: 'payment-methods',
    category: 'Advanced',
    name: 'Multi-Method Payment Ledger',
    desc: 'Log cash, bank transfer, UPI, credit card, and cheques directly inside CRM.',
    sar: { status: 'excellent', text: 'Native logging & receipts' },
    hubspot: { status: 'fair', text: 'Stripe/HubSpot Pay focus' },
    zoho: { status: 'good', text: 'Zoho Pay integrations' },
    odoo: { status: 'excellent', text: 'Wide gateway support' },
  },
  {
    id: 'voip-calling',
    category: 'Advanced',
    name: 'VoIP Click-to-Call',
    desc: 'Make voice calls directly from CRM browser and auto-save audio records on lead cards.',
    sar: { status: 'poor', text: 'External phone required' },
    hubspot: { status: 'excellent', text: 'Native calling & recording' },
    zoho: { status: 'excellent', text: 'Zoho PhoneBridge dialer' },
    odoo: { status: 'good', text: 'Asterisk / VoIP module' },
  },
  {
    id: 'signatures',
    category: 'Advanced',
    name: 'Document Signatures (e-Sign)',
    desc: 'Native digital signature workflows to sign contracts and auto-close won deals.',
    sar: { status: 'poor', text: 'No native e-Sign verification' },
    hubspot: { status: 'excellent', text: 'HubSpot Signatures' },
    zoho: { status: 'good', text: 'Zoho Sign module' },
    odoo: { status: 'excellent', text: 'Odoo Sign module' },
  },
  {
    id: 'crm-quotes',
    category: 'Advanced',
    name: 'Product Quotations in CRM',
    desc: 'Compile itemized product deals pulling from Inventory and converting directly to PDF.',
    sar: { status: 'fair', text: 'Quotes via Accounting' },
    hubspot: { status: 'excellent', text: 'Quotes with Stripe sync' },
    zoho: { status: 'excellent', text: 'Integrated PDF quotes' },
    odoo: { status: 'excellent', text: 'CRM to Sales quotes' },
  },
  {
    id: 'lead-scoring',
    category: 'Advanced',
    name: 'Rule-Based Lead Scoring',
    desc: 'Automatically calculate hotness ranking (0-100) based on activities and attributes.',
    sar: { status: 'poor', text: 'No predictive ML scoring' },
    hubspot: { status: 'excellent', text: 'Predictive ML scoring' },
    zoho: { status: 'excellent', text: 'Zia AI prediction scores' },
    odoo: { status: 'good', text: 'Custom scoring module' },
  },
  {
    id: 'cost-structure',
    category: 'Advanced',
    name: 'Cost Structure & Multi-Tenancy',
    desc: 'Flat enterprise licensing with scalable users vs per-user licensing taxes.',
    sar: { status: 'excellent', text: 'Flat multi-tenant license' },
    hubspot: { status: 'poor', text: 'High per-user cost scaling' },
    zoho: { status: 'fair', text: 'Per-user tier walls' },
    odoo: { status: 'good', text: 'Per-user modular pricing' },
  },
  {
    id: 'sso-mfa',
    category: 'Security',
    name: 'SAML SSO & Multi-Factor Auth (MFA)',
    desc: 'Enforce single sign-on integration and mandatory multi-factor verification.',
    sar: { status: 'good', text: 'Email OTP 2FA & single session' },
    hubspot: { status: 'excellent', text: 'SAML SSO & App 2FA' },
    zoho: { status: 'excellent', text: 'Zoho SSO, MFA, session limits' },
    odoo: { status: 'good', text: 'OAuth/SAML & MFA support' },
  },
  {
    id: 'api-throttling',
    category: 'Security',
    name: 'API Rate Throttling & Token Scopes',
    desc: 'Prevent abuse with API rate limits and narrow read/write key scopes.',
    sar: { status: 'poor', text: 'Standard JWT endpoints' },
    hubspot: { status: 'excellent', text: 'Granular OAuth scopes' },
    zoho: { status: 'excellent', text: 'Fine-grained API scopes' },
    odoo: { status: 'good', text: 'Key permissions & rate control' },
  },
];

const DEEP_DIVE_CONTENT: Record<
  DeepDiveTab,
  { title: string; summary: string; strengths: string[]; gaps: string[] }
> = {
  payments: {
    title: 'Milestone & Payments Ledger',
    summary:
      'SAR Workforce natively embeds multi-method payment tracking and partial deal milestones directly inside CRM deals without requiring third-party accounting extensions.',
    strengths: [
      'Record Cash, Bank Transfer, UPI, Card, and Cheque receipts directly per lead.',
      'Track paid vs. outstanding milestone balances in real time.',
      'Automated invoice alignment inside Double-Entry Accounting.',
    ],
    gaps: ['Direct online checkout link generation (Razorpay/Stripe) queued for next cycle.'],
  },
  webforms: {
    title: 'Webforms & Auto-Routing Systems',
    summary:
      'Lead ingestion and intelligent agent distribution determine response speed SLAs across sales teams.',
    strengths: [
      'Round-robin & load-balanced auto-delegation engine active in CRM rules.',
      'Public Web-to-Lead capture API keys per tenant.',
    ],
    gaps: ['Visual drag-and-drop embed form designer & reCAPTCHA snippet generator.'],
  },
  workspace: {
    title: 'Agent Workspace Shielding',
    summary:
      'Role-scoped dashboards isolate Sales Associates to assigned opportunities while giving Managers/Admins full organizational visibility.',
    strengths: [
      'Dedicated Sales Associate dashboard, tasks, calls, and pipeline views.',
      'Strict tenant + user boundary isolation across REST API endpoints.',
    ],
    gaps: ['Territory-based hierarchical commission splits.'],
  },
  pricing: {
    title: 'Licensing Structure Dynamics',
    summary:
      'Unlike HubSpot and Zoho that compound costs per active seat, SAR Workforce operates on a predictable flat multi-tenant platform model.',
    strengths: [
      'Zero "seat tax" penalty as your sales, HR, and operations headcount scales.',
      'Modular per-app activation managed directly by Superadmin.',
    ],
    gaps: ['Automated Stripe/Razorpay metered self-service upgrades.'],
  },
  security: {
    title: 'Security, Trust & Reliability Gaps',
    summary:
      'Enterprise tenants require verifiable session controls, 2FA verification, and login audit visibility.',
    strengths: [
      'Per-tenant & Superadmin isolated 6-digit Email OTP 2FA toggles.',
      'Strict Single-Session enforcement, New Device Login Alerts, and Login Activity log.',
    ],
    gaps: ['SAML 2.0 enterprise SSO & TOTP Authenticator app QR enrollment.'],
  },
};

const ROADMAP_PHASES: Record<
  1 | 2 | 3,
  { title: string; subtitle: string; uiSpecs: string[]; backendSpecs: string[]; sqlSnippet: string }
> = {
  1: {
    title: 'Phase 1: Inbound Automation & Access Security',
    subtitle: 'Visual lead ingestion tools, automated routing distribution, and securing login boundaries.',
    uiSpecs: [
      'Visual Form Builder Canvas with Name, Email, and Custom Field blocks.',
      'Embed Code Drawer for one-click iframe / script copying.',
      'TOTP Authenticator QR enrollment & Email 2FA policy enforcement.',
    ],
    backendSpecs: [
      'POST /webforms/submit endpoint validating inputs and instantiating leads.',
      'MFA / Email OTP verification middleware & single-session revocation.',
      'Round-Robin auto-delegation queue worker.',
    ],
    sqlSnippet: `CREATE TABLE webforms (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  tenant_id INT NOT NULL,\n  name VARCHAR(255) NOT NULL,\n  active TINYINT(1) DEFAULT 1\n);`,
  },
  2: {
    title: 'Phase 2: Agent Communication & Field Compliance',
    subtitle: 'Synchronizing agent communications, direct click-to-dial, and field-level property change audits.',
    uiSpecs: [
      'Inbox Email Sync widget inside Lead Timeline drawer.',
      'VoIP Click-to-Call bar with call outcome & recording playback.',
      'Field-level audit trail diff inspector.',
    ],
    backendSpecs: [
      'IMAP / OAuth two-way thread sync daemon.',
      'Webhook ingestor for Twilio / Asterisk call logs.',
      'Immutable field revision diff trigger log.',
    ],
    sqlSnippet: `CREATE TABLE lead_field_audits (\n  id BIGINT AUTO_INCREMENT PRIMARY KEY,\n  lead_id INT NOT NULL,\n  field_name VARCHAR(100),\n  old_value TEXT, new_value TEXT\n);`,
  },
  3: {
    title: 'Phase 3: Enterprise Scale & Disaster Recovery',
    subtitle: 'Corporate SAML SSO boundaries, secure e-Sign quote workflows, and HA database failover.',
    uiSpecs: [
      'Interactive SAML / Okta metadata XML configuration portal.',
      'Quote PDF builder with cryptographic e-Sign canvas.',
      'Enterprise backup snapshot & restore timeline.',
    ],
    backendSpecs: [
      'SAML 2.0 Assertion Consumer Service endpoint.',
      'Signed PDF archival & webhook close-won trigger.',
      'Read-replica failover and API rate limiting middleware.',
    ],
    sqlSnippet: `CREATE TABLE sso_providers (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  tenant_id INT NOT NULL,\n  idp_entity_id VARCHAR(255),\n  certificate TEXT\n);`,
  },
};

export default function SuperadminComparisonScreen() {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [activeTab, setActiveTab] = useState<MainTab>('matrix');
  const [matrixFilter, setMatrixFilter] = useState<MatrixFilter>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [deepDiveTab, setDeepDiveTab] = useState<DeepDiveTab>('payments');
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformKey>('sar');
  const [userCount, setUserCount] = useState(25);
  const [roadmapPhase, setRoadmapPhase] = useState<1 | 2 | 3>(1);

  const filteredFeatures = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return COMPARISON_FEATURES.filter((f) => {
      if (matrixFilter !== 'All' && f.category !== matrixFilter) return false;
      if (!q) return true;
      return f.name.toLowerCase().includes(q) || f.desc.toLowerCase().includes(q);
    });
  }, [matrixFilter, searchTerm]);

  const pricingComparison = useMemo(() => {
    const sarCost = 150;
    const hubspotCost = Math.round(500 + userCount * 90);
    const zohoCost = Math.round(userCount * 40);
    const odooCost = Math.round(userCount * 25);
    return [
      { name: 'SAR Workforce', cost: sarCost, type: 'Flat Platform Fee', color: '#06b6d4' },
      { name: 'Odoo CRM', cost: odooCost, type: '$25/User/Mo Standard', color: '#a855f7' },
      { name: 'Zoho CRM', cost: zohoCost, type: '$40/User/Mo Enterprise', color: '#22c55e' },
      { name: 'HubSpot CRM', cost: hubspotCost, type: '$500 Base + $90/User/Mo', color: '#ff7a59' },
    ];
  }, [userCount]);

  const maxPricing = Math.round(500 + 150 * 90);

  const renderStatusPill = (label: string, cell: CompetitorCell) => {
    const toneMap: Record<RatingStatus, 'success' | 'info' | 'warning' | 'danger'> = {
      excellent: 'success',
      good: 'info',
      fair: 'warning',
      poor: 'danger',
    };
    const statusText: Record<RatingStatus, string> = {
      excellent: 'Excellent',
      good: 'Good',
      fair: 'Fair',
      poor: 'Limited',
    };
    return (
      <View
        style={{
          flex: 1,
          minWidth: '47%',
          padding: 8,
          borderRadius: 8,
          backgroundColor: colors.cardMuted,
          gap: 4,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text }}>{label}</Text>
          <Badge label={statusText[cell.status]} tone={toneMap[cell.status]} />
        </View>
        <Text style={{ fontSize: 10, color: colors.textMuted }}>{cell.text}</Text>
      </View>
    );
  };

  const radarPoints = (platform: PlatformKey) => {
    const center = 120;
    const maxR = 82;
    const scores = PLATFORM_SCORES[platform];
    const keys = ['lead_mgmt', 'value', 'ease', 'payments', 'pipeline', 'autonomy'] as const;
    return keys
      .map((k, idx) => {
        const angle = (idx * 2 * Math.PI) / 6 - Math.PI / 2;
        const r = (scores[k] / 100) * maxR;
        return `${center + r * Math.cos(angle)},${center + r * Math.sin(angle)}`;
      })
      .join(' ');
  };

  const dd = DEEP_DIVE_CONTENT[deepDiveTab];
  const rm = ROADMAP_PHASES[roadmapPhase];

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
    >
      {/* Clickable KPI Shortcuts */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TouchableOpacity style={{ flex: 1 }} onPress={() => { setActiveTab('matrix'); setMatrixFilter('All'); }}>
          <KpiCard label={_t("Benchmarks")} value={COMPARISON_FEATURES.length} subtitle={_t("Features Compared")} icon={<Scale size={17} color={colors.accent} />} />
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1 }} onPress={() => setActiveTab('analytics')}>
          <KpiCard label={_t("Cost ROI")} value="Flat $150" subtitle={_t("Zero Seat Tax")} icon={<TrendingUp size={17} color={colors.success} />} />
        </TouchableOpacity>
      </View>

      {/* Main Navigation Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {[
          { key: 'matrix' as MainTab, label: 'Feature Matrix', icon: Scale },
          { key: 'deepdive' as MainTab, label: 'Deep Dive', icon: Layers },
          { key: 'analytics' as MainTab, label: 'Analytics & ROI', icon: TrendingUp },
          { key: 'roadmap' as MainTab, label: 'Roadmap', icon: Map },
        ].map((t) => {
          const IconComp = t.icon;
          const active = activeTab === t.key;
          return (
            <Button
              key={t.key}
              title={t.label}
              variant={active ? 'primary' : 'outline'}
              style={{ height: 36, paddingHorizontal: 12 }}
              icon={<IconComp size={14} color={active ? colors.primaryText : colors.text} />}
              onPress={() => setActiveTab(t.key)}
            />
          );
        })}
      </ScrollView>

      {/* TAB 1: FEATURE MATRIX */}
      {activeTab === 'matrix' ? (
        <View style={{ gap: 12 }}>
          <FieldInput
            value={searchTerm}
            onChangeText={setSearchTerm}
            placeholder={_t("Search CRM capabilities...")}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {(['All', 'Core CRM', 'Advanced', 'Security'] as MatrixFilter[]).map((cat) => (
              <Button
                key={cat}
                title={cat}
                variant={matrixFilter === cat ? 'primary' : 'outline'}
                style={{ height: 32, paddingHorizontal: 12 }}
                onPress={() => setMatrixFilter(cat)}
              />
            ))}
          </ScrollView>

          {filteredFeatures.map((f) => (
            <Card key={f.id} style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, flex: 1 }}>{f.name}</Text>
                <Badge label={f.category} tone="neutral" />
              </View>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>{f.desc}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {renderStatusPill('SAR Workforce', f.sar)}
                {renderStatusPill('HubSpot', f.hubspot)}
                {renderStatusPill('Zoho CRM', f.zoho)}
                {renderStatusPill('Odoo CRM', f.odoo)}
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      {/* TAB 2: DEEP DIVE */}
      {activeTab === 'deepdive' ? (
        <View style={{ gap: 12 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {(
              [
                { key: 'payments', label: 'Payments' },
                { key: 'webforms', label: 'Webforms' },
                { key: 'workspace', label: 'Workspace' },
                { key: 'pricing', label: 'Pricing' },
                { key: 'security', label: 'Security' },
              ] as { key: DeepDiveTab; label: string }[]
            ).map((t) => (
              <Button
                key={t.key}
                title={t.label}
                variant={deepDiveTab === t.key ? 'primary' : 'outline'}
                style={{ height: 34, paddingHorizontal: 12 }}
                onPress={() => setDeepDiveTab(t.key)}
              />
            ))}
          </ScrollView>

          <Card style={{ gap: 12 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{dd.title}</Text>
            <Text style={{ fontSize: 13, color: colors.textMuted, lineHeight: 19 }}>{dd.summary}</Text>

            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success, textTransform: 'uppercase' }}>
              {_t("Platform Advantages")}
            </Text>
            {dd.strengths.map((s, idx) => (
              <View key={idx} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                <Check size={15} color={colors.success} style={{ marginTop: 2 }} />
                <Text style={{ fontSize: 12, color: colors.text, flex: 1 }}>{s}</Text>
              </View>
            ))}

            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.warning, textTransform: 'uppercase', marginTop: 4 }}>
              {_t("Target Roadmap Gaps")}
            </Text>
            {dd.gaps.map((g, idx) => (
              <View key={idx} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                <Info size={15} color={colors.warning} style={{ marginTop: 2 }} />
                <Text style={{ fontSize: 12, color: colors.textMuted, flex: 1 }}>{g}</Text>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      {/* TAB 3: ANALYTICS & ROI CALCULATOR */}
      {activeTab === 'analytics' ? (
        <View style={{ gap: 14 }}>
          {/* Platform Capability Radar Card */}
          <Card style={{ gap: 12, alignItems: 'center' }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, alignSelf: 'flex-start' }}>
              {_t("Platform Capability Radar")}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignSelf: 'flex-start' }}>
              {(['sar', 'hubspot', 'zoho', 'odoo'] as PlatformKey[]).map((pk) => (
                <Button
                  key={pk}
                  title={PLATFORM_SCORES[pk].name}
                  variant={selectedPlatform === pk ? 'primary' : 'outline'}
                  style={{ height: 30, paddingHorizontal: 10 }}
                  onPress={() => setSelectedPlatform(pk)}
                />
              ))}
            </View>

            <Svg width={240} height={240} viewBox="0 0 240 240">
              {[25, 50, 75, 100].map((pct) => {
                const r = (pct / 100) * 82;
                const hex = Array.from({ length: 6 })
                  .map((_, i) => {
                    const a = (i * 2 * Math.PI) / 6 - Math.PI / 2;
                    return `${120 + r * Math.cos(a)},${120 + r * Math.sin(a)}`;
                  })
                  .join(' ');
                return <Polygon key={pct} points={hex} fill="none" stroke={colors.border} strokeWidth="1" />;
              })}
              {['Leads', 'Value', 'Ease', 'Payments', 'Pipeline', 'Autonomy'].map((lbl, i) => {
                const a = (i * 2 * Math.PI) / 6 - Math.PI / 2;
                const lx = 120 + 98 * Math.cos(a);
                const ly = 120 + 98 * Math.sin(a);
                return (
                  <React.Fragment key={lbl}>
                    <Line
                      x1="120"
                      y1="120"
                      x2={120 + 82 * Math.cos(a)}
                      y2={120 + 82 * Math.sin(a)}
                      stroke={colors.border}
                      strokeWidth="1"
                    />
                    <SvgText
                      x={lx}
                      y={ly}
                      fontSize="9"
                      fill={colors.textMuted}
                      textAnchor="middle"
                      alignmentBaseline="middle"
                    >
                      {lbl}
                    </SvgText>
                  </React.Fragment>
                );
              })}
              <Polygon
                points={radarPoints(selectedPlatform)}
                fill={`${PLATFORM_SCORES[selectedPlatform].color}33`}
                stroke={PLATFORM_SCORES[selectedPlatform].color}
                strokeWidth="2.2"
              />
            </Svg>
          </Card>

          {/* Monthly Cost Scaling Calculator */}
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                {_t("Monthly Cost Calculator")}
              </Text>
              <Badge label={`${userCount} Users`} tone="info" />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Button
                title=""
                variant="outline"
                style={{ width: 40, height: 36, paddingHorizontal: 0 }}
                icon={<Minus size={15} color={colors.text} />}
                onPress={() => setUserCount((u) => Math.max(5, u - 5))}
              />
              <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>
                {[5, 25, 50, 100, 150].map((preset) => (
                  <Button
                    key={preset}
                    title={String(preset)}
                    variant={userCount === preset ? 'primary' : 'outline'}
                    style={{ flex: 1, height: 34, paddingHorizontal: 4 }}
                    onPress={() => setUserCount(preset)}
                  />
                ))}
              </View>
              <Button
                title=""
                variant="outline"
                style={{ width: 40, height: 36, paddingHorizontal: 0 }}
                icon={<Plus size={15} color={colors.text} />}
                onPress={() => setUserCount((u) => Math.min(150, u + 5))}
              />
            </View>

            <View style={{ gap: 10, paddingTop: 4 }}>
              {pricingComparison.map((item) => {
                const widthPct = Math.max(6, Math.round((item.cost / maxPricing) * 100));
                return (
                  <View key={item.name} style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>{item.name}</Text>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: item.color }}>
                        ${item.cost.toLocaleString()} / mo
                      </Text>
                    </View>
                    <View
                      style={{
                        height: 10,
                        borderRadius: 6,
                        backgroundColor: colors.cardMuted,
                        overflow: 'hidden',
                      }}
                    >
                      <View
                        style={{
                          width: `${widthPct}%`,
                          height: '100%',
                          backgroundColor: item.color,
                          borderRadius: 6,
                        }}
                      />
                    </View>
                    <Text style={{ fontSize: 10, color: colors.textSubtle }}>{item.type}</Text>
                  </View>
                );
              })}
            </View>
          </Card>
        </View>
      ) : null}

      {/* TAB 4: ROADMAP */}
      {activeTab === 'roadmap' ? (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {([1, 2, 3] as const).map((num) => (
              <Button
                key={num}
                title={`Phase ${num}`}
                variant={roadmapPhase === num ? 'primary' : 'outline'}
                style={{ flex: 1, height: 36 }}
                onPress={() => setRoadmapPhase(num)}
              />
            ))}
          </View>

          <Card style={{ gap: 12 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.accent }}>{rm.title}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>{rm.subtitle}</Text>

            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.info, textTransform: 'uppercase' }}>
              {_t("1. UI/UX Design Spec")}
            </Text>
            {rm.uiSpecs.map((s, i) => (
              <Text key={i} style={{ fontSize: 12, color: colors.text }}>• {s}</Text>
            ))}

            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.warning, textTransform: 'uppercase', marginTop: 4 }}>
              {_t("2. Backend & API Services")}
            </Text>
            {rm.backendSpecs.map((s, i) => (
              <Text key={i} style={{ fontSize: 12, color: colors.text }}>• {s}</Text>
            ))}

            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.accent, textTransform: 'uppercase', marginTop: 4 }}>
              {_t("3. SQL Blueprint")}
            </Text>
            <View style={{ padding: 10, borderRadius: 8, backgroundColor: colors.cardMuted }}>
              <Text style={{ fontSize: 11, fontFamily: 'monospace', color: colors.text }}>{rm.sqlSnippet}</Text>
            </View>
          </Card>
        </View>
      ) : null}
    </ScrollView>
  );
}
