export type ThemeMode = 'system' | 'light' | 'dark';

export interface ThemePalette {
  mode: 'light' | 'dark';
  bg: string;
  surface: string;
  rowHover: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  primaryBorder: string;
  primaryText: string;
  focusBg: string;
  focusAccent: string;
  planBg: string;
  planAccent: string;
  routineBg: string;
  routineAccent: string;
  recoveryBg: string;
  recoveryAccent: string;
  warning: string;
  warningBg: string;
  danger: string;
}

export const LIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  bg: '#F4F6F5',
  surface: '#FFFFFF',
  rowHover: '#F7FAF8',
  text: '#17231F',
  textMuted: '#5D6C66',
  border: '#DFE6E3',
  primary: '#1D6350',
  onPrimary: '#FFFFFF',
  primarySoft: '#E3EFEA',
  primaryBorder: '#BFD8CE',
  primaryText: '#1D6350',
  focusBg: '#E6F2EC',
  focusAccent: '#185B43',
  planBg: '#EAF0FA',
  planAccent: '#345A91',
  routineBg: '#F0EBF8',
  routineAccent: '#70539A',
  recoveryBg: '#FBF0DF',
  recoveryAccent: '#96601F',
  warning: '#8A5A00',
  warningBg: '#FBF0D5',
  danger: '#A33A2A',
};

export const DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  bg: '#111514',
  surface: '#191F1D',
  rowHover: '#202825',
  text: '#EEF2F0',
  textMuted: '#9AA8A2',
  border: '#2B3531',
  primary: '#21735D',
  onPrimary: '#FFFFFF',
  primarySoft: '#18322B',
  primaryBorder: '#2C574B',
  primaryText: '#5EC7A7',
  focusBg: '#162C25',
  focusAccent: '#63CCA9',
  planBg: '#192434',
  planAccent: '#8EB4EC',
  routineBg: '#241E30',
  routineAccent: '#B99EE3',
  recoveryBg: '#2D2315',
  recoveryAccent: '#EAB66D',
  warning: '#F0C265',
  warningBg: '#362A14',
  danger: '#FF9A8A',
};

export const SPACING = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  6: 24,
  8: 32,
} as const;

export const RADII = {
  input: 8,
  card: 12,
  sheet: 20,
} as const;

export const CATEGORY_COLORS = [
  { value: '', label: 'Default' },
  { value: '#1d6350', label: 'Green' },
  { value: '#2563eb', label: 'Blue' },
  { value: '#7c3aed', label: 'Purple' },
  { value: '#d97706', label: 'Amber' },
  { value: '#dc2626', label: 'Red' },
  { value: '#0d9488', label: 'Teal' },
] as const;
