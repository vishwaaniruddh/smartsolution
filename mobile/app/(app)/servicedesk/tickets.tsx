import React from 'react';
import { ResourceListScreen } from '../../../src/components/ResourceListScreen';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function ServiceDeskTicketsScreen() {
  const { t: _t } = useI18n();
  return (
    <ResourceListScreen
      endpoint="/servicedesk/tickets"
      titleKey="subject"
      subtitleKey="requester_name"
      metaKey="priority"
      statusKey="status"
      emptyText={_t("No support tickets found.")}
      searchPlaceholder="Search support tickets..."
      createTitle="Create Support Ticket"
      createFields={[
        { key: 'subject', label: 'Ticket Subject', placeholder: 'Printer offline on Floor 2', required: true },
        { key: 'description', label: 'Description', placeholder: 'Details of the issue', required: true },
        { key: 'priority', label: 'Priority (Low/Medium/High)', defaultValue: 'Medium' },
      ]}
    />
  );
}
