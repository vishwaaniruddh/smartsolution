import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
const pptxgen = require('./frontend/node_modules/pptxgenjs');

const ppt = new pptxgen();
ppt.layout = 'LAYOUT_16x9';
ppt.author = 'SmartSolution ERP Team';
ppt.company = 'SmartSolution Technologies';
ppt.title = 'SmartSolution ERP Client Showcase';
ppt.subject = 'Enterprise Resource Planning Suite Overview';

// Color Palette Constants
const COLORS = {
  navyDark: '0F172A',
  slateDark: '1E293B',
  slateMuted: '64748B',
  slateLight: 'F1F5F9',
  cardBg: 'FFFFFF',
  cardBorder: 'CBD5E1',
  bluePrimary: '2563EB',
  blueDark: '1D4ED8',
  cyanAccent: '0891B2',
  emeraldGreen: '059669',
  greenBg: 'ECFDF5',
  amberWarning: 'D97706',
  purpleAccent: '7C3AED',
  textMain: '0F172A',
  textSecondary: '475569',
  textWhite: 'FFFFFF'
};

// Helper to add standard slide header & footer
function addSlideChrome(slide, moduleTag, title, subtitle) {
  // Top Banner Pill / Module Tag
  slide.addShape(ppt.ShapeType.rect, {
    x: 0.8, y: 0.4, w: 2.8, h: 0.28,
    fill: { color: COLORS.slateLight },
    line: { color: COLORS.bluePrimary, width: 1 },
    rectRadius: 0.1
  });
  slide.addText(moduleTag.toUpperCase(), {
    x: 0.8, y: 0.4, w: 2.8, h: 0.28,
    fontSize: 9, bold: true, color: COLORS.bluePrimary,
    align: 'center', valign: 'middle'
  });

  // Slide Title
  slide.addText(title, {
    x: 0.8, y: 0.72, w: 8.4, h: 0.45,
    fontSize: 20, bold: true, color: COLORS.navyDark,
    valign: 'top'
  });

  // Slide Subtitle
  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.8, y: 1.15, w: 8.4, h: 0.3,
      fontSize: 11, color: COLORS.textSecondary,
      valign: 'top'
    });
  }

  // Bottom Footer
  slide.addShape(ppt.ShapeType.line, {
    x: 0.8, y: 5.2, w: 8.4, h: 0,
    line: { color: 'E2E8F0', width: 0.8 }
  });
  slide.addText('SmartSolution Next-Gen Enterprise ERP  |  Confidential Client Presentation', {
    x: 0.8, y: 5.25, w: 6.0, h: 0.25,
    fontSize: 8.5, color: COLORS.slateMuted, valign: 'middle'
  });
}

// Helper to create an executive card
function addCard(slide, { x, y, w, h, title, items, tag, tagColor }) {
  // Card Container
  slide.addShape(ppt.ShapeType.rect, {
    x, y, w, h,
    fill: { color: COLORS.cardBg },
    line: { color: COLORS.cardBorder, width: 1 },
    rectRadius: 0.1
  });

  // Optional Card Header Pill
  if (tag) {
    slide.addShape(ppt.ShapeType.rect, {
      x: x + 0.2, y: y + 0.18, w: 1.5, h: 0.22,
      fill: { color: 'F1F5F9' },
      line: { color: tagColor || COLORS.bluePrimary, width: 0.8 },
      rectRadius: 0.08
    });
    slide.addText(tag, {
      x: x + 0.2, y: y + 0.18, w: 1.5, h: 0.22,
      fontSize: 8, bold: true, color: tagColor || COLORS.bluePrimary,
      align: 'center', valign: 'middle'
    });
  }

  // Card Title
  const titleY = tag ? y + 0.45 : y + 0.2;
  slide.addText(title, {
    x: x + 0.2, y: titleY, w: w - 0.4, h: 0.35,
    fontSize: 13, bold: true, color: COLORS.navyDark,
    valign: 'top'
  });

  // Bullet items
  const startY = titleY + 0.35;
  const itemTexts = items.map(it => [
    { text: it.bold + ': ', options: { bold: true, color: COLORS.navyDark, fontSize: 10 } },
    { text: it.desc, options: { bold: false, color: COLORS.textSecondary, fontSize: 10 } }
  ]);

  slide.addText(
    itemTexts.flat(),
    {
      x: x + 0.2, y: startY, w: w - 0.4, h: h - (startY - y) - 0.15,
      bullet: { type: 'bullet', code: '2022' },
      paraSpaceAfter: 6,
      valign: 'top'
    }
  );
}

// Helper for Bottom ROI banner
function addRoiBanner(slide, { x = 0.8, y = 4.45, w = 8.4, h = 0.65, title = "BUSINESS ROI & VALUE IMPACT", text }) {
  slide.addShape(ppt.ShapeType.rect, {
    x, y, w, h,
    fill: { color: COLORS.greenBg },
    line: { color: COLORS.emeraldGreen, width: 1 },
    rectRadius: 0.08
  });
  slide.addText([
    { text: title + ' — ', options: { bold: true, color: COLORS.emeraldGreen, fontSize: 9.5 } },
    { text: text, options: { bold: false, color: COLORS.slateDark, fontSize: 9.5 } }
  ], {
    x: x + 0.2, y, w: w - 0.4, h,
    valign: 'middle'
  });
}

/* =========================================================================
   SLIDE 1: COVER SLIDE
   ========================================================================= */
const slide1 = ppt.addSlide();
slide1.background = { color: COLORS.navyDark };

// Decorative backdrop shapes
slide1.addShape(ppt.ShapeType.rect, {
  x: 0, y: 0, w: 0.25, h: 5.625,
  fill: { color: COLORS.bluePrimary }
});

