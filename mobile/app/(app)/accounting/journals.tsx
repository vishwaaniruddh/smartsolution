import React from 'react';
import { ResourceListScreen } from '../../../src/components/ResourceListScreen';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function AccountingJournalsScreen() {
  const { t: _t } = useI18n();
  return (
    <ResourceListScreen
      endpoint="/accounting/journal-entries"
      titleKey="reference"
      subtitleKey="description"
      metaKey="entry_date"
      statusKey="status"
      emptyText={_t("No journal entries posted.")}
      searchPlaceholder="Search journal ledger..."
    />
  );
}
