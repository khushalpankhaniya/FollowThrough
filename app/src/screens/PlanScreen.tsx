import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Inbox, Plus } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AppButton,
  AppCard,
  AppModalSheet,
  EmptyState,
  SectionHeader,
} from '../components/AppPrimitives';
import { ItemRow, type ItemBadge } from '../components/ItemRow';
import { SyncBanner } from '../components/SyncBanner';
import { formatDisplayDate, formatDisplayTime, formatLocalDate } from '../domain/dates';
import { addDays, getMonthGrid, getWeekDays, selectDayItems, shiftMonth } from '../domain/plan';
import { useListsQuery } from '../features/lists/queries';
import type { ListRow } from '../features/lists/repository';
import { useProfileQuery } from '../features/plan/queries';
import {
  useRoutineActions,
  useRoutineLogsQuery,
  useRoutineSchedulesQuery,
  useRoutinesQuery,
} from '../features/routines/queries';
import { TaskActionSheet } from '../features/tasks/components/TaskActionSheet';
import { TaskFormSheet } from '../features/tasks/components/TaskFormSheet';
import { useTaskActions, useTasksQuery } from '../features/tasks/queries';
import type { TaskRow } from '../features/tasks/repository';
import { useTheme } from '../theme/ThemeProvider';
import { RADII, SPACING } from '../theme/tokens';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function PlanScreen() {
  const { palette } = useTheme();
  const [now] = useState(() => new Date());
  const todayStr = formatLocalDate(now);

  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [monthCursor, setMonthCursor] = useState({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [addToDayOpen, setAddToDayOpen] = useState(false);
  const [inboxPickerOpen, setInboxPickerOpen] = useState(false);
  const [menuTask, setMenuTask] = useState<TaskRow | null>(null);
  const [editingTask, setEditingTask] = useState<TaskRow | null>(null);

  const profileQuery = useProfileQuery();
  const tasksQuery = useTasksQuery();
  const listsQuery = useListsQuery();
  const routinesQuery = useRoutinesQuery();
  const schedulesQuery = useRoutineSchedulesQuery();
  const logsQuery = useRoutineLogsQuery();
  const { toggleComplete, moveTask } = useTaskActions();
  const { completeOccurrence } = useRoutineActions();

  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const lists = useMemo(() => listsQuery.data ?? [], [listsQuery.data]);
  const routines = useMemo(() => routinesQuery.data ?? [], [routinesQuery.data]);
  const schedules = useMemo(() => schedulesQuery.data ?? [], [schedulesQuery.data]);
  const logs = useMemo(() => logsQuery.data ?? [], [logsQuery.data]);
  const weekStartsOn = profileQuery.data?.week_starts_on ?? 1;

  const listMap = useMemo(() => {
    const map = new Map<string, ListRow>();
    for (const l of lists) map.set(l.id, l);
    return map;
  }, [lists]);

  const { openSet, doneSet } = useMemo(() => {
    const o = new Set<string>();
    const d = new Set<string>();
    for (const t of tasks) {
      if (!t.deleted_at && !t.archived_at && t.status !== 'skipped' && t.scheduled_date) {
        if (t.status === 'completed') d.add(t.scheduled_date);
        else o.add(t.scheduled_date);
      }
    }
    return { openSet: o, doneSet: d };
  }, [tasks]);

  const weekDays = useMemo(
    () => getWeekDays(selectedDate, weekStartsOn),
    [selectedDate, weekStartsOn],
  );
  const monthCells = useMemo(
    () => getMonthGrid(monthCursor.year, monthCursor.month, weekStartsOn),
    [monthCursor, weekStartsOn],
  );

  const daySelection = useMemo(
    () => selectDayItems({ dateStr: selectedDate, tasks, routines, schedules, logs }),
    [selectedDate, tasks, routines, schedules, logs],
  );

  const unscheduledTasks = useMemo(
    () =>
      tasks.filter(
        (t) => !t.deleted_at && !t.archived_at && t.status === 'open' && t.scheduled_date === null,
      ),
    [tasks],
  );

  const handleSelectDate = (dateStr: string) => {
    setSelectedDate(dateStr);
    const [y, m] = dateStr.split('-').map(Number);
    setMonthCursor({ year: y, month: m - 1 });
  };

  const handleJumpToday = () => {
    setSelectedDate(todayStr);
    setMonthCursor({ year: now.getFullYear(), month: now.getMonth() });
  };

  const weekDistribution = useMemo(() => {
    const counts = weekDays.map((dateStr) => {
      let open = 0;
      let done = 0;
      for (const t of tasks) {
        if (t.deleted_at || t.archived_at || t.status === 'skipped') continue;
        if (t.scheduled_date === dateStr) {
          if (t.status === 'completed') done += 1;
          else open += 1;
        }
      }
      const [y, m, d] = dateStr.split('-').map(Number);
      const shortDay = WEEKDAY_SHORT[new Date(y, m - 1, d).getDay()].slice(0, 2);
      return { dateStr, shortDay, open, done, total: open + done };
    });
    const max = Math.max(1, ...counts.map((c) => c.total));
    return { counts, max };
  }, [weekDays, tasks]);

  const monthLabel = new Date(monthCursor.year, monthCursor.month, 1).toLocaleDateString(
    undefined,
    { month: 'long', year: 'numeric' },
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.scrollContent}
    >
      <View style={styles.header}>
        <View style={{ flex: 1, minWidth: 140 }}>
          <Text style={[styles.pageTitle, { color: palette.text }]}>Plan</Text>
          <Text style={{ fontSize: 13, color: palette.textMuted }}>
            Selected: {formatDisplayDate(selectedDate)}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, flexShrink: 0 }}>
          <AppButton
            variant="secondary"
            title={`Inbox (${unscheduledTasks.length})`}
            icon={<Inbox size={15} color={palette.text} />}
            onPress={() => setInboxPickerOpen(true)}
          />
          <AppButton
            variant="primary"
            title="Add"
            icon={<Plus size={16} color={palette.onPrimary} />}
            onPress={() => setAddToDayOpen(true)}
          />
        </View>
      </View>

      <SyncBanner />

      <View
        style={[
          styles.segmented,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        {(['week', 'month'] as const).map((mode) => {
          const active = viewMode === mode;
          return (
            <Pressable
              key={mode}
              onPress={() => setViewMode(mode)}
              style={[
                styles.segBtn,
                active && { backgroundColor: palette.primarySoft },
              ]}
            >
              <Text
                style={{
                  fontWeight: '600',
                  color: active ? palette.primaryText : palette.textMuted,
                }}
              >
                {mode === 'week' ? 'Week' : 'Month'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <AppCard style={{ marginTop: SPACING[3], gap: SPACING[3] }}>
        <View style={styles.calHeader}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: palette.text }}>
            {viewMode === 'week'
              ? new Date(selectedDate + 'T00:00:00').toLocaleDateString(undefined, {
                  month: 'long',
                  year: 'numeric',
                })
              : monthLabel}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <AppButton variant="text" title="Today" onPress={handleJumpToday} />
            <Pressable
              onPress={() => {
                if (viewMode === 'week') handleSelectDate(addDays(selectedDate, -7));
                else setMonthCursor(shiftMonth(monthCursor.year, monthCursor.month, -1));
              }}
              style={styles.navIcon}
            >
              <ChevronLeft size={18} color={palette.textMuted} />
            </Pressable>
            <Pressable
              onPress={() => {
                if (viewMode === 'week') handleSelectDate(addDays(selectedDate, 7));
                else setMonthCursor(shiftMonth(monthCursor.year, monthCursor.month, 1));
              }}
              style={styles.navIcon}
            >
              <ChevronRight size={18} color={palette.textMuted} />
            </Pressable>
          </View>
        </View>

        {viewMode === 'week' ? (
          <View style={styles.weekRow}>
            {weekDays.map((dateStr) => {
              const [y, m, d] = dateStr.split('-').map(Number);
              const wd = WEEKDAY_SHORT[new Date(y, m - 1, d).getDay()];
              const isSelected = dateStr === selectedDate;
              const isToday = dateStr === todayStr;
              const hasOpen = openSet.has(dateStr);
              const hasDone = doneSet.has(dateStr);
              return (
                <Pressable
                  key={dateStr}
                  onPress={() => handleSelectDate(dateStr)}
                  style={[
                    styles.dayCell,
                    {
                      borderColor: isToday ? palette.primary : 'transparent',
                      backgroundColor: isSelected ? palette.primary : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '600',
                      color: isSelected ? palette.onPrimary : palette.textMuted,
                    }}
                  >
                    {wd}
                  </Text>
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: '700',
                      color: isSelected ? palette.onPrimary : palette.text,
                    }}
                  >
                    {d}
                  </Text>
                  {hasOpen || hasDone ? (
                    <View
                      style={[
                        styles.dot,
                        {
                          backgroundColor: isSelected
                            ? palette.onPrimary
                            : hasOpen
                              ? palette.primaryText
                              : palette.textMuted,
                        },
                      ]}
                    />
                  ) : (
                    <View style={styles.dotPlaceholder} />
                  )}
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={{ gap: 4 }}>
            <View style={styles.weekRow}>
              {Array.from({ length: 7 }, (_, i) => WEEKDAY_SHORT[(weekStartsOn + i) % 7]).map(
                (lbl) => (
                  <Text
                    key={lbl}
                    style={{
                      flex: 1,
                      textAlign: 'center',
                      fontSize: 11,
                      fontWeight: '600',
                      color: palette.textMuted,
                    }}
                  >
                    {lbl}
                  </Text>
                ),
              )}
            </View>
            {Array.from({ length: Math.ceil(monthCells.length / 7) }, (_, rowIdx) => (
              <View key={rowIdx} style={styles.weekRow}>
                {monthCells.slice(rowIdx * 7, rowIdx * 7 + 7).map((cell) => {
                  const isSelected = cell.dateStr === selectedDate;
                  const isToday = cell.dateStr === todayStr;
                  const hasOpen = openSet.has(cell.dateStr);
                  const hasDone = doneSet.has(cell.dateStr);
                  return (
                    <Pressable
                      key={cell.dateStr}
                      onPress={() => handleSelectDate(cell.dateStr)}
                      style={[
                        styles.dayCell,
                        {
                          opacity: cell.inMonth ? 1 : 0.4,
                          borderColor: isToday ? palette.primary : 'transparent',
                          backgroundColor: isSelected ? palette.primary : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: '600',
                          color: isSelected ? palette.onPrimary : palette.text,
                        }}
                      >
                        {cell.dayNumber}
                      </Text>
                      {hasOpen || hasDone ? (
                        <View
                          style={[
                            styles.dot,
                            {
                              backgroundColor: isSelected
                                ? palette.onPrimary
                                : hasOpen
                                  ? palette.primaryText
                                  : palette.textMuted,
                            },
                          ]}
                        />
                      ) : (
                        <View style={styles.dotPlaceholder} />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        )}
      </AppCard>

      {/* Weekly Load Chart */}
      <AppCard style={{ marginTop: SPACING[3], gap: SPACING[2] }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: palette.text }}>
            This week&apos;s load
          </Text>
          <Text style={{ fontSize: 12, color: palette.textMuted }}>Open vs done</Text>
        </View>
        <View style={styles.chartRow}>
          {weekDistribution.counts.map((day) => {
            const openH = Math.round((day.open / weekDistribution.max) * 44);
            const doneH = Math.round((day.done / weekDistribution.max) * 44);
            return (
              <Pressable
                key={day.dateStr}
                onPress={() => handleSelectDate(day.dateStr)}
                style={styles.chartCol}
              >
                <Text style={{ fontSize: 11, fontWeight: '700', color: palette.text }}>
                  {day.total > 0 ? day.total : ' '}
                </Text>
                <View style={[styles.barTrack, { backgroundColor: palette.bg }]}>
                  {day.open > 0 ? (
                    <View
                      style={{ width: '100%', height: openH, backgroundColor: palette.primaryBorder }}
                    />
                  ) : null}
                  {day.done > 0 ? (
                    <View style={{ width: '100%', height: doneH, backgroundColor: palette.primary }} />
                  ) : null}
                </View>
                <Text style={{ fontSize: 11, color: palette.textMuted }} numberOfLines={1}>
                  {day.shortDay}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      <SectionHeader
        title={`Items for ${formatDisplayDate(selectedDate)}`}
        meta={`${daySelection.tasks.length + daySelection.routines.length} item(s)`}
      />

      {daySelection.tasks.length === 0 && daySelection.routines.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={26} color={palette.primaryText} />}
          title="Nothing scheduled for this day"
          description="Tap Add or Inbox to schedule a task for this date."
        />
      ) : (
        <AppCard style={{ padding: 0, overflow: 'hidden' }}>
          {daySelection.tasks.map((task, idx) => {
            const metaParts: string[] = [];
            if (task.scheduled_time) metaParts.push(formatDisplayTime(task.scheduled_time));
            if (task.duration_minutes) metaParts.push(`${task.duration_minutes}m`);
            const badges: ItemBadge[] = [];
            if (task.priority === 'high') badges.push({ label: 'High', tone: 'warning' });
            if (task.list_id && listMap.has(task.list_id)) {
              const l = listMap.get(task.list_id)!;
              badges.push({ label: l.name, tone: 'neutral', color: l.color });
            }
            return (
              <ItemRow
                key={task.id}
                title={task.title}
                meta={metaParts.length > 0 ? metaParts.join(' · ') : undefined}
                badges={badges.length > 0 ? badges : undefined}
                completed={task.status === 'completed'}
                onToggle={() => toggleComplete(task)}
                onPress={() => setEditingTask(task)}
                onMenuPress={() => setMenuTask(task)}
                isLast={idx === daySelection.tasks.length - 1 && daySelection.routines.length === 0}
              />
            );
          })}
          {daySelection.routines.map(({ routine, completed }, idx) => (
            <ItemRow
              key={routine.id}
              title={routine.title}
              badges={[{ label: 'Routine', tone: 'primary' }]}
              completed={completed}
              onToggle={() => completeOccurrence(routine, selectedDate)}
              isLast={idx === daySelection.routines.length - 1}
            />
          ))}
        </AppCard>
      )}

      <AppModalSheet
        open={inboxPickerOpen}
        title={`Add from Inbox to ${formatDisplayDate(selectedDate)}`}
        onClose={() => setInboxPickerOpen(false)}
      >
        {unscheduledTasks.length === 0 ? (
          <Text style={{ color: palette.textMuted }}>No unscheduled tasks in Inbox.</Text>
        ) : (
          <View style={{ gap: SPACING[2] }}>
            {unscheduledTasks.map((task) => (
              <View
                key={task.id}
                style={[styles.inboxRow, { borderColor: palette.border, backgroundColor: palette.bg }]}
              >
                <Text style={{ flex: 1, fontSize: 15, color: palette.text }}>{task.title}</Text>
                <AppButton
                  variant="secondary"
                  title="Move"
                  onPress={() => moveTask(task, { scheduled_date: selectedDate })}
                />
              </View>
            ))}
          </View>
        )}
      </AppModalSheet>

      <TaskActionSheet
        task={menuTask}
        onClose={() => setMenuTask(null)}
        onEdit={(t) => setEditingTask(t)}
      />
      <TaskFormSheet
        open={addToDayOpen || Boolean(editingTask)}
        task={editingTask}
        defaultDate={editingTask ? '' : selectedDate}
        onClose={() => {
          setAddToDayOpen(false);
          setEditingTask(null);
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: { padding: SPACING[4], paddingBottom: 120 },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING[3],
    gap: 8,
  },
  pageTitle: { fontSize: 24, fontWeight: '700' },
  segmented: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADII.input,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row', gap: 4 },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: RADII.input,
    borderWidth: 1,
    gap: 2,
  },
  dot: { width: 5, height: 5, borderRadius: 999 },
  dotPlaceholder: { width: 5, height: 5 },
  chartRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingTop: 4 },
  chartCol: { flex: 1, alignItems: 'center', gap: 4 },
  barTrack: {
    width: 16,
    height: 44,
    borderRadius: 4,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  inboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.input,
    padding: SPACING[3],
    gap: SPACING[2],
  },
});
