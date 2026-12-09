import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
const pptxgen = require('./frontend/node_modules/pptxgenjs');

const ppt = new pptxgen();
ppt.layout = 'LAYOUT_16x9';
ppt.author = 'Dhurandhar Systems';
ppt.company = 'Dhurandhar Systems';
ppt.title = 'Dhurandhar ERP System — Modular Enterprise Suite';
ppt.subject = 'Independent Modular Applications Overview';

// Premium Color Palette
const COLORS = {
  bgDark: '0B0F19',        // Deep Space Navy
  bgCardDark: '161F30',    // Slate Dark Card
  bgLight: 'F8FAFC',       // Clean Off-White
  surfaceWhite: 'FFFFFF',
  borderLight: 'CBD5E1',
  borderDark: '1E293B',
  
  // Brand Accents
  primaryBlue: '2563EB',   // Royal Blue
  primaryDark: '1E40AF',
  cyanNeon: '06B6D4',      // Vibrant Cyan
  purpleAccent: '7C3AED',  // Royal Purple
  emeraldSuccess: '059669',// Vibrant Green
  amberWarm: 'D97706',     // Warm Gold
  roseRed: 'E11D48',       // Accent Red
  
  // Text
  textDark: '0F172A',
  textSecondary: '475569',
  textMuted: '94A3B8',
  textLight: 'F8FAFC'
};

// Standard Header for Light Slides
function addLightHeader(slide, categoryTag, title, subtitle) {
  // Top category pill
  slide.addShape(ppt.ShapeType.rect, {
    x: 0.8, y: 0.35, w: 3.2, h: 0.28,
    fill: { color: 'EFF6FF' },
    line: { color: COLORS.primaryBlue, width: 1 },
    rectRadius: 0.08
  });
  slide.addText(categoryTag.toUpperCase(), {
    x: 0.8, y: 0.35, w: 3.2, h: 0.28,
    fontSize: 9, bold: true, color: COLORS.primaryBlue,
    align: 'center', valign: 'middle'
  });

  // Slide Title
  slide.addText(title, {
    x: 0.8, y: 0.68, w: 8.4, h: 0.42,
    fontSize: 20, bold: true, color: COLORS.textDark,
    valign: 'top'
  });

  // Slide Subtitle
  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.8, y: 1.12, w: 8.4, h: 0.28,
      fontSize: 10.5, color: COLORS.textSecondary,
      valign: 'top'
    });
  }

  // Footer
  slide.addShape(ppt.ShapeType.line, {
    x: 0.8, y: 5.25, w: 8.4, h: 0,
    line: { color: 'E2E8F0', width: 0.8 }
  });
  slide.addText('Dhurandhar ERP System  |  Modular Independent Enterprise Applications', {
    x: 0.8, y: 5.28, w: 6.0, h: 0.25,
    fontSize: 8.5, color: COLORS.textSecondary, valign: 'middle'
  });
}

// Draw a 5-step interactive visual flowchart across the slide
function addFlowchart(slide, { y = 1.48, steps = [], themeColor = COLORS.primaryBlue }) {
  const startX = 0.8;
  const stepW = 1.42;
  const stepH = 1.25;
  const arrowW = 0.28;
  const gap = 0.06;

  steps.forEach((step, idx) => {
    const curX = startX + idx * (stepW + arrowW + (gap * 2));

    // Step Container Box
    slide.addShape(ppt.ShapeType.rect, {
      x: curX, y: y, w: stepW, h: stepH,
      fill: { color: COLORS.surfaceWhite },
      line: { color: themeColor, width: 1.2 },
      rectRadius: 0.08
    });

    // Step Number Badge
    slide.addShape(ppt.ShapeType.rect, {
      x: curX + 0.1, y: y + 0.1, w: 0.55, h: 0.22,
      fill: { color: 'F1F5F9' },
      line: { color: themeColor, width: 0.8 },
      rectRadius: 0.06
    });
    slide.addText(`STEP 0${idx + 1}`, {
      x: curX + 0.1, y: y + 0.1, w: 0.55, h: 0.22,
      fontSize: 7.5, bold: true, color: themeColor,
      align: 'center', valign: 'middle'
    });

    // Step Title
    slide.addText(step.title, {
      x: curX + 0.1, y: y + 0.36, w: stepW - 0.2, h: 0.32,
      fontSize: 10, bold: true, color: COLORS.textDark,
      valign: 'top'
    });

    // Step Description
    slide.addText(step.desc, {
      x: curX + 0.1, y: y + 0.7, w: stepW - 0.2, h: 0.48,
      fontSize: 8.5, color: COLORS.textSecondary,
      valign: 'top', paraSpaceAfter: 2
    });

    // Arrow to next step
    if (idx < steps.length - 1) {
      const arrowX = curX + stepW + gap;
      slide.addShape(ppt.ShapeType.rightArrow, {
        x: arrowX, y: y + (stepH / 2) - 0.1, w: arrowW, h: 0.2,
        fill: { color: themeColor },
        line: { color: themeColor, width: 0 }
      });
    }
  });
}