slide1.addShape(ppt.ShapeType.rect, {
  x: 0.8, y: 1.0, w: 3.2, h: 0.32,
  fill: { color: '1E293B' },
  line: { color: COLORS.cyanAccent, width: 1 },
  rectRadius: 0.1
});
slide1.addText('ENTERPRISE RESOURCE PLANNING (ERP)', {
  x: 0.8, y: 1.0, w: 3.2, h: 0.32,
  fontSize: 9.5, bold: true, color: COLORS.cyanAccent,
  align: 'center', valign: 'middle'
});

slide1.addText('SmartSolution ERP', {
  x: 0.8, y: 1.45, w: 8.4, h: 0.9,
  fontSize: 34, bold: true, color: COLORS.textWhite
});

slide1.addText('Unified Business Operating System for High-Growth Enterprises', {
  x: 0.8, y: 2.35, w: 8.4, h: 0.5,
  fontSize: 15, color: '94A3B8'
});

// Pillars bar
const pillars = [
  '1. Leads (Sales CRM)',
  '2. Core Accounting',
  '3. Full-Suite HRMS',
  '4. Inventory & Supply',
  '5. Service Desk',
  '6. Unified Messaging'
];
pillars.forEach((p, idx) => {
  const colX = 0.8 + (idx % 3) * 2.85;
  const rowY = 3.1 + Math.floor(idx / 3) * 0.7;
  slide1.addShape(ppt.ShapeType.rect, {
    x: colX, y: rowY, w: 2.7, h: 0.55,
    fill: { color: '1E293B' },
    line: { color: '334155', width: 1 },
    rectRadius: 0.08
  });
  slide1.addText(p, {
    x: colX + 0.15, y: rowY, w: 2.4, h: 0.55,
    fontSize: 11, bold: true, color: COLORS.textWhite,
    valign: 'middle'
  });
});

slide1.addText('Confidential Commercial Proposal  |  Prepared for Client Evaluation', {
  x: 0.8, y: 4.85, w: 8.4, h: 0.3,
  fontSize: 9.5, color: '64748B'
});

/* =========================================================================
   SLIDE 2: EXECUTIVE ARCHITECTURE & ECOSYSTEM
   ========================================================================= */
const slide2 = ppt.addSlide();
slide2.background = { color: COLORS.slateLight };
addSlideChrome(slide2, 'Platform Overview', 'Connected Architecture: Eliminating Departmental Silos', 'How data flows effortlessly between Sales, Finance, HR, Logistics, Support & Communications.');

addCard(slide2, {
  x: 0.8, y: 1.55, w: 2.65, h: 2.7,
  tag: 'FRONT OFFICE', tagColor: COLORS.bluePrimary,
  title: 'Customer Growth Engine',
  items: [
    { bold: 'Leads & Sales CRM', desc: 'Omnichannel prospect tracking, delegation & visual Kanban pipeline.' },
    { bold: 'Unified Messaging', desc: 'WhatsApp API, SMS gateway & automated customer emails.' },
    { bold: 'Service Desk', desc: 'SLA-backed ticketing, client issue resolution & agent desks.' }
  ]
});

addCard(slide2, {
  x: 3.65, y: 1.55, w: 2.7, h: 2.7,
  tag: 'OPERATIONS', tagColor: COLORS.purpleAccent,
  title: 'Supply Chain & Workforce',
  items: [
    { bold: 'Smart Inventory', desc: 'Multi-warehouse stock, reorder levels, SKU barcodes & courier tracking.' },
    { bold: 'Complete HRMS', desc: 'Employee records, attendance biometric logs, leaves & asset allocation.' },
    { bold: 'Procurement & Orders', desc: 'Purchase orders (PO) to vendors and sales orders (SO) dispatch.' }
  ]
});

addCard(slide2, {
  x: 6.55, y: 1.55, w: 2.65, h: 2.7,
  tag: 'FINANCE CORE', tagColor: COLORS.emeraldGreen,
  title: 'Real-Time Financial Control',
  items: [
    { bold: 'Chart of Accounts', desc: '5-category standard ledger structure with sub-account hierarchy.' },
    { bold: 'Automated Billing', desc: 'Sales-to-Invoice conversion, vendor bill match & reconciliation.' },
    { bold: 'Automated Payroll', desc: 'Attendance-linked salary computation, deductions & PDF payslips.' }
  ]
});

addRoiBanner(slide2, {
  text: 'Replaces 5+ disconnected third-party software subscriptions with ONE unified database, cutting software licensing costs by up to 60%.'
});

/* =========================================================================
   SLIDE 3: LEADS (SALES CRM) - PART 1
   ========================================================================= */
const slide3 = ppt.addSlide();
slide3.background = { color: COLORS.slateLight };
addSlideChrome(slide3, 'Module 01 / 06 : Leads & Sales CRM', 'Lead Intake, Delegation & Visual Pipeline Management', 'Accelerate lead-to-opportunity velocity with automated routing and interactive boards.');

addCard(slide3, {
  x: 0.8, y: 1.55, w: 4.05, h: 2.7,
  tag: 'INTAKE & DELEGATION', tagColor: COLORS.bluePrimary,
  title: 'Lead Capture & Territory Assignment',
  items: [
    { bold: 'Multi-Source Capture', desc: 'Track inquiries from Website, LinkedIn, Referrals, Campaigns, and Events.' },
    { bold: 'Adaptive Industry Fields', desc: 'Configurable lead schemas (Company Size, Sector, Requirements) via LeadFormResolver.' },
    { bold: 'Formal Delegation Workflow', desc: 'Managers route leads to agents; agents review and mark Pending, Accepted, or Rejected.' },
    { bold: 'Role-Based My-Leads', desc: 'Dedicated workspace for Sales Associates to focus exclusively on their assigned opportunities.' }
  ]
});

