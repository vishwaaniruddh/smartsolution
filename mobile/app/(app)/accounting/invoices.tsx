import React from 'react';
import { ResourceListScreen } from '../../../src/components/ResourceListScreen';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function AccountingInvoicesScreen() {
  const { t: _t } = useI18n();
  return (
    <ResourceListScreen
      endpoint="/accounting/invoices"
      titleKey="invoice_number"
      subtitleKey="customer_name"
      metaKey="total_amount"
      statusKey="status"
      emptyText={_t("No invoices found.")}
      searchPlaceholder="Search invoices..."
    />
  );
}
