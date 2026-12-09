import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Switch,
} from 'react-native';
import {
  Mail,
  Send,
  RotateCcw,
  Save,
  Settings,
  RefreshCw,
  Monitor,
  Smartphone,
  X,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../../../src/components/ui/Primitives';
import { confirmAction, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

const PLACEHOLDERS = [
  '{{client_name}}',
  '{{company_name}}',
  '{{deal_title}}',
  '{{activity_type}}',
  '{{details}}',
  '{{remarks}}',
  '{{old_status}}',
  '{{new_status}}',
  '{{amount}}',
  '{{currency_symbol}}',
  '{{payment_method}}',
  '{{transaction_ref}}',
  '{{payment_date}}',
  '{{sales_status}}',
  '{{agent_name}}',
  '{{date}}',
];

const SAMPLE_VARS: Record<string, string> = {
  '{{client_name}}': 'Jane Doe',
  '{{company_name}}': 'SAR Software',
  '{{deal_title}}': 'Enterprise CRM Suite',
  '{{activity_type}}': 'Discovery Call',
  '{{details}}': 'Confirmed implementation timeline for next Monday.',
  '{{remarks}}': 'Approved quotation terms.',
  '{{old_status}}': 'Contacted',
  '{{new_status}}': 'Qualified',
  '{{amount}}': '25,000.00',
  '{{currency_symbol}}': '₹',
  '{{payment_method}}': 'Bank Transfer',
  '{{transaction_ref}}': 'UTR982341209',
  '{{payment_date}}': '2026-12-08',
  '{{sales_status}}': 'In Progress',
  '{{agent_name}}': 'Emily Davis',
  '{{date}}': 'Dec 08, 2026',
};

export default function EmailTemplatesScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { colors } = useTheme();

  const [templates, setTemplates] = useState<any[]>([]);
  const [tenantName, setTenantName] = useState('SAR Software');
  const [smtpConnected, setSmtpConnected] = useState(false);
  const [selectedKey, setSelectedKey] = useState('lead_activity_update');

  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [previewWidth, setPreviewWidth] = useState<'desktop' | 'mobile'>('mobile');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Send Test Modal
  const [testOpen, setTestOpen] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, sRes] = await Promise.all([
        apiFetch('/email-templates').catch(() => ({ success: false })),
        apiFetch('/smtp-config').catch(() => ({ success: false })),
      ]);
      if (tRes?.success && Array.isArray(tRes.data)) {
        setTemplates(tRes.data);
        if (tRes.tenant_name) setTenantName(tRes.tenant_name);
        const cur = tRes.data.find((x: any) => x.template_key === selectedKey) || tRes.data[0];
        if (cur) {
          setSelectedKey(cur.template_key);
          setSubject(cur.subject || '');
          setBodyHtml(cur.body_html || '');
          setIsActive(Number(cur.is_active ?? 1) === 1);
        }
      }
      if (sRes?.success && sRes.data?.host) setSmtpConnected(true);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [selectedKey]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectTemplate = (tpl: any) => {
    setSelectedKey(tpl.template_key);
    setSubject(tpl.subject || '');
    setBodyHtml(tpl.body_html || '');
    setIsActive(Number(tpl.is_active ?? 1) === 1);
  };

  const handleSaveTemplate = async () => {
    if (!subject.trim() || !bodyHtml.trim()) {
      notify(_t("Validation"), _t("Subject line and HTML body are required."));
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/email-templates', {
        method: 'PUT',
        body: JSON.stringify({
          template_key: selectedKey,
          subject: subject.trim(),
          body_html: bodyHtml,
          is_active: isActive ? 1 : 0,
        }),
      });
      if (res.success) {
        notify(_t("Saved"), res.message || 'Email template saved.');
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Could not save template.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    const ok = await confirmAction(_t("Reset Template"), _t("Restore this email template back to factory defaults?"), 'Reset', true);
    if (!ok) return;
    try {
      const res = await apiFetch('/email-templates?action=reset_default', {
        method: 'POST',
        body: JSON.stringify({ template_key: selectedKey }),
      });
      if (res.success) {
        notify(_t("Restored"), res.message || 'Template restored to defaults.');
        loadData();
      } else {
        notify(_t("Error"), res.error || 'Reset failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const handleSendTest = async () => {
    if (!testEmail.trim()) {
      notify(_t("Validation"), _t("Recipient email is required."));
      return;
    }
    setSendingTest(true);
    try {
      const res = await apiFetch('/email-templates?action=send_test', {
        method: 'POST',
        body: JSON.stringify({ test_email: testEmail.trim(), template_key: selectedKey }),
      });
      if (res.success) {
        notify(_t("Delivered"), res.message || 'Test email sent.');
        setTestOpen(false);
        setTestEmail('');
      } else {
        notify(_t("Failed"), res.error || 'Failed to deliver test email.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setSendingTest(false);
    }
  };

  const renderedPreview = useMemo(() => {
    let sub = subject;
    let body = bodyHtml;
    Object.entries(SAMPLE_VARS).forEach(([k, v]) => {
      sub = sub.split(k).join(k === '{{company_name}}' ? tenantName : v);
      body = body.split(k).join(k === '{{company_name}}' ? tenantName : v);
    });
    const strippedBody = body
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<\/(p|div|h1|h2|h3|tr)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return { sub, strippedBody };
  }, [subject, bodyHtml, tenantName]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
      >
        {/* SMTP Banner */}
        <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Badge
              label={smtpConnected ? _t("SMTP Server Connected") : _t("Default Mailer Fallback")}
              tone={smtpConnected ? 'success' : 'warning'}
            />
            <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>
              {_t("Manage SMTP credentials in System Settings")}
            </Text>
          </View>
          <Button
            title={_t("SMTP")}
            variant="outline"
            style={{ height: 32, paddingHorizontal: 10 }}
            icon={<Settings size={13} color={colors.text} />}
            onPress={() => router.push('/(app)/shared/settings')}
          />
        </Card>

        {/* Action Strip */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            title={_t("Send Test Email")}
            variant="outline"
            style={{ flex: 1, height: 36 }}
            icon={<Send size={13} color={colors.accent} />}
            onPress={() => setTestOpen(true)}
          />
          <TouchableOpacity
            onPress={loadData}
            style={{
              height: 36,
              width: 36,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.card,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RefreshCw size={15} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* 4 Template Selector Cards */}
        <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {templates.map((tpl) => {
            const active = tpl.template_key === selectedKey;
            return (
              <TouchableOpacity
                key={tpl.template_key}
                onPress={() => selectTemplate(tpl)}
                style={{
                  width: 210,
                  padding: 12,
                  borderRadius: 12,
                  borderWidth: 1.5,
                  borderColor: active ? colors.accent : colors.border,
                  backgroundColor: active ? colors.infoBg : colors.card,
                  gap: 4,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Mail size={14} color={active ? colors.accent : colors.textMuted} />
                  <Badge
                    label={Number(tpl.is_active) === 1 ? _t("Active") : _t("Paused")}
                    tone={Number(tpl.is_active) === 1 ? 'success' : 'neutral'}
                  />
                </View>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                  {tpl.name}
                </Text>
                <Text style={{ fontSize: 10, color: colors.textMuted }} numberOfLines={2}>
                  {tpl.description}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Template Editor Card */}
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Template Enabled")}</Text>
            <Switch value={isActive} onValueChange={setIsActive} />
          </View>

          <FieldInput label={_t("Email Subject Line *")} value={subject} onChangeText={setSubject} />

          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
            {_t("Insert Dynamic Placeholder")}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {PLACEHOLDERS.map((ph) => (
              <TouchableOpacity
                key={ph}
                onPress={() => setBodyHtml((prev) => `${prev} ${ph}`)}
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 6,
                  backgroundColor: colors.cardMuted,
                }}
              >
                <Text style={{ fontSize: 10, fontFamily: 'monospace', color: colors.accent }}>{ph}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <FieldInput
            label={`HTML Body (${bodyHtml.length} chars)`}
            value={bodyHtml}
            onChangeText={setBodyHtml}
            multiline
            style={{ minHeight: 140, fontFamily: 'monospace', fontSize: 11 }}
          />

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              title={_t("Reset Default")}
              variant="outline"
              style={{ flex: 1, height: 38 }}
              icon={<RotateCcw size={13} color={colors.danger} />}
              onPress={handleResetDefault}
            />
            <Button
              title={_t("Save Template")}
              style={{ flex: 1, height: 38 }}
              loading={saving}
              icon={<Save size={14} color={colors.primaryText} />}
              onPress={handleSaveTemplate}
            />
          </View>
        </Card>

        {/* Live Rendered Client Mockup Preview */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Live Mail Client Preview")}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Button
                title={_t("Mobile")}
                variant={previewWidth === 'mobile' ? 'primary' : 'outline'}
                style={{ height: 28, paddingHorizontal: 8 }}
                icon={<Smartphone size={12} color={previewWidth === 'mobile' ? colors.primaryText : colors.text} />}
                onPress={() => setPreviewWidth('mobile')}
              />
              <Button
                title={_t("Desktop")}
                variant={previewWidth === 'desktop' ? 'primary' : 'outline'}
                style={{ height: 28, paddingHorizontal: 8 }}
                icon={<Monitor size={12} color={previewWidth === 'desktop' ? colors.primaryText : colors.text} />}
                onPress={() => setPreviewWidth('desktop')}
              />
            </View>
          </View>

          <Card
            style={{
              backgroundColor: colors.cardMuted,
              width: previewWidth === 'mobile' ? '88%' : '100%',
              alignSelf: 'center',
              gap: 6,
            }}
          >
            <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("From:")} {tenantName} {_t("<notifications>")}</Text>
            <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("To: jane.doe@client.com")}</Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{_t("Subject:")} {renderedPreview.sub}</Text>
            <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 }}>
              <Text style={{ fontSize: 12, color: colors.text, lineHeight: 18 }}>
                {renderedPreview.strippedBody}
              </Text>
            </View>
          </Card>
        </Card>
      </ScrollView>

      {/* Send Test Email Modal */}
      <KeyboardModal visible={testOpen} onRequestClose={() => setTestOpen(false)}>
          <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '88%', gap: 14, paddingBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{_t("Send Test Email")}</Text>
              <TouchableOpacity onPress={() => setTestOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14 }}>
              <FieldInput
                label={_t("Recipient Email Address *")}
                value={testEmail}
                onChangeText={setTestEmail}
                placeholder={_t("you@company.com")}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <Button
                title={_t("Deliver Test Email")}
                loading={sendingTest}
                icon={<Send size={14} color={colors.primaryText} />}
                onPress={handleSendTest}
              />
            </ScrollView>
          </Card>
      </KeyboardModal>
    </View>
  );
}
