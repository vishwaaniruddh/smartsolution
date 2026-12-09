import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Users, Zap, Bot } from 'lucide-react';
import { Button } from '../../../components/ui';
import AutoDelegationTab from '../../settings/components/AutoDelegationTab';
import { useI18n } from '../../../i18n/I18nContext';

export default function AutoDelegation() {
  const { t: _t } = useI18n();
  const navigate = useNavigate();

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-neutral-200/80">
        <div>
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/feature/leads/leads')}
              className="h-8 w-8 p-0 text-neutral-500 hover:text-neutral-900"
              title={_t("Back to Leads")}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2">
              <Bot className="h-6 w-6 text-blue-600" />
              <span>{_t("Auto-Delegation & Routing Engine")}</span>
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1 pl-10">
            {_t("Configure automated distribution algorithms for incoming leads, CSV bulk imports, web-to-lead forms, and sales opportunities.")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => navigate('/feature/leads/leads')}
            className="text-xs h-9 gap-1.5 shadow-2xs border-neutral-200"
          >
            <Users className="h-3.5 w-3.5" />
            <span>{_t("View Leads Table")}</span>
          </Button>
        </div>
      </div>

      {/* Main Settings Card */}
      <AutoDelegationTab />
    </div>
  );
}