// 2-column or 3-column detailed feature cards below flowchart
function addFeatureCards(slide, { y = 2.9, h = 1.65, cards = [] }) {
  const startX = 0.8;
  const totalW = 8.4;
  const numCards = cards.length;
  const gap = 0.2;
  const cardW = (totalW - (gap * (numCards - 1))) / numCards;

  cards.forEach((c, idx) => {
    const curX = startX + idx * (cardW + gap);

    // Card background
    slide.addShape(ppt.ShapeType.rect, {
      x: curX, y: y, w: cardW, h: h,
      fill: { color: COLORS.surfaceWhite },
      line: { color: COLORS.borderLight, width: 1 },
      rectRadius: 0.08
    });

    // Card Header Bar
    slide.addShape(ppt.ShapeType.rect, {
      x: curX, y: y, w: cardW, h: 0.05,
      fill: { color: c.accentColor || COLORS.primaryBlue },
      line: { color: c.accentColor || COLORS.primaryBlue, width: 0 },
      rectRadius: 0.04
    });

    // Card Title
    slide.addText(c.title, {
      x: curX + 0.2, y: y + 0.15, w: cardW - 0.4, h: 0.28,
      fontSize: 12, bold: true, color: COLORS.textDark,
      valign: 'top'
    });

    // Card Bullets
    const bulletTexts = c.items.map(it => [
      { text: it.bold + ': ', options: { bold: true, color: COLORS.textDark, fontSize: 9.5 } },
      { text: it.desc, options: { bold: false, color: COLORS.textSecondary, fontSize: 9.5 } }
    ]).flat();

    slide.addText(bulletTexts, {
      x: curX + 0.2, y: y + 0.45, w: cardW - 0.4, h: h - 0.55,
      bullet: { type: 'bullet', code: '2022' },
      paraSpaceAfter: 4,
      valign: 'top'
    });
  });
}

// Value Impact Bar at Bottom
function addImpactBar(slide, { text, accentColor = COLORS.emeraldSuccess }) {
  slide.addShape(ppt.ShapeType.rect, {
    x: 0.8, y: 4.65, w: 8.4, h: 0.48,
    fill: { color: 'ECFDF5' },
    line: { color: accentColor, width: 1 },
    rectRadius: 0.06
  });
  slide.addText([
    { text: 'STANDALONE VALUE: ', options: { bold: true, color: accentColor, fontSize: 9.5 } },
    { text: text, options: { bold: false, color: COLORS.textDark, fontSize: 9.5 } }
  ], {
    x: 1.0, y: 4.65, w: 8.0, h: 0.48,
    valign: 'middle'
  });
}

/* =========================================================================
   SLIDE 1: COVER SLIDE - DHURANDHAR ERP SYSTEM
   ========================================================================= */
const slide1 = ppt.addSlide();
slide1.background = { color: COLORS.bgDark };

// Left accent neon border
slide1.addShape(ppt.ShapeType.rect, {
  x: 0, y: 0, w: 0.22, h: 5.625,
  fill: { color: COLORS.primaryBlue }
});

// Category Pill
slide1.addShape(ppt.ShapeType.rect, {
  x: 0.8, y: 0.85, w: 3.5, h: 0.32,
  fill: { color: '161F30' },
  line: { color: COLORS.cyanNeon, width: 1 },
  rectRadius: 0.08
});
slide1.addText('MODULAR ENTERPRISE SUITE', {
  x: 0.8, y: 0.85, w: 3.5, h: 0.32,
  fontSize: 9.5, bold: true, color: COLORS.cyanNeon,
  align: 'center', valign: 'middle'
});

// Master Branding
slide1.addText('Dhurandhar ERP System', {
  x: 0.8, y: 1.3, w: 8.4, h: 0.85,
  fontSize: 34, bold: true, color: COLORS.textLight
});

slide1.addText('A Suite of 6 Independent, Standalone Enterprise Applications', {
  x: 0.8, y: 2.2, w: 8.4, h: 0.4,
  fontSize: 14, color: COLORS.textMuted
});

