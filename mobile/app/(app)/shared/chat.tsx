import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Send, ArrowLeft, MessageCircle } from 'lucide-react-native';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, SpeechMicButton } from '../../../src/components/ui/Primitives';
import { useI18n } from '../../../src/i18n/I18nContext';

export default function TeamChatScreen() {
  const { t: _t, isRTL } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [conversations, setConversations] = useState<any[]>([]);
  const [selectedConv, setSelectedConv] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const inputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  const fetchConversations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/chat?action=conversations');
      if (res.success && Array.isArray(res.data)) {
        setConversations(res.data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMessages = useCallback(async (convId: number) => {
    try {
      const res = await apiFetch(`/chat?action=messages&conversation_id=${convId}`);
      if (res.success && Array.isArray(res.data)) {
        setMessages(res.data);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  const handleSelectConv = (conv: any) => {
    setSelectedConv(conv);
    fetchMessages(conv.id);
  };

  const handleSend = async () => {
    if (!draft.trim() || !selectedConv) return;
    const text = draft.trim();
    setDraft('');
    try {
      const res = await apiFetch('/chat', {
        method: 'POST',
        body: JSON.stringify({
          action: 'send_message',
          conversation_id: selectedConv.id,
          message: text,
        }),
      });
      if (res.success) {
        fetchMessages(selectedConv.id);
      }
    } catch {
      // ignore
    }
  };

  if (selectedConv) {
    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 54 : 0}
        style={{ flex: 1, backgroundColor: colors.bg }}
      >
        <View
          style={{
            padding: 12,
            backgroundColor: colors.card,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <TouchableOpacity onPress={() => setSelectedConv(null)} style={{ padding: 4 }}>
            <ArrowLeft size={20} color={colors.text} />
          </TouchableOpacity>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
            {selectedConv.name || selectedConv.other_user_name || 'Conversation'}
          </Text>
        </View>

        <FlatList
          data={messages}
          keyExtractor={(item, idx) => String(item.id || idx)}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          renderItem={({ item }) => {
            const isMine = String(item.sender_id) === String(user?.id);
            return (
              <View style={{ alignSelf: isMine ? 'flex-end' : 'flex-start', maxWidth: '80%' }}>
                <View
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    backgroundColor: isMine ? colors.primary : colors.card,
                    borderWidth: isMine ? 0 : 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 13, color: isMine ? colors.primaryText : colors.text }}>
                    {item.message || item.content}
                  </Text>
                </View>
              </View>
            );
          }}
        />

        <View
          style={{
            padding: 10,
            backgroundColor: colors.card,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <View
            style={{
              flex: 1,
              minHeight: 40,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.bg,
              flexDirection: 'row',
              alignItems: 'center',
              paddingLeft: 14,
              paddingRight: 6,
              gap: 6,
            }}
          >
            <TextInput
              ref={inputRef}
              value={draft}
              onChangeText={setDraft}
              placeholder={_t("Write a message...")}
              placeholderTextColor={colors.textSubtle}
              style={{
                flex: 1,
                height: 40,
                color: colors.text,
                textAlign: isRTL ? 'right' : 'left',
              }}
            />
            <SpeechMicButton
              fieldId="team-chat-composer"
              value={draft}
              onChangeText={setDraft}
              onFocusInput={() => inputRef.current?.focus()}
            />
          </View>
          <TouchableOpacity
            onPress={handleSend}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Send size={16} color={colors.primaryText} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <FlatList
      data={conversations}
      keyExtractor={(item, idx) => String(item.id || idx)}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchConversations} />}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      ListEmptyComponent={
        <Card style={{ alignItems: 'center', paddingVertical: 32, gap: 8 }}>
          <MessageCircle size={28} color={colors.textSubtle} />
          <Text style={{ fontSize: 13, color: colors.textMuted }}>
            {loading ? _t("Loading conversations...") : _t("No active conversations yet.")}
          </Text>
        </Card>
      }
      renderItem={({ item }) => (
        <TouchableOpacity onPress={() => handleSelectConv(item)}>
          <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                {item.name || item.other_user_name || 'Direct Message'}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }} numberOfLines={1}>
                {item.last_message || 'Tap to open thread'}
              </Text>
            </View>
          </Card>
        </TouchableOpacity>
      )}
    />
  );
}
