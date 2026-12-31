import AsyncStorage from '@react-native-async-storage/async-storage';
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
  hydrated: boolean;
  setTheme: (theme: ThemeMode) => void;
  hydrateTheme: () => Promise<void>;
  isAddSheetOpen: boolean;
  openAddSheet: () => void;
  closeAddSheet: () => void;
  toast: ToastMessage | null;
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: () => void;
}

const THEME_KEY = 'ft_theme_mode_v1';

export const useUiStore = create<UiState>((set) => ({
  theme: 'system',
  hydrated: false,
  setTheme: (theme) => {
    void AsyncStorage.setItem(THEME_KEY, theme);
    set({ theme });
  },
  hydrateTheme: async () => {
    try {
      const saved = await AsyncStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        set({ theme: saved, hydrated: true });
        return;
      }
    } catch {
      // Ignore storage read errors
    }
    set({ hydrated: true });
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
