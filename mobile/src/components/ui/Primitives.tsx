import React, { useId, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Animated,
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
import Svg, { Rect, Path, Circle } from 'react-native-svg';
import { ChevronRight, Mic, Square, Search, X } from 'lucide-react-native';
import { useTheme, ThemePalette } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { useSpeech } from '../../context/SpeechContext';

/**
 * Shared Bauhaus Primary geometric emblem (42-bauhaus-primary).
 */
export const BauhausLogo: React.FC<{ size?: number; framed?: boolean }> = ({ size = 48, framed = false }) => {
  const { colors } = useTheme();
  return (
    <View
      style={
        framed
          ? {
              width: size + 8,
              height: size + 8,
              borderRadius: Math.round((size + 8) * 0.24),
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: '#FAF7F0',
              alignItems: 'center',
              justifyContent: 'center',
            }
          : undefined
      }
    >
      <Svg width={size} height={size} viewBox="0 0 1024 1024" fill="none">
        <Rect width={1024} height={1024} rx={224} fill="#FAF7F0" />
        <Rect x={224} y={224} width={272} height={576} fill="#18181B" />
        <Path d="M520 224 A288 288 0 0 1 808 512 H520 Z" fill="#DC2626" />
        <Circle cx={664} cy={656} r={144} fill="#1D4ED8" />
      </Svg>
    </View>
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  accentColor?: string;
  style?: StyleProp<ViewStyle>;
}> = ({ children, accentColor, style }) => {
  const { colors } = useTheme();
  const elevationStyle: ViewStyle = Platform.select({
    ios: {
      shadowColor: colors.shadow,
      shadowOpacity: colors.isDark ? 0.25 : 0.035,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
    },
    android: {
      elevation: colors.isDark ? 2 : 1,
    },
  }) || {};

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          paddingLeft: accentColor ? 19 : 16,
          overflow: accentColor ? 'hidden' : 'visible',
        },
        elevationStyle,
        style,
      ]}
    >
      {accentColor ? (
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: 3.5,
            backgroundColor: accentColor,
          }}
        />
      ) : null}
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

export interface SpeechMicButtonProps {
  fieldId?: string;
  value?: string;
  onChangeText?: (nextText: string) => void;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  onFocusInput?: () => void;
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const SpeechMicButton: React.FC<SpeechMicButtonProps> = ({
  fieldId,
  value,
  onChangeText,
  keyboardType,
  autoCapitalize,
  onFocusInput,
  size = 16,
  disabled = false,
  style,
}) => {
  const { colors } = useTheme();
  const { t: tr } = useI18n();
  const { isSupported, activeFieldId, isListening, toggleDictation, unregisterField } = useSpeech();
  const generatedId = useId();
  const resolvedFieldId = fieldId || `speech-field-${generatedId}`;
  const isRecording = isListening && activeFieldId === resolvedFieldId;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    return () => {
      unregisterField(resolvedFieldId);
    };
  }, [resolvedFieldId, unregisterField]);

  useEffect(() => {
    if (!isRecording) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.45, duration: 520, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 520, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [isRecording, pulseAnim]);

  if ((Platform.OS === 'web' && !isSupported) || disabled || typeof onChangeText !== 'function') {
    return null;
  }

  return (
    <TouchableOpacity
      onPress={() =>
        void toggleDictation({
          fieldId: resolvedFieldId,
          currentValue: typeof value === 'string' ? value : '',
          onChangeText,
          keyboardType,
          autoCapitalize,
          onFocusInput,
        })
      }
      activeOpacity={0.7}
      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
      accessibilityRole="button"
      accessibilityLabel={isRecording ? tr('Stop voice input') : tr('Voice input')}
      style={[
        styles.micBtn,
        {
          backgroundColor: isRecording ? colors.danger : colors.cardMuted,
        },
        style,
      ]}
    >
      <Animated.View style={{ opacity: pulseAnim, alignItems: 'center', justifyContent: 'center' }}>
        {isRecording ? (
          <Square size={Math.max(10, size - 4)} color="#FFFFFF" fill="#FFFFFF" />
        ) : (
          <Mic size={size} color={isSupported ? colors.accent : colors.textMuted} />
        )}
      </Animated.View>
    </TouchableOpacity>
  );
};