addCard(slide3, {
  x: 5.15, y: 1.55, w: 4.05, h: 2.7,
  tag: 'PIPELINE VISIBILITY', tagColor: COLORS.cyanAccent,
  title: 'Interactive Kanban & Deal Velocity',
  items: [
    { bold: 'Visual Stage Tracking', desc: 'Live drag-and-drop progression across New, Contacted, Qualified, Closed-Won, and Lost.' },
    { bold: 'Instant Value Aggregations', desc: 'Real-time column headers showing total deal pipeline volume per lifecycle phase.' },
    { bold: 'Activity Log Drawer', desc: 'Comprehensive timeline recording calls, meeting notes, emails, and client discussions.' },
    { bold: 'Sales Task Scheduler', desc: 'Assign follow-up reminders, proposal deadlines, and due dates tied directly to deals.' }
  ]
});

addRoiBanner(slide3, {
  text: 'Enforces 100% rep accountability with delegation approvals, reducing prospect response time by 45%.'
});

/* =========================================================================
   SLIDE 4: LEADS (SALES CRM) - PART 2
   ========================================================================= */
const slide4 = ppt.addSlide();
slide4.background = { color: COLORS.slateLight };
addSlideChrome(slide4, 'Module 01 / 06 : Leads & Sales CRM', 'Deal Finalization, Milestone Payments & Revenue BI', 'Transform winning opportunities into recognized revenue with audit-proof payment tracking.');

addCard(slide4, {
  x: 0.8, y: 1.55, w: 4.05, h: 2.7,
  tag: 'DEAL CLOSURE', tagColor: COLORS.emeraldGreen,
  title: 'Sales Finalization & Milestone Cashflow',
  items: [
    { bold: 'Deal Conversion Modal', desc: 'Formalize won deals with contract terms, signed values, and onboarding notes.' },
    { bold: 'Multi-Mode Payment Tracking', desc: 'Record partial deposits, installments, and full settlements via Bank Wire, UPI, or Cheque.' },
    { bold: 'Transaction Audit Trail', desc: 'Capture UTR/reference numbers, transaction dates, and remarks per payment event.' },
    { bold: 'Finance Synchronization', desc: 'Automatically pushes closed-won accounts into the Accounting Module for billing.' }
  ]
});

addCard(slide4, {
  x: 5.15, y: 1.55, w: 4.05, h: 2.7,
  tag: 'EXECUTIVE BI', tagColor: COLORS.blueDark,
  title: 'Revenue Analytics & Rep Leaderboards',
  items: [
    { bold: 'Executive Dashboard KPIs', desc: 'Real-time metrics for Pipeline Value, Conversion Rates, Average Deal Size, and Closed Deals.' },
    { bold: 'Monthly Revenue Curves', desc: 'Dynamic SVG performance charts comparing actual closed revenue against company benchmarks.' },
    { bold: 'Agent Performance Leaderboard', desc: 'Won vs. Open ratio per sales executive, driving transparency and performance appraisal.' },
    { bold: 'Channel ROI Breakdown', desc: 'Discover which marketing sources yield highest closed deal conversion rates.' }
  ]
});

addRoiBanner(slide4, {
  text: 'Eliminates revenue leakage between sales promises and bank receipts with verifiable transaction milestones.'
});

/* =========================================================================
   SLIDE 5: ACCOUNTING - PART 1
   ========================================================================= */
const slide5 = ppt.addSlide();
slide5.background = { color: COLORS.slateLight };
addSlideChrome(slide5, 'Module 02 / 06 : Core Accounting & Finance', 'Chart of Accounts, Journal Ledger & Transaction Control', 'GAAP/IFRS compliant double-entry accounting engine built for high-volume transactions.');

addCard(slide5, {
  x: 0.8, y: 1.55, w: 4.05, h: 2.7,
  tag: 'GENERAL LEDGER', tagColor: COLORS.bluePrimary,
  title: 'Master Chart of Accounts (COA)',
  items: [
    { bold: 'Standard 5-Category Structure', desc: 'Organized under Assets, Liabilities, Equity, Revenue, and Operating Expenses.' },
    { bold: 'Hierarchical Account Coding', desc: 'Nested sub-accounts with custom account codes for fine-grained departmental cost allocation.' },
    { bold: 'Real-Time Running Balances', desc: 'Live debit/credit summation updated instantly upon entry approval.' },
    { bold: 'Multi-Tenant Book Isolation', desc: 'Strict entity-level ledger segregation ensuring multi-branch compliance.' }
  ]
});

addCard(slide5, {
  x: 5.15, y: 1.55, w: 4.05, h: 2.7,
  tag: 'JOURNALS & AUDITING', tagColor: COLORS.purpleAccent,
  title: 'Journal Entries & Transaction Records',
  items: [
    { bold: 'Balanced Double-Entry Journal', desc: 'Enforces Debit = Credit balance validation before allowing posting.' },
    { bold: 'Automated Sub-Ledger Posting', desc: 'Invoices, vendor bills, and payroll runs post automatic journal entries.' },
    { bold: 'Transaction Audit Trail', desc: 'Detailed timestamp, user ID, reference tags, and supporting document attachments.' },
    { bold: 'Filter & Search Flexibility', desc: 'Instant search across dates, account codes, reference numbers, and voucher types.' }
  ]
});

addRoiBanner(slide5, {
  text: 'Guarantees 100% mathematical integrity across all financial records and reduces month-end closing time by 65%.'
});

