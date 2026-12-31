import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { formatLocalDate } from '../../domain/dates';
import { addDays } from '../../domain/plan';
import { getActiveSchedule, occursOn, type RoutineScheduleRow } from '../../domain/routines';
import type { Database } from '../../types/database';
import type { NotificationPrefs } from './prefsStore';

type TaskRow = Database['public']['Tables']['tasks']['Row'];
type RoutineRow = Database['public']['Tables']['routines']['Row'];
type RoutineLogRow = Database['public']['Tables']['routine_logs']['Row'];

export const REMINDER_CATEGORY_ID = 'FT_REMINDER';
export const ACTION_DONE = 'FT_ACTION_DONE';
export const ACTION_SNOOZE = 'FT_ACTION_SNOOZE';
export const ACTION_OPEN = 'FT_ACTION_OPEN';

const CHANNEL_ID = 'followthrough-reminders';

export function configureNotificationHandler() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function setupNotificationCategories(): Promise<void> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        enableVibrate: true,
      });
    }

    await Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY_ID, [
      {
        identifier: ACTION_DONE,
        buttonTitle: 'Done',
        options: { opensAppToForeground: false },
      },
      {
        identifier: ACTION_SNOOZE,
        buttonTitle: 'Snooze 15m',
        options: { opensAppToForeground: false },
      },
      {
        identifier: ACTION_OPEN,
        buttonTitle: 'Open',
        options: { opensAppToForeground: true },
      },
    ]);
  } catch {
    // Expo Go or restricted Android environments may not support custom channels/categories
  }
}

export async function getNotificationPermissionStatus(): Promise<boolean> {
  const settings = await Notifications.getPermissionsAsync();
  return settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

export async function ensureNotificationPermission(): Promise<boolean> {
  const already = await getNotificationPermissionStatus();
  if (already) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted || req.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

function parseHHmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

/**
 * If a reminder falls inside quiet hours (default 22:00-07:00),
 * delay it to the end of quiet hours (e.g. 07:00).
 */
export function applyQuietHours(
  target: Date,
  quietStart: string,
  quietEnd: string,
): Date {
  const startMin = parseHHmmToMinutes(quietStart);
  const endMin = parseHHmmToMinutes(quietEnd);
  const curMin = target.getHours() * 60 + target.getMinutes();

  const wrapsMidnight = startMin > endMin;
  const inQuiet = wrapsMidnight
    ? curMin >= startMin || curMin < endMin
    : curMin >= startMin && curMin < endMin;

  if (!inQuiet) return target;

  const endHour = Math.floor(endMin / 60);
  const endMinute = endMin % 60;
  const adjusted = new Date(target);

  if (wrapsMidnight && curMin >= startMin) {
    adjusted.setDate(adjusted.getDate() + 1);
  }
  adjusted.setHours(endHour, endMinute, 0, 0);
  return adjusted;
}

function parseLocalDateTime(dateStr: string, timeStr: string): Date | null {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.slice(0, 5).split(':').map(Number);
  if (!y || !m || !d || hh === undefined || mm === undefined) return null;
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

export async function scheduleSnoozeNotification(
  title: string,
  data: Record<string, unknown>,
  minutes = 15,
): Promise<void> {
  const ok = await getNotificationPermissionStatus();
  if (!ok) return;
  const triggerDate = new Date(Date.now() + minutes * 60 * 1000);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'FollowThrough Reminder',
      body: title,
      categoryIdentifier: REMINDER_CATEGORY_ID,
      data,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
      channelId: CHANNEL_ID,
    },
  });
}

/**
 * Refresh all scheduled local notifications (at most 14 days ahead).
 * Never repeats unfinished items; cancels stale reminders automatically.
 */
