import {
  LayoutDashboard, Users, GitBranch, UserCircle, BarChart3,
  Settings, UserCheck, CheckSquare, IndianRupee, Building, LayoutGrid,
  Clock, CalendarDays, Wallet, CalendarHeart, Warehouse, Truck, Package,
  ClipboardList, History, Upload, UserPlus, ShoppingBag, Laptop, Receipt,
  MessageSquare, Scale, Mail, Phone, Database, Zap, GitMerge,
  Sliders, Tag, Globe, ShieldAlert, Code2, Trophy, Bot, Timer, Briefcase,
  Shield, Ticket, MapPin
} from 'lucide-react-native';
import React from 'react';

export interface NavSubItem {
  to: string;
  label: string;
  icon: React.ComponentType<any>;
}

export type NavItem =
  | { isHeader: true; label: string }
  | { isDropdown: true; label: string; icon: React.ComponentType<any>; subItems: NavSubItem[] }
  | { isHeader?: false; isDropdown?: false; to: string; label: string; icon: React.ComponentType<any> };

export const adminNavItems: NavItem[] = [
  { isHeader: true, label: 'Sales Workspace' },
  { to: '/(app)/leads', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/(app)/leads/leads', icon: Users, label: 'Leads' },
  { to: '/(app)/leads/pipeline', icon: GitBranch, label: 'Sales Pipeline' },
  { to: '/(app)/leads/approvals', icon: ShieldAlert, label: 'Deal Approvals' },
  { to: '/(app)/leads/sales', icon: IndianRupee, label: 'Closed Deals' },
  { to: '/(app)/shared/contacts', icon: UserCircle, label: 'Contacts' },

  { isHeader: true, label: 'Performance & Insights' },
  { to: '/(app)/leads/leaderboard', icon: Trophy, label: 'Sales Leaderboard' },
  { to: '/(app)/leads/reports', icon: BarChart3, label: 'Reports & Analytics' },

  { isHeader: true, label: 'Lead Capture & Automation' },
  { to: '/(app)/leads/web-to-lead', icon: Code2, label: 'Web Forms' },
  { to: '/(app)/leads/lead-sources', icon: GitBranch, label: 'Lead Sources' },
  { to: '/(app)/leads/territories', icon: Globe, label: 'Territories & Routing' },
  { to: '/(app)/leads/workflows', icon: Zap, label: 'Automations' },
  { to: '/(app)/leads/auto-delegation', icon: Bot, label: 'Auto-Delegation' },
  { to: '/(app)/leads/mails', icon: Mail, label: 'Email Templates' },

  { isHeader: true, label: 'Administration' },
  {
    isDropdown: true,
    icon: Shield,
    label: 'CRM Settings',
    subItems: [
      { to: '/(app)/shared/users', icon: UserCheck, label: 'User Management' },
      { to: '/(app)/leads/custom-fields', icon: Sliders, label: 'Custom Fields' },
      { to: '/(app)/leads/tags', icon: Tag, label: 'Tags & Badges' },
      { to: '/(app)/leads/deduplicate', icon: GitMerge, label: 'Lead Deduplication' },
    ],
  },
  { to: '/(app)/shared/tracking-map', icon: MapPin, label: 'Live Location Map' },
  { to: '/(app)/shared/settings', icon: Settings, label: 'System Settings' },
];

export const saNavItems: NavItem[] = [
  { isHeader: true, label: 'My Workspace' },
  { to: '/(app)/leads/sa-dashboard', icon: LayoutDashboard, label: 'My Dashboard' },
  { to: '/(app)/leads/sa-leads', icon: Users, label: 'My Leads' },
  { to: '/(app)/leads/sa-pipeline', icon: GitBranch, label: 'My Pipeline' },
  { to: '/(app)/leads/approvals', icon: ShieldAlert, label: 'Deal Approvals' },
  { to: '/(app)/leads/sa-sales', icon: IndianRupee, label: 'My Won Deals' },
  { to: '/(app)/leads/tasks', icon: CheckSquare, label: 'My Tasks' },

  { isHeader: true, label: 'Performance' },
  { to: '/(app)/leads/leaderboard', icon: Trophy, label: 'Sales Leaderboard' },

  { isHeader: true, label: 'System' },
  { to: '/(app)/shared/tracking-map', icon: MapPin, label: 'Live Location Map' },
  { to: '/(app)/shared/settings', icon: Settings, label: 'Settings' },
];

export const superadminNavItems: NavItem[] = [
  { isHeader: true, label: 'Tenant Management' },
  { to: '/(app)/superadmin', icon: Building, label: 'Tenants' },
  { to: '/(app)/superadmin/users', icon: UserCheck, label: 'Tenant Users' },
  { to: '/(app)/superadmin/apps', icon: LayoutGrid, label: 'Apps & Licenses' },

  { isHeader: true, label: 'Analytics & Tools' },
  { to: '/(app)/superadmin/analytics', icon: BarChart3, label: 'Tenant Analytics' },
  { to: '/(app)/superadmin/comparison', icon: Scale, label: 'CRM Benchmarks' },
  { to: '/(app)/superadmin/db-sync', icon: Database, label: 'Database Sync' },
  { to: '/(app)/superadmin/contacts', icon: Users, label: 'Global Directory' },

  { isHeader: true, label: 'System' },
  { to: '/(app)/shared/tracking-map', icon: MapPin, label: 'Live Location Map' },
  { to: '/(app)/shared/settings', icon: Settings, label: 'System Settings' },
];

export const hrmsNavItems: NavItem[] = [
  { isHeader: true, label: 'HR Workspace' },
  { to: '/(app)/hrms', icon: LayoutDashboard, label: 'HR Dashboard' },

  { isHeader: true, label: 'Personnel & Payroll' },
  { to: '/(app)/hrms/employees', icon: Users, label: 'Employees' },
  { to: '/(app)/hrms/contractors', icon: Briefcase, label: 'Contractors & Vendors' },
  { to: '/(app)/hrms/attendance', icon: Clock, label: 'Attendance' },
  { to: '/(app)/hrms/overtime', icon: Timer, label: 'Overtime (OT)' },
  { to: '/(app)/hrms/leaves', icon: CalendarDays, label: 'Leave Requests' },
  { to: '/(app)/hrms/payroll', icon: Wallet, label: 'Payroll & Salaries' },
  { to: '/(app)/hrms/assets', icon: Laptop, label: 'Asset Management' },

  { isHeader: true, label: 'Hiring & Operations' },
  { to: '/(app)/hrms/recruitment', icon: UserPlus, label: 'Recruitment (ATS)' },
  { to: '/(app)/hrms/bulk-operations', icon: Upload, label: 'Bulk Operations' },

  { isHeader: true, label: 'Administration' },
  {
    isDropdown: true,
    icon: Shield,
    label: 'HR Settings',
    subItems: [
      { to: '/(app)/hrms/departments', icon: Building, label: 'Departments' },
      { to: '/(app)/hrms/holidays', icon: CalendarHeart, label: 'Holiday Calendar' },
      { to: '/(app)/hrms/payroll?tab=structures', icon: Sliders, label: 'Salary Structures' },
      { to: '/(app)/shared/users', icon: UserCheck, label: 'User Roles' },
    ],
  },
  { to: '/(app)/shared/tracking-map', icon: MapPin, label: 'Live Location Map' },
  { to: '/(app)/shared/settings', icon: Settings, label: 'Settings' },
];

export const hrmsEmployeeNavItems: NavItem[] = [
  { isHeader: true, label: 'Self Service' },
  { to: '/(app)/hrms', icon: LayoutDashboard, label: 'My Dashboard' },
  { to: '/(app)/hrms/attendance', icon: Clock, label: 'My Attendance' },
  { to: '/(app)/hrms/overtime', icon: Timer, label: 'My Overtime' },
  { to: '/(app)/hrms/leaves', icon: CalendarDays, label: 'My Leaves' },
  { to: '/(app)/hrms/payroll', icon: Wallet, label: 'My Payslips' },
  { to: '/(app)/hrms/assets', icon: Laptop, label: 'My IT Assets' },
  { to: '/(app)/hrms/holidays', icon: CalendarHeart, label: 'Holidays' },

  { isHeader: true, label: 'System' },
  { to: '/(app)/shared/tracking-map', icon: MapPin, label: 'Live Location Map' },
  { to: '/(app)/shared/settings', icon: Settings, label: 'Settings' },
];

export const inventoryNavItems: NavItem[] = [
  { isHeader: true, label: 'Overview' },
  { to: '/(app)/inventory', icon: LayoutDashboard, label: 'Dashboard' },

  { isHeader: true, label: 'Product & Stock' },
  { to: '/(app)/inventory/products', icon: Package, label: 'Product Catalog' },
  { to: '/(app)/inventory/warehouses', icon: Warehouse, label: 'Warehouses' },
  { to: '/(app)/inventory/logs', icon: History, label: 'Stock Movement Logs' },

  { isHeader: true, label: 'Orders & Partners' },
  { to: '/(app)/inventory/orders', icon: ClipboardList, label: 'Purchase Orders' },
  { to: '/(app)/inventory/sales-orders', icon: ShoppingBag, label: 'Sales Orders' },
  { to: '/(app)/inventory/suppliers', icon: Users, label: 'Suppliers' },

  { isHeader: true, label: 'Logistics & Ops' },
  { to: '/(app)/inventory/couriers', icon: Truck, label: 'Courier Tracker' },
  { to: '/(app)/inventory/bulk-operations', icon: Upload, label: 'Bulk Operations' },
  { to: '/(app)/shared/tracking-map', icon: MapPin, label: 'Live Location Map' },

  { isHeader: true, label: 'Administration' },
  {
    isDropdown: true,
    icon: Shield,
    label: 'Inventory Settings',
    subItems: [{ to: '/(app)/shared/users', icon: UserCheck, label: 'User Access' }],
  },
  { to: '/(app)/shared/settings', icon: Settings, label: 'Settings' },
];

export const accountingNavItems: NavItem[] = [
  { isHeader: true, label: 'Overview' },
  { to: '/(app)/accounting', icon: LayoutDashboard, label: 'Dashboard' },

  { isHeader: true, label: 'Transactions & Ledger' },
  { to: '/(app)/accounting/accounts', icon: Building, label: 'Chart of Accounts' },
  { to: '/(app)/accounting/journals', icon: ClipboardList, label: 'Journal Ledger' },
  { to: '/(app)/accounting/transactions', icon: Wallet, label: 'Bank Transactions' },

  { isHeader: true, label: 'Sales & Purchases' },
  { to: '/(app)/accounting/invoices', icon: Receipt, label: 'Invoices' },
  { to: '/(app)/accounting/bills', icon: ClipboardList, label: 'Supplier Bills' },
  { to: '/(app)/accounting/suppliers', icon: Users, label: 'Suppliers' },

  { isHeader: true, label: 'Financial Reports' },
  { to: '/(app)/accounting/reports', icon: BarChart3, label: 'Financial Statements' },
  { to: '/(app)/shared/tracking-map', icon: MapPin, label: 'Live Location Map' },

  { isHeader: true, label: 'Administration' },
  {
    isDropdown: true,
    icon: Shield,
    label: 'Accounting Settings',
    subItems: [{ to: '/(app)/shared/users', icon: UserCheck, label: 'User Access' }],
  },
  { to: '/(app)/shared/settings', icon: Settings, label: 'Settings' },
];

export const servicedeskNavItems: NavItem[] = [
  { isHeader: true, label: 'Overview' },
  { to: '/(app)/servicedesk', icon: LayoutDashboard, label: 'Dashboard' },

  { isHeader: true, label: 'Tickets' },
  { to: '/(app)/servicedesk/tickets', icon: Ticket, label: 'All Tickets' },
  { to: '/(app)/servicedesk/my-tickets', icon: MessageSquare, label: 'My Tickets' },
  { to: '/(app)/shared/tracking-map', icon: MapPin, label: 'Live Location Map' },

  { isHeader: true, label: 'Administration' },
  {
    isDropdown: true,
    icon: Shield,
    label: 'Service Settings',
    subItems: [{ to: '/(app)/shared/users', icon: UserCheck, label: 'Agents & Roles' }],
  },
  { to: '/(app)/shared/settings', icon: Settings, label: 'Settings' },
];

export const messagingNavItems: NavItem[] = [
  { isHeader: true, label: 'Overview' },
  { to: '/(app)/messaging', icon: LayoutDashboard, label: 'Dashboard' },

  { isHeader: true, label: 'Outreach Channels' },
  { to: '/(app)/messaging/mail', icon: Mail, label: 'Email Campaigns' },
  { to: '/(app)/messaging/whatsapp', icon: MessageSquare, label: 'WhatsApp Broadcast' },
  { to: '/(app)/messaging/sms', icon: Phone, label: 'SMS Outreach' },
  { to: '/(app)/shared/tracking-map', icon: MapPin, label: 'Live Location Map' },

  { isHeader: true, label: 'System' },
  { to: '/(app)/shared/settings', icon: Settings, label: 'Settings' },
];

export function inferActiveAppFromPath(pathname: string, fallbackApp: string | null): string {
  if (pathname.startsWith('/superadmin')) return 'superadmin';
  if (pathname.startsWith('/hrms')) return 'hrms';
  if (pathname.startsWith('/inventory')) return 'inventory';
  if (pathname.startsWith('/accounting')) return 'accounting';
  if (pathname.startsWith('/servicedesk')) return 'servicedesk';
  if (pathname.startsWith('/messaging')) return 'messaging';
  if (pathname.startsWith('/leads')) return 'crm';
  return fallbackApp || 'crm';
}

export function getNavItemsForWorkspace(role: string, activeApp: string): NavItem[] {
  if (role === 'Superadmin') return superadminNavItems;
  if (activeApp === 'hrms') {
    const isHRMSAdmin = ['Admin', 'Manager', 'Superadmin'].includes(role);
    return isHRMSAdmin ? hrmsNavItems : hrmsEmployeeNavItems;
  }
  if (activeApp === 'inventory') {
    const isInvAdmin = ['Admin', 'Manager', 'Superadmin'].includes(role);
    if (isInvAdmin) return inventoryNavItems;
    const allowedRoutes = new Set([
      '/(app)/inventory',
      '/(app)/inventory/products',
      '/(app)/inventory/sales-orders',
      '/(app)/inventory/couriers',
      '/(app)/shared/tracking-map',
      '/(app)/shared/settings',
    ]);
    return inventoryNavItems.filter(
      (item) => ('isHeader' in item && item.isHeader && item.label !== 'Administration') || ('to' in item && allowedRoutes.has(item.to))
    );
  }
  if (activeApp === 'accounting') return accountingNavItems;
  if (activeApp === 'servicedesk') return servicedeskNavItems;
  if (activeApp === 'messaging') return messagingNavItems;
  if (role === 'Sales Associate') return saNavItems;
  return adminNavItems;
}

export function getWorkspaceLabel(role: string, activeApp: string): string {
  if (role === 'Superadmin') return 'Superadmin Console';
  switch (activeApp) {
    case 'hrms':
      return 'HRMS Module';
    case 'inventory':
      return 'Inventory Module';
    case 'accounting':
      return 'Accounting Module';
    case 'servicedesk':
      return 'ServiceDesk Module';
    case 'messaging':
      return 'Messaging Module';
    default:
      return 'CRM & Leads Module';
  }
}

export function getHeaderTitle(pathname: string): string {
  if (pathname === '/leads') return 'CRM Dashboard Overview';
  if (pathname === '/leads/leads') return 'Leads Management';
  if (pathname === '/leads/pipeline') return 'Sales Pipeline';
  if (pathname === '/leads/approvals') return 'Deal Approval Requests';
  if (pathname === '/leads/sales') return 'Closed Deals & Revenue';
  if (pathname === '/leads/leaderboard') return 'Sales Performance Leaderboard';
  if (pathname === '/leads/reports') return 'Sales Reports & Analytics';
  if (pathname === '/leads/web-to-lead') return 'Web-to-Lead Forms';
  if (pathname === '/leads/lead-sources') return 'Lead Sources';
  if (pathname === '/leads/territories') return 'Territories & Routing';
  if (pathname === '/leads/workflows') return 'Workflow Automations';
  if (pathname === '/leads/auto-delegation') return 'Auto-Delegation';
  if (pathname === '/leads/mails') return 'Email Templates';
  if (pathname === '/leads/custom-fields') return 'Custom Fields';
  if (pathname === '/leads/tags') return 'Tags & Badges';
  if (pathname === '/leads/deduplicate') return 'Lead Deduplication';
  if (pathname === '/leads/sa-dashboard') return 'Sales Associate Dashboard';
  if (pathname === '/leads/sa-leads') return 'My Assigned Leads';
  if (pathname === '/leads/sa-pipeline') return 'My Sales Pipeline';
  if (pathname === '/leads/sa-sales') return 'My Won Deals';
  if (pathname === '/leads/tasks') return 'My Tasks & Follow-ups';

  if (pathname === '/hrms') return 'HR Dashboard Overview';
  if (pathname === '/hrms/employees') return 'Employee Directory';
  if (pathname === '/hrms/contractors') return 'Contractors & Vendors';
  if (pathname === '/hrms/attendance') return 'Attendance & Biometrics';
  if (pathname === '/hrms/overtime') return 'Overtime (OT) Management';
  if (pathname === '/hrms/leaves') return 'Leave Management';
  if (pathname === '/hrms/payroll') return 'Payroll & Salaries';
  if (pathname === '/hrms/payslip') return 'Salary Payslip';
  if (pathname === '/hrms/assets') return 'IT Asset Management';
  if (pathname === '/hrms/recruitment') return 'Recruitment (ATS)';
  if (pathname === '/hrms/bulk-operations') return 'Bulk Operations';
  if (pathname === '/hrms/departments') return 'Departments & Designations';
  if (pathname === '/hrms/holidays') return 'Holiday Calendar';

  if (pathname === '/inventory') return 'Inventory Dashboard';
  if (pathname === '/inventory/products') return 'Product Catalog';
  if (pathname === '/inventory/warehouses') return 'Warehouses';
  if (pathname === '/inventory/logs') return 'Stock Movement Logs';
  if (pathname === '/inventory/orders') return 'Purchase Orders';
  if (pathname === '/inventory/sales-orders') return 'Sales Orders';
  if (pathname === '/inventory/suppliers') return 'Suppliers';
  if (pathname === '/inventory/couriers') return 'Courier Tracker';
  if (pathname === '/inventory/bulk-operations') return 'Bulk Operations';

  if (pathname === '/accounting') return 'Accounting Dashboard';
  if (pathname === '/accounting/accounts') return 'Chart of Accounts';
  if (pathname === '/accounting/journals') return 'Journal Ledger';
  if (pathname === '/accounting/transactions') return 'Bank Transactions';
  if (pathname === '/accounting/invoices') return 'Invoices';
  if (pathname === '/accounting/bills') return 'Supplier Bills';
  if (pathname === '/accounting/suppliers') return 'Suppliers';
  if (pathname === '/accounting/reports') return 'Financial Statements';

  if (pathname === '/servicedesk') return 'ServiceDesk Dashboard';
  if (pathname === '/servicedesk/tickets') return 'All Support Tickets';
  if (pathname === '/servicedesk/my-tickets') return 'My Assigned Tickets';

  if (pathname === '/messaging') return 'Messaging Hub';
  if (pathname === '/messaging/mail') return 'Email Campaigns';
  if (pathname === '/messaging/whatsapp') return 'WhatsApp Broadcast';
  if (pathname === '/messaging/sms') return 'SMS Outreach';

  if (pathname === '/superadmin') return 'Tenant Management';
  if (pathname === '/superadmin/users') return 'Tenant Users';
  if (pathname === '/superadmin/apps') return 'Apps & Licenses';
  if (pathname === '/superadmin/analytics') return 'Tenant Analytics';
  if (pathname === '/superadmin/comparison') return 'CRM Benchmarks';
  if (pathname === '/superadmin/db-sync') return 'Database Sync';
  if (pathname === '/superadmin/contacts') return 'Global Directory';

  if (pathname === '/shared/chat') return 'Team Chat';
  if (pathname === '/shared/meetings') return 'Video Meetings';
  if (pathname === '/shared/contacts') return 'Contacts Directory';
  if (pathname === '/shared/users') return 'User Management';
  if (pathname === '/shared/settings') return 'System Settings';
  if (pathname === '/shared/tracking-map') return 'Live Location Map';
  return 'Dhurandhar ERP';
}
