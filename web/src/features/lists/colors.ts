import type { CSSProperties } from 'react';

export const CATEGORY_COLORS = [
  { value: '', label: 'Default' },
  { value: '#1d6350', label: 'Green' },
  { value: '#2563eb', label: 'Blue' },
  { value: '#7c3aed', label: 'Purple' },
  { value: '#d97706', label: 'Amber' },
  { value: '#dc2626', label: 'Red' },
  { value: '#0d9488', label: 'Teal' },
] as const;

export function getCategoryBadgeStyle(color?: string | null): CSSProperties | undefined {
  if (!color) return undefined;
  return {
    backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`,
    borderColor: `color-mix(in srgb, ${color} 36%, transparent)`,
    color: 'var(--ft-text)',
  };
}
