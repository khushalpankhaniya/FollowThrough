import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock,
  List,
  MoreHorizontal,
  PinOff,
  Plus,
  Settings,
  Sun,
} from 'lucide-react';
import {
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  ItemRow,
  PageHeader,
  ProgressBar,
  SectionHeader,
  Skeleton,
  TargetProgress,
} from '../../components';
import { formatDisplayTime, formatLocalDate, formatLocalTime } from '../../domain/dates';
import { selectRecoveryItems } from '../../domain/recovery';
import { getActiveSchedule } from '../../domain/routines';
import { selectTodayItems } from '../../domain/today';
import { computeWorkload } from '../../domain/workload';
import { useTodayDate } from '../../lib/useTodayDate';
import { useUiStore } from '../../store/uiStore';
import { useListsQuery } from '../lists/queries';
import type { ListRow } from '../lists/repository';
import { getCategoryBadgeStyle } from '../lists/colors';
import { RecoveryCard } from '../plan/components/RecoveryCard';
import {
  useDailyFocusQuery,
  useDailyPlansQuery,
  useDismissRecoveryMutation,
  useFocusActions,
  useProfileQuery,
} from '../plan/queries';
import { RoutineActionSheet } from '../routines/components/RoutineActionSheet';
import { RoutineFormSheet } from '../routines/components/RoutineFormSheet';
import {
  useRoutineActions,
  useRoutineLogsQuery,
  useRoutineSchedulesQuery,
  useRoutinesQuery,
} from '../routines/queries';
import type { RoutineRow } from '../routines/repository';
import { TaskActionSheet } from '../tasks/components/TaskActionSheet';
import { TaskFormSheet } from '../tasks/components/TaskFormSheet';
import { useTaskActions, useTasksQuery } from '../tasks/queries';
import type { TaskRow } from '../tasks/repository';
import { TodayScheduleCalendar } from './components/TodayScheduleCalendar';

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
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

function buildTaskBadges(
  task: TaskRow,
  listMap: Map<string, ListRow>,
  extra?: Array<{
    label: string;
    tone?: 'primary' | 'warning' | 'neutral' | 'routine' | 'plan';
    color?: string | null;
  }>,
) {
  const badges: Array<{
    label: string;
    tone?: 'primary' | 'warning' | 'neutral' | 'routine' | 'plan';
    color?: string | null;
  }> = [...(extra ?? [])];
  if (task.priority === 'high') {
    badges.push({ label: 'High', tone: 'warning' });
  }
  if (task.list_id && listMap.has(task.list_id)) {
    const list = listMap.get(task.list_id)!;
    badges.push({ label: list.name, tone: 'neutral', color: list.color });
  }
  return badges.length > 0 ? badges : undefined;
}

