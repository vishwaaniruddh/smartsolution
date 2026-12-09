import React from 'react';
import { ResourceListScreen } from '../../../src/components/ResourceListScreen';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function AccountingBillsScreen() {
  const { t: _t } = useI18n();
  return (
    <ResourceListScreen
      endpoint="/accounting/bills"
      titleKey="bill_number"
      subtitleKey="supplier_name"
      metaKey="total_amount"
      statusKey="status"
      emptyText={_t("No supplier bills recorded.")}
      searchPlaceholder="Search supplier bills..."
    />
  );
}
