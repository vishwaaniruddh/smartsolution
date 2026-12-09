import React, { useState } from 'react';
import { View, Text, ScrollView, Alert } from 'react-native';
import { Send } from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Button, FieldInput } from '../../../src/components/ui/Primitives';
import { useI18n } from '../../../src/i18n/I18nContext';

export function MessagingChannelComposer({ channel }: { channel: 'email' | 'whatsapp' | 'sms' }) {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const label = channel === 'email' ? 'Email Campaign' : channel === 'whatsapp' ? 'WhatsApp Broadcast' : 'SMS Outreach';

  const handleSend = async () => {
    if (!recipient.trim() || !message.trim()) {
      Alert.alert(_t("Validation"), _t("Recipient and Message are required."));
      return;
    }
    setSending(true);
    try {
      const res = await apiFetch('/messaging', {
        method: 'POST',
        body: JSON.stringify({
          channel,
          recipient: recipient.trim(),
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      if (res.success) {
        Alert.alert(_t("Dispatched"), `${label} sent successfully.`);
        setRecipient('');
        setSubject('');
        setMessage('');
      } else {
        Alert.alert(_t("Error"), res.error || 'Dispatch failed.');
      }
    } catch {
      Alert.alert(_t("Error"), _t("Network error."));
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 14 }}
    >
      <Card style={{ gap: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{label}</Text>
        <FieldInput
          label={channel === 'email' ? _t("Recipient Email *") : _t("Phone Number(s) *")}
          value={recipient}
          onChangeText={setRecipient}
          placeholder={channel === 'email' ? _t("client@company.com") : '+919876543210'}
        />
        {channel === 'email' ? (
          <FieldInput label={_t("Subject")} value={subject} onChangeText={setSubject} placeholder={_t("Campaign Subject")} />
        ) : null}
        <FieldInput
          label={_t("Message Content *")}
          value={message}
          onChangeText={setMessage}
          placeholder={_t("Write your message...")}
          multiline
          style={{ height: 100, textAlignVertical: 'top', paddingTop: 10 }}
        />
        <Button
          title={`Send via ${channel.toUpperCase()}`}
          onPress={handleSend}
          loading={sending}
          icon={<Send size={15} color={colors.primaryText} />}
        />
      </Card>
    </ScrollView>
  );
}

export default function MailCampaignScreen() {
  return <MessagingChannelComposer channel="email" />;
}
