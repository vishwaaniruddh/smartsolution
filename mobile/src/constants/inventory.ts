import {
  getLocalDateString,
  formatMoney,
  formatMoneyExact,
  parseCsvText,
  normalizeCsvKey,
  BadgeTone,
} from './hrms';

export { getLocalDateString, formatMoney, formatMoneyExact, parseCsvText, normalizeCsvKey };

export const PRODUCT_CATEGORIES = [
  'Electronics',
  'Furniture',
  'Stationery',
  'Hardware',
  'General',
] as const;

export const WAREHOUSE_STATUSES = ['Active', 'Inactive'] as const;

export const PO_STATUSES = ['All', 'Draft', 'Sent', 'Received', 'Cancelled'] as const;
export const SO_STATUSES = ['All', 'Draft', 'Approved', 'Shipped', 'Cancelled'] as const;

export const COURIER_TRACK_STEPS = [
  'Dispatched',
  'In Transit',
  'Out for Delivery',
  'Delivered',
] as const;

export const COURIER_FILTER_STATUSES = [
  'All',
  'Dispatched',
  'In Transit',
  'Out for Delivery',
  'Delivered',
  'Returned',
] as const;

export const LOG_TYPES = ['All', 'IN', 'OUT', 'TRANSFER', 'ADJUSTMENT'] as const;

export function getInventoryStatusTone(status?: string): BadgeTone {
  const s = (status || '').toLowerCase();
  if (['active', 'received', 'delivered', 'approved', 'in', 'healthy'].includes(s)) {
    return 'success';
  }
  if (['draft', 'sent', 'dispatched', 'in transit', 'out for delivery', 'low stock', 'adjustment'].includes(s)) {
    return 'warning';
  }
  if (['inactive', 'cancelled', 'returned', 'out', 'out of stock'].includes(s)) {
    return 'danger';
  }
  if (['transfer'].includes(s)) {
    return 'info';
  }
  return 'neutral';
}

export function calcRecommendedQty(reorderLevel: unknown, totalStock: unknown): number {
  const limit = Number(reorderLevel) || 0;
  const stock = Number(totalStock) || 0;
  const qty = limit * 2 - stock;
  return qty <= 0 ? 10 : qty;
}

export function generateProductCodes(skuValue?: string): { barcode: string; rfid_tag: string } {
  const rand = Math.floor(10000 + Math.random() * 90000);
  const cleanSku = (skuValue || 'SKU').replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || 'SKU';
  return {
    barcode: `89010312${rand}`,
    rfid_tag: `RFID-${cleanSku}-${rand}`,
  };
}

export function isInventoryManager(role?: string): boolean {
  return ['Admin', 'Manager', 'Superadmin'].includes(role || '');
}
