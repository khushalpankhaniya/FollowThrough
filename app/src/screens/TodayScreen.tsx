import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock,
  List,
  PinOff,
  Plus,
  Settings,
  Sun,
} from 'lucide-react-native';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  AppBadge,
  AppButton,
  AppCard,
  EmptyState,
  ProgressBar,
  SectionHeader,
} from '../components/AppPrimitives';
import { ItemRow, type ItemBadge } from '../components/ItemRow';
import { SyncBanner } from '../components/SyncBanner';
import { formatDisplayTime, formatLocalDate, formatLocalTime } from '../domain/dates';
import { selectRecoveryItems } from '../domain/recovery';
import { getActiveSchedule } from '../domain/routines';
import { selectTodayItems } from '../domain/today';
import { computeWorkload } from '../domain/workload';
import { useListsQuery } from '../features/lists/queries';
import type { ListRow } from '../features/lists/repository';
import { RecoveryCard } from '../features/plan/components/RecoveryCard';
import {
  useDailyFocusQuery,
  useDailyPlansQuery,
  useDismissRecoveryMutation,
  useFocusActions,
  useProfileQuery,
} from '../features/plan/queries';
import { RoutineActionSheet } from '../features/routines/components/RoutineActionSheet';
import { RoutineFormSheet } from '../features/routines/components/RoutineFormSheet';
import {
  useRoutineActions,
  useRoutineLogsQuery,
  useRoutineSchedulesQuery,
  useRoutinesQuery,
} from '../features/routines/queries';
import type { RoutineRow } from '../features/routines/repository';
import { TaskActionSheet } from '../features/tasks/components/TaskActionSheet';
import { TaskFormSheet } from '../features/tasks/components/TaskFormSheet';
import { TodayScheduleCalendar } from '../features/today/components/TodayScheduleCalendar';
import { useTaskActions, useTasksQuery } from '../features/tasks/queries';
import type { TaskRow } from '../features/tasks/repository';
import { useUiStore } from '../store/uiStore';
import { useTheme } from '../theme/ThemeProvider';
import { RADII, SPACING } from '../theme/tokens';

function getGreeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatReadableToday(date: Date): string {
  const weekday = date.toLocaleDateString(undefined, { weekday: 'long' });
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${weekday}, ${dd}-${mm}-${yyyy}`;
}

function buildTaskMeta(task: TaskRow): string | undefined {
  const parts: string[] = [];
  if (task.scheduled_time) parts.push(formatDisplayTime(task.scheduled_time));
  if (task.duration_minutes) parts.push(`${task.duration_minutes}m`);
  if (task.reminder_at) {
    const remDt = new Date(task.reminder_at.replace(' ', 'T'));
    if (!Number.isNaN(remDt.getTime())) {
      parts.push(`🔔 ${formatDisplayTime(formatLocalTime(remDt))}`);
    }
  }
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

function buildTaskBadges(
  task: TaskRow,
  listMap: Map<string, ListRow>,
  extra?: ItemBadge[],
): ItemBadge[] | undefined {
  const badges: ItemBadge[] = [...(extra ?? [])];
  if (task.priority === 'high') badges.push({ label: 'High', tone: 'warning' });
  if (task.list_id && listMap.has(task.list_id)) {
    const l = listMap.get(task.list_id)!;
    badges.push({ label: l.name, tone: 'neutral', color: l.color });
  }
  return badges.length > 0 ? badges : undefined;
}

export function TodayScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { palette } = useTheme();
  const { width } = useWindowDimensions();
  const isTablet = width >= 760;
  const openAddSheet = useUiStore((s) => s.openAddSheet);

  const [now] = useState(() => new Date());
  const todayStr = formatLocalDate(now);
  const currentHHmm = formatLocalTime(now);

  const [completedOpen, setCompletedOpen] = useState(false);
  const [timedView, setTimedView] = useState<'calendar' | 'timeline'>('calendar');
  const [menuTask, setMenuTask] = useState<TaskRow | null>(null);
  const [editingTask, setEditingTask] = useState<TaskRow | null>(null);
  const [menuRoutine, setMenuRoutine] = useState<RoutineRow | null>(null);
  const [editingRoutine, setEditingRoutine] = useState<RoutineRow | null>(null);

  const profileQuery = useProfileQuery();
  const dailyPlansQuery = useDailyPlansQuery();
  const dailyFocusQuery = useDailyFocusQuery();
  const tasksQuery = useTasksQuery();
  const listsQuery = useListsQuery();
  const routinesQuery = useRoutinesQuery();
  const schedulesQuery = useRoutineSchedulesQuery();
  const logsQuery = useRoutineLogsQuery();

  const dismissRecovery = useDismissRecoveryMutation();
  const { unpinFromFocus } = useFocusActions();
  const { toggleComplete } = useTaskActions();
  const { completeOccurrence } = useRoutineActions();

  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const lists = useMemo(() => listsQuery.data ?? [], [listsQuery.data]);
  const routines = useMemo(() => routinesQuery.data ?? [], [routinesQuery.data]);
  const schedules = useMemo(() => schedulesQuery.data ?? [], [schedulesQuery.data]);
  const logs = useMemo(() => logsQuery.data ?? [], [logsQuery.data]);
  const focusRows = useMemo(() => dailyFocusQuery.data ?? [], [dailyFocusQuery.data]);
  const plans = useMemo(() => dailyPlansQuery.data ?? [], [dailyPlansQuery.data]);

  const listMap = useMemo(() => {
    const map = new Map<string, ListRow>();
    for (const l of lists) map.set(l.id, l);
    return map;
  }, [lists]);

  const todayPlan = plans.find((p) => p.plan_date === todayStr);
  const baseCapacity = profileQuery.data?.day_capacity_minutes ?? 180;
  const weekStartsOn = profileQuery.data?.week_starts_on ?? 1;

  const selection = useMemo(
    () =>
      selectTodayItems({
        todayStr,
        weekStartsOn,
        tasks,
        routines,
        schedules,
        logs,
        focusRows,
      }),
    [todayStr, weekStartsOn, tasks, routines, schedules, logs, focusRows],
  );

  const recoveryItems = useMemo(
    () =>
      selectRecoveryItems({
        todayStr,
        tasks,
        routines,
        schedules,
        logs,
        dailyPlans: plans,
      }),
    [todayStr, tasks, routines, schedules, logs, plans],
  );

  const workload = useMemo(
    () => computeWorkload(selection.workloadItems, baseCapacity, 'normal'),
    [selection.workloadItems, baseCapacity],
  );

  const upNextTask = useMemo(
    () =>
      selection.timedTasks.find((t) => t.scheduled_time && t.scheduled_time >= currentHHmm) ??
      null,
    [selection.timedTasks, currentHHmm],
  );

  const orderedDueRoutines = useMemo(() => {
    const focusRoutines = selection.focus
      .filter((f) => f.kind === 'routine')
      .map((f) => f.item);
    return [...focusRoutines, ...selection.timedRoutines, ...selection.anytimeRoutines];
  }, [selection]);

  const mainFocus = selection.focus[0] ?? null;
  const secondaryFocus = selection.focus.slice(1, 3);
  const hasRoutines =
    orderedDueRoutines.length > 0 ||
    selection.weeklyTargets.length > 0 ||
    selection.flexibleRoutines.length > 0;
  const hasAnyContent = selection.totalCount > 0 || hasRoutines;

  const tasksSection = (
    <View style={{ flex: isTablet && hasRoutines ? 1.4 : 1 }}>
      {mainFocus ? (
        <View>
          <SectionHeader title="Main focus" />
          <AppCard
            accent="primary"
            style={{
              padding: 0,
              overflow: 'hidden',
              backgroundColor: palette.focusBg,
              borderColor: palette.focusAccent,
              borderLeftWidth: 4,
              borderLeftColor: palette.focusAccent,
            }}
          >
            {mainFocus.kind === 'task' ? (
              <View style={styles.focusRow}>
                <View style={{ flex: 1 }}>
                  <ItemRow
                    title={mainFocus.task.title}
                    meta={buildTaskMeta(mainFocus.task)}
                    badges={buildTaskBadges(mainFocus.task, listMap, [
                      { label: 'Focus', tone: 'primary' },
                    ])}
                    completed={mainFocus.task.status === 'completed'}
                    onToggle={() => toggleComplete(mainFocus.task)}
                    onPress={() => setEditingTask(mainFocus.task)}
                    onMenuPress={() => setMenuTask(mainFocus.task)}
                    isLast
                  />
                </View>
                <Pressable
                  onPress={() => unpinFromFocus(todayStr, mainFocus.position)}
                  style={styles.unpinBtn}
                >
                  <PinOff size={16} color={palette.textMuted} />
                </Pressable>
              </View>
            ) : (
              <View style={styles.focusRow}>
                <View style={{ flex: 1 }}>
                  <ItemRow
                    title={mainFocus.item.routine.title}
                    badges={[{ label: 'Focus', tone: 'primary' }]}
                    completed={mainFocus.item.completedLog !== null}
                    onToggle={() => completeOccurrence(mainFocus.item.routine, todayStr)}
                    onMenuPress={() => setMenuRoutine(mainFocus.item.routine)}
                    isLast
                  />
                </View>
                <Pressable
                  onPress={() => unpinFromFocus(todayStr, mainFocus.position)}
                  style={styles.unpinBtn}
                >
                  <PinOff size={16} color={palette.textMuted} />
                </Pressable>
              </View>
            )}
          </AppCard>

          {secondaryFocus.length > 0 ? (
            <AppCard style={{ padding: 0, marginTop: SPACING[2], overflow: 'hidden' }}>
              {secondaryFocus.map((entry, idx) =>
                entry.kind === 'task' ? (
                  <ItemRow
                    key={entry.task.id}
                    title={entry.task.title}
                    meta={buildTaskMeta(entry.task)}
                    badges={buildTaskBadges(entry.task, listMap, [
                      { label: 'Priority', tone: 'neutral' },
                    ])}
                    completed={entry.task.status === 'completed'}
                    onToggle={() => toggleComplete(entry.task)}
                    onPress={() => setEditingTask(entry.task)}
                    onMenuPress={() => setMenuTask(entry.task)}
                    isLast={idx === secondaryFocus.length - 1}
                  />
                ) : (
                  <ItemRow
                    key={entry.item.routine.id}
                    title={entry.item.routine.title}
                    completed={entry.item.completedLog !== null}
                    onToggle={() => completeOccurrence(entry.item.routine, todayStr)}
                    onMenuPress={() => setMenuRoutine(entry.item.routine)}
                    isLast={idx === secondaryFocus.length - 1}
                  />
                ),
              )}
            </AppCard>
          ) : null}
        </View>
      ) : null}

      {upNextTask ? (
        <Pressable
          onPress={() => setEditingTask(upNextTask)}
          style={[
            styles.upNext,
            {
              backgroundColor: palette.primarySoft,
              borderColor: palette.primaryBorder,
            },
          ]}
        >
          <View style={styles.upNextLeft}>
            <Clock size={15} color={palette.primaryText} />
            <AppBadge label="Up next" tone="primary" />
            <Text style={[styles.upNextTitle, { color: palette.text }]} numberOfLines={1}>
              {upNextTask.title}
            </Text>
          </View>
          <Text style={{ fontSize: 13, fontWeight: '700', color: palette.primaryText }}>
            {upNextTask.scheduled_time ? formatDisplayTime(upNextTask.scheduled_time) : ''}
          </Text>
        </Pressable>
      ) : null}

      {selection.timedTasks.length > 0 || hasAnyContent ? (
        <View>
          <View style={styles.timedHeaderRow}>
            <View style={{ flex: 1 }}>
              <SectionHeader
                title="Timed tasks"
                meta={
                  selection.timedTasks.length > 0
                    ? `${selection.timedTasks.length} open`
                    : 'No timed tasks yet'
                }
              />
            </View>
            <View
              style={[
                styles.viewToggle,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Pressable
                onPress={() => setTimedView('calendar')}
                style={[
                  styles.viewToggleBtn,
                  timedView === 'calendar' && { backgroundColor: palette.primarySoft },
                ]}
              >
                <CalendarDays
                  size={13}
                  color={timedView === 'calendar' ? palette.primaryText : palette.textMuted}
                />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: timedView === 'calendar' ? palette.primaryText : palette.textMuted,
                  }}
                >
                  Calendar
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setTimedView('timeline')}
                style={[
                  styles.viewToggleBtn,
                  timedView === 'timeline' && { backgroundColor: palette.primarySoft },
                ]}
              >
                <List
                  size={13}
                  color={timedView === 'timeline' ? palette.primaryText : palette.textMuted}
                />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: timedView === 'timeline' ? palette.primaryText : palette.textMuted,
                  }}
                >
                  Timeline
                </Text>
              </Pressable>
            </View>
          </View>
          {timedView === 'calendar' ? (
            <TodayScheduleCalendar
              tasks={[
                ...selection.focus.flatMap((f) =>
                  f.kind === 'task' && f.task.scheduled_time ? [f.task] : [],
                ),
                ...selection.timedTasks,
                ...selection.completedTasks.filter((t) => Boolean(t.scheduled_time)),
              ]}
              routines={[
                ...selection.focus.flatMap((f) =>
                  f.kind === 'routine' && f.item.routine.scheduled_time ? [f.item] : [],
                ),
                ...selection.timedRoutines,
                ...selection.completedRoutines.filter((r) => Boolean(r.routine.scheduled_time)),
              ]}
              focusTaskIds={
                new Set(selection.focus.flatMap((f) => (f.kind === 'task' ? [f.task.id] : [])))
              }
              focusRoutineIds={
                new Set(
                  selection.focus.flatMap((f) =>
                    f.kind === 'routine' ? [f.item.routine.id] : [],
                  ),
                )
              }
              upNextTaskId={upNextTask?.id ?? null}
              currentHHmm={currentHHmm}
              listMap={listMap}
              onToggle={toggleComplete}
              onPress={setEditingTask}
              onMenuPress={setMenuTask}
              onToggleRoutine={(routine) => completeOccurrence(routine, todayStr)}
              onMenuRoutine={setMenuRoutine}
            />
          ) : selection.timedTasks.length === 0 ? (
            <AppCard>
              <Text style={{ fontSize: 13, color: palette.textMuted }}>
                No timed tasks scheduled for today.
              </Text>
            </AppCard>
          ) : (
            <AppCard style={{ padding: 0, overflow: 'hidden' }}>
              {selection.timedTasks.map((task, idx) => (
                <ItemRow
                  key={task.id}
                  title={task.title}
                  meta={buildTaskMeta(task)}
                  badges={buildTaskBadges(
                    task,
                    listMap,
                    task.id === upNextTask?.id ? [{ label: 'Up next', tone: 'primary' }] : undefined,
                  )}
                  onToggle={() => toggleComplete(task)}
                  onPress={() => setEditingTask(task)}
                  onMenuPress={() => setMenuTask(task)}
                  isLast={idx === selection.timedTasks.length - 1}
                />
              ))}
            </AppCard>
          )}
        </View>
      ) : null}

      {selection.anytimeTasks.length > 0 ? (
        <View>
          <SectionHeader title="Anytime tasks" meta={`${selection.anytimeTasks.length} open`} />
          <AppCard style={{ padding: 0, overflow: 'hidden' }}>
            {selection.anytimeTasks.map((task, idx) => (
              <ItemRow
                key={task.id}
                title={task.title}
                meta={buildTaskMeta(task)}
                badges={buildTaskBadges(task, listMap)}
                onToggle={() => toggleComplete(task)}
                onPress={() => setEditingTask(task)}
                onMenuPress={() => setMenuTask(task)}
                isLast={idx === selection.anytimeTasks.length - 1}
              />
            ))}
          </AppCard>
        </View>
      ) : null}
    </View>
  );

  const routinesSection = hasRoutines ? (
    <View style={{ flex: isTablet ? 1 : undefined }}>
      <SectionHeader title="Routines" />
      <AppCard style={{ padding: 0, overflow: 'hidden', borderColor: palette.border }}>
        {orderedDueRoutines.length > 0 ? (
          <View
            style={[
              styles.routineSubhead,
              { backgroundColor: palette.routineBg, borderBottomColor: palette.border },
            ]}
          >
            <Text style={[styles.routineSubheadText, { color: palette.routineAccent }]}>
              DUE TODAY
            </Text>
          </View>
        ) : null}
        {orderedDueRoutines.map((item, idx) => (
          <ItemRow
            key={item.routine.id}
            title={item.routine.title}
            meta={
              item.routine.scheduled_time
                ? formatDisplayTime(item.routine.scheduled_time)
                : undefined
            }
            completed={item.completedLog !== null}
            onToggle={() => completeOccurrence(item.routine, todayStr)}
            onMenuPress={() => setMenuRoutine(item.routine)}
            isLast={
              idx === orderedDueRoutines.length - 1 &&
              selection.weeklyTargets.length === 0 &&
              selection.flexibleRoutines.length === 0
            }
          />
        ))}
        {selection.weeklyTargets.map(({ routine, schedule, progress }, idx) => (
          <View
            key={routine.id}
            style={[
              styles.targetRow,
              {
                borderBottomColor: palette.border,
                borderBottomWidth:
                  idx === selection.weeklyTargets.length - 1 &&
                  selection.flexibleRoutines.length === 0
                    ? 0
                    : 1,
              },
            ]}
          >
            <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text
                  style={{ flex: 1, fontSize: 15, fontWeight: '600', color: palette.text }}
                  numberOfLines={2}
                >
                  {routine.title}
                </Text>
                <Text style={{ fontSize: 13, color: palette.textMuted }}>
                  {progress.completed}/{schedule.times_per_week ?? 1}
                </Text>
              </View>
              <ProgressBar value={progress.completed} max={schedule.times_per_week ?? 1} />
            </View>
            <AppButton
              variant="secondary"
              title="Log"
              icon={<Plus size={15} color={palette.text} />}
              onPress={() => completeOccurrence(routine, todayStr)}
            />
          </View>
        ))}
        {selection.flexibleRoutines.map((routine, idx) => (
          <ItemRow
            key={routine.id}
            title={routine.title}
            badges={[{ label: 'Flexible', tone: 'neutral' }]}
            onToggle={() => completeOccurrence(routine, todayStr)}
            onMenuPress={() => setMenuRoutine(routine)}
            isLast={idx === selection.flexibleRoutines.length - 1}
          />
        ))}
      </AppCard>
    </View>
  ) : null;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.scrollContent}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Text style={[styles.pageTitle, { color: palette.text }]}>{getGreeting(now)}</Text>
            {selection.totalCount > 0 ? (
              <AppBadge
                label={`${selection.doneCount}/${selection.totalCount} done`}
                tone="primary"
              />
            ) : null}
          </View>
          <Text style={{ fontSize: 14, color: palette.textMuted, marginTop: 2 }}>
            {formatReadableToday(now)}
          </Text>
        </View>
        <Pressable
          onPress={onOpenSettings}
          accessibilityRole="button"
          accessibilityLabel="Settings"
          style={styles.settingsBtn}
        >
          <Settings size={22} color={palette.textMuted} />
        </Pressable>
      </View>

      <SyncBanner />

      {selection.totalCount > 0 ? (
        <AppCard accent="primary" style={{ marginBottom: SPACING[4], gap: SPACING[2] }}>
          <View style={styles.progressHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: palette.text }}>
                {selection.doneCount} of {selection.totalCount} completed
              </Text>
              {selection.doneCount === selection.totalCount ? (
                <AppBadge label="All done" tone="primary" />
              ) : null}
            </View>
            {workload.plannedMinutes > 0 ? (
              <Text style={{ fontSize: 12, color: palette.textMuted }}>
                {workload.plannedMinutes} min planned
              </Text>
            ) : null}
          </View>
          <ProgressBar value={selection.doneCount} max={Math.max(1, selection.totalCount)} />
        </AppCard>
      ) : null}

      {!todayPlan?.recovery_dismissed ? (
        <RecoveryCard
          items={recoveryItems}
          todayStr={todayStr}
          onDismiss={() => void dismissRecovery.mutateAsync(todayStr)}
        />
      ) : null}

      {!hasAnyContent ? (
        <EmptyState
          icon={<Sun size={28} color={palette.primaryText} />}
          title="Nothing planned for today"
          description="Enjoy the space or add something you'd like to do."
          action={
            <AppButton
              variant="secondary"
              title="Add Task"
              icon={<Plus size={16} color={palette.text} />}
              onPress={openAddSheet}
            />
          }
        />
      ) : (
        <View style={isTablet && hasRoutines ? styles.tabletGrid : undefined}>
          {tasksSection}
          {routinesSection}
        </View>
      )}

      {selection.completedTasks.length > 0 || selection.completedRoutines.length > 0 ? (
        <View style={{ marginTop: SPACING[4] }}>
          <Pressable
            onPress={() => setCompletedOpen((p) => !p)}
            style={styles.completedToggle}
          >
            {completedOpen ? (
              <ChevronDown size={18} color={palette.primaryText} />
            ) : (
              <ChevronRight size={18} color={palette.primaryText} />
            )}
            <Text style={{ fontSize: 15, fontWeight: '600', color: palette.primaryText }}>
              Completed ({selection.completedTasks.length + selection.completedRoutines.length})
            </Text>
          </Pressable>

          {completedOpen ? (
            <AppCard style={{ padding: 0, marginTop: SPACING[2], overflow: 'hidden' }}>
              {selection.completedTasks.map((task, idx) => (
                <ItemRow
                  key={task.id}
                  title={task.title}
                  meta={buildTaskMeta(task)}
                  badges={buildTaskBadges(task, listMap)}
                  completed
                  onToggle={() => toggleComplete(task)}
                  onPress={() => setEditingTask(task)}
                  onMenuPress={() => setMenuTask(task)}
                  isLast={
                    idx === selection.completedTasks.length - 1 &&
                    selection.completedRoutines.length === 0
                  }
                />
              ))}
              {selection.completedRoutines.map((item, idx) => (
                <ItemRow
                  key={item.routine.id}
                  title={item.routine.title}
                  completed
                  onMenuPress={() => setMenuRoutine(item.routine)}
                  isLast={idx === selection.completedRoutines.length - 1}
                />
              ))}
            </AppCard>
          ) : null}
        </View>
      ) : null}

      <TaskActionSheet
        task={menuTask}
        onClose={() => setMenuTask(null)}
        onEdit={(t) => setEditingTask(t)}
      />
      <TaskFormSheet
        open={Boolean(editingTask)}
        task={editingTask}
        onClose={() => setEditingTask(null)}
      />
      <RoutineActionSheet
        routine={menuRoutine}
        onClose={() => setMenuRoutine(null)}
        onEdit={(r) => setEditingRoutine(r)}
      />
      <RoutineFormSheet
        open={Boolean(editingRoutine)}
        routine={editingRoutine}
        activeSchedule={
          editingRoutine
            ? getActiveSchedule(
                schedules.filter((s) => s.routine_id === editingRoutine.id),
                todayStr,
              )
            : null
        }
        onClose={() => setEditingRoutine(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: SPACING[4],
    paddingBottom: 120,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING[3],
  },
  pageTitle: { fontSize: 24, fontWeight: '700' },
  settingsBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  tabletGrid: {
    flexDirection: 'row',
    gap: SPACING[4],
    alignItems: 'flex-start',
  },
  focusRow: { flexDirection: 'row', alignItems: 'center' },
  unpinBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  upNext: {
    marginTop: SPACING[3],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING[3],
    paddingVertical: SPACING[2],
    borderRadius: RADII.card,
    borderWidth: 1,
    gap: SPACING[2],
  },
  upNextLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  upNextTitle: { fontSize: 14, fontWeight: '600', flex: 1 },
  targetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING[3],
    gap: SPACING[3],
  },
  completedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  timedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING[2],
  },
  viewToggle: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADII.input,
    padding: 2,
    gap: 2,
    marginTop: SPACING[2],
  },
  viewToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    height: 28,
    borderRadius: 6,
  },
  routineSubhead: {
    paddingHorizontal: SPACING[4],
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  routineSubheadText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
});