/* =========================================================================
   SLIDE 6: ACCOUNTING - PART 2
   ========================================================================= */
const slide6 = ppt.addSlide();
slide6.background = { color: COLORS.slateLight };
addSlideChrome(slide6, 'Module 02 / 06 : Core Accounting & Finance', 'Client Invoices, Vendor Bills & Automated Financial Reports', 'End-to-end Accounts Receivable (AR), Accounts Payable (AP), and one-click financial statements.');

addCard(slide6, {
  x: 0.8, y: 1.55, w: 4.05, h: 2.7,
  tag: 'AR & AP ENGINE', tagColor: COLORS.emeraldGreen,
  title: 'Billing & Payable Workflows',
  items: [
    { bold: 'Tax-Compliant Invoicing', desc: 'Multi-item line items, customizable tax/GST rates, discounts, and payment terms.' },
    { bold: 'Automated Status Tracking', desc: 'Clear visibility across Draft, Sent, Partially Paid, Paid, and Overdue statuses.' },
    { bold: 'Vendor Bills & PO Matching', desc: 'Match vendor bills against procurement orders to prevent duplicate payments.' },
    { bold: 'Payment Reconciliation', desc: 'Record partial/full customer receipts and vendor payouts against outstanding balances.' }
  ]
});

addCard(slide6, {
  x: 5.15, y: 1.55, w: 4.05, h: 2.7,
  tag: 'FINANCIAL STATEMENTS', tagColor: COLORS.blueDark,
  title: 'Real-Time Financial Intelligence',
  items: [
    { bold: 'Profit & Loss Statement (P&L)', desc: 'Live net margin calculation comparing revenue streams against operational expenses.' },
    { bold: 'Balance Sheet Generation', desc: 'Instant financial position statement showing Assets = Liabilities + Shareholder Equity.' },
    { bold: 'Trial Balance Verification', desc: 'One-click verification of all debit and credit ledgers for audit readiness.' },
    { bold: 'Executive Cashflow Dashboard', desc: 'Interactive charts displaying monthly revenue, expenditure velocity, and net profit.' }
  ]
});

addRoiBanner(slide6, {
  text: 'Gives CFOs and business owners instant, audit-ready financial statements without waiting for external accounting agencies.'
});

/* =========================================================================
   SLIDE 7: HRMS - PART 1
   ========================================================================= */
const slide7 = ppt.addSlide();
slide7.background = { color: COLORS.slateLight };
addSlideChrome(slide7, 'Module 03 / 06 : Full-Suite HRMS', 'Employee Master, Department Structure & Asset Custody', 'Manage your most valuable asset from recruitment and onboarding to separation.');

addCard(slide7, {
  x: 0.8, y: 1.55, w: 4.05, h: 2.7,
  tag: 'ORGANIZATION MASTER', tagColor: COLORS.bluePrimary,
  title: 'Comprehensive Employee Directory',
  items: [
    { bold: 'Complete Employee Dossier', desc: 'Centralized repository of personal info, emergency contacts, bank details, and tax IDs.' },
    { bold: 'Department & Designation Matrix', desc: 'Hierarchical reporting lines, job titles, and cost center assignments.' },
    { bold: 'Document Vault', desc: 'Secure digital upload of contracts, educational certificates, ID proofs, and NDA agreements.' },
    { bold: 'Role-Based Self-Service', desc: 'Staff portal for updating personal info, viewing policies, and accessing documents.' }
  ]
});

addCard(slide7, {
  x: 5.15, y: 1.55, w: 4.05, h: 2.7,
  tag: 'ASSETS & TALENT', tagColor: COLORS.purpleAccent,
  title: 'Company Asset Management & Recruitment',
  items: [
    { bold: 'Hardware & Asset Custody', desc: 'Track laptops, mobile devices, monitors, and equipment assigned to staff.' },
    { bold: 'Serial Number & Warranty Auditing', desc: 'Log asset condition, serial numbers, warranty expiry dates, and return checklists.' },
    { bold: 'Recruitment & Job Openings', desc: 'Post job requisitions, track candidate application stages, and schedule interviews.' },
    { bold: 'Smooth Onboarding / Offboarding', desc: 'Automated asset collection checklists upon employee resignation.' }
  ]
});

addRoiBanner(slide7, {
  text: 'Prevents hardware asset loss during staff transitions and ensures 100% regulatory compliance for employee records.'
});

/* =========================================================================
   SLIDE 8: HRMS - PART 2
   ========================================================================= */
const slide8 = ppt.addSlide();
slide8.background = { color: COLORS.slateLight };
addSlideChrome(slide8, 'Module 03 / 06 : Full-Suite HRMS', 'Attendance Tracking, Leave Approval & Automated Payroll', 'From daily clock-ins to statutory salary disbursement with automated PDF payslip generation.');

addCard(slide8, {
  x: 0.8, y: 1.55, w: 4.05, h: 2.7,
  tag: 'TIME & ATTENDANCE', tagColor: COLORS.cyanAccent,
  title: 'Attendance Logs & Leave Management',
  items: [
    { bold: 'Daily Clock-In / Clock-Out', desc: 'Web portal and biometric timesheet logging with late-in / early-exit detection.' },
    { bold: 'Leave Quota & Balance Tracking', desc: 'Automated calculation of Paid Leave, Sick Leave, Casual Leave, and Compensatory Offs.' },
    { bold: 'Multi-Level Approval Workflow', desc: 'Managers receive instant leave requests with approve/reject action buttons.' },
    { bold: 'Organization Holiday Calendar', desc: 'Centralized company holiday schedules accessible by all team members.' }
  ]
});

