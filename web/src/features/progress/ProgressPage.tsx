import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Settings } from 'lucide-react';
import {
  ErrorState,
  PageHeader,
  SectionHeader,
  Skeleton,
  TargetProgress,
} from '../../components';
import { formatDisplayDate, formatLocalDate } from '../../domain/dates';
import { addDays } from '../../domain/plan';
import {
  buildActivityCalendar,
  computeProgressSummary,
} from '../../domain/progress';
import { useProfileQuery } from '../plan/queries';
import {
  useRoutineLogsQuery,
  useRoutineSchedulesQuery,
  useRoutinesQuery,
} from '../routines/queries';
import { useTasksQuery } from '../tasks/queries';

export function ProgressPage() {
  const [now] = useState(() => new Date());
  const todayStr = formatLocalDate(now);

  const profileQuery = useProfileQuery();
  const tasksQuery = useTasksQuery();
  const routinesQuery = useRoutinesQuery();
  const schedulesQuery = useRoutineSchedulesQuery();
  const logsQuery = useRoutineLogsQuery();

  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const routines = useMemo(() => routinesQuery.data ?? [], [routinesQuery.data]);
  const schedules = useMemo(() => schedulesQuery.data ?? [], [schedulesQuery.data]);
  const logs = useMemo(() => logsQuery.data ?? [], [logsQuery.data]);

  const weekStartsOn = profileQuery.data?.week_starts_on ?? 1;

  const summary = useMemo(
    () =>
      computeProgressSummary({
        todayStr,
        weekStartsOn,
        tasks,
        routines,
        schedules,
        logs,
      }),
    [todayStr, weekStartsOn, tasks, routines, schedules, logs],
  );

  const fullSessionsThisWeek = useMemo(
    () => summary.routineConsistency.reduce((sum, item) => sum + item.completedThisWeek, 0),
    [summary.routineConsistency],
  );

  const partialSessionsThisWeek = useMemo(
    () => summary.routineConsistency.reduce((sum, item) => sum + item.partialThisWeek, 0),
    [summary.routineConsistency],
  );

  const activityCells = useMemo(
    () => buildActivityCalendar({ todayStr, daysCount: 35, tasks, logs }),
    [todayStr, tasks, logs],
  );

  const weeklyComparison = useMemo(() => {
    const weeks = [-3, -2, -1, 0].map((offset) => {
      const start = addDays(summary.weekStart, offset * 7);
      const end = addDays(start, 6);
      let count = 0;
      for (const t of tasks) {
        if (t.deleted_at || t.archived_at || t.status !== 'completed') continue;
        const dateStr = t.completed_at
          ? formatLocalDate(new Date(t.completed_at))
          : t.scheduled_date;
        if (dateStr && dateStr >= start && dateStr <= end) {
          count += 1;
        }
      }
      const [, m, d] = start.split('-');
      return {
        weekStart: start,
        label: offset === 0 ? 'This wk' : `${d}/${m}`,
        count,
        isCurrent: offset === 0,
      };
    });
    const maxCount = Math.max(1, ...weeks.map((w) => w.count));
    return { weeks, maxCount };
  }, [summary.weekStart, tasks]);

  const totalSessions = fullSessionsThisWeek + partialSessionsThisWeek;
  const fullPct = totalSessions > 0 ? Math.round((fullSessionsThisWeek / totalSessions) * 100) : 0;
  const partialPct = totalSessions > 0 ? 100 - fullPct : 0;

  const isPending =
    tasksQuery.isPending ||
    routinesQuery.isPending ||
    schedulesQuery.isPending ||
    logsQuery.isPending;

  if (isPending) {
    return (
      <section aria-labelledby="progress-heading">
        <header className="ft-page-header">
          <h1 id="progress-heading" className="ft-page-title">
            Progress
          </h1>
        </header>
        <div className="ft-stack">
          <Skeleton height="84px" />
          <Skeleton height="140px" />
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
    <section aria-labelledby="progress-heading">
      <PageHeader
        id="progress-heading"
        title="Progress"
        subtitle={`Week of ${formatDisplayDate(summary.weekStart)} · A missed day erases nothing`}
        action={
          <Link to="/settings" className="ft-icon-btn" aria-label="Settings" title="Settings">
            <Settings size={20} strokeWidth={2} aria-hidden="true" />
          </Link>
        }
      />

      <div className="ft-stack" style={{ gap: 'var(--ft-space-4)' }}>
        {/* Compact Weekly Summary */}
        <div className="ft-progress-summary">
          <div className="ft-progress-stat">
            <span className="ft-progress-stat__value">{summary.tasksCompletedThisWeek}</span>
            <span className="ft-progress-stat__label">task(s) completed this week</span>
          </div>
          <div className="ft-progress-stat">
            <span className="ft-progress-stat__value">{summary.activeDaysThisWeek}</span>
            <span className="ft-progress-stat__label">active day(s)</span>
          </div>
          <div className="ft-progress-stat">
            <span className="ft-progress-stat__value">{summary.routineSessionsThisWeek}</span>
            <span className="ft-progress-stat__label">routine session(s)</span>
            <div className="ft-item-row__meta-row" style={{ marginTop: 4 }}>
              <span className="ft-badge ft-badge--primary">{fullSessionsThisWeek} full</span>
              <span className="ft-badge ft-badge--routine">{partialSessionsThisWeek} smaller</span>
            </div>
            {totalSessions > 0 ? (
              <div className="ft-session-split" aria-label="Full vs smaller session split" style={{ marginTop: 6 }}>
                {fullPct > 0 ? (
                  <div className="ft-session-split__full" style={{ width: `${fullPct}%` }} />
                ) : null}
                {partialPct > 0 ? (
                  <div className="ft-session-split__partial" style={{ width: `${partialPct}%` }} />
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {/* Two-column desktop grid: Calendar + Targets | Reflection + History */}
        <div className="ft-progress-grid">
          <div className="ft-progress-grid__col">
            {/* Simple Activity Calendar */}
            <div className="ft-card">
              <SectionHeader title="Activity calendar" meta="Last 35 days" />
              <div className="ft-heatmap-weekdays" aria-hidden="true">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div className="ft-heatmap" role="grid" aria-label="Activity calendar">
                {activityCells.map((cell) => (
                  <div
                    key={cell.dateStr}
                    className={`ft-heatmap__cell ${
                      cell.level > 0 ? `ft-heatmap__cell--${cell.level}` : ''
                    }`}
                    title={`${formatDisplayDate(cell.dateStr)}: ${cell.count} completed`}
                    aria-label={`${formatDisplayDate(cell.dateStr)}: ${cell.count} completed`}
                  >
                    {cell.count > 0 ? cell.count : ''}
                  </div>
                ))}
              </div>
              <div className="ft-heatmap-legend" aria-hidden="true">
                <span>Less</span>
                <span className="ft-heatmap-legend__swatch" />
                <span className="ft-heatmap-legend__swatch ft-heatmap__cell--1" />
                <span className="ft-heatmap-legend__swatch ft-heatmap__cell--2" />
                <span className="ft-heatmap-legend__swatch ft-heatmap__cell--3" />
                <span className="ft-heatmap-legend__swatch ft-heatmap__cell--4" />
                <span>More</span>
              </div>
            </div>

            {/* Weekly Targets (when present) */}
            {summary.weeklyTargets.length > 0 ? (
              <div>
                <SectionHeader title="Weekly targets" />
                <div className="ft-list-group">
                  {summary.weeklyTargets.map((item) => (
                    <div key={item.routine.id} className="ft-routine-target-row">
                      <div style={{ flex: 1 }}>
                        <TargetProgress
                          label={item.routine.title}
                          completed={item.completed}
                          target={item.target}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div className="ft-progress-grid__col">
            {/* 4-Week Completed Tasks Comparison Chart */}
            <div className="ft-card">
              <SectionHeader title="Weekly comparison" meta="Tasks completed (last 4 weeks)" />
              <div className="ft-compare-chart" role="img" aria-label="Weekly completed tasks comparison">
                {weeklyComparison.weeks.map((week) => {
                  const barHeight = Math.max(
                    4,
                    Math.round((week.count / weeklyComparison.maxCount) * 68),
                  );
                  return (
                    <div key={week.weekStart} className="ft-compare-chart__col">
                      <span className="ft-compare-chart__count">{week.count}</span>
                      <div
                        className={`ft-compare-chart__bar ${
                          week.isCurrent ? 'ft-compare-chart__bar--current' : ''
                        }`}
                        style={{ height: `${barHeight}px` }}
                      />
                      <span className="ft-compare-chart__label">{week.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
