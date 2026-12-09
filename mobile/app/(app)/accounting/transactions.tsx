import React from 'react';
import { ResourceListScreen } from '../../../src/components/ResourceListScreen';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function AccountingTransactionsScreen() {
  const { t: _t } = useI18n();
  return (
    <ResourceListScreen
      endpoint="/accounting/transactions"
      titleKey="description"
      subtitleKey="account_name"
      metaKey="amount"
      statusKey="type"
      emptyText={_t("No bank or cash transactions recorded.")}
      searchPlaceholder="Search bank & cash transactions..."
    />
  );
}
