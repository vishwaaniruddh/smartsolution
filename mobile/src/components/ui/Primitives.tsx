import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TextInputProps,
  Modal,
  ModalProps,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight } from 'lucide-react-native';
import { useTheme, ThemePalette } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';

export const Card: React.FC<{ children: React.ReactNode; style?: StyleProp<ViewStyle> }> = ({ children, style }) => {
  const { colors } = useTheme();
  const elevationStyle: ViewStyle = Platform.select({
    ios: {
      shadowColor: colors.shadow,
      shadowOpacity: colors.isDark ? 0.28 : 0.045,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 3 },
    },
    android: {
      elevation: colors.isDark ? 2 : 1.5,
    },
  }) || {};

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
        elevationStyle,
        style,
      ]}
    >
      {children}
    </View>
  );
};

export type SemanticTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'purple';

function resolveToneMeta(colors: ThemePalette, tone: SemanticTone) {
  switch (tone) {
    case 'accent':
      return { bg: colors.accentBg, fg: colors.accent, border: colors.accentBorder };
    case 'success':
      return { bg: colors.successBg, fg: colors.success, border: colors.successBorder };
    case 'warning':
      return { bg: colors.warningBg, fg: colors.warning, border: colors.warningBorder };
    case 'danger':
      return { bg: colors.dangerBg, fg: colors.danger, border: colors.dangerBorder };
    case 'info':
      return { bg: colors.infoBg, fg: colors.info, border: colors.infoBorder };
    case 'purple':
      return { bg: colors.purpleBg, fg: colors.purple, border: colors.purpleBorder };
    default:
      return { bg: colors.cardMuted, fg: colors.textMuted, border: colors.border };
  }
}

export const Badge: React.FC<{ label: string; tone?: SemanticTone }> = ({ label, tone = 'neutral' }) => {
  const { colors } = useTheme();
  const { t: tr } = useI18n();
  const t = resolveToneMeta(colors, tone);
  return (
    <View style={[styles.badge, { backgroundColor: t.bg, borderColor: t.border }]}>
      <Text style={[styles.badgeText, { color: t.fg }]}>{tr(label)}</Text>
    </View>
  );
};

export const Button: React.FC<{
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'danger' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ title, onPress, variant = 'primary', loading = false, disabled = false, icon, style }) => {
  const { colors } = useTheme();
  const { t: tr } = useI18n();
  const isDisabled = disabled || loading;

  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'danger'
      ? colors.danger
      : variant === 'outline'
      ? colors.card
      : 'transparent';
  const fg =
    variant === 'primary'
      ? colors.primaryText
      : variant === 'danger'
      ? '#ffffff'
      : colors.text;
  const borderColor = variant === 'outline' ? colors.border : 'transparent';

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.75}
      style={[
        styles.button,
        { backgroundColor: bg, borderColor, borderWidth: variant === 'outline' ? 1 : 0, opacity: isDisabled ? 0.55 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <View style={styles.buttonInner}>
          {icon}
          {title ? <Text style={[styles.buttonText, { color: fg }]} numberOfLines={1}>{tr(title)}</Text> : null}
        </View>
      )}
    </TouchableOpacity>
  );
};

export const FieldInput = React.forwardRef<
  React.ComponentRef<typeof TextInput>,
  TextInputProps & {
    label?: string;
    rightSlot?: React.ReactNode;
    error?: string;
  }
>(({ label, rightSlot, error, style, placeholder, ...props }, ref) => {
  const { colors } = useTheme();
  const { t: tr, isRTL } = useI18n();
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={[styles.label, { color: colors.textMuted }]}>{tr(label)}</Text> : null}
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: colors.card,
            borderColor: error ? colors.danger : colors.border,
          },
        ]}
      >
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textSubtle}
          placeholder={placeholder !== undefined ? tr(placeholder) : undefined}
          style={[styles.input, { color: colors.text, textAlign: isRTL ? 'right' : 'left' }, style]}
          {...props}
        />
        {rightSlot}
      </View>
      {error ? <Text style={{ fontSize: 11, color: colors.danger }}>{tr(error)}</Text> : null}
    </View>
  );
});

function inferToneFromIcon(icon: React.ReactNode, colors: ThemePalette): SemanticTone {
  const c = (icon as any)?.props?.color;
  if (!c) return 'neutral';
  if (c === colors.success) return 'success';
  if (c === colors.warning) return 'warning';
  if (c === colors.danger) return 'danger';
  if (c === colors.info) return 'info';
  if (c === colors.accent) return 'accent';
  if (c === colors.purple) return 'purple';
  return 'neutral';
}