addCard(slide8, {
  x: 5.15, y: 1.55, w: 4.05, h: 2.7,
  tag: 'PAYROLL AUTOMATION', tagColor: COLORS.emeraldGreen,
  title: 'One-Click Payroll & PDF Payslips',
  items: [
    { bold: 'Attendance-Linked Salary Calc', desc: 'Prorated net salary computation based automatically on approved work days and leaves.' },
    { bold: 'Configurable Allowances & Deductions', desc: 'HRA, Special Allowances, PF, Professional Tax, Health Insurance, and TDS deductions.' },
    { bold: 'Professional Payslip Generation', desc: 'Downloadable, branded PDF salary slips ready for employee self-service download.' },
    { bold: 'Automatic Journal Entry Sync', desc: 'Posts total payroll cost directly into the Accounting Ledger under salary expense.' }
  ]
});

addRoiBanner(slide8, {
  text: 'Cuts monthly payroll processing time from 4 days to 30 minutes while eliminating manual calculation discrepancies.'
});

/* =========================================================================
   SLIDE 9: INVENTORY & SUPPLY CHAIN - PART 1
   ========================================================================= */
const slide9 = ppt.addSlide();
slide9.background = { color: COLORS.slateLight };
addSlideChrome(slide9, 'Module 04 / 06 : Smart Inventory & Logistics', 'Multi-Warehouse Stock Control & Catalog Management', 'Real-time SKU visibility across multiple locations with automated replenishment triggers.');

addCard(slide9, {
  x: 0.8, y: 1.55, w: 4.05, h: 2.7,
  tag: 'CATALOG & SKU', tagColor: COLORS.bluePrimary,
  title: 'Product Catalog & Valuation',
  items: [
    { bold: 'Item Master & Barcode/SKU', desc: 'Unique SKU codes, category taxonomy, cost price, and markup selling price.' },
    { bold: 'Real-Time Stock Valuation', desc: 'Live total asset value computation based on current inventory on hand.' },
    { bold: 'Minimum Reorder Thresholds', desc: 'Configurable low-stock warning levels preventing stockouts on best-selling items.' },
    { bold: 'Bulk Catalog Import/Export', desc: 'Excel/CSV bulk upload tools to synchronize thousands of items in minutes.' }
  ]
});

addCard(slide9, {
  x: 5.15, y: 1.55, w: 4.05, h: 2.7,
  tag: 'MULTI-LOCATION', tagColor: COLORS.purpleAccent,
  title: 'Multi-Warehouse & Audit Control',
  items: [
    { bold: 'Multi-Warehouse Management', desc: 'Track stock across central depots, branch warehouses, and retail retail floors.' },
    { bold: 'Inter-Warehouse Transfers', desc: 'Move inventory between warehouses with in-transit tracking and receipt sign-offs.' },
    { bold: 'Stock Adjustment Logs', desc: 'Audit trails for shrinkage, damage, returns, or manual inventory counts.' },
    { bold: 'Capacity & Space Utilization', desc: 'Monitor storage capacity, bin assignments, and warehouse performance.' }
  ]
});

addRoiBanner(slide9, {
  text: 'Reduces holding costs by 22% and completely eliminates stockouts with proactive automated reorder warnings.'
});

/* =========================================================================
   SLIDE 10: INVENTORY & SUPPLY CHAIN - PART 2
   ========================================================================= */
const slide10 = ppt.addSlide();
slide10.background = { color: COLORS.slateLight };
addSlideChrome(slide10, 'Module 04 / 06 : Smart Inventory & Logistics', 'Procurement (PO), Fulfillment (SO) & Courier Tracking', 'Complete supply chain execution from vendor quotation to customer doorstep delivery.');

addCard(slide10, {
  x: 0.8, y: 1.55, w: 4.05, h: 2.7,
  tag: 'PROCUREMENT & SALES', tagColor: COLORS.emeraldGreen,
  title: 'Purchase & Sales Order Lifecycle',
  items: [
    { bold: 'Vendor Master & Rating', desc: 'Manage supplier agreements, contact persons, payment terms, and delivery performance.' },
    { bold: 'Purchase Orders (PO)', desc: 'Generate purchase orders, approve requisitions, and record Goods Received Notes (GRN).' },
    { bold: 'Sales Orders (SO)', desc: 'Convert winning client deals into formal delivery orders with stock reservation.' },
    { bold: 'Auto Stock Deductions', desc: 'Real-time deduction of warehouse inventory immediately upon order dispatch.' }
  ]
});

addCard(slide10, {
  x: 5.15, y: 1.55, w: 4.05, h: 2.7,
  tag: 'LOGISTICS & DISPATCH', tagColor: COLORS.blueDark,
  title: 'Courier Integration & Dispatch Tracker',
  items: [
    { bold: 'Courier Partner Integration', desc: 'Manage assignments across BlueDart, Delhivery, FedEx, DHL, and local couriers.' },
    { bold: 'Air Waybill (AWB) Tracking', desc: 'Attach shipment tracking numbers, shipping dates, and estimated arrival windows.' },
    { bold: 'Real-Time Delivery Milestones', desc: 'Status tracking: Dispatched, In-Transit, Out for Delivery, and Delivered.' },
    { bold: 'Customer Notification Sync', desc: 'Trigger automated WhatsApp/SMS dispatch alerts containing tracking links.' }
  ]
});

addRoiBanner(slide10, {
  text: 'Speeds up order-to-cash turnaround by 30% and keeps customers proactively informed at every shipping milestone.'
});

/* =========================================================================
   SLIDE 11: SERVICE DESK & CUSTOMER SUPPORT - PART 1
   ========================================================================= */
