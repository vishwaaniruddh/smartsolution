// Centralized role helpers & CRM agent eligibility filtering across Web modules

export const ERP_ROLE_OPTIONS = [
  { value: 'Employee', label: 'Employee (HRMS Staff)' },
  { value: 'Sales Associate', label: 'Sales Associate' },
  { value: 'Manager', label: 'Manager' },
  { value: 'Admin', label: 'Admin' },
];

export const APP_OPTIONS = [
  { id: 'hrms', label: 'HRMS' },
  { id: 'crm', label: 'CRM' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'accounting', label: 'Accounting' },
  { id: 'servicedesk', label: 'Service Desk' },
];

export function isManagementRole(role) {
  return ['Superadmin', 'Admin', 'Manager'].includes(role);
}

export function isStaffRole(role) {
  return ['Sales Associate', 'Employee'].includes(role);
}

/**
 * Filter /users payload to active CRM reps (excludes HR-only Employees & disabled accounts).
 */
export function filterCrmRepUsers(users = []) {
  if (!Array.isArray(users)) return [];
  return users.filter((u) => {
    if (!u) return false;
    if (u.is_active !== undefined && u.is_active !== null && Number(u.is_active) === 0) return false;
    if (!['Sales Associate', 'Manager', 'Admin'].includes(u.role)) return false;
    if (u.role === 'Admin') return true;
    if (Array.isArray(u.assigned_apps) && u.assigned_apps.length > 0) {
      return u.assigned_apps.includes('crm');
    }
    return true;
  });
}