export async function refreshAllReminders(params: {
  tasks: TaskRow[];
  routines: RoutineRow[];
  schedules: RoutineScheduleRow[];
  logs: RoutineLogRow[];
  prefs: NotificationPrefs;
}): Promise<number> {
  const hasPermission = await getNotificationPermissionStatus();
  if (!hasPermission) return 0;

  await Notifications.cancelAllScheduledNotificationsAsync();

  const now = new Date();
  const todayStr = formatLocalDate(now);
  const horizonEndStr = addDays(todayStr, 14);
  let scheduledCount = 0;

  // 1. Task reminders (open, non-deleted, non-archived, within 14 days)
  if (params.prefs.taskReminders) {
    for (const task of params.tasks) {
      if (task.deleted_at || task.archived_at || task.status !== 'open') continue;
      if (!task.reminder_at) continue;

      const parsed = new Date(task.reminder_at.replace(' ', 'T'));
      if (Number.isNaN(parsed.getTime())) continue;
      const dateStr = formatLocalDate(parsed);
      if (dateStr > horizonEndStr) continue;

      const fireDate = applyQuietHours(parsed, params.prefs.quietStart, params.prefs.quietEnd);
      if (fireDate.getTime() <= Date.now()) continue;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Task Reminder',
          body: task.title,
          categoryIdentifier: REMINDER_CATEGORY_ID,
          data: { kind: 'task', taskId: task.id, title: task.title },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: fireDate,
          channelId: CHANNEL_ID,
        },
      });
      scheduledCount += 1;
    }
  }

  // 2. Routine reminders (at most 14 days ahead, skipping paused/archived/already logged)
  if (params.prefs.routineReminders) {
    for (const routine of params.routines) {
      if (routine.deleted_at || routine.archived_at || routine.paused_at) continue;
      const reminderTime = routine.reminder_time ?? routine.scheduled_time;
      if (!reminderTime) continue;

      const routineSchedules = params.schedules.filter((s) => s.routine_id === routine.id);
      for (let offset = 0; offset < 14; offset += 1) {
        const dateStr = addDays(todayStr, offset);
        const activeSched = getActiveSchedule(routineSchedules, dateStr);
        if (!activeSched || !occursOn(activeSched, dateStr)) continue;

        const alreadyHandled = params.logs.some(
          (l) => l.routine_id === routine.id && l.occurrence_date === dateStr,
        );
        if (alreadyHandled) continue;

        const rawDate = parseLocalDateTime(dateStr, reminderTime);
        if (!rawDate) continue;
        const fireDate = applyQuietHours(rawDate, params.prefs.quietStart, params.prefs.quietEnd);
        if (fireDate.getTime() <= Date.now()) continue;

        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Routine Reminder',
            body: routine.title,
            categoryIdentifier: REMINDER_CATEGORY_ID,
            data: { kind: 'routine', routineId: routine.id, dateStr, title: routine.title },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: fireDate,
            channelId: CHANNEL_ID,
          },
        });
        scheduledCount += 1;
      }
    }
  }

  // 3. Optional Daily Planning reminder (next 7 days)
  if (params.prefs.dailyPlanReminder && params.prefs.dailyPlanTime) {
    for (let offset = 0; offset < 7; offset += 1) {
      const dateStr = addDays(todayStr, offset);
      const rawDate = parseLocalDateTime(dateStr, params.prefs.dailyPlanTime);
      if (!rawDate) continue;
      const fireDate = applyQuietHours(rawDate, params.prefs.quietStart, params.prefs.quietEnd);
      if (fireDate.getTime() <= Date.now()) continue;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Daily Planning',
          body: 'Take a minute to review your plan for today.',
          data: { kind: 'daily_plan' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: fireDate,
          channelId: CHANNEL_ID,
        },
      });
      scheduledCount += 1;
    }
  }

  // 4. Optional Weekly Review reminder (next 2 occurrences)
  if (params.prefs.weeklyReviewReminder && params.prefs.weeklyReviewTime) {
    for (let offset = 0; offset < 14; offset += 1) {
      const dateStr = addDays(todayStr, offset);
      const [y, m, d] = dateStr.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      if (dt.getDay() !== params.prefs.weeklyReviewDay) continue;

      const rawDate = parseLocalDateTime(dateStr, params.prefs.weeklyReviewTime);
      if (!rawDate) continue;
      const fireDate = applyQuietHours(rawDate, params.prefs.quietStart, params.prefs.quietEnd);
      if (fireDate.getTime() <= Date.now()) continue;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Weekly Review',
          body: 'Look back at your week and write a short reflection.',
          data: { kind: 'weekly_review' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: fireDate,
          channelId: CHANNEL_ID,
        },
      });
      scheduledCount += 1;
    }
  }

  return scheduledCount;
}