const slide11 = ppt.addSlide();
slide11.background = { color: COLORS.slateLight };
addSlideChrome(slide11, 'Module 05 / 06 : Enterprise Service Desk', 'Omnichannel Ticketing, Priority Routing & SLA Enforcement', 'Deliver exceptional post-sales support that turns first-time buyers into lifetime loyal clients.');

addCard(slide11, {
  x: 0.8, y: 1.55, w: 4.05, h: 2.7,
  tag: 'TICKET ENGINE', tagColor: COLORS.bluePrimary,
  title: 'Multi-Channel Ticket Capture & Queues',
  items: [
    { bold: 'Unified Inbound Tickets', desc: 'Capture customer complaints and service requests from Portal, Email, and WhatsApp.' },
    { bold: 'Priority Categorization', desc: 'Four-tier priority matrix: Low, Medium, High, and Critical / Urgent.' },
    { bold: 'Category & Department Queues', desc: 'Route tickets directly to Technical, Billing, Logistics, or IT Support teams.' },
    { bold: 'My-Tickets Dedicated View', desc: 'Support agents have clean, uncluttered views of their personal assigned workload.' }
  ]
});

addCard(slide11, {
  x: 5.15, y: 1.55, w: 4.05, h: 2.7,
  tag: 'SLA GOVERNANCE', tagColor: COLORS.amberWarning,
  title: 'SLA Tracking & Escalation Protocols',
  items: [
    { bold: 'First Response Time SLAs', desc: 'Automated countdown timers ensuring reps reply within contractual windows.' },
    { bold: 'Resolution Target Timers', desc: 'Visual warnings when a ticket nears its SLA breach deadline.' },
    { bold: 'Supervisory Escalation Alerts', desc: 'Overdue tickets automatically flag management for re-assignment or intervention.' },
    { bold: 'Customer Satisfaction (CSAT)', desc: 'Post-resolution client feedback ratings to measure support department quality.' }
  ]
});

addRoiBanner(slide11, {
  text: 'Prevents customer churn with strict SLA countdowns, elevating First-Contact Resolution (FCR) by over 40%.'
});

/* =========================================================================
   SLIDE 12: SERVICE DESK & CUSTOMER SUPPORT - PART 2
   ========================================================================= */
const slide12 = ppt.addSlide();
slide12.background = { color: COLORS.slateLight };
addSlideChrome(slide12, 'Module 05 / 06 : Enterprise Service Desk', 'Ticket Resolution Workspace & Support Analytics', 'Equip agents with a comprehensive 360-degree conversation workbench for swift resolutions.');

addCard(slide12, {
  x: 0.8, y: 1.55, w: 4.05, h: 2.7,
  tag: 'AGENT WORKBENCH', tagColor: COLORS.cyanAccent,
  title: 'Detailed Ticket Resolution Workspace',
  items: [
    { bold: 'Public Replies vs. Internal Notes', desc: 'Communicate with clients externally while logging confidential internal team notes.' },
    { bold: 'Full Conversation History', desc: 'Chronological timeline of all client interactions, file attachments, and status updates.' },
    { bold: 'One-Click Status Updates', desc: 'Transition tickets smoothly across Open, In-Progress, Pending Client, and Resolved.' },
    { bold: 'Customer Context Overlay', desc: 'View customer purchase history, open invoices, and assigned account manager on the same screen.' }
  ]
});

addCard(slide12, {
  x: 5.15, y: 1.55, w: 4.05, h: 2.7,
  tag: 'SUPPORT BI', tagColor: COLORS.emeraldGreen,
  title: 'Service Desk Analytics & Metrics',
  items: [
    { bold: 'Executive KPI Dashboard', desc: 'Monitor Total Tickets, Open Backlog, SLA Compliance Rate, and Average Resolution Time.' },
    { bold: 'Agent Productivity Metrics', desc: 'Evaluate tickets resolved per representative to recognize top-performing support stars.' },
    { bold: 'Root Cause Trend Analysis', desc: 'Identify recurring product defects or delivery issues to drive proactive product fixes.' },
    { bold: 'Executive Incident Reporting', desc: 'Exportable support reports for quarterly client business reviews (QBR).' }
  ]
});

addRoiBanner(slide12, {
  text: 'Reduces average ticket handling time by 35% through consolidated customer context and internal collaboration notes.'
});

/* =========================================================================
   SLIDE 13: UNIFIED MESSAGING - PART 1
   ========================================================================= */
const slide13 = ppt.addSlide();
slide13.background = { color: COLORS.slateLight };
addSlideChrome(slide13, 'Module 06 / 06 : Unified Messaging & Communications', 'Omnichannel WhatsApp Business & SMS Gateway', 'Meet customers where they are with high-engagement instant communication channels.');

addCard(slide13, {
  x: 0.8, y: 1.55, w: 4.05, h: 2.7,
  tag: 'WHATSAPP SUITE', tagColor: COLORS.emeraldGreen,
  title: 'Official WhatsApp Business Integration',
  items: [
    { bold: 'Official Cloud API Support', desc: 'Enterprise-grade WhatsApp integration with Meta Business verification.' },
    { bold: 'Approved Pre-Set Templates', desc: 'Pre-approved message templates for payment reminders, shipping alerts, and welcoming.' },
    { bold: 'Two-Way Interactive Chat', desc: 'Live chat inbox allowing sales and support reps to engage prospects directly on WhatsApp.' },
    { bold: 'Broadcast Marketing Campaigns', desc: 'Send promotional announcements and seasonal offers to targeted customer segments.' }
  ]
});

