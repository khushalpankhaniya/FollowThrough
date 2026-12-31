import { create } from 'zustand';
import type { ThemeMode } from '../theme/tokens';

export interface ToastMessage {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface UiState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  isAddSheetOpen: boolean;
  openAddSheet: () => void;
  closeAddSheet: () => void;
  toast: ToastMessage | null;
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: () => void;
}

const THEME_STORAGE_KEY = 'ft_theme_mode';

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'light' || saved === 'dark' || saved === 'system') {
    return saved;
  }
  return 'system';
}

export const useUiStore = create<UiState>((set) => ({
  theme: readInitialTheme(),
  setTheme: (theme) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
    set({ theme });
  },
  isAddSheetOpen: false,
  openAddSheet: () => set({ isAddSheetOpen: true }),
  closeAddSheet: () => set({ isAddSheetOpen: false }),
  toast: null,
  showToast: (toast) =>
    set({
      toast: {
        ...toast,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      },
    }),
  dismissToast: () => set({ toast: null }),
}));
