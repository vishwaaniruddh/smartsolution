import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
} from 'react-native';
import { Globe, Check, ChevronRight, X } from 'lucide-react-native';
import { useI18n, LanguageOption } from '../../i18n/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { Card, Badge, FieldInput, KeyboardModal } from './Primitives';

export function LanguageSwitcher({
  variant = 'header',
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
}: {
  variant?: 'header' | 'pill' | 'card';
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const { colors } = useTheme();
  const { language, languageInfo, languages, setLanguage, t } = useI18n();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (val: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(val);
    onOpenChange?.(val);
  };
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return languages;
    return languages.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [languages, query]);

  const handleSelect = async (lang: LanguageOption) => {
    await setLanguage(lang.code);
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      {hideTrigger ? null : variant === 'header' ? (
        <TouchableOpacity
          onPress={() => setOpen(true)}
          activeOpacity={0.7}
          style={{
            height: 34,
            paddingHorizontal: 8,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.cardMuted,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <Globe size={14} color={colors.accent} />
          <Text style={{ fontSize: 11, fontWeight: '800', color: colors.text }}>
            {languageInfo.shortCode}
          </Text>
        </TouchableOpacity>
      ) : variant === 'pill' ? (
        <TouchableOpacity
          onPress={() => setOpen(true)}
          activeOpacity={0.75}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 11,
            paddingVertical: 6,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.card,
          }}
        >
          <Globe size={14} color={colors.accent} />
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
            {languageInfo.nativeName}
          </Text>
          <Text style={{ fontSize: 11, color: colors.textMuted }}>({languageInfo.shortCode})</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          onPress={() => setOpen(true)}
          activeOpacity={0.8}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 12,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.cardMuted,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: colors.accentBg,
                borderWidth: 1,
                borderColor: colors.accentBorder,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Globe size={17} color={colors.accent} />
            </View>
            <View>
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.text }}>
                {languageInfo.nativeName} ({languageInfo.name})
              </Text>
              <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                {t('Tap to switch among 12 languages')}
              </Text>
            </View>
          </View>
          <ChevronRight size={17} color={colors.textMuted} />
        </TouchableOpacity>
      )}

      <KeyboardModal visible={open} onRequestClose={() => setOpen(false)}>
        <Card
          style={{
            borderBottomLeftRadius: 0,
            borderBottomRightRadius: 0,
            maxHeight: '82%',
            paddingBottom: 24,
            gap: 12,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Globe size={18} color={colors.accent} />
              <View>
                <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
                  {t('Select Language')}
                </Text>
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                  {t('Applies immediately and syncs with your profile')}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={() => setOpen(false)}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <FieldInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('Search language...')}
          />

          <FlatList
            data={filtered}
            keyExtractor={(item) => item.code}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 8 }}
            ListEmptyComponent={
              <Text style={{ textAlign: 'center', color: colors.textMuted, paddingVertical: 20, fontSize: 12.5 }}>
                {t('No matching language found.')}
              </Text>
            }
            renderItem={({ item }) => {
              const active = item.code === language;
              return (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => handleSelect(item)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: active ? colors.accent : colors.border,
                    backgroundColor: active ? colors.accentBg : colors.cardMuted,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 9,
                        backgroundColor: active ? colors.accent : colors.card,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '800',
                          color: active ? colors.primaryText : colors.text,
                        }}
                      >
                        {item.shortCode}
                      </Text>
                    </View>
                    <View>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
                        {item.nativeName}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                        {item.name}
                      </Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {item.dir === 'rtl' ? <Badge label="RTL" tone="info" /> : null}
                    {active ? <Check size={17} color={colors.accent} /> : null}
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        </Card>
      </KeyboardModal>
    </>
  );
}
