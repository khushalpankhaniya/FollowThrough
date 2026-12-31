import { useMemo, useState } from 'react';
import { CalendarDays, Inbox, MoreHorizontal, Plus } from 'lucide-react';
import {
  BottomSheet,
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  ItemRow,
  PageHeader,
  SectionHeader,
  Skeleton,
} from '../../components';
import { formatDisplayDate, formatDisplayTime, formatLocalDate } from '../../domain/dates';
import { addDays, getWeekDays, selectDayItems } from '../../domain/plan';
import { useTodayDate } from '../../lib/useTodayDate';
import { useListsQuery } from '../lists/queries';
import type { ListRow } from '../lists/repository';
import { getCategoryBadgeStyle } from '../lists/colors';
import {
  useRoutineActions,
  useRoutineLogsQuery,
  useRoutineSchedulesQuery,
  useRoutinesQuery,
} from '../routines/queries';
import { TaskActionSheet } from '../tasks/components/TaskActionSheet';
import { TaskFormSheet } from '../tasks/components/TaskFormSheet';
import { useTaskActions, useTasksQuery } from '../tasks/queries';
import type { TaskRow } from '../tasks/repository';
import { MonthCalendar } from './components/MonthCalendar';
import { WeekStrip } from './components/WeekStrip';
import { useProfileQuery } from './queries';

type PlanViewMode = 'week' | 'month';

