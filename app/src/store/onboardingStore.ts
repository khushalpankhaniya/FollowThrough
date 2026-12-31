import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const ONBOARDING_KEY = 'ft_onboarding_done';

interface OnboardingState {
  done: boolean;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  markDone: () => void;
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  done: false,
  hydrated: false,
  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(ONBOARDING_KEY);
      set({ done: raw === '1', hydrated: true });
    } catch {
      set({ done: true, hydrated: true });
    }
  },
  markDone: () => {
    set({ done: true });
    void AsyncStorage.setItem(ONBOARDING_KEY, '1');
  },
}));