// 6 Core Independent Pillars Grid
const sixModules = [
  { name: '1. Leads & Sales CRM', sub: 'Independent Sales & Pipeline Engine', color: COLORS.primaryBlue },
  { name: '2. Core Accounting', sub: 'Standalone General Ledger & Financials', color: COLORS.emeraldSuccess },
  { name: '3. Full-Suite HRMS', sub: 'Standalone Workforce, Assets & Payroll', color: COLORS.purpleAccent },
  { name: '4. Smart Inventory', sub: 'Standalone Warehouse, PO & Dispatch', color: COLORS.amberWarm },
  { name: '5. Service Desk', sub: 'Standalone SLA Ticketing & Support Desk', color: COLORS.cyanNeon },
  { name: '6. Unified Messaging', sub: 'Standalone WhatsApp, SMS & Email Hub', color: COLORS.roseRed }
];

sixModules.forEach((m, idx) => {
  const colX = 0.8 + (idx % 3) * 2.85;
  const rowY = 2.85 + Math.floor(idx / 3) * 0.95;

  slide1.addShape(ppt.ShapeType.rect, {
    x: colX, y: rowY, w: 2.7, h: 0.8,
    fill: { color: COLORS.bgCardDark },
    line: { color: m.color, width: 1 },
    rectRadius: 0.08
  });

  slide1.addText(m.name, {
    x: colX + 0.15, y: rowY + 0.12, w: 2.4, h: 0.28,
    fontSize: 11, bold: true, color: COLORS.textLight
  });
  slide1.addText(m.sub, {
    x: colX + 0.15, y: rowY + 0.42, w: 2.4, h: 0.28,
    fontSize: 8.5, color: COLORS.textMuted
  });
});

slide1.addText('Dhurandhar Enterprise Suite  |  Modular Architecture  |  Deploy Standalone or Together', {
  x: 0.8, y: 5.0, w: 8.4, h: 0.3,
  fontSize: 9, color: '64748B'
});

/* =========================================================================
   SLIDE 2: MODULAR SUITE ARCHITECTURE (STANDALONE & PLUG-AND-PLAY)
   ========================================================================= */
const slide2 = ppt.addSlide();
slide2.background = { color: COLORS.bgLight };
addLightHeader(slide2, 'System Architecture', 'Modular by Design: 6 Autonomous Applications', 'Each module is a fully independent system with its own workflows, database schemas, and user interfaces.');

// 6 Modular Blocks on Slide 2
const modularBlocks = [
  { title: 'Leads & Sales CRM', desc: 'Stand-alone sales funnel, lead ingestion, Kanban velocity, delegation & milestone payments.', color: COLORS.primaryBlue },
  { title: 'Core Accounting', desc: 'Complete double-entry accounting, Master Chart of Accounts, vendor bills & instant P&L.', color: COLORS.emeraldSuccess },
  { title: 'Full-Suite HRMS', desc: 'Autonomous workforce system: employee records, asset tracking, biometric logs & payroll.', color: COLORS.purpleAccent },
  { title: 'Smart Inventory', desc: 'Independent logistics engine: multi-warehouse bins, stock valuation, POs & courier tracking.', color: COLORS.amberWarm },
  { title: 'Enterprise Service Desk', desc: 'Dedicated customer support platform: SLA countdowns, priority queues & resolution logs.', color: COLORS.cyanNeon },
  { title: 'Unified Messaging', desc: 'Self-contained communications hub: official WhatsApp Cloud API, SMS gateway & email campaigns.', color: COLORS.roseRed }
];

modularBlocks.forEach((b, idx) => {
  const colX = 0.8 + (idx % 3) * 2.85;
  const rowY = 1.5 + Math.floor(idx / 3) * 1.5;

  slide2.addShape(ppt.ShapeType.rect, {
    x: colX, y: rowY, w: 2.7, h: 1.35,
    fill: { color: COLORS.surfaceWhite },
    line: { color: b.color, width: 1.2 },
    rectRadius: 0.08
  });

  // Top Color Accent
  slide2.addShape(ppt.ShapeType.rect, {
    x: colX, y: rowY, w: 2.7, h: 0.06,
    fill: { color: b.color },
    line: { color: b.color, width: 0 }
  });

  // Status Pill
  slide2.addShape(ppt.ShapeType.rect, {
    x: colX + 0.15, y: rowY + 0.15, w: 1.2, h: 0.2,
    fill: { color: 'F1F5F9' },
    line: { color: b.color, width: 0.6 },
    rectRadius: 0.04
  });
  slide2.addText('STANDALONE', {
    x: colX + 0.15, y: rowY + 0.15, w: 1.2, h: 0.2,
    fontSize: 7.5, bold: true, color: b.color,
    align: 'center', valign: 'middle'
  });

  slide2.addText(b.title, {
    x: colX + 0.15, y: rowY + 0.4, w: 2.4, h: 0.25,
    fontSize: 11, bold: true, color: COLORS.textDark
  });

  slide2.addText(b.desc, {
    x: colX + 0.15, y: rowY + 0.68, w: 2.4, h: 0.6,
    fontSize: 8.5, color: COLORS.textSecondary
  });
});