export function PlanPage() {
  const now = useTodayDate();
  const todayStr = formatLocalDate(now);

  const [viewMode, setViewMode] = useState<PlanViewMode>(() => {
    if (typeof window === 'undefined') return 'week';
    return window.localStorage.getItem('ft_plan_view') === 'month' ? 'month' : 'week';
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>(() => ({
    year: now.getFullYear(),
    month: now.getMonth(),
  }));

  const [isAddToDayOpen, setIsAddToDayOpen] = useState(false);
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

  const { datesWithTasks, datesWithCompleted } = useMemo(() => {
    const openSet = new Set<string>();
    const doneSet = new Set<string>();
    for (const t of tasks) {
      if (!t.deleted_at && !t.archived_at && t.status !== 'skipped' && t.scheduled_date) {
        if (t.status === 'completed') {
          doneSet.add(t.scheduled_date);
        } else {
          openSet.add(t.scheduled_date);
        }
      }
    }
    return { datesWithTasks: openSet, datesWithCompleted: doneSet };
  }, [tasks]);

  const daySelection = useMemo(
    () =>
      selectDayItems({
        dateStr: selectedDate,
        tasks,
        routines,
        schedules,
        logs,
      }),
    [selectedDate, tasks, routines, schedules, logs],
  );

  const unscheduledTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          !t.deleted_at &&
          !t.archived_at &&
          t.status === 'open' &&
          t.scheduled_date === null,
      ),
    [tasks],
  );

  const weekDays = useMemo(
    () => getWeekDays(selectedDate, weekStartsOn),
    [selectedDate, weekStartsOn],
  );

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
      const dt = new Date(y, m - 1, d);
      const shortDay = dt.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2);
      return { dateStr, shortDay, open, done, total: open + done };
    });
    const maxTotal = Math.max(1, ...counts.map((c) => c.total));
    return { counts, maxTotal };
  }, [weekDays, tasks]);

  const nextMondayStr = useMemo(() => {
    const [y, m, d] = todayStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const day = dt.getDay();
    const diff = day === 0 ? 1 : 8 - day;
    return addDays(todayStr, diff);
  }, [todayStr]);

  const handleSelectDate = (dateStr: string) => {
    setSelectedDate(dateStr);
    const [y, m] = dateStr.split('-').map(Number);
    setMonthCursor({ year: y, month: m - 1 });
  };

  const handleJumpToday = () => {
    setSelectedDate(todayStr);
    setMonthCursor({ year: now.getFullYear(), month: now.getMonth() });
  };

  if (tasksQuery.isPending || routinesQuery.isPending || schedulesQuery.isPending) {
    return (
      <section aria-labelledby="plan-heading">
        <header className="ft-page-header">
          <h1 id="plan-heading" className="ft-page-title">
            Plan
          </h1>
        </header>
        <div className="ft-stack">
          <Skeleton height="100px" />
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

  return (
    <section aria-labelledby="plan-heading">
      <PageHeader
        id="plan-heading"
        title="Plan"
        subtitle={`Selected: ${formatDisplayDate(selectedDate)}`}
        action={
          <div style={{ display: 'flex', gap: 'var(--ft-space-2)', flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={() => setInboxPickerOpen(true)}>
              <Inbox size={16} strokeWidth={2} aria-hidden="true" />
              Add from Inbox ({unscheduledTasks.length})
            </Button>
            <Button variant="primary" onClick={() => setIsAddToDayOpen(true)}>
              <Plus size={18} strokeWidth={2} aria-hidden="true" />
              Add to day
            </Button>
          </div>
        }
      />

      <div className="ft-plan-grid">
        <div>
          <div className="ft-segmented" role="tablist" aria-label="Plan view mode">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'week'}
              className={`ft-segmented__btn ${
                viewMode === 'week' ? 'ft-segmented__btn--active' : ''
              }`}
              onClick={() => {
                setViewMode('week');
                try {
                  window.localStorage.setItem('ft_plan_view', 'week');
                } catch {
                  // Ignore storage errors
                }
              }}
            >
              Week
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'month'}
              className={`ft-segmented__btn ${
                viewMode === 'month' ? 'ft-segmented__btn--active' : ''
              }`}
              onClick={() => {
                setViewMode('month');
                try {
                  window.localStorage.setItem('ft_plan_view', 'month');
                } catch {
                  // Ignore storage errors
                }
              }}
            >
              Month
            </button>
          </div>

          {viewMode === 'week' ? (
            <WeekStrip
              selectedDate={selectedDate}
              todayStr={todayStr}
              weekStartsOn={weekStartsOn}
              datesWithTasks={datesWithTasks}
              datesWithCompleted={datesWithCompleted}
              onSelectDate={handleSelectDate}
            />
          ) : (
            <MonthCalendar
              year={monthCursor.year}
              month={monthCursor.month}
              selectedDate={selectedDate}
              todayStr={todayStr}
              weekStartsOn={weekStartsOn}
              datesWithTasks={datesWithTasks}
              datesWithCompleted={datesWithCompleted}
              onChangeMonth={(year, month) => setMonthCursor({ year, month })}
              onSelectDate={handleSelectDate}
              onJumpToday={handleJumpToday}
            />
          )}

          {/* Small Weekly Task-Distribution Chart */}
          <div className="ft-week-chart" aria-label="Weekly task distribution">
            <div className="ft-week-chart__header">
              <h3 className="ft-week-chart__title">This week&apos;s load</h3>
              <span className="ft-section-meta">Open vs done</span>
            </div>
            <div className="ft-week-chart__bars">
              {weekDistribution.counts.map((day) => {
                const openPct = Math.round((day.open / weekDistribution.maxTotal) * 100);
                const donePct = Math.round((day.done / weekDistribution.maxTotal) * 100);
                return (
                  <button
                    key={day.dateStr}
                    type="button"
                    className={`ft-week-chart__col ${
                      day.dateStr === selectedDate ? 'ft-week-chart__col--selected' : ''
                    }`}
                    title={`${formatDisplayDate(day.dateStr)}: ${day.open} open, ${day.done} done`}
                    onClick={() => handleSelectDate(day.dateStr)}
                  >
                    <div className="ft-week-chart__bar-wrap" aria-hidden="true">
                      {day.open > 0 ? (
                        <div className="ft-week-chart__bar-open" style={{ height: `${openPct}%` }} />
                      ) : null}
                      {day.done > 0 ? (
                        <div className="ft-week-chart__bar-done" style={{ height: `${donePct}%` }} />
                      ) : null}
                    </div>
                    <span className="ft-week-chart__label">
                      {day.shortDay} {day.total > 0 ? `(${day.total})` : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div>
          <SectionHeader
            title={`Items for ${formatDisplayDate(selectedDate)}`}
            meta={`${daySelection.tasks.length + daySelection.routines.length} item(s)`}
          />

          {daySelection.tasks.length === 0 && daySelection.routines.length === 0 ? (
            <EmptyState
              icon={<CalendarDays size={24} strokeWidth={2} />}
              title="Nothing scheduled for this day"
              description="Tap Add to day or Add from Inbox to schedule a task."
            />
          ) : (
            <div className="ft-stack" style={{ gap: 'var(--ft-space-4)' }}>
              {daySelection.tasks.some((t) => Boolean(t.scheduled_time)) ? (
                <div className="ft-list-group">
                  {daySelection.tasks
                    .filter((t) => Boolean(t.scheduled_time))
                    .map((task) => {
                      const cat =
                        task.list_id && listMap.has(task.list_id)
                          ? listMap.get(task.list_id)
                          : undefined;
                      return (
                        <div key={task.id} className="ft-timeline-row">
                          <span className="ft-timeline-row__time">
                            {task.scheduled_time ? formatDisplayTime(task.scheduled_time) : '—'}
                          </span>
                          <Checkbox
                            checked={task.status === 'completed'}
                            onChange={() => toggleComplete(task)}
                            label={
                              task.status === 'completed'
                                ? `Mark "${task.title}" as open`
                                : `Mark "${task.title}" as done`
                            }
                          />
                          <button
                            type="button"
                            className="ft-item-row__press"
                            onClick={() => setEditingTask(task)}
                          >
                            <span
                              className={`ft-item-row__title ${
                                task.status === 'completed' ? 'ft-item-row__title--completed' : ''
                              }`}
                            >
                              {task.title}
                            </span>
                            {cat || task.duration_minutes || task.priority === 'high' ? (
                              <span className="ft-item-row__meta-row">
                                {task.priority === 'high' ? (
                                  <span className="ft-badge ft-badge--warning">High</span>
                                ) : null}
                                {cat ? (
                                  <span
                                    className="ft-badge ft-badge--neutral"
                                    style={getCategoryBadgeStyle(cat.color)}
                                  >
                                    {cat.color ? (
                                      <span
                                        className="ft-badge__dot"
                                        style={{ backgroundColor: cat.color }}
                                        aria-hidden="true"
                                      />
                                    ) : null}
                                    {cat.name}
                                  </span>
                                ) : null}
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
              ) : null}

              {daySelection.tasks.some((t) => !t.scheduled_time) ||
              daySelection.routines.length > 0 ? (
                <div className="ft-list-group">
                  {daySelection.tasks
                    .filter((t) => !t.scheduled_time)
                    .map((task) => {
                      const badges: Array<{
                        label: string;
                        tone?: 'primary' | 'warning' | 'neutral';
                        color?: string | null;
                      }> = [];
                      if (task.priority === 'high') badges.push({ label: 'High', tone: 'warning' });
                      if (task.list_id && listMap.has(task.list_id)) {
                        const list = listMap.get(task.list_id)!;
                        badges.push({ label: list.name, tone: 'neutral', color: list.color });
                      }
                      return (
                        <ItemRow
                          key={task.id}
                          title={task.title}
                          meta={task.duration_minutes ? `${task.duration_minutes}m` : undefined}
                          badges={badges.length > 0 ? badges : undefined}
                          completed={task.status === 'completed'}
                          onToggle={() => toggleComplete(task)}
                          onPress={() => setEditingTask(task)}
                          onMenuClick={() => setMenuTask(task)}
                        />
                      );
                    })}
                  {daySelection.routines.map(({ routine, completed }) => (
                    <ItemRow
                      key={routine.id}
                      title={routine.title}
                      meta={routine.duration_minutes ? `${routine.duration_minutes}m` : undefined}
                      badges={[{ label: 'Routine', tone: 'routine' }]}
                      completed={completed}
                      onToggle={() => completeOccurrence(routine, selectedDate)}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>

      <BottomSheet
        open={inboxPickerOpen}
        title={`Add from Inbox to ${formatDisplayDate(selectedDate)}`}
        onClose={() => setInboxPickerOpen(false)}
      >
        {unscheduledTasks.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--ft-text-muted)' }}>
            No unscheduled tasks in Inbox.
          </p>
        ) : (
          <div className="ft-stack" style={{ gap: 'var(--ft-space-3)' }}>
            <div className="ft-pills" style={{ marginBottom: 0 }}>
              <Button variant="text" onClick={() => handleSelectDate(todayStr)}>
                Jump: Today
              </Button>
              <Button variant="text" onClick={() => handleSelectDate(addDays(todayStr, 1))}>
                Jump: Tomorrow
              </Button>
              <Button variant="text" onClick={() => handleSelectDate(nextMondayStr)}>
                Jump: Next Monday
              </Button>
            </div>
            <div className="ft-stack">
            {unscheduledTasks.map((task) => (
              <div key={task.id} className="ft-item-row">
                <div className="ft-item-row__body">
                  <p className="ft-item-row__title">{task.title}</p>
                  {task.duration_minutes ? (
                    <span className="ft-item-row__meta">{task.duration_minutes}m</span>
                  ) : null}
                </div>
                <Button
                  variant="secondary"
                  onClick={() => moveTask(task, { scheduled_date: selectedDate })}
                >
                  Move to day
                </Button>
              </div>
            ))}
            </div>
          </div>
        )}
      </BottomSheet>

      <TaskActionSheet
        task={menuTask}
        onClose={() => setMenuTask(null)}
        onEdit={(task) => setEditingTask(task)}
      />

      <TaskFormSheet
        open={isAddToDayOpen || Boolean(editingTask)}
        task={editingTask}
        defaultDate={editingTask ? '' : selectedDate}
        onClose={() => {
          setIsAddToDayOpen(false);
          setEditingTask(null);
        }}
      />
    </section>
  );
}
