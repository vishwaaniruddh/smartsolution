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
  bg: '#FAF7F0',
  card: '#FFFFFF',
  cardMuted: '#F4F1EA',
  cardElevated: '#FFFFFF',
  border: '#E4E4E7',
  borderSubtle: '#EFECE3',
  text: '#18181B',
  textMuted: '#52525B',
  textSubtle: '#71717A',
  primary: '#18181B',
  primaryText: '#FFFFFF',
  accent: '#1D4ED8',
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
  info: '#1D4ED8',
  infoBg: '#EFF6FF',
  infoBorder: '#BFDBFE',
  purple: '#6D28D9',
  purpleBg: '#F5F3FF',
  purpleBorder: '#DDD6FE',
  shadow: '#18181B',
};

const darkPalette: ThemePalette = {
  isDark: true,
  bg: '#09090B',
  card: '#18181B',
  cardMuted: '#27272A',
  cardElevated: '#27272A',
  border: 'rgba(244, 244, 245, 0.14)',
  borderSubtle: 'rgba(244, 244, 245, 0.08)',
  text: '#FAF7F0',
  textMuted: '#A1A1AA',
  textSubtle: '#71717A',
  primary: '#FAF7F0',
  primaryText: '#18181B',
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
  info: '#60A5FA',
  infoBg: 'rgba(59, 130, 246, 0.16)',
  infoBorder: 'rgba(96, 165, 250, 0.28)',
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