addCard(slide13, {
  x: 5.15, y: 1.55, w: 4.05, h: 2.7,
  tag: 'SMS ENGINE', tagColor: COLORS.blueDark,
  title: 'High-Speed SMS Gateway Integration',
  items: [
    { bold: 'Transactional SMS Alerts', desc: 'Instant dispatch notifications, invoice receipts, and service ticket confirmations.' },
    { bold: 'DLT Registered Templates', desc: 'Full compliance with national telecom regulations (DLT registered headers and IDs).' },
    { bold: 'Bulk Promotional Messaging', desc: 'Launch high-volume SMS outreach campaigns with real-time delivery status reports.' },
    { bold: 'Delivery & Credit Analytics', desc: 'Live credit balance monitoring, delivery rate percentages, and bounce tracking.' }
  ]
});

addRoiBanner(slide13, {
  text: 'Achieves a 98% open rate with WhatsApp messaging compared to the standard 18% industry average for email alone.'
});

/* =========================================================================
   SLIDE 14: UNIFIED MESSAGING - PART 2
   ========================================================================= */
const slide14 = ppt.addSlide();
slide14.background = { color: COLORS.slateLight };
addSlideChrome(slide14, 'Module 06 / 06 : Unified Messaging & Communications', 'Email Marketing, Automated Triggers & Central Communications Hub', 'Complete communication governance with unified delivery logs across all 3 channels.');

addCard(slide14, {
  x: 0.8, y: 1.55, w: 4.05, h: 2.7,
  tag: 'EMAIL AUTOMATION', tagColor: COLORS.purpleAccent,
  title: 'Professional Email Engine & Campaigns',
  items: [
    { bold: 'SMTP / Cloud Mail Integration', desc: 'Connect Amazon SES, SendGrid, Mailgun, or corporate Office 365 / Google Workspace.' },
    { bold: 'Event-Driven ERP Notifications', desc: 'Automatically email PDF invoices to clients, payslips to staff, and POs to vendors.' },
    { bold: 'Rich HTML Campaign Designer', desc: 'Send polished company newsletters and promotional blasts with click/open analytics.' },
    { bold: 'Attachment & Document Dispatch', desc: 'One-click dispatch of formal quotation proposals directly from the CRM.' }
  ]
});

addCard(slide14, {
  x: 5.15, y: 1.55, w: 4.05, h: 2.7,
  tag: 'CENTRAL COMMUNICATIONS', tagColor: COLORS.cyanAccent,
  title: 'Unified Communication Dashboard',
  items: [
    { bold: 'Single-Pane Channel Metrics', desc: 'Monitor aggregated delivery volumes, failure logs, and costs across WhatsApp, SMS, and Email.' },
    { bold: 'Customer Interaction Timeline', desc: 'All sent messages log automatically into the prospect’s CRM activity drawer.' },
    { bold: 'Multi-Tenant Channel Routing', desc: 'Each subsidiary or tenant can configure their own distinct WhatsApp number and email domain.' },
    { bold: 'Opt-Out & Unsubscribe Management', desc: 'Compliant suppression lists preventing unwanted messaging to opted-out contacts.' }
  ]
});

addRoiBanner(slide14, {
  text: 'Eliminates reliance on fragmented third-party bulk messaging platforms with one unified native communications engine.'
});

/* =========================================================================
   SLIDE 15: SECURITY, MULTI-TENANCY & INFRASTRUCTURE
   ========================================================================= */
const slide15 = ppt.addSlide();
slide15.background = { color: COLORS.slateLight };
addSlideChrome(slide15, 'Enterprise Architecture', 'Security, Multi-Tenancy & High-Availability Infrastructure', 'Built from the ground up for bank-grade data security, scalability, and multi-entity operations.');

addCard(slide15, {
  x: 0.8, y: 1.55, w: 2.65, h: 2.7,
  tag: 'MULTI-TENANCY', tagColor: COLORS.bluePrimary,
  title: 'True Multi-Tenant Isolation',
  items: [
    { bold: 'Strict Data Segregation', desc: 'Every record is securely tied to tenant_id, ensuring zero cross-tenant data leakage.' },
    { bold: 'Branch / Subsidiary Setup', desc: 'Manage multiple companies or branches under one parent executive umbrella.' },
    { bold: 'Tenant Customization', desc: 'Custom logos, currency symbols, and tailored form fields per business unit.' }
  ]
});

addCard(slide15, {
  x: 3.65, y: 1.55, w: 2.7, h: 2.7,
  tag: 'GOVERNANCE', tagColor: COLORS.purpleAccent,
  title: 'Granular Role-Based Access (RBAC)',
  items: [
    { bold: 'Role Hierarchies', desc: 'SuperAdmin, Tenant Admin, Sales Reps, HR Officers, Accountants, and Support Desk.' },
    { bold: 'Field-Level Permissions', desc: 'Control who can view, edit, approve, or delete sensitive financial and HR records.' },
    { bold: 'Tamper-Proof Audit Logs', desc: 'Immutable activity tracking for all critical transactions and logins.' }
  ]
});

addCard(slide15, {
  x: 6.55, y: 1.55, w: 2.65, h: 2.7,
  tag: 'TECHNOLOGY', tagColor: COLORS.emeraldGreen,
  title: 'Modern & Scalable Tech Stack',
  items: [
    { bold: 'Lightning-Fast UI', desc: 'React modern frontend with instant search, reactive filters, and responsive design.' },
    { bold: 'RESTful API Architecture', desc: 'High-throughput PHP/MySQL backend built for 99.9% operational uptime.' },
    { bold: 'On-Premise or Cloud Ready', desc: 'Deploy on private enterprise servers or high-availability cloud infrastructure (AWS/Azure).' }
  ]
});

addRoiBanner(slide15, {
  text: 'Complies with enterprise security requirements, giving your IT leadership complete peace of mind.'
});