function buildRoutineMeta(routine: RoutineRow, listMap: Map<string, ListRow>): string | undefined {
  const parts: string[] = [];
  if (routine.scheduled_time) parts.push(formatDisplayTime(routine.scheduled_time));
  if (routine.duration_minutes) parts.push(`${routine.duration_minutes}m`);
  if (routine.list_id && listMap.has(routine.list_id)) parts.push(listMap.get(routine.list_id)!.name);
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

export function TodayPage() {
  const now = useTodayDate();
  const todayStr = formatLocalDate(now);
  const greeting = getGreeting(now);
  const readableDate = formatReadableToday(now);
  const openAddSheet = useUiStore((s) => s.openAddSheet);

  const [completedOpen, setCompletedOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('ft_today_completed_open') === '1';
  });
  const [timedView, setTimedView] = useState<'calendar' | 'timeline'>(() => {
    if (typeof window === 'undefined') return 'calendar';
    return window.localStorage.getItem('ft_today_timed_view') === 'timeline' ? 'timeline' : 'calendar';
  });
  const handleTimedViewChange = (mode: 'calendar' | 'timeline') => {
    setTimedView(mode);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('ft_today_timed_view', mode);
    }
  };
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

  const currentHHmm = formatLocalTime(now);
  const upNextTask = useMemo(() => {
    if (selection.timedTasks.length === 0) return null;
    return selection.timedTasks.find((t) => t.scheduled_time && t.scheduled_time >= currentHHmm) ?? null;
  }, [selection.timedTasks, currentHHmm]);

  const orderedDueRoutines = useMemo(() => {
    const focusRoutines = selection.focus
      .filter((f) => f.kind === 'routine')
      .map((f) => f.item);
    return [...focusRoutines, ...selection.timedRoutines, ...selection.anytimeRoutines];
  }, [selection]);

  const mainFocus = selection.focus[0] ?? null;
  const secondaryFocus = selection.focus.slice(1, 3);

  const isPending =
    tasksQuery.isPending ||
    routinesQuery.isPending ||
    schedulesQuery.isPending ||
    logsQuery.isPending ||
    dailyPlansQuery.isPending ||
    dailyFocusQuery.isPending;

  if (isPending) {
    return (
      <section aria-labelledby="today-heading">
        <header className="ft-page-header">
          <h1 id="today-heading" className="ft-page-title">
            Today
          </h1>
        </header>
        <div className="ft-stack">
          <Skeleton height="64px" />
          <Skeleton height="56px" />
          <Skeleton height="56px" />
        </div>
      </section>
    );
  }

  if (tasksQuery.isError) {
    return (
      <ErrorState
        description={tasksQuery.error.message}
        onRetry={() => void tasksQuery.refetch()}
      />
    );
  }

  const hasRoutines =
    orderedDueRoutines.length > 0 ||
    selection.weeklyTargets.length > 0 ||
    selection.flexibleRoutines.length > 0;

  const hasAnyContent = selection.totalCount > 0 || hasRoutines;

  return (
    <section aria-labelledby="today-heading">
      <PageHeader
        id="today-heading"
        title={greeting}
        subtitle={readableDate}
        status={
          selection.totalCount > 0 ? (
            <span className="ft-badge ft-badge--primary">
              {selection.doneCount}/{selection.totalCount} done
            </span>
          ) : undefined
        }
        action={
          <Link to="/settings" className="ft-icon-btn" aria-label="Settings" title="Settings">
            <Settings size={20} strokeWidth={2} aria-hidden="true" />
          </Link>
        }
      />

      {/* Horizontal Daily Progress Strip (hidden when 0 tasks) */}
      {selection.totalCount > 0 ? (
        <div className="ft-progress-strip">
          <div className="ft-progress-strip__row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--ft-space-2)' }}>
              <span style={{ fontWeight: 600 }}>
                {selection.doneCount} of {selection.totalCount} completed
              </span>
              {selection.doneCount === selection.totalCount ? (
                <span className="ft-badge ft-badge--primary">All done</span>
              ) : null}
            </div>
            {workload.plannedMinutes > 0 || workload.unestimatedCount > 0 ? (
              <span className="ft-section-meta">
                {workload.plannedMinutes > 0 ? `${workload.plannedMinutes} min planned` : ''}
                {workload.plannedMinutes > 0 && workload.unestimatedCount > 0 ? ' · ' : ''}
                {workload.unestimatedCount > 0
                  ? `${workload.unestimatedCount} without duration`
                  : ''}
              </span>
            ) : null}
          </div>
          <ProgressBar
            value={selection.doneCount}
            max={Math.max(1, selection.totalCount)}
            label="Today's progress"
          />
        </div>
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
          icon={<Sun size={24} strokeWidth={2} />}
          title="Nothing planned for today"
          description="Enjoy the space or add something you'd like to do."
          action={
            <Button variant="secondary" onClick={openAddSheet}>
              <Plus size={16} strokeWidth={2} aria-hidden="true" />
              Add Task
            </Button>
          }
        />
      ) : (
        <div className="ft-stack" style={{ gap: 'var(--ft-space-6)' }}>
          <div className={`ft-today-grid ${!hasRoutines ? 'ft-today-grid--single' : ''}`}>
            <div className="ft-today-grid__main">
              {/* Optional Main Focus + up to 2 secondary priorities */}
              {mainFocus ? (
            <div>
              <SectionHeader title="Main focus" />
              <div className="ft-stack">
                {mainFocus.kind === 'task' ? (
                  <div className="ft-focus-card">
                    <Checkbox
                      checked={mainFocus.task.status === 'completed'}
                      onChange={() => toggleComplete(mainFocus.task)}
                      label={
                        mainFocus.task.status === 'completed'
                          ? `Mark "${mainFocus.task.title}" as open`
                          : `Mark "${mainFocus.task.title}" as done`
                      }
                    />
                    <button
                      type="button"
                      className="ft-item-row__press"
                      onClick={() => setEditingTask(mainFocus.task)}
                    >
                      <span
                        className={`ft-focus-card__title ${
                          mainFocus.task.status === 'completed'
                            ? 'ft-item-row__title--completed'
                            : ''
                        }`}
                      >
                        {mainFocus.task.title}
                      </span>
                      <span className="ft-item-row__meta-row">
                        <span className="ft-badge ft-badge--primary">Focus</span>
                        {mainFocus.task.priority === 'high' ? (
                          <span className="ft-badge ft-badge--warning">High</span>
                        ) : null}
                        {mainFocus.task.list_id && listMap.has(mainFocus.task.list_id) ? (
                          <span
                            className="ft-badge ft-badge--neutral"
                            style={getCategoryBadgeStyle(listMap.get(mainFocus.task.list_id)!.color)}
                          >
                            {listMap.get(mainFocus.task.list_id)!.color ? (
                              <span
                                className="ft-badge__dot"
                                style={{ backgroundColor: listMap.get(mainFocus.task.list_id)!.color! }}
                                aria-hidden="true"
                              />
                            ) : null}
                            {listMap.get(mainFocus.task.list_id)!.name}
                          </span>
                        ) : null}
                        {buildTaskMeta(mainFocus.task) ? (
                          <span className="ft-item-row__meta">
                            {buildTaskMeta(mainFocus.task)}
                          </span>
                        ) : null}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="ft-icon-btn"
                      aria-label={`More actions for ${mainFocus.task.title}`}
                      title="More actions"
                      onClick={() => setMenuTask(mainFocus.task)}
                    >
                      <MoreHorizontal size={18} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="ft-icon-btn"
                      aria-label={`Unpin ${mainFocus.task.title} from Focus`}
                      title="Unpin from Focus"
                      onClick={() => unpinFromFocus(todayStr, mainFocus.position)}
                    >
                      <PinOff size={18} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="ft-focus-card">
                    <Checkbox
                      checked={mainFocus.item.completedLog !== null}
                      onChange={() => completeOccurrence(mainFocus.item.routine, todayStr)}
                      label={
                        mainFocus.item.completedLog !== null
                          ? `Mark "${mainFocus.item.routine.title}" as open`
                          : `Mark "${mainFocus.item.routine.title}" as done`
                      }
                    />
                    <div className="ft-item-row__body">
                      <p className="ft-focus-card__title">{mainFocus.item.routine.title}</p>
                      <span className="ft-item-row__meta-row">
                        <span className="ft-badge ft-badge--primary">Focus</span>
                        {buildRoutineMeta(mainFocus.item.routine, listMap) ? (
                          <span className="ft-item-row__meta">
                            {buildRoutineMeta(mainFocus.item.routine, listMap)}
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="ft-icon-btn"
                      aria-label={`Unpin ${mainFocus.item.routine.title} from Focus`}
                      title="Unpin from Focus"
                      onClick={() => unpinFromFocus(todayStr, mainFocus.position)}
                    >
                      <PinOff size={18} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                )}

                {secondaryFocus.length > 0 ? (
                  <div className="ft-list-group">
                    {secondaryFocus.map((entry) =>
                      entry.kind === 'task' ? (
                        <div key={`sec-task-${entry.task.id}`} className="ft-focus-sec-row">
                          <ItemRow
                            title={entry.task.title}
                            meta={buildTaskMeta(entry.task)}
                            badges={buildTaskBadges(entry.task, listMap, [
                              { label: 'Priority', tone: 'neutral' },
                            ])}
                            completed={entry.task.status === 'completed'}
                            onToggle={() => toggleComplete(entry.task)}
                            onPress={() => setEditingTask(entry.task)}
                            onMenuClick={() => setMenuTask(entry.task)}
                          />
                          <button
                            type="button"
                            className="ft-icon-btn"
                            aria-label={`Unpin ${entry.task.title} from Focus`}
                            title="Unpin"
                            onClick={() => unpinFromFocus(todayStr, entry.position)}
                          >
                            <PinOff size={18} strokeWidth={2} aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <div key={`sec-routine-${entry.item.routine.id}`} className="ft-focus-sec-row">
                          <ItemRow
                            title={entry.item.routine.title}
                            meta={buildRoutineMeta(entry.item.routine, listMap)}
                            completed={entry.item.completedLog !== null}
                            onToggle={() => completeOccurrence(entry.item.routine, todayStr)}
                            onMenuClick={() => setMenuRoutine(entry.item.routine)}
                          />
                          <button
                            type="button"
                            className="ft-icon-btn"
                            aria-label={`Unpin ${entry.item.routine.title} from Focus`}
                            title="Unpin"
                            onClick={() => unpinFromFocus(todayStr, entry.position)}
                          >
                            <PinOff size={18} strokeWidth={2} aria-hidden="true" />
                          </button>
                        </div>
                      ),
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Compact Up Next Strip (only when an upcoming timed task exists) */}
          {upNextTask ? (
            <button
              type="button"
              className="ft-upnext"
              onClick={() => setEditingTask(upNextTask)}
            >
              <span className="ft-upnext__left">
                <Clock size={16} strokeWidth={2} className="ft-upnext__icon" aria-hidden="true" />
                <span className="ft-badge ft-badge--primary">Up next</span>
                <span className="ft-upnext__title">{upNextTask.title}</span>
              </span>
              <span className="ft-upnext__time">
                {upNextTask.scheduled_time ? formatDisplayTime(upNextTask.scheduled_time) : ''}
                {upNextTask.duration_minutes ? ` · ${upNextTask.duration_minutes}m` : ''}
              </span>
            </button>
          ) : null}

          {/* Today's Timed Tasks (Day Calendar / Timeline) */}
          {selection.timedTasks.length > 0 || hasAnyContent ? (
            <div>
              <SectionHeader
                title="Timed tasks"
                meta={
                  selection.timedTasks.length > 0
                    ? `${selection.timedTasks.length} open`
                    : 'No timed tasks yet'
                }
                action={
                  <div className="ft-view-toggle" role="group" aria-label="Timed tasks view">
                    <button
                      type="button"
                      className={`ft-view-toggle__btn ${
                        timedView === 'calendar' ? 'ft-view-toggle__btn--active' : ''
                      }`}
                      aria-pressed={timedView === 'calendar'}
                      onClick={() => handleTimedViewChange('calendar')}
                    >
                      <CalendarDays size={13} strokeWidth={2} aria-hidden="true" />
                      Calendar
                    </button>
                    <button
                      type="button"
                      className={`ft-view-toggle__btn ${
                        timedView === 'timeline' ? 'ft-view-toggle__btn--active' : ''
                      }`}
                      aria-pressed={timedView === 'timeline'}
                      onClick={() => handleTimedViewChange('timeline')}
                    >
                      <List size={13} strokeWidth={2} aria-hidden="true" />
                      Timeline
                    </button>
                  </div>
                }
              />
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
                    ...selection.completedRoutines.filter((r) =>
                      Boolean(r.routine.scheduled_time),
                    ),
                  ]}
                  focusTaskIds={
                    new Set(
                      selection.focus.flatMap((f) => (f.kind === 'task' ? [f.task.id] : [])),
                    )
                  }
                  focusRoutineIds={
                    new Set(
                      selection.focus.flatMap((f) =>
                        f.kind === 'routine' ? [f.item.routine.id] : [],
                      ),
                    )
                  }
                  upNextTaskId={upNextTask?.id ?? null}
                  currentHHmm={formatLocalTime(now)}
                  listMap={listMap}
                  onToggle={toggleComplete}
                  onPress={setEditingTask}
                  onMenuClick={setMenuTask}
                  onToggleRoutine={(routine) => completeOccurrence(routine, todayStr)}
                  onMenuRoutine={setMenuRoutine}
                />
              ) : selection.timedTasks.length === 0 ? (
                <div className="ft-card">
                  <p className="ft-section-meta" style={{ margin: 0 }}>
                    No timed tasks scheduled for today.
                  </p>
                </div>
              ) : (
                <div className="ft-list-group">
                {selection.timedTasks.map((task) => {
                  const isUpNext = upNextTask?.id === task.id;
                  const badges = buildTaskBadges(task, listMap);
                  return (
                    <div key={task.id} className="ft-timeline-row">
                      <span
                        className={`ft-timeline-row__time ${
                          isUpNext ? 'ft-timeline-row__time--next' : ''
                        }`}
                      >
                        {task.scheduled_time ? formatDisplayTime(task.scheduled_time) : '—'}
                      </span>
                      <Checkbox
                        checked={false}
                        onChange={() => toggleComplete(task)}
                        label={`Mark "${task.title}" as done`}
                      />
                      <button
                        type="button"
                        className="ft-item-row__press"
                        onClick={() => setEditingTask(task)}
                      >
                        <span className="ft-item-row__title">{task.title}</span>
                        {badges || task.duration_minutes ? (
                          <span className="ft-item-row__meta-row">
                            {badges?.map((b, i) => (
                              <span
                                key={`${b.label}-${i}`}
                                className={`ft-badge ft-badge--${b.tone ?? 'neutral'}`}
                                style={getCategoryBadgeStyle(b.color)}
                              >
                                {b.color ? (
                                  <span
                                    className="ft-badge__dot"
                                    style={{ backgroundColor: b.color }}
                                    aria-hidden="true"
                                  />
                                ) : null}
                                {b.label}
                              </span>
                            ))}
                            {task.duration_minutes ? (
                              <span className="ft-item-row__meta">{task.duration_minutes}m</span>
                            ) : null}
                          </span>
                        ) : null}
                      </button>
                      <button
                        type="button"
                        className="ft-icon-btn ft-item-row__action"
                        aria-label={`More actions for ${task.title}`}
                        title="More actions"
                        onClick={() => setMenuTask(task)}
                      >
                        <MoreHorizontal size={20} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
                </div>
              )}
            </div>
          ) : null}

          {/* Anytime Tasks */}
          {selection.anytimeTasks.length > 0 ? (
            <div>
              <SectionHeader
                title="Anytime tasks"
                meta={`${selection.anytimeTasks.length} open`}
              />
              <div className="ft-list-group">
                {selection.anytimeTasks.map((task) => (
                  <ItemRow
                    key={task.id}
                    title={task.title}
                    meta={buildTaskMeta(task)}
                    badges={buildTaskBadges(task, listMap)}
                    completed={false}
                    onToggle={() => toggleComplete(task)}
                    onPress={() => setEditingTask(task)}
                    onMenuClick={() => setMenuTask(task)}
                  />
                ))}
              </div>
            </div>
          ) : null}
          </div>

          {/* Today's Routines (Right grid column on desktop) */}
          {hasRoutines ? (
            <div className="ft-today-grid__side">
              <div>
                <SectionHeader title="Routines" />
                <div className="ft-list-group">
                  {orderedDueRoutines.length > 0 ? (
                    <>
                      <div className="ft-routine-subhead">Due today</div>
                      {orderedDueRoutines.map((item) => (
                        <ItemRow
                          key={item.routine.id}
                          title={item.routine.title}
                          meta={buildRoutineMeta(item.routine, listMap)}
                          completed={item.completedLog !== null}
                          onToggle={() => completeOccurrence(item.routine, todayStr)}
                          onMenuClick={() => setMenuRoutine(item.routine)}
                        />
                      ))}
                    </>
                  ) : null}

                  {selection.weeklyTargets.length > 0 ? (
                    <>
                      <div className="ft-routine-subhead">Weekly targets</div>
                      {selection.weeklyTargets.map(({ routine, schedule, progress }) => (
                        <div key={routine.id} className="ft-routine-target-row">
                          <div style={{ flex: 1 }}>
                            <TargetProgress
                              label={routine.title}
                              completed={progress.completed}
                              target={schedule.times_per_week ?? 1}
                            />
                          </div>
                          <Button
                            variant="secondary"
                            onClick={() => completeOccurrence(routine, todayStr)}
                            aria-label={`Log session for ${routine.title}`}
                          >
                            <Plus size={16} strokeWidth={2} aria-hidden="true" />
                            Log
                          </Button>
                        </div>
                      ))}
                    </>
                  ) : null}

                  {selection.flexibleRoutines.length > 0 ? (
                    <>
                      <div className="ft-routine-subhead">Flexible routines</div>
                      {selection.flexibleRoutines.map((routine) => (
                        <ItemRow
                          key={routine.id}
                          title={routine.title}
                          meta={buildRoutineMeta(routine, listMap)}
                          badges={[{ label: 'Flexible', tone: 'routine' }]}
                          completed={false}
                          onToggle={() => completeOccurrence(routine, todayStr)}
                          onMenuClick={() => setMenuRoutine(routine)}
                        />
                      ))}
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
          </div>

          {/* Completed (Collapsed by default) */}
          {selection.completedTasks.length > 0 || selection.completedRoutines.length > 0 ? (
            <div>
              <Button
                variant="text"
                aria-expanded={completedOpen}
                onClick={() =>
                  setCompletedOpen((prev) => {
                    const next = !prev;
                    try {
                      window.localStorage.setItem('ft_today_completed_open', next ? '1' : '0');
                    } catch {
                      // Ignore storage errors
                    }
                    return next;
                  })
                }
                style={{ justifyContent: 'flex-start', paddingLeft: 0 }}
              >
                {completedOpen ? (
                  <ChevronDown size={18} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
                )}
                Completed ({selection.completedTasks.length + selection.completedRoutines.length})
              </Button>

              {completedOpen ? (
                <div className="ft-list-group" style={{ marginTop: 'var(--ft-space-2)' }}>
                  {selection.completedTasks.map((task) => (
                    <ItemRow
                      key={task.id}
                      title={task.title}
                      meta={buildTaskMeta(task)}
                      badges={buildTaskBadges(task, listMap)}
                      completed
                      onToggle={() => toggleComplete(task)}
                      onPress={() => setEditingTask(task)}
                      onMenuClick={() => setMenuTask(task)}
                    />
                  ))}
                  {selection.completedRoutines.map((item) => (
                    <ItemRow
                      key={item.routine.id}
                      title={item.routine.title}
                      meta={buildRoutineMeta(item.routine, listMap)}
                      completed
                      onMenuClick={() => setMenuRoutine(item.routine)}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      )}

      <TaskActionSheet
        task={menuTask}
        onClose={() => setMenuTask(null)}
        onEdit={(task) => setEditingTask(task)}
      />

      <TaskFormSheet
        open={Boolean(editingTask)}
        task={editingTask}
        onClose={() => setEditingTask(null)}
      />

      <RoutineActionSheet
        routine={menuRoutine}
        onClose={() => setMenuRoutine(null)}
        onEdit={(routine) => setEditingRoutine(routine)}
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
    </section>
  );
}