addImpactBar(slide2, {
  text: 'Total Deployment Freedom: Businesses can adopt any single module standalone without paying for or configuring unwanted features.'
});

/* =========================================================================
   SLIDE 3: LEADS (SALES CRM) - STANDALONE WORKFLOW
   ========================================================================= */
const slide3 = ppt.addSlide();
slide3.background = { color: COLORS.bgLight };
addLightHeader(slide3, 'Application 01 : Leads & Sales CRM', 'Standalone Sales Pipeline & Revenue Acquisition Lifecycle', 'Self-contained sales management system covering customer intake to cash collections.');

addFlowchart(slide3, {
  y: 1.5,
  themeColor: COLORS.primaryBlue,
  steps: [
    { title: '1. Inbound Sourcing', desc: 'Capture from Web, LinkedIn, Referrals with custom tenant fields' },
    { title: '2. Team Delegation', desc: 'Managers route to reps; reps accept or reject ownership' },
    { title: '3. Kanban Velocity', desc: 'Track stages: New ➔ Contacted ➔ Qualified ➔ Closed/Lost' },
    { title: '4. Deal Finalization', desc: 'Formalize agreement terms, deal amount & customer notes' },
    { title: '5. Payment Collection', desc: 'Track partial/full deposits, payment modes & UTR audit trail' }
  ]
});

addFeatureCards(slide3, {
  y: 3.0, h: 1.55,
  cards: [
    {
      title: 'Opportunity & Activity Management',
      accentColor: COLORS.primaryBlue,
      items: [
        { bold: 'Visual Kanban Pipeline', desc: 'Drag-and-drop opportunity cards with instant column totals.' },
        { bold: 'Activity Log Drawer', desc: 'Record meeting notes, client calls, emails, and follow-up memos.' },
        { bold: 'Sales Task Scheduler', desc: 'Automated reminders and due dates for proposals and calls.' }
      ]
    },
    {
      title: 'Rep Performance & Milestone Cashflow',
      accentColor: COLORS.emeraldSuccess,
      items: [
        { bold: 'Milestone Receipts', desc: 'Record multi-mode payments (Bank Transfer, UPI, Cheque, Cash).' },
        { bold: 'Sales Rep Leaderboard', desc: 'Real-time Won vs. Open ratio tracking per sales executive.' },
        { bold: 'Dynamic Revenue Curves', desc: 'Interactive monthly revenue tracking vs sales targets.' }
      ]
    }
  ]
});

addImpactBar(slide3, {
  text: 'Operates as a complete, standalone CRM that boosts team follow-up discipline and increases sales closure rate by 35%.'
});

/* =========================================================================
   SLIDE 4: CORE ACCOUNTING - STANDALONE WORKFLOW
   ========================================================================= */
const slide4 = ppt.addSlide();
slide4.background = { color: COLORS.bgLight };
addLightHeader(slide4, 'Application 02 : Core Accounting & Finance', 'Standalone General Ledger, Invoicing & Financial Statements', 'Independent GAAP/IFRS double-entry financial system with automated balance sheets.');

addFlowchart(slide4, {
  y: 1.5,
  themeColor: COLORS.emeraldSuccess,
  steps: [
    { title: '1. Chart of Accounts', desc: '5-category hierarchy: Assets, Liabilities, Equity, Revenue, Expense' },
    { title: '2. Voucher Entries', desc: 'Create manual journal vouchers, debit/credit adjustment entries' },
    { title: '3. Invoicing (AR)', desc: 'Generate multi-item tax client invoices with status tracking' },
    { title: '4. Vendor Bills (AP)', desc: 'Record supplier expenses, manage due dates & pay settlements' },
    { title: '5. Instant Financials', desc: 'One-click Trial Balance, Profit & Loss (P&L), Balance Sheet' }
  ]
});

addFeatureCards(slide4, {
  y: 3.0, h: 1.55,
  cards: [
    {
      title: 'Master Ledger & Math Validation',
      accentColor: COLORS.emeraldSuccess,
      items: [
        { bold: 'Double-Entry Validation', desc: 'Strict Debit = Credit enforcement prevents unbalanced book entries.' },
        { bold: 'Running Ledger Balances', desc: 'Instant account balance updates upon approving any transaction.' },
        { bold: 'Complete Audit Log', desc: 'Tracks posting timestamps, voucher numbers, user IDs, and documents.' }
      ]
    },
    {
      title: 'Billing & Autonomous Reporting',
      accentColor: COLORS.primaryDark,
      items: [
        { bold: 'Client Tax Invoicing', desc: 'Multi-line billing with configurable tax rates, discounts, and terms.' },
        { bold: 'Accounts Payable Management', desc: 'Track pending vendor bills, overdue statuses, and payout receipts.' },
        { bold: 'Automated P&L & Balance Sheet', desc: 'Real-time net margin and balance sheet calculation without manual tallying.' }
      ]
    }
  ]
});