/* =========================================================================
   SLIDE 16: BUSINESS IMPACT & NEXT STEPS
   ========================================================================= */
const slide16 = ppt.addSlide();
slide16.background = { color: COLORS.navyDark };

// Header
slide16.addShape(ppt.ShapeType.rect, {
  x: 0.8, y: 0.5, w: 2.5, h: 0.28,
  fill: { color: '1E293B' },
  line: { color: COLORS.cyanAccent, width: 1 },
  rectRadius: 0.1
});
slide16.addText('BUSINESS TRANSFORMATION', {
  x: 0.8, y: 0.5, w: 2.5, h: 0.28,
  fontSize: 9, bold: true, color: COLORS.cyanAccent,
  align: 'center', valign: 'middle'
});

slide16.addText('Proven ROI & Implementation Roadmap', {
  x: 0.8, y: 0.85, w: 8.4, h: 0.45,
  fontSize: 22, bold: true, color: COLORS.textWhite
});

slide16.addText('Quantifiable operational gains and a frictionless 4-phase deployment plan.', {
  x: 0.8, y: 1.3, w: 8.4, h: 0.3,
  fontSize: 12, color: '94A3B8'
});

// 4 ROI Metric Boxes
const metrics = [
  { val: '+35%', label: 'Sales Conversion', desc: 'Faster lead response time and pipeline visibility' },
  { val: '-60%', label: 'Software Spend', desc: 'Replaced 5+ separate SaaS subscriptions into one ERP' },
  { val: '99.5%', label: 'Billing Accuracy', desc: 'Direct sales-to-invoice and purchase-to-bill sync' },
  { val: '30 Mins', label: 'Monthly Payroll', desc: 'Down from 4 manual spreadsheet days per month' }
];

metrics.forEach((m, idx) => {
  const colX = 0.8 + idx * 2.15;
  slide16.addShape(ppt.ShapeType.rect, {
    x: colX, y: 1.75, w: 2.0, h: 1.3,
    fill: { color: '1E293B' },
    line: { color: '334155', width: 1 },
    rectRadius: 0.08
  });
  slide16.addText(m.val, {
    x: colX, y: 1.85, w: 2.0, h: 0.45,
    fontSize: 22, bold: true, color: COLORS.cyanAccent,
    align: 'center', valign: 'middle'
  });
  slide16.addText(m.label, {
    x: colX + 0.1, y: 2.3, w: 1.8, h: 0.25,
    fontSize: 11, bold: true, color: COLORS.textWhite,
    align: 'center'
  });
  slide16.addText(m.desc, {
    x: colX + 0.1, y: 2.55, w: 1.8, h: 0.4,
    fontSize: 8.5, color: '94A3B8',
    align: 'center'
  });
});

// Implementation Roadmap bar
slide16.addShape(ppt.ShapeType.rect, {
  x: 0.8, y: 3.25, w: 8.4, h: 1.45,
  fill: { color: '1E293B' },
  line: { color: '334155', width: 1 },
  rectRadius: 0.08
});

slide16.addText('RAPID 4-WEEK ONBOARDING TIMELINE', {
  x: 1.0, y: 3.35, w: 8.0, h: 0.25,
  fontSize: 10, bold: true, color: COLORS.bluePrimary
});

const roadmap = [
  { week: 'WEEK 1', title: 'Setup & Migration', desc: 'Tenant provisioning, Chart of Accounts setup, and master data import.' },
  { week: 'WEEK 2', title: 'Workflows & Config', desc: 'Customizing lead forms, warehouse structures, and tax rules.' },
  { week: 'WEEK 3', title: 'Team Enablement', desc: 'Role-based hands-on staff training across Sales, HR, Accounts, and Logistics.' },
  { week: 'WEEK 4', title: 'Go-Live & Support', desc: 'Official system cutover with dedicated hypercare support.' }
];

roadmap.forEach((r, idx) => {
  const colX = 1.0 + idx * 2.05;
  slide16.addText(r.week, {
    x: colX, y: 3.65, w: 1.9, h: 0.2,
    fontSize: 9, bold: true, color: COLORS.emeraldGreen
  });
  slide16.addText(r.title, {
    x: colX, y: 3.85, w: 1.9, h: 0.25,
    fontSize: 10.5, bold: true, color: COLORS.textWhite
  });
  slide16.addText(r.desc, {
    x: colX, y: 4.1, w: 1.9, h: 0.5,
    fontSize: 8.5, color: '94A3B8'
  });
});

// Call to action bottom bar
slide16.addShape(ppt.ShapeType.rect, {
  x: 0.8, y: 4.85, w: 8.4, h: 0.45,
  fill: { color: COLORS.bluePrimary },
  rectRadius: 0.08
});
slide16.addText('SCHEDULE A TAILORED DEMO  |  Contact: sales@smartsolution.com  |  www.smartsolution.com', {
  x: 0.8, y: 4.85, w: 8.4, h: 0.45,
  fontSize: 11, bold: true, color: COLORS.textWhite,
  align: 'center', valign: 'middle'
});

/* =========================================================================
   SAVE PRESENTATION FILE IN ROOT FOLDER
   ========================================================================= */
const outputPath = path.resolve(__dirname, 'SmartSolution_ERP_Client_Pitch_Deck.pptx');
console.log(`Generating presentation to: ${outputPath}`);

ppt.writeFile({ fileName: outputPath })
  .then(() => {
    console.log(`SUCCESS: PowerPoint presentation created successfully at: ${outputPath}`);
  })
  .catch((err) => {
    console.error('ERROR creating PowerPoint:', err);
    process.exit(1);
  });
