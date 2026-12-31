import { useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft, Bell, RefreshCw } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppBadge,
  AppButton,
  AppCard,
  SectionHeader,
} from '../components/AppPrimitives';
import { TimeSelector } from '../components/DateTimeSelectors';
import { formatDisplayTime } from '../domain/dates';
import { useNotificationPrefsStore } from '../features/notifications/prefsStore';
import {
  ensureNotificationPermission,
  refreshAllReminders,
} from '../features/notifications/scheduler';
import { useProfileQuery, useUpdateProfileMutation } from '../features/plan/queries';
import {
  useRoutineLogsQuery,
  useRoutineSchedulesQuery,
  useRoutinesQuery,
} from '../features/routines/queries';
import { useTasksQuery } from '../features/tasks/queries';
import { flushOutbox, useOutboxSync } from '../lib/outbox';
import { useOutboxStore } from '../store/outboxStore';
import { useUiStore } from '../store/uiStore';
import { useTheme } from '../theme/ThemeProvider';
import { RADII, SPACING, type ThemeMode } from '../theme/tokens';

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function SettingsScreen() {
  const { palette } = useTheme();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const showToast = useUiStore((s) => s.showToast);

  const profileQuery = useProfileQuery();
  const updateProfile = useUpdateProfileMutation();
  const tasksQuery = useTasksQuery();
  const routinesQuery = useRoutinesQuery();
  const schedulesQuery = useRoutineSchedulesQuery();
  const logsQuery = useRoutineLogsQuery();

  const { prefs, updatePrefs } = useNotificationPrefsStore();
  const { isOnline } = useOutboxSync();
  const outboxItems = useOutboxStore((s) => s.items);
  const isFlushing = useOutboxStore((s) => s.isFlushing);
  const lastSyncedAt = useOutboxStore((s) => s.lastSyncedAt);

  const [capacityInput, setCapacityInput] = useState(
    String(profileQuery.data?.day_capacity_minutes ?? 180),
  );
  const weekStartsOn = profileQuery.data?.week_starts_on ?? 1;
  const [scheduledSummary, setScheduledSummary] = useState<string | null>(null);

  useEffect(() => {
    if (profileQuery.data) {
      setCapacityInput(String(profileQuery.data.day_capacity_minutes));
    }
  }, [profileQuery.data]);

  const handleRefreshReminders = async (askPermission: boolean) => {
    if (askPermission) {
      const granted = await ensureNotificationPermission();
      if (!granted) {
        showToast({ message: 'Notification permission denied on this device' });
        return;
      }
    }
    const count = await refreshAllReminders({
      tasks: tasksQuery.data ?? [],
      routines: routinesQuery.data ?? [],
      schedules: schedulesQuery.data ?? [],
      logs: logsQuery.data ?? [],
      prefs,
    });
    setScheduledSummary(`Scheduled ${count} upcoming reminder(s)`);
    showToast({ message: `Refreshed reminders (${count} scheduled)` });
  };

  const inputStyle = [
    styles.input,
    { backgroundColor: palette.bg, borderColor: palette.border, color: palette.text },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingBottom: Math.max(32, insets.bottom + 24) },
      ]}
    >
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.backBtn}
        >
          <ArrowLeft size={22} color={palette.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.pageTitle, { color: palette.text }]}>Settings</Text>
          <Text style={{ fontSize: 13, color: palette.textMuted }}>
            Planning, theme, reminders &amp; sync
          </Text>
        </View>
      </View>

      <SectionHeader title="Planning defaults" meta="Daily capacity & week start" />
      <AppCard style={{ gap: SPACING[3] }}>
        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: palette.textMuted }}>
            Available minutes per day
          </Text>
          <View style={styles.row}>
            <TextInput
              style={[...inputStyle, { flex: 1 }]}
              keyboardType="number-pad"
              value={capacityInput}
              onChangeText={setCapacityInput}
            />
            <AppButton
              variant="secondary"
              title="Save"
              onPress={() => {
                const n = Number(capacityInput);
                if (!Number.isInteger(n) || n < 0 || n > 1440) {
                  showToast({ message: 'Capacity must be 0–1440 minutes' });
                  return;
                }
                void updateProfile.mutateAsync({ day_capacity_minutes: n });
                showToast({ message: 'Saved daily capacity' });
              }}
            />
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: palette.textMuted }}>
            Week starts on
          </Text>
          <View style={styles.row}>
            {[
              { value: 1, label: 'Monday' },
              { value: 0, label: 'Sunday' },
              { value: 6, label: 'Saturday' },
            ].map((opt) => {
              const active = weekStartsOn === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    void updateProfile.mutateAsync({ week_starts_on: opt.value });
                    showToast({ message: `Week starts on ${opt.label}` });
                  }}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: active ? palette.primarySoft : palette.bg,
                      borderColor: active ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: active ? palette.primaryText : palette.textMuted,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </AppCard>

      <SectionHeader title="Theme" meta="System, Light, or Dark" />
      <AppCard>
        <View style={styles.row}>
          {THEME_OPTIONS.map((opt) => (
            <View key={opt.value} style={{ flex: 1 }}>
              <AppButton
                variant={theme === opt.value ? 'primary' : 'secondary'}
                title={opt.label}
                fullWidth
                onPress={() => setTheme(opt.value)}
              />
            </View>
          ))}
        </View>
      </AppCard>

      <SectionHeader title="Notifications & Quiet Hours" meta="Device reminders" />
      <AppCard style={{ gap: SPACING[3] }}>
        {(
          [
            { key: 'taskReminders', label: 'Task reminders' },
            { key: 'routineReminders', label: 'Routine reminders' },
            { key: 'dailyPlanReminder', label: 'Daily planning reminder (8:30 AM)' },
          ] as const
        ).map((item) => (
          <View key={item.key} style={styles.switchRow}>
            <Text style={{ fontSize: 15, color: palette.text, flex: 1 }}>{item.label}</Text>
            <Switch
              value={prefs[item.key]}
              onValueChange={(val) => {
                updatePrefs({ [item.key]: val });
                if (val) void handleRefreshReminders(true);
              }}
              trackColor={{ false: palette.border, true: palette.primary }}
            />
          </View>
        ))}

        <View style={{ gap: SPACING[2] }}>
          <View style={{ gap: 4 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: palette.textMuted }}>
              Quiet hours start
            </Text>
            <TimeSelector
              value={prefs.quietStart}
              onChange={(v) => updatePrefs({ quietStart: v })}
              allowClear={false}
            />
          </View>
          <View style={{ gap: 4 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: palette.textMuted }}>
              Quiet hours end
            </Text>
            <TimeSelector
              value={prefs.quietEnd}
              onChange={(v) => updatePrefs({ quietEnd: v })}
              allowClear={false}
            />
          </View>
        </View>

        <Text style={{ fontSize: 12, color: palette.textMuted }}>
          Reminders during quiet hours are delayed until {formatDisplayTime(prefs.quietEnd)}.
          Unfinished items never repeat.
        </Text>

        <AppButton
          variant="secondary"
          title="Refresh & Enable Reminders"
          icon={<Bell size={16} color={palette.text} />}
          onPress={() => void handleRefreshReminders(true)}
        />
        {scheduledSummary ? (
          <Text style={{ fontSize: 12, color: palette.primaryText }}>{scheduledSummary}</Text>
        ) : null}
      </AppCard>

      <SectionHeader title="Sync details" meta="Cloud & offline outbox" />
      <AppCard style={{ gap: SPACING[3] }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <AppBadge
            label={isOnline ? 'Online' : 'Offline'}
            tone={isOnline ? 'primary' : 'warning'}
          />
          <Text style={{ fontSize: 13, color: palette.textMuted }}>
            Pending: {outboxItems.length}
            {lastSyncedAt
              ? ` · Last: ${new Date(lastSyncedAt).toLocaleTimeString([], {
                  hour: 'numeric',
                  minute: '2-digit',
                })}`
              : ''}
          </Text>
        </View>
        <AppButton
          variant="secondary"
          title={isFlushing ? 'Syncing…' : 'Sync now'}
          disabled={!isOnline || isFlushing || outboxItems.length === 0}
          icon={<RefreshCw size={15} color={palette.text} />}
          onPress={() => void flushOutbox()}
        />
      </AppCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: { padding: SPACING[4] },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[2],
    marginBottom: SPACING[2],
  },
  backBtn: {
    width: 44,
    height: 44,
    marginLeft: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: { fontSize: 24, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING[2], flexWrap: 'wrap' },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: RADII.input,
    paddingHorizontal: SPACING[3],
    fontSize: 15,
  },
  pill: {
    paddingHorizontal: SPACING[3],
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING[2],
    minHeight: 40,
  },
});