addImpactBar(slide4, {
  text: 'Serves as an independent enterprise accounting engine, reducing monthly financial reconciliation time by 65%.'
});

/* =========================================================================
   SLIDE 5: FULL-SUITE HRMS - STANDALONE WORKFLOW
   ========================================================================= */
const slide5 = ppt.addSlide();
slide5.background = { color: COLORS.bgLight };
addLightHeader(slide5, 'Application 03 : Full-Suite HRMS', 'Standalone Workforce Administration, Custody & Payroll', 'Complete human resource platform managing staff from onboarding to monthly salary payouts.');

addFlowchart(slide5, {
  y: 1.5,
  themeColor: COLORS.purpleAccent,
  steps: [
    { title: '1. Employee Master', desc: 'Employee dossier, document vault, emergency contacts & bank details' },
    { title: '2. Asset Custody', desc: 'Assign laptops/equipment with serial numbers & return condition' },
    { title: '3. Daily Attendance', desc: 'Web & biometric clock-in/out logging, shifts & late-in markers' },
    { title: '4. Leave Approvals', desc: 'Paid/Sick leave quotas, holiday calendar & manager approval flow' },
    { title: '5. Payroll & Slips', desc: 'Attendance-based salary calculation & downloadable PDF payslips' }
  ]
});

addFeatureCards(slide5, {
  y: 3.0, h: 1.55,
  cards: [
    {
      title: 'Staff Directory & Hardware Custody',
      accentColor: COLORS.purpleAccent,
      items: [
        { bold: 'Centralized Employee Dossier', desc: 'Secure repository for contracts, ID cards, tax IDs, and profiles.' },
        { bold: 'Hardware Asset Tracking', desc: 'Track company laptops, monitors, serial numbers, and return handovers.' },
        { bold: 'Department Hierarchy', desc: 'Manage departments, designations, and organizational reporting lines.' }
      ]
    },
    {
      title: 'Attendance, Leaves & Salary Engine',
      accentColor: COLORS.emeraldSuccess,
      items: [
        { bold: 'Real-Time Attendance', desc: 'Calculates present, absent, and half-day records automatically.' },
        { bold: 'Statutory Payroll Deductions', desc: 'Configurable allowances (HRA, Special) and deductions (PF, Tax, ESI).' },
        { bold: 'Downloadable PDF Payslips', desc: 'One-click salary slip generation for staff self-service download.' }
      ]
    }
  ]
});

addImpactBar(slide5, {
  text: 'Functions as a standalone HRMS application that slashes payroll computation from 4 days to 30 minutes.'
});

/* =========================================================================
   SLIDE 6: SMART INVENTORY - STANDALONE WORKFLOW
   ========================================================================= */
const slide6 = ppt.addSlide();
slide6.background = { color: COLORS.bgLight };
addLightHeader(slide6, 'Application 04 : Smart Inventory & Logistics', 'Standalone Multi-Warehouse Control & Order Fulfillment', 'Self-contained inventory system managing suppliers, stock movements, and courier dispatch.');

addFlowchart(slide6, {
  y: 1.5,
  themeColor: COLORS.amberWarm,
  steps: [
    { title: '1. Catalog & SKU', desc: 'Unique SKU codes, category taxonomy, cost & retail price master' },
    { title: '2. Purchase Orders', desc: 'Vendor orders, Goods Received Notes (GRN) & intake inspection' },
    { title: '3. Multi-Warehouse', desc: 'Multi-location storage, inter-warehouse transfers & stock audits' },
    { title: '4. Sales Orders (SO)', desc: 'Customer order reservation, pick-pack checklists & stock deduction' },
    { title: '5. Courier Dispatch', desc: 'Courier partner assignment, AWB tracking ID & delivery updates' }
  ]
});

