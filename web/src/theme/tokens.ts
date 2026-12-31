export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const colorPalettes = {
  light: {
    bg: '#F4F6F5',
    surface: '#FFFFFF',
    text: '#17231F',
    textMuted: '#5D6C66',
    border: '#DFE6E3',
    primary: '#1D6350',
    onPrimary: '#FFFFFF',
    primarySoft: '#E3EFEA',
    warning: '#8A5A00',
    warningBg: '#FBF0D5',
    danger: '#A33A2A',
  },
  dark: {
    bg: '#101614',
    surface: '#18211E',
    text: '#E8EFEC',
    textMuted: '#9CAEA7',
    border: '#2B3833',
    primary: '#63C7A8',
    onPrimary: '#0D1C17',
    primarySoft: '#1F3730',
    warning: '#F0C46A',
    warningBg: '#3A2F16',
    danger: '#FF9A8A',
  },
} as const;

export const colors = {
  bg: 'var(--ft-bg)',
  surface: 'var(--ft-surface)',
  text: 'var(--ft-text)',
  textMuted: 'var(--ft-text-muted)',
  border: 'var(--ft-border)',
  primary: 'var(--ft-primary)',
  onPrimary: 'var(--ft-on-primary)',
  primarySoft: 'var(--ft-primary-soft)',
  warning: 'var(--ft-warning)',
  warningBg: 'var(--ft-warning-bg)',
  danger: 'var(--ft-danger)',
} as const;

export const spacing = {
  xs: 'var(--ft-space-1)',
  sm: 'var(--ft-space-2)',
  md: 'var(--ft-space-3)',
  base: 'var(--ft-space-4)',
  lg: 'var(--ft-space-6)',
  xl: 'var(--ft-space-8)',
} as const;

export const radii = {
  input: 'var(--ft-radius-input)',
  card: 'var(--ft-radius-card)',
  sheet: 'var(--ft-radius-sheet)',
} as const;

export const typography = {
  display: { fontSize: '1.75rem', lineHeight: '2.125rem', fontWeight: 700 },
  title: { fontSize: '1.25rem', lineHeight: '1.625rem', fontWeight: 600 },
  section: { fontSize: '1rem', lineHeight: '1.375rem', fontWeight: 600 },
  body: { fontSize: '1rem', lineHeight: '1.5rem', fontWeight: 400 },
  meta: { fontSize: '0.8125rem', lineHeight: '1.125rem', fontWeight: 400 },
  button: { fontSize: '0.9375rem', lineHeight: '1.25rem', fontWeight: 600 },
} as const;
