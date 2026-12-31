import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export interface NotificationPrefs {
  taskReminders: boolean;
  routineReminders: boolean;
  dailyPlanReminder: boolean;
  weeklyReviewReminder: boolean;
  quietStart: string; // HH:mm
  quietEnd: string;   // HH:mm
  dailyPlanTime: string; // HH:mm
  weeklyReviewDay: number; // 0..6
  weeklyReviewTime: string; // HH:mm
}

const PREFS_KEY = 'ft_notification_prefs_v1';

const DEFAULT_PREFS: NotificationPrefs = {
  taskReminders: true,
  routineReminders: true,
  dailyPlanReminder: false,
  weeklyReviewReminder: false,
  quietStart: '22:00',
  quietEnd: '07:00',
  dailyPlanTime: '08:30',
  weeklyReviewDay: 0,
  weeklyReviewTime: '18:00',
};

interface NotificationPrefsState {
  prefs: NotificationPrefs;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  updatePrefs: (patch: Partial<NotificationPrefs>) => void;
}

export const useNotificationPrefsStore = create<NotificationPrefsState>((set) => ({
  prefs: DEFAULT_PREFS,
  hydrated: false,
  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
        set({ prefs: { ...DEFAULT_PREFS, ...parsed }, hydrated: true });
        return;
      }
    } catch {
      // Ignore storage errors
    }
    set({ hydrated: true });
  },
  updatePrefs: (patch) =>
    set((state) => {
      const next = { ...state.prefs, ...patch };
      void AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next));
      return { prefs: next };
    }),
}));