addFeatureCards(slide6, {
  y: 3.0, h: 1.55,
  cards: [
    {
      title: 'Warehouse & Catalog Master',
      accentColor: COLORS.amberWarm,
      items: [
        { bold: 'Item Master & Pricing', desc: 'Barcode/SKU tracking with cost prices, retail markups, and categories.' },
        { bold: 'Multi-Warehouse Visibility', desc: 'Track stock across central storage hubs, branch stores, and transit.' },
        { bold: 'Stock Adjustment Logs', desc: 'Audit shrinkage, damages, customer returns, or physical count audits.' }
      ]
    },
    {
      title: 'Fulfillment & Courier Integration',
      accentColor: COLORS.primaryBlue,
      items: [
        { bold: 'Automated Reorder Alerts', desc: 'Proactive warnings when stock levels breach minimum thresholds.' },
        { bold: 'Courier AWB Tracking', desc: 'Attach shipment numbers, courier partner, and dispatch milestones.' },
        { bold: 'Bulk Stock Excel Sync', desc: 'Fast CSV/Excel import/export tools for periodic stock audits.' }
      ]
    }
  ]
});

addImpactBar(slide6, {
  text: 'Operates as an independent supply chain platform that lowers inventory carrying costs by 22% and eliminates stockouts.'
});

/* =========================================================================
   SLIDE 7: SERVICE DESK - STANDALONE WORKFLOW
   ========================================================================= */
const slide7 = ppt.addSlide();
slide7.background = { color: COLORS.bgLight };
addLightHeader(slide7, 'Application 05 : Enterprise Service Desk', 'Standalone Customer Ticketing, SLAs & Resolution Desk', 'Self-contained customer service suite designed to enforce rigorous response time SLAs.');

addFlowchart(slide7, {
  y: 1.5,
  themeColor: COLORS.cyanNeon,
  steps: [
    { title: '1. Ticket Inbound', desc: 'Inquiries submitted via Web Portal, Support Email or WhatsApp' },
    { title: '2. Routing & Priority', desc: 'Triage into Low, Medium, High, or Urgent priority queues' },
    { title: '3. SLA Countdown', desc: 'Real-time countdown timer to enforce contractual response targets' },
    { title: '4. Agent Workspace', desc: 'Public customer replies vs confidential internal team notes' },
    { title: '5. Closure & CSAT', desc: 'Ticket resolution, resolution memos & customer satisfaction score' }
  ]
});

addFeatureCards(slide7, {
  y: 3.0, h: 1.55,
  cards: [
    {
      title: 'SLA Engine & Smart Queues',
      accentColor: COLORS.cyanNeon,
      items: [
        { bold: 'First-Response SLAs', desc: 'Strict countdown timers alerting managers to stalled issues.' },
        { bold: 'Department Queues', desc: 'Route tickets to Technical Support, Billing, or Logistics specialists.' },
        { bold: 'My-Tickets Dedicated View', desc: 'Agents focus cleanly on their personal assigned ticket backlog.' }
      ]
    },
    {
      title: 'Agent Workbench & Intelligence',
      accentColor: COLORS.primaryDark,
      items: [
        { bold: 'Internal vs Public Threads', desc: 'Collaborate behind the scenes without exposing internal talk to clients.' },
        { bold: 'Full Conversation History', desc: 'Chronological timeline of all client interactions, files, and updates.' },
        { bold: 'Support KPI Analytics', desc: 'Track average resolution times, SLA compliance rates, and agent throughput.' }
      ]
    }
  ]
});

addImpactBar(slide7, {
  text: 'A fully standalone helpdesk system that elevates First-Contact Resolution (FCR) by 40% with zero unresolved issues.'
});

/* =========================================================================
   SLIDE 8: UNIFIED MESSAGING - STANDALONE WORKFLOW
   ========================================================================= */
const slide8 = ppt.addSlide();
slide8.background = { color: COLORS.bgLight };
addLightHeader(slide8, 'Application 06 : Unified Messaging & Communications', 'Standalone WhatsApp API, SMS Gateway & Email Hub', 'Independent multi-channel communications suite for customer engagement and campaigns.');

addFlowchart(slide8, {
  y: 1.5,
  themeColor: COLORS.roseRed,
  steps: [
    { title: '1. Audience Setup', desc: 'Upload contacts, recipient lists & target customer groups' },
    { title: '2. Channel Select', desc: 'Choose WhatsApp Cloud API, High-Speed SMS, or SMTP Email' },
    { title: '3. Template Design', desc: 'Compose messages, merge dynamic tags & attach PDF documents' },
    { title: '4. Message Dispatch', desc: 'Instant one-on-one delivery or high-volume bulk broadcast' },
    { title: '5. Logs & Analytics', desc: 'Monitor delivery status, open rates, credits & bounce logs' }
  ]
});

