import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { getStorageItem, setStorageItem } from '../utils/storage';

export interface ThemePalette {
  isDark: boolean;
  bg: string;
  card: string;
  cardMuted: string;
  cardElevated: string;
  border: string;
  borderSubtle: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  primary: string;
  primaryText: string;
  accent: string;
  accentBg: string;
  accentBorder: string;
  success: string;
  successBg: string;
  successBorder: string;
  warning: string;
  warningBg: string;
  warningBorder: string;
  danger: string;
  dangerBg: string;
  dangerBorder: string;
  info: string;
  infoBg: string;
  infoBorder: string;
  purple: string;
  purpleBg: string;
  purpleBorder: string;
  shadow: string;
}

const lightPalette: ThemePalette = {
  isDark: false,
  bg: '#EEF2F6',
  card: '#FFFFFF',
  cardMuted: '#F8FAFC',
  cardElevated: '#FFFFFF',
  border: '#E2E8F0',
  borderSubtle: '#F1F5F9',
  text: '#0F172A',
  textMuted: '#475569',
  textSubtle: '#64748B',
  primary: '#0F172A',
  primaryText: '#FFFFFF',
  accent: '#2563EB',
  accentBg: '#EFF6FF',
  accentBorder: '#BFDBFE',
  success: '#059669',
  successBg: '#ECFDF5',
  successBorder: '#A7F3D0',
  warning: '#D97706',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  danger: '#DC2626',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FECACA',
  info: '#0284C7',
  infoBg: '#F0F9FF',
  infoBorder: '#BAE6FD',
  purple: '#7C3AED',
  purpleBg: '#F5F3FF',
  purpleBorder: '#DDD6FE',
  shadow: '#0F172A',
};

const darkPalette: ThemePalette = {
  isDark: true,
  bg: '#090D16',
  card: '#111827',
  cardMuted: '#1A2333',
  cardElevated: '#1E293B',
  border: 'rgba(148, 163, 184, 0.16)',
  borderSubtle: 'rgba(148, 163, 184, 0.08)',
  text: '#F8FAFC',
  textMuted: '#94A3B8',
  textSubtle: '#64748B',
  primary: '#F8FAFC',
  primaryText: '#090D16',
  accent: '#60A5FA',
  accentBg: 'rgba(59, 130, 246, 0.16)',
  accentBorder: 'rgba(96, 165, 250, 0.28)',
  success: '#34D399',
  successBg: 'rgba(16, 185, 129, 0.16)',
  successBorder: 'rgba(52, 211, 153, 0.28)',
  warning: '#FBBF24',
  warningBg: 'rgba(245, 158, 11, 0.16)',
  warningBorder: 'rgba(251, 191, 36, 0.28)',
  danger: '#F87171',
  dangerBg: 'rgba(239, 68, 68, 0.16)',
  dangerBorder: 'rgba(248, 113, 113, 0.28)',
  info: '#38BDF8',
  infoBg: 'rgba(14, 165, 233, 0.16)',
  infoBorder: 'rgba(56, 189, 248, 0.28)',
  purple: '#A78BFA',
  purpleBg: 'rgba(139, 92, 246, 0.16)',
  purpleBorder: 'rgba(167, 139, 250, 0.28)',
  shadow: '#000000',
};

type ThemeMode = 'system' | 'light' | 'dark';

interface ThemeContextValue {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  colors: ThemePalette;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'system',
  setMode: () => {},
  colors: lightPalette,
});

export const useTheme = () => useContext(ThemeContext);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    getStorageItem('crm_theme_mode').then((saved) => {
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setModeState(saved);
      }
    });
  }, []);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    setStorageItem('crm_theme_mode', m);
  };

  const resolvedDark = mode === 'system' ? systemScheme === 'dark' : mode === 'dark';
  const colors = resolvedDark ? darkPalette : lightPalette;

  return (
    <ThemeContext.Provider value={{ mode, setMode, colors }}>
      {children}
    </ThemeContext.Provider>
  );
};
