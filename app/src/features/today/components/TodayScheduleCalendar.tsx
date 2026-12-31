import { Check, MoreHorizontal } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppBadge } from '../../../components/AppPrimitives';
import { formatDisplayTime, formatLocalTime } from '../../../domain/dates';
import type { TodayRoutineItem } from '../../../domain/today';
import { useTheme } from '../../../theme/ThemeProvider';
import { RADII, SPACING } from '../../../theme/tokens';
import type { ListRow } from '../../lists/repository';
import type { RoutineRow } from '../../routines/repository';
import type { TaskRow } from '../../tasks/repository';

const HOUR_HEIGHT = 60;

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function formatHourLabel(hour24: number): string {
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${h12} ${suffix}`;
}

type CalendarEntry =
  | { kind: 'task'; id: string; startMin: number; durMin: number; endMin: number; task: TaskRow }
  | {
      kind: 'routine';
      id: string;
      startMin: number;
      durMin: number;
      endMin: number;
      item: TodayRoutineItem;
    };

export function TodayScheduleCalendar({
  tasks,
  routines = [],
  focusTaskIds,
  focusRoutineIds,
  upNextTaskId,
  currentHHmm,
  listMap,
  onToggle,
  onPress,
  onMenuPress,
  onToggleRoutine,
  onMenuRoutine,
}: {
  tasks: TaskRow[];
  routines?: TodayRoutineItem[];
  focusTaskIds?: Set<string>;
  focusRoutineIds?: Set<string>;
  upNextTaskId: string | null;
  currentHHmm: string;
  listMap: Map<string, ListRow>;
  onToggle: (task: TaskRow) => void;
  onPress: (task: TaskRow) => void;
  onMenuPress: (task: TaskRow) => void;
  onToggleRoutine?: (routine: RoutineRow) => void;
  onMenuRoutine?: (routine: RoutineRow) => void;
}) {
  const { palette } = useTheme();

  const taskEntries: CalendarEntry[] = tasks
    .filter((t) => Boolean(t.scheduled_time))
    .map((task) => {
      const startMin = parseMinutes(task.scheduled_time!);
      const durMin = task.duration_minutes ?? 30;
      return { kind: 'task', id: `task-${task.id}`, startMin, durMin, endMin: startMin + durMin, task };
    });

  const routineEntries: CalendarEntry[] = routines
    .filter((r) => Boolean(r.routine.scheduled_time))
    .map((item) => {
      const startMin = parseMinutes(item.routine.scheduled_time!);
      const durMin = item.routine.duration_minutes ?? 30;
      return {
        kind: 'routine',
        id: `routine-${item.routine.id}`,
        startMin,
        durMin,
        endMin: startMin + durMin,
        item,
      };
    });

  const allEntries = [...taskEntries, ...routineEntries].sort((a, b) => a.startMin - b.startMin);

  const minHour = Math.min(8, ...allEntries.map((e) => Math.floor(e.startMin / 60)));
  const maxHour = Math.max(
    20,
    ...allEntries.map((e) => Math.min(23, Math.ceil(Math.max(e.endMin, e.startMin + 60) / 60))),
  );

  const hours = Array.from({ length: maxHour - minHour + 1 }, (_, i) => minHour + i);
  const totalHeight = hours.length * HOUR_HEIGHT;

  const nowMin = parseMinutes(currentHHmm);
  const nowTop = ((nowMin - minHour * 60) / 60) * HOUR_HEIGHT;
  const showNowLine = nowTop >= 0 && nowTop <= totalHeight;

  const positioned = allEntries.map((entry) => {
    const overlapping = allEntries.filter(
      (other) =>
        other.startMin < Math.max(entry.endMin, entry.startMin + 48) &&
        Math.max(other.endMin, other.startMin + 48) > entry.startMin,
    );
    const colIndex = overlapping.findIndex((o) => o.id === entry.id);
    const colCount = Math.max(1, overlapping.length);
    return { ...entry, colIndex, colCount };
  });

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: palette.surface, borderColor: palette.border },
      ]}
    >
      <View style={{ height: totalHeight, position: 'relative' }}>
        {hours.map((hour, idx) => (
          <View
            key={hour}
            style={[styles.hourRow, { top: idx * HOUR_HEIGHT, height: HOUR_HEIGHT }]}
            pointerEvents="none"
          >
            <Text style={[styles.hourLabel, { color: palette.textMuted }]}>
              {formatHourLabel(hour)}
            </Text>
            <View style={[styles.hourLine, { borderTopColor: palette.border }]} />
          </View>
        ))}

        {showNowLine ? (
          <View style={[styles.nowRow, { top: nowTop }]} pointerEvents="none">
            <View style={[styles.nowDot, { backgroundColor: palette.primary }]} />
            <View style={[styles.nowLine, { backgroundColor: palette.primary }]} />
          </View>
        ) : null}

        <View style={styles.eventsLayer}>
          {positioned.map((entry) => {
            const top = ((entry.startMin - minHour * 60) / 60) * HOUR_HEIGHT + 2;
            const minHeight = Math.max(50, (entry.durMin / 60) * HOUR_HEIGHT - 4);
            const widthPct = 100 / entry.colCount;
            const leftPct = entry.colIndex * widthPct;

            if (entry.kind === 'routine') {
              const { item } = entry;
              const isDone = item.completedLog !== null;
              const isFocus = Boolean(focusRoutineIds?.has(item.routine.id));
              return (
                <View
                  key={entry.id}
                  style={[
                    styles.eventCard,
                    {
                      top,
                      minHeight,
                      left: `${leftPct}%`,
                      width: entry.colCount > 1 ? `${widthPct - 1}%` : '100%',
                      backgroundColor: palette.routineBg,
                      borderColor: palette.routineAccent,
                      borderLeftColor: palette.routineAccent,
                      opacity: isDone ? 0.65 : 1,
                    },
                  ]}
                >
                  <Pressable
                    onPress={() => onToggleRoutine?.(item.routine)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isDone }}
                    accessibilityLabel={`Mark ${item.routine.title} as done`}
                    style={styles.checkHit}
                  >
                    <View
                      style={[
                        styles.checkBox,
                        {
                          borderColor: isDone ? palette.primary : palette.textMuted,
                          backgroundColor: isDone ? palette.primary : 'transparent',
                        },
                      ]}
                    >
                      {isDone ? <Check size={13} color={palette.onPrimary} strokeWidth={3} /> : null}
                    </View>
                  </Pressable>

                  <Pressable onPress={() => onMenuRoutine?.(item.routine)} style={styles.eventPress}>
                    <Text
                      style={[
                        styles.eventTitle,
                        {
                          color: isDone ? palette.textMuted : palette.text,
                          textDecorationLine: isDone ? 'line-through' : 'none',
                        },
                      ]}
                      numberOfLines={2}
                    >
                      {item.routine.title}
                    </Text>
                    <View style={styles.metaRow}>
                      {isFocus ? <AppBadge label="Focus" tone="primary" /> : null}
                      <AppBadge label="Routine" tone="neutral" />
                      <Text style={[styles.metaText, { color: palette.textMuted }]}>
                        {formatDisplayTime(item.routine.scheduled_time!)}
                        {item.routine.duration_minutes ? ` · ${item.routine.duration_minutes}m` : ''}
                        {item.routine.reminder_time
                          ? ` · 🔔 ${formatDisplayTime(item.routine.reminder_time)}`
                          : ''}
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => onMenuRoutine?.(item.routine)}
                    accessibilityLabel={`More actions for ${item.routine.title}`}
                    style={styles.moreBtn}
                  >
                    <MoreHorizontal size={18} color={palette.textMuted} />
                  </Pressable>
                </View>
              );
            }

            const { task } = entry;
            const isDone = task.status === 'completed';
            const isUpNext = !isDone && task.id === upNextTaskId;
            const isFocus = Boolean(focusTaskIds?.has(task.id));
            const list = task.list_id ? listMap.get(task.list_id) : undefined;
            const remDt = task.reminder_at ? new Date(task.reminder_at.replace(' ', 'T')) : null;
            const remLabel =
              remDt && !Number.isNaN(remDt.getTime())
                ? ` · 🔔 ${formatDisplayTime(formatLocalTime(remDt))}`
                : '';

            return (
              <View
                key={entry.id}
                style={[
                  styles.eventCard,
                  {
                    top,
                    minHeight,
                    left: `${leftPct}%`,
                    width: entry.colCount > 1 ? `${widthPct - 1}%` : '100%',
                    backgroundColor: isUpNext ? palette.focusBg : palette.planBg,
                    borderColor: isUpNext ? palette.focusAccent : palette.planAccent,
                    borderLeftColor: isUpNext ? palette.focusAccent : palette.planAccent,
                    opacity: isDone ? 0.65 : 1,
                  },
                ]}
              >
                <Pressable
                  onPress={() => onToggle(task)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isDone }}
                  accessibilityLabel={`Mark ${task.title} as done`}
                  style={styles.checkHit}
                >
                  <View
                    style={[
                      styles.checkBox,
                      {
                        borderColor: isDone ? palette.primary : palette.textMuted,
                        backgroundColor: isDone ? palette.primary : 'transparent',
                      },
                    ]}
                  >
                    {isDone ? (
                      <Check size={13} color={palette.onPrimary} strokeWidth={3} />
                    ) : null}
                  </View>
                </Pressable>

                <Pressable onPress={() => onPress(task)} style={styles.eventPress}>
                  <Text
                    style={[
                      styles.eventTitle,
                      {
                        color: isDone ? palette.textMuted : palette.text,
                        textDecorationLine: isDone ? 'line-through' : 'none',
                      },
                    ]}
                    numberOfLines={2}
                  >
                    {task.title}
                  </Text>
                  <View style={styles.metaRow}>
                    {isFocus ? <AppBadge label="Focus" tone="primary" /> : null}
                    {isUpNext ? <AppBadge label="Up next" tone="primary" /> : null}
                    {task.priority === 'high' ? <AppBadge label="High" tone="warning" /> : null}
                    {list ? <AppBadge label={list.name} color={list.color} /> : null}
                    <Text style={[styles.metaText, { color: palette.textMuted }]}>
                      {formatDisplayTime(task.scheduled_time!)}
                      {task.duration_minutes ? ` · ${task.duration_minutes}m` : ''}
                      {remLabel}
                    </Text>
                  </View>
                </Pressable>

                <Pressable
                  onPress={() => onMenuPress(task)}
                  accessibilityLabel={`More actions for ${task.title}`}
                  style={styles.moreBtn}
                >
                  <MoreHorizontal size={18} color={palette.textMuted} />
                </Pressable>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: RADII.card,
    padding: SPACING[3],
    paddingLeft: SPACING[2],
    overflow: 'hidden',
  },
  hourRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  hourLabel: {
    width: 50,
    paddingRight: 8,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'right',
    marginTop: -7,
  },
  hourLine: {
    flex: 1,
    borderTopWidth: 1,
  },
  nowRow: {
    position: 'absolute',
    left: 46,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 2,
  },
  nowDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    marginLeft: -4,
  },
  nowLine: {
    flex: 1,
    height: 2,
  },
  eventsLayer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 56,
    right: 0,
  },
  eventCard: {
    position: 'absolute',
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADII.input,
    paddingHorizontal: 6,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    zIndex: 3,
  },
  checkHit: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventPress: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  eventTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
  },
  moreBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
