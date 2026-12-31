import { useEffect, useState } from 'react';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { QueryClientProvider } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { CalendarDays, ChartColumn, Layers, Plus, Sun } from 'lucide-react-native';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { UndoToast } from './src/components/UndoToast';
import { formatLocalDate } from './src/domain/dates';
import type { RoutineScheduleRow } from './src/domain/routines';
import { useNotificationPrefsStore } from './src/features/notifications/prefsStore';
import {
  ACTION_DONE,
  ACTION_SNOOZE,
  configureNotificationHandler,
  refreshAllReminders,
  scheduleSnoozeNotification,
  setupNotificationCategories,
} from './src/features/notifications/scheduler';
import {
  routineLogsQueryKey,
  routineSchedulesQueryKey,
  routinesQueryKey,
} from './src/features/routines/queries';
import {
  createRoutineLogOffline,
  type RoutineLogRow,
  type RoutineRow,
} from './src/features/routines/repository';
import { TaskFormSheet } from './src/features/tasks/components/TaskFormSheet';
import { tasksQueryKey } from './src/features/tasks/queries';
import { updateTaskOffline, type TaskRow } from './src/features/tasks/repository';
import { hydrateQueryCache, persistQueryCache, queryClient } from './src/lib/queryClient';
import { PlanScreen } from './src/screens/PlanScreen';
import { ProgressScreen } from './src/screens/ProgressScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { StuffScreen } from './src/screens/StuffScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import { useOnboardingStore } from './src/store/onboardingStore';
import { useOutboxStore } from './src/store/outboxStore';
import { useUiStore } from './src/store/uiStore';
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider';
import { SPACING } from './src/theme/tokens';

configureNotificationHandler();

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function TabsNavigator({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const openAddSheet = useUiStore((s) => s.openAddSheet);
  const bottomPad = Math.max(8, insets.bottom);
  const tabBarHeight = 56 + bottomPad;

  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: palette.surface,
            borderTopColor: palette.border,
            height: tabBarHeight,
            paddingBottom: bottomPad,
            paddingTop: 6,
          },
          tabBarItemStyle: {
            paddingVertical: 2,
          },
          tabBarActiveTintColor: palette.primaryText,
          tabBarInactiveTintColor: palette.textMuted,
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        }}
      >
        <Tab.Screen
          name="Today"
          options={{
            tabBarIcon: ({ color, size }) => <Sun size={size - 2} color={color} />,
          }}
        >
          {() => <TodayScreen onOpenSettings={onOpenSettings} />}
        </Tab.Screen>
        <Tab.Screen
          name="Plan"
          component={PlanScreen}
          options={{
            tabBarIcon: ({ color, size }) => <CalendarDays size={size - 2} color={color} />,
          }}
        />
        <Tab.Screen
          name="My Stuff"
          component={StuffScreen}
          options={{
            tabBarIcon: ({ color, size }) => <Layers size={size - 2} color={color} />,
          }}
        />
        <Tab.Screen
          name="Progress"
          options={{
            tabBarIcon: ({ color, size }) => <ChartColumn size={size - 2} color={color} />,
          }}
        >
          {() => <ProgressScreen onOpenSettings={onOpenSettings} />}
        </Tab.Screen>
      </Tab.Navigator>

      <Pressable
        onPress={openAddSheet}
        accessibilityRole="button"
        accessibilityLabel="Add task"
        style={({ pressed }) => [
          styles.fab,
          {
            bottom: tabBarHeight + 12,
            backgroundColor: palette.primary,
            opacity: pressed ? 0.88 : 1,
          },
        ]}
      >
        <Plus size={18} color={palette.onPrimary} strokeWidth={2.5} />
        <Text style={{ color: palette.onPrimary, fontSize: 15, fontWeight: '700' }}>Add</Text>
      </Pressable>
    </View>
  );
}