addFeatureCards(slide8, {
  y: 3.0, h: 1.55,
  cards: [
    {
      title: 'WhatsApp Business Cloud API',
      accentColor: COLORS.emeraldSuccess,
      items: [
        { bold: 'Official Cloud API Support', desc: 'High-reliability Meta verified WhatsApp Business integration.' },
        { bold: 'Approved Notification Templates', desc: 'Send automated transactional alerts, reminders, and greetings.' },
        { bold: 'Two-Way Live Customer Chat', desc: 'Interact with prospects and customers directly inside the unified inbox.' }
      ]
    },
    {
      title: 'SMS Gateway & Email Marketing',
      accentColor: COLORS.roseRed,
      items: [
        { bold: 'DLT-Compliant High-Speed SMS', desc: 'Instant OTPs, service updates, and promotional outreach.' },
        { bold: 'Rich HTML Email Campaigns', desc: 'Send branded newsletters, announcements, and document attachments.' },
        { bold: 'Unified Delivery Dashboard', desc: 'Live monitoring of credit balances, open rates, and channel delivery logs.' }
      ]
    }
  ]
});

addImpactBar(slide8, {
  text: 'Functions as a standalone omnichannel messaging platform with 98% open rates, eliminating external bulk messaging tools.'
});

/* =========================================================================
   SLIDE 9: PLATFORM GOVERNANCE & MULTI-TENANCY
   ========================================================================= */
const slide9 = ppt.addSlide();
slide9.background = { color: COLORS.bgLight };
addLightHeader(slide9, 'Platform Architecture', 'Enterprise Security, Multi-Tenancy & Module Enablement', 'Granular control over which applications are activated per tenant, subsidiary, or user role.');

addFeatureCards(slide9, {
  y: 1.5, h: 2.9,
  cards: [
    {
      title: 'Independent Module Activation',
      accentColor: COLORS.primaryBlue,
      items: [
        { bold: 'Modular Feature Toggles', desc: 'Activate only the modules your organization requires (e.g. HRMS only).' },
        { bold: 'Zero Bloat Interface', desc: 'Users only see the navigation menus and screens for their licensed modules.' },
        { bold: 'Pay-As-You-Grow', desc: 'Easily activate additional modules later as your organizational needs expand.' }
      ]
    },
    {
      title: 'Multi-Tenant Data Isolation',
      accentColor: COLORS.purpleAccent,
      items: [
        { bold: 'Strict Database Separation', desc: 'Every record is strictly tied to tenant_id, preventing cross-company leakage.' },
        { bold: 'Role-Based Access (RBAC)', desc: 'Granular permissions per module: View, Create, Edit, or Administer.' },
        { bold: 'Immutable Audit Trail', desc: 'Comprehensive logging of all logins, changes, and financial activities.' }
      ]
    },
    {
      title: 'Flexible Deployment Options',
      accentColor: COLORS.emeraldSuccess,
      items: [
        { bold: 'On-Premise Private Server', desc: 'Deploy within your own corporate datacenter for strict internal data sovereignty.' },
        { bold: 'Cloud Ready (AWS / Azure)', desc: 'Host on high-availability cloud infrastructure for anytime, anywhere access.' },
        { bold: 'High Performance Stack', desc: 'Reactive modern web frontend with optimized backend processing.' }
      ]
    }
  ]
});

addImpactBar(slide9, {
  text: 'Ensures bank-grade data security with zero forced cross-dependencies between modules.'
});

/* =========================================================================
   SLIDE 10: PROVEN BUSINESS VALUE & IMPLEMENTATION
   ========================================================================= */
const slide10 = ppt.addSlide();
slide10.background = { color: COLORS.bgDark };

// Header Tag
slide10.addShape(ppt.ShapeType.rect, {
  x: 0.8, y: 0.45, w: 3.2, h: 0.28,
  fill: { color: '161F30' },
  line: { color: COLORS.cyanNeon, width: 1 },
  rectRadius: 0.08
});
slide10.addText('STANDALONE SUITE ADVANTAGES', {
  x: 0.8, y: 0.45, w: 3.2, h: 0.28,
  fontSize: 9, bold: true, color: COLORS.cyanNeon,
  align: 'center', valign: 'middle'
});

slide10.addText('Autonomous Power with Enterprise Scale', {
  x: 0.8, y: 0.8, w: 8.4, h: 0.42,
  fontSize: 22, bold: true, color: COLORS.textLight
});

slide10.addText('Why enterprises choose Dhurandhar ERP’s independent application architecture.', {
  x: 0.8, y: 1.25, w: 8.4, h: 0.28,
  fontSize: 11, color: COLORS.textMuted
});