export const FieldInput = React.forwardRef<
  React.ComponentRef<typeof TextInput>,
  TextInputProps & {
    label?: string;
    rightSlot?: React.ReactNode;
    error?: string;
    enableSpeech?: boolean;
    speechFieldId?: string;
  }
>(({ label, rightSlot, error, enableSpeech = true, speechFieldId, style, placeholder, ...props }, ref) => {
  const { colors } = useTheme();
  const { t: tr, isRTL } = useI18n();
  const localInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const assignRef = (node: React.ComponentRef<typeof TextInput> | null) => {
    localInputRef.current = node;
    if (typeof ref === 'function') {
      ref(node);
    } else if (ref) {
      (ref as React.MutableRefObject<React.ComponentRef<typeof TextInput> | null>).current = node;
    }
  };
  const isMultiline = Boolean(props.multiline);
  const canUseSpeech =
    enableSpeech !== false &&
    !props.secureTextEntry &&
    props.editable !== false &&
    typeof props.onChangeText === 'function';

  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={[styles.label, { color: colors.textMuted }]}>{tr(label)}</Text> : null}
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: colors.card,
            borderColor: error ? colors.danger : colors.border,
            minHeight: isMultiline ? 84 : 44,
            height: isMultiline ? undefined : 44,
            alignItems: isMultiline ? 'flex-end' : 'center',
            paddingVertical: isMultiline ? 8 : 0,
          },
        ]}
      >
        <TextInput
          ref={assignRef}
          placeholderTextColor={colors.textSubtle}
          placeholder={placeholder !== undefined ? tr(placeholder) : undefined}
          style={[
            styles.input,
            {
              color: colors.text,
              textAlign: isRTL ? 'right' : 'left',
              height: isMultiline ? undefined : '100%',
              minHeight: isMultiline ? 68 : undefined,
              textAlignVertical: isMultiline ? 'top' : 'center',
            },
            style,
          ]}
          {...props}
        />
        {canUseSpeech ? (
          <SpeechMicButton
            fieldId={speechFieldId}
            value={typeof props.value === 'string' ? props.value : undefined}
            onChangeText={props.onChangeText}
            keyboardType={props.keyboardType}
            autoCapitalize={props.autoCapitalize}
            onFocusInput={() => localInputRef.current?.focus()}
          />
        ) : null}
        {rightSlot}
      </View>
      {error ? <Text style={{ fontSize: 11, color: colors.danger }}>{tr(error)}</Text> : null}
    </View>
  );
});

export const SearchBar: React.FC<{
  value: string;
  onChangeText: (nextText: string) => void;
  placeholder?: string;
  speechFieldId?: string;
  style?: StyleProp<ViewStyle>;
}> = ({ value, onChangeText, placeholder = 'Search...', speechFieldId, style }) => {
  const { colors } = useTheme();
  const { t: tr, isRTL } = useI18n();
  const inputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  return (
    <View
      style={[
        {
          height: 46,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.card,
          paddingHorizontal: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
        },
        style,
      ]}
    >
      <Search size={16} color={colors.textSubtle} />
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={tr(placeholder)}
        placeholderTextColor={colors.textSubtle}
        style={{
          flex: 1,
          fontSize: 14,
          color: colors.text,
          height: '100%',
          textAlign: isRTL ? 'right' : 'left',
        }}
      />
      {value ? (
        <TouchableOpacity onPress={() => onChangeText('')} hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}>
          <X size={15} color={colors.textSubtle} />
        </TouchableOpacity>
      ) : null}
      <SpeechMicButton
        fieldId={speechFieldId}
        value={value}
        onChangeText={onChangeText}
        onFocusInput={() => inputRef.current?.focus()}
        size={17}
      />
    </View>
  );
};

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
    borderRadius: 14,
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
    height: 46,
    borderRadius: 12,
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
    fontWeight: '700',
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.65,
    textTransform: 'uppercase',
  },
  inputWrap: {
    minHeight: 46,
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
  },
  micBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
