import { MoreHorizontal } from 'lucide-react';
import { Checkbox } from '../../../components';
import { formatDisplayTime } from '../../../domain/dates';
import type { TodayRoutineItem } from '../../../domain/today';
import { getCategoryBadgeStyle } from '../../lists/colors';
import type { ListRow } from '../../lists/repository';
import type { RoutineRow } from '../../routines/repository';
import type { TaskRow } from '../../tasks/repository';

export interface TodayScheduleCalendarProps {
  tasks: TaskRow[];
  routines?: TodayRoutineItem[];
  focusTaskIds?: Set<string>;
  focusRoutineIds?: Set<string>;
  upNextTaskId: string | null;
  currentHHmm: string;
  listMap: Map<string, ListRow>;
  onToggle: (task: TaskRow) => void;
  onPress: (task: TaskRow) => void;
  onMenuClick: (task: TaskRow) => void;
  onToggleRoutine?: (routine: RoutineRow) => void;
  onMenuRoutine?: (routine: RoutineRow) => void;
}

const HOUR_HEIGHT = 56; // px per hour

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
  onMenuClick,
  onToggleRoutine,
  onMenuRoutine,
}: TodayScheduleCalendarProps) {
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
        other.startMin < Math.max(entry.endMin, entry.startMin + 45) &&
        Math.max(other.endMin, other.startMin + 45) > entry.startMin,
    );
    const colIndex = overlapping.findIndex((o) => o.id === entry.id);
    const colCount = Math.max(1, overlapping.length);
    return { ...entry, colIndex, colCount };
  });

  return (
    <div className="ft-daycal" role="region" aria-label="Today time calendar">
      <div className="ft-daycal__grid" style={{ height: `${totalHeight}px` }}>
        {hours.map((hour, idx) => (
          <div
            key={hour}
            className="ft-daycal__hour"
            style={{ top: `${idx * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
          >
            <span className="ft-daycal__hour-label">{formatHourLabel(hour)}</span>
            <div className="ft-daycal__hour-line" />
          </div>
        ))}

        {showNowLine ? (
          <div className="ft-daycal__now" style={{ top: `${nowTop}px` }} aria-hidden="true">
            <span className="ft-daycal__now-dot" />
            <div className="ft-daycal__now-line" />
          </div>
        ) : null}

        <div className="ft-daycal__events">
          {positioned.map((entry) => {
            const top = ((entry.startMin - minHour * 60) / 60) * HOUR_HEIGHT + 2;
            const height = Math.max(46, (entry.durMin / 60) * HOUR_HEIGHT - 4);
            const widthPct = 100 / entry.colCount;
            const leftPct = entry.colIndex * widthPct;
            const posStyle = {
              top: `${top}px`,
              minHeight: `${height}px`,
              left: entry.colCount > 1 ? `calc(${leftPct}% + ${entry.colIndex > 0 ? 2 : 0}px)` : 0,
              right:
                entry.colCount > 1
                  ? `calc(${100 - leftPct - widthPct}% + ${entry.colIndex < entry.colCount - 1 ? 2 : 0}px)`
                  : 0,
            };

            if (entry.kind === 'routine') {
              const { item } = entry;
              const isDone = item.completedLog !== null;
              const isFocus = Boolean(focusRoutineIds?.has(item.routine.id));
              return (
                <div
                  key={entry.id}
                  className={`ft-daycal__event ft-daycal__event--routine ${
                    isDone ? 'ft-daycal__event--done' : ''
                  }`}
                  style={posStyle}
                >
                  <Checkbox
                    checked={isDone}
                    onChange={() => onToggleRoutine?.(item.routine)}
                    label={
                      isDone
                        ? `Mark "${item.routine.title}" as open`
                        : `Mark "${item.routine.title}" as done`
                    }
                  />
                  <button
                    type="button"
                    className="ft-daycal__event-press"
                    onClick={() => onMenuRoutine?.(item.routine)}
                  >
                    <span
                      className={`ft-daycal__event-title ${
                        isDone ? 'ft-item-row__title--completed' : ''
                      }`}
                    >
                      {item.routine.title}
                    </span>
                    <span className="ft-item-row__meta-row">
                      {isFocus ? <span className="ft-badge ft-badge--primary">Focus</span> : null}
                      <span className="ft-badge ft-badge--routine">Routine</span>
                      <span className="ft-item-row__meta">
                        {formatDisplayTime(item.routine.scheduled_time!)}
                        {item.routine.duration_minutes ? ` · ${item.routine.duration_minutes}m` : ''}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="ft-icon-btn ft-item-row__action"
                    aria-label={`More actions for ${item.routine.title}`}
                    title="More actions"
                    onClick={() => onMenuRoutine?.(item.routine)}
                  >
                    <MoreHorizontal size={18} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              );
            }

            const { task } = entry;
            const isDone = task.status === 'completed';
            const isUpNext = !isDone && task.id === upNextTaskId;
            const isFocus = Boolean(focusTaskIds?.has(task.id));
            const list = task.list_id ? listMap.get(task.list_id) : undefined;

            return (
              <div
                key={entry.id}
                className={`ft-daycal__event ${isUpNext ? 'ft-daycal__event--next' : ''} ${
                  isDone ? 'ft-daycal__event--done' : ''
                }`}
                style={posStyle}
              >
                <Checkbox
                  checked={isDone}
                  onChange={() => onToggle(task)}
                  label={
                    isDone ? `Mark "${task.title}" as open` : `Mark "${task.title}" as done`
                  }
                />
                <button
                  type="button"
                  className="ft-daycal__event-press"
                  onClick={() => onPress(task)}
                >
                  <span
                    className={`ft-daycal__event-title ${
                      isDone ? 'ft-item-row__title--completed' : ''
                    }`}
                  >
                    {task.title}
                  </span>
                  <span className="ft-item-row__meta-row">
                    {isFocus ? <span className="ft-badge ft-badge--primary">Focus</span> : null}
                    {isUpNext ? <span className="ft-badge ft-badge--primary">Up next</span> : null}
                    {task.priority === 'high' ? (
                      <span className="ft-badge ft-badge--warning">High</span>
                    ) : null}
                    {list ? (
                      <span
                        className="ft-badge ft-badge--neutral"
                        style={getCategoryBadgeStyle(list.color)}
                      >
                        {list.color ? (
                          <span
                            className="ft-badge__dot"
                            style={{ backgroundColor: list.color }}
                            aria-hidden="true"
                          />
                        ) : null}
                        {list.name}
                      </span>
                    ) : null}
                    <span className="ft-item-row__meta">
                      {formatDisplayTime(task.scheduled_time!)}
                      {task.duration_minutes ? ` · ${task.duration_minutes}m` : ''}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className="ft-icon-btn ft-item-row__action"
                  aria-label={`More actions for ${task.title}`}
                  title="More actions"
                  onClick={() => onMenuClick(task)}
                >
                  <MoreHorizontal size={18} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
