import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../../components';
import { getMonthGrid, shiftMonth } from '../../../domain/plan';

export interface MonthCalendarProps {
  year: number;
  month: number; // 0-indexed
  selectedDate: string;
  todayStr: string;
  weekStartsOn: number;
  datesWithTasks: Set<string>;
  datesWithCompleted?: Set<string>;
  onChangeMonth: (year: number, month: number) => void;
  onSelectDate: (dateStr: string) => void;
  onJumpToday: () => void;
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function MonthCalendar({
  year,
  month,
  selectedDate,
  todayStr,
  weekStartsOn,
  datesWithTasks,
  datesWithCompleted,
  onChangeMonth,
  onSelectDate,
  onJumpToday,
}: MonthCalendarProps) {
  const cells = getMonthGrid(year, month, weekStartsOn);
  const monthLabel = new Date(year, month, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const weekdayLabels = Array.from(
    { length: 7 },
    (_, i) => WEEKDAY_SHORT[(weekStartsOn + i) % 7],
  );

  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);

  return (
    <div className="ft-calendar-card">
      <div className="ft-calendar-header">
        <h2 className="ft-calendar-header__title">{monthLabel}</h2>
        <div className="ft-calendar-header__nav">
          <Button variant="text" onClick={onJumpToday}>
            Today
          </Button>
          <button
            type="button"
            className="ft-icon-btn"
            aria-label="Previous month"
            onClick={() => onChangeMonth(prev.year, prev.month)}
          >
            <ChevronLeft size={18} strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ft-icon-btn"
            aria-label="Next month"
            onClick={() => onChangeMonth(next.year, next.month)}
          >
            <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="ft-month-weekdays" aria-hidden="true">
        {weekdayLabels.map((label) => (
          <span key={label} className="ft-month-weekday">
            {label}
          </span>
        ))}
      </div>

      <div className="ft-month-grid" role="grid" aria-label={monthLabel}>
        {cells.map((cell) => {
          const isSelected = cell.dateStr === selectedDate;
          const isToday = cell.dateStr === todayStr;
          const hasTasks = datesWithTasks.has(cell.dateStr);
          const hasDone = Boolean(datesWithCompleted?.has(cell.dateStr));

          return (
            <button
              key={cell.dateStr}
              type="button"
              aria-label={cell.dateStr}
              aria-pressed={isSelected}
              className={`ft-day-cell ${!cell.inMonth ? 'ft-day-cell--muted' : ''} ${
                isToday ? 'ft-day-cell--today' : ''
              } ${isSelected ? 'ft-day-cell--selected' : ''}`}
              onClick={() => onSelectDate(cell.dateStr)}
            >
              <span className="ft-day-cell__num">{cell.dayNumber}</span>
              {hasTasks ? (
                <span className="ft-day-dot" aria-hidden="true" />
              ) : hasDone ? (
                <span className="ft-day-dot ft-day-dot--done" aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