export const KpiCard: React.FC<{
  label: string;
  value: string | number;
  subtitle?: string;
  badge?: string;
  tone?: SemanticTone;
  progress?: number;
  icon?: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}> = ({ label, value, subtitle, badge, tone, progress, icon, onPress, style }) => {
  const { colors } = useTheme();
  const { t: tr } = useI18n();
  const resolvedTone = tone ?? inferToneFromIcon(icon, colors);
  const t = resolveToneMeta(colors, resolvedTone);

  const hasArrow = typeof subtitle === 'string' && subtitle.trim().endsWith('→');
  const cleanSubtitle = hasArrow ? subtitle!.replace(/\s*→\s*$/, '').trim() : subtitle;

  const content = (
    <Card
      style={[
        {
          padding: 14,
          flex: 1,
          justifyContent: 'space-between',
          gap: 10,
          minWidth: 0,
        },
        style,
      ]}
    >
      {/* Top Row: Label + Tinted Icon Container */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <Text
          style={{
            fontSize: 12,
            fontWeight: '600',
            color: colors.textMuted,
            flex: 1,
            letterSpacing: -0.1,
          }}
          numberOfLines={1}
        >
          {tr(label)}
        </Text>
        {icon ? (
          <View
            style={{
              width: 30,
              height: 30,
              borderRadius: 9,
              backgroundColor: t.bg,
              borderWidth: 1,
              borderColor: t.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {icon}
          </View>
        ) : (
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: resolvedTone === 'neutral' ? colors.border : t.fg,
            }}
          />
        )}
      </View>

      {/* Value Row: Tabular Figures + Optional Status Pill */}
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 }}>
          <Text
            style={{
              fontSize: 22,
              fontWeight: '800',
              color: colors.text,
              letterSpacing: -0.6,
              fontVariant: ['tabular-nums'],
              flexShrink: 1,
            }}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
          >
            {value}
          </Text>
          {badge ? (
            <View
              style={{
                paddingHorizontal: 6,
                paddingVertical: 2,
                borderRadius: 6,
                backgroundColor: t.bg,
                borderWidth: 1,
                borderColor: t.border,
              }}
            >
              <Text style={{ fontSize: 10, fontWeight: '700', color: t.fg }}>{tr(badge)}</Text>
            </View>
          ) : null}
        </View>

        {typeof progress === 'number' ? (
          <View style={{ height: 4, borderRadius: 999, backgroundColor: colors.cardMuted, overflow: 'hidden' }}>
            <View
              style={{
                width: `${Math.max(0, Math.min(100, progress))}%`,
                height: '100%',
                borderRadius: 999,
                backgroundColor: resolvedTone === 'neutral' ? colors.accent : t.fg,
              }}
            />
          </View>
        ) : null}
      </View>

      {/* Footer Subtitle */}
      {cleanSubtitle ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
          <Text
            style={{
              fontSize: 11.5,
              fontWeight: hasArrow || resolvedTone !== 'neutral' ? '600' : '500',
              color: hasArrow ? t.fg : colors.textSubtle,
              flex: 1,
            }}
            numberOfLines={1}
          >
            {tr(cleanSubtitle)}
          </Text>
          {hasArrow || onPress ? <ChevronRight size={13} color={hasArrow ? t.fg : colors.textSubtle} /> : null}
        </View>
      ) : null}
    </Card>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.76} style={{ flex: 1, minWidth: 0 }}>
        {content}
      </TouchableOpacity>
    );
  }
  return content;
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const { t: tr } = useI18n();
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          backgroundColor: colors.cardMuted,
          borderRadius: 11,
          padding: 3,
          borderWidth: 1,
          borderColor: colors.border,
          gap: 3,
        },
        style,
      ]}
    >
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <TouchableOpacity
            key={opt.key}
            onPress={() => onChange(opt.key)}
            activeOpacity={0.75}
            style={[
              {
                flex: 1,
                paddingVertical: 7,
                paddingHorizontal: 10,
                borderRadius: 8.5,
                alignItems: 'center',
                justifyContent: 'center',
              },
              active
                ? {
                    backgroundColor: colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }
                : null,
            ]}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: active ? '700' : '600',
                color: active ? colors.text : colors.textMuted,
              }}
              numberOfLines={1}
            >
              {tr(opt.label)}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/**
 * Drop-in keyboard-safe Modal overlay so bottom inputs inside sheets and dialogs
 * lift cleanly above the soft keyboard on both iOS and Android.
 */
export const KeyboardModal: React.FC<
  ModalProps & {
    align?: 'bottom' | 'center';
    backdropColor?: string;
    backdropStyle?: StyleProp<ViewStyle>;
  }
> = ({
  align = 'bottom',
  backdropColor,
  backdropStyle,
  transparent = true,
  animationType,
  statusBarTranslucent = true,
  children,
  ...modalProps
}) => {
  const insets = useSafeAreaInsets();
  const isBottom = align === 'bottom';
  const bg = backdropColor ?? (isBottom ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.55)');

  return (
    <Modal
      transparent={transparent}
      animationType={animationType ?? (isBottom ? 'slide' : 'fade')}
      statusBarTranslucent={statusBarTranslucent}
      {...modalProps}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        style={{ flex: 1, backgroundColor: bg }}
      >
        <View
          style={[
            {
              flex: 1,
              paddingTop: Math.max(insets.top, 12),
              justifyContent: isBottom ? 'flex-end' : 'center',
              paddingHorizontal: isBottom ? 0 : 16,
              paddingBottom: isBottom ? 0 : 16,
            },
            backdropStyle,
          ]}
        >
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.25,
  },
  button: {
    height: 44,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  inputWrap: {
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    height: '100%',
  },
});