function AppContent() {
  const { palette, isDark } = useTheme();
  const isAddSheetOpen = useUiStore((s) => s.isAddSheetOpen);
  const closeAddSheet = useUiStore((s) => s.closeAddSheet);
  const prefs = useNotificationPrefsStore((s) => s.prefs);
  const onboardingDone = useOnboardingStore((s) => s.done);
  const markOnboardingDone = useOnboardingStore((s) => s.markDone);

  useEffect(() => {
    if (onboardingDone) return;
    const cachedTasks = queryClient.getQueryData<TaskRow[]>(tasksQueryKey) ?? [];
    const cachedRoutines = queryClient.getQueryData<RoutineRow[]>(routinesQueryKey) ?? [];
    if (cachedTasks.length > 0 || cachedRoutines.length > 0) {
      markOnboardingDone();
    }
  }, [onboardingDone, markOnboardingDone]);

  useEffect(() => {
    void setupNotificationCategories();

    const syncReminders = () => {
      const tasks = queryClient.getQueryData<TaskRow[]>(tasksQueryKey) ?? [];
      const routines = queryClient.getQueryData<RoutineRow[]>(routinesQueryKey) ?? [];
      const schedules =
        queryClient.getQueryData<RoutineScheduleRow[]>(routineSchedulesQueryKey) ?? [];
      const logs = queryClient.getQueryData<RoutineLogRow[]>(routineLogsQueryKey) ?? [];
      void refreshAllReminders({ tasks, routines, schedules, logs, prefs });
    };

    syncReminders();

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubCache = queryClient.getQueryCache().subscribe(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        syncReminders();
        void persistQueryCache();
      }, 500);
    });

    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void queryClient.invalidateQueries();
        syncReminders();
      } else {
        void persistQueryCache();
      }
    });

    const notifSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const actionId = response.actionIdentifier;
      const data = (response.notification.request.content.data ?? {}) as Record<string, unknown>;

      if (actionId === ACTION_SNOOZE) {
        const title = typeof data.title === 'string' ? data.title : 'FollowThrough reminder';
        void scheduleSnoozeNotification(title, data, 15);
        return;
      }

      if (actionId === ACTION_DONE) {
        if (data.kind === 'task' && typeof data.taskId === 'string') {
          const nowIso = new Date().toISOString();
          updateTaskOffline(data.taskId, { status: 'completed', completed_at: nowIso });
          queryClient.setQueryData<TaskRow[]>(tasksQueryKey, (old = []) =>
            old.map((t) =>
              t.id === data.taskId ? { ...t, status: 'completed', completed_at: nowIso } : t,
            ),
          );
        } else if (data.kind === 'routine' && typeof data.routineId === 'string') {
          const dateStr =
            typeof data.dateStr === 'string' ? data.dateStr : formatLocalDate(new Date());
          const created = createRoutineLogOffline({
            routineId: data.routineId,
            occurrenceDate: dateStr,
            seq: 1,
            status: 'completed',
          });
          queryClient.setQueryData<RoutineLogRow[]>(routineLogsQueryKey, (old = []) => [
            created,
            ...old,
          ]);
        }
      }
    });

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      unsubCache();
      appSub.remove();
      notifSub.remove();
    };
  }, [prefs]);

  const navTheme = isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          primary: palette.primary,
          background: palette.bg,
          card: palette.surface,
          text: palette.text,
          border: palette.border,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          primary: palette.primary,
          background: palette.bg,
          card: palette.surface,
          text: palette.text,
          border: palette.border,
        },
      };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.bg }} edges={['top', 'left', 'right']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <NavigationContainer theme={navTheme}>
        <Stack.Navigator
          initialRouteName={onboardingDone ? 'Root' : 'Welcome'}
          screenOptions={{
            headerStyle: { backgroundColor: palette.surface },
            headerTintColor: palette.text,
            headerTitleStyle: { color: palette.text },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: palette.bg },
          }}
        >
          <Stack.Screen name="Welcome" options={{ headerShown: false }}>
            {({ navigation }) => (
              <WelcomeScreen onDone={() => navigation.replace('Root')} />
            )}
          </Stack.Screen>
          <Stack.Screen name="Root" options={{ headerShown: false }}>
            {({ navigation }) => (
              <TabsNavigator onOpenSettings={() => navigation.navigate('Settings')} />
            )}
          </Stack.Screen>
          <Stack.Screen
            name="Settings"
            component={SettingsScreen}
            options={{ headerShown: false }}
          />
        </Stack.Navigator>
      </NavigationContainer>

      <TaskFormSheet open={isAddSheetOpen} onClose={closeAddSheet} />
      <UndoToast />
    </SafeAreaView>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const theme = useUiStore((s) => s.theme);
  const hydrateTheme = useUiStore((s) => s.hydrateTheme);
  const hydrateOutbox = useOutboxStore((s) => s.hydrate);
  const hydratePrefs = useNotificationPrefsStore((s) => s.hydrate);
  const hydrateOnboarding = useOnboardingStore((s) => s.hydrate);

  useEffect(() => {
    void Promise.all([
      hydrateTheme(),
      hydrateOutbox(),
      hydratePrefs(),
      hydrateOnboarding(),
      hydrateQueryCache(),
    ]).finally(() => setReady(true));
  }, [hydrateTheme, hydrateOutbox, hydratePrefs, hydrateOnboarding]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider mode={theme}>
          <AppContent />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: SPACING[4],
    bottom: 78,
    height: 48,
    paddingHorizontal: SPACING[4],
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    elevation: 5,
  },
});