// 4 Metric Scorecards
const impactMetrics = [
  { val: '100%', label: 'Modular Independence', desc: 'No forced dependencies across different apps' },
  { val: '-60%', label: 'Software Spend', desc: 'Replace costly single-purpose tools with 1 suite' },
  { val: '30 Mins', label: 'Monthly Payroll Run', desc: 'Automated HRMS attendance-to-payslip engine' },
  { val: '+35%', label: 'Sales Velocity', desc: 'Faster lead-to-close turnaround in CRM' }
];

impactMetrics.forEach((m, idx) => {
  const colX = 0.8 + idx * 2.15;
  slide10.addShape(ppt.ShapeType.rect, {
    x: colX, y: 1.65, w: 2.0, h: 1.25,
    fill: { color: COLORS.bgCardDark },
    line: { color: '334155', width: 1 },
    rectRadius: 0.08
  });
  slide10.addText(m.val, {
    x: colX, y: 1.75, w: 2.0, h: 0.4,
    fontSize: 22, bold: true, color: COLORS.cyanNeon,
    align: 'center', valign: 'middle'
  });
  slide10.addText(m.label, {
    x: colX + 0.1, y: 2.18, w: 1.8, h: 0.25,
    fontSize: 10.5, bold: true, color: COLORS.textLight,
    align: 'center'
  });
  slide10.addText(m.desc, {
    x: colX + 0.1, y: 2.45, w: 1.8, h: 0.35,
    fontSize: 8.5, color: COLORS.textMuted,
    align: 'center'
  });
});

// Implementation Roadmap
slide10.addShape(ppt.ShapeType.rect, {
  x: 0.8, y: 3.1, w: 8.4, h: 1.5,
  fill: { color: COLORS.bgCardDark },
  line: { color: '334155', width: 1 },
  rectRadius: 0.08
});

slide10.addText('FLEXIBLE IMPLEMENTATION ROADMAP', {
  x: 1.0, y: 3.2, w: 8.0, h: 0.25,
  fontSize: 10, bold: true, color: COLORS.primaryBlue
});

const roadmapWeeks = [
  { week: 'PHASE 01', title: 'Select Applications', desc: 'Choose only the specific modules your organization wants to deploy.' },
  { week: 'PHASE 02', title: 'Data Migration', desc: 'Import your existing master records (contacts, products, employees, accounts).' },
  { week: 'PHASE 03', title: 'Team Onboarding', desc: 'Dedicated training for your department users on their specific module.' },
  { week: 'PHASE 04', title: 'Live Operations', desc: 'Autonomous daily operations with dedicated technical support.' }
];

roadmapWeeks.forEach((r, idx) => {
  const colX = 1.0 + idx * 2.05;
  slide10.addText(r.week, {
    x: colX, y: 3.5, w: 1.9, h: 0.2,
    fontSize: 8.5, bold: true, color: COLORS.emeraldSuccess
  });
  slide10.addText(r.title, {
    x: colX, y: 3.7, w: 1.9, h: 0.25,
    fontSize: 10, bold: true, color: COLORS.textLight
  });
  slide10.addText(r.desc, {
    x: colX, y: 3.95, w: 1.9, h: 0.55,
    fontSize: 8, color: COLORS.textMuted
  });
});

// Bottom Bar
slide10.addShape(ppt.ShapeType.rect, {
  x: 0.8, y: 4.8, w: 8.4, h: 0.45,
  fill: { color: COLORS.primaryBlue },
  rectRadius: 0.08
});
slide10.addText('DHURANDHAR ERP SYSTEM  |  MODULAR BY DESIGN, POWERFUL BY CHOICE', {
  x: 0.8, y: 4.8, w: 8.4, h: 0.45,
  fontSize: 10.5, bold: true, color: COLORS.textLight,
  align: 'center', valign: 'middle'
});

/* =========================================================================
   GENERATE & WRITE PPTX FILE TO ROOT DIRECTORY
   ========================================================================= */
const primaryPath = path.resolve(__dirname, 'Dhurandhar_ERP_System.pptx');
const fallbackPath = path.resolve(__dirname, 'Dhurandhar_ERP_System_v2.pptx');

console.log(`Attempting to save presentation...`);

ppt.writeFile({ fileName: primaryPath })
  .then(() => {
    console.log(`SUCCESS: Created at: ${primaryPath}`);
  })
  .catch((err) => {
    if (err.code === 'EBUSY') {
      console.warn(`NOTICE: ${primaryPath} is currently open/locked in PowerPoint.`);
      console.log(`Saving to alternative file: ${fallbackPath}...`);
      return ppt.writeFile({ fileName: fallbackPath }).then(() => {
        console.log(`SUCCESS: Created updated presentation at: ${fallbackPath}`);
      });
    }
    console.error('ERROR creating PowerPoint:', err);
    process.exit(1);
  });
