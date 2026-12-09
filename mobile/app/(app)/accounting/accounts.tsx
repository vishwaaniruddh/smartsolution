import React from 'react';
import { ResourceListScreen } from '../../../src/components/ResourceListScreen';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function AccountingAccountsScreen() {
  const { t: _t } = useI18n();
  return (
    <ResourceListScreen
      endpoint="/accounting/accounts"
      titleKey="name"
      subtitleKey="code"
      metaKey="balance"
      statusKey="type"
      emptyText={_t("No accounts in Chart of Accounts.")}
      searchPlaceholder="Search accounts by name or code..."
    />
  );
}
