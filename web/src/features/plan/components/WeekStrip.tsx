import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../../components';
import { addDays, getWeekDays } from '../../../domain/plan';

export interface WeekStripProps {
  selectedDate: string;
  todayStr: string;
  weekStartsOn: number;
  datesWithTasks: Set<string>;
  datesWithCompleted?: Set<string>;
  onSelectDate: (dateStr: string) => void;
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function parseDisplayInfo(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return {
    weekday: WEEKDAY_SHORT[dt.getDay()],
    dayNum: d,
    monthYear: dt.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
  };
}

export function WeekStrip({
  selectedDate,
  todayStr,
  weekStartsOn,
  datesWithTasks,
  datesWithCompleted,
  onSelectDate,
}: WeekStripProps) {
  const days = getWeekDays(selectedDate, weekStartsOn);
  const headerLabel = parseDisplayInfo(selectedDate).monthYear;

  return (
    <div className="ft-calendar-card">
      <div className="ft-calendar-header">
        <h2 className="ft-calendar-header__title">{headerLabel}</h2>
        <div className="ft-calendar-header__nav">
          <Button variant="text" onClick={() => onSelectDate(todayStr)}>
            Today
          </Button>
          <button
            type="button"
            className="ft-icon-btn"
            aria-label="Previous week"
            onClick={() => onSelectDate(addDays(selectedDate, -7))}
          >
            <ChevronLeft size={18} strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ft-icon-btn"
            aria-label="Next week"
            onClick={() => onSelectDate(addDays(selectedDate, 7))}
          >
            <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="ft-week-strip" role="grid" aria-label="Week days">
        {days.map((dateStr) => {
          const info = parseDisplayInfo(dateStr);
          const isSelected = dateStr === selectedDate;
          const isToday = dateStr === todayStr;
          const hasTasks = datesWithTasks.has(dateStr);
          const hasDone = Boolean(datesWithCompleted?.has(dateStr));

          return (
            <button
              key={dateStr}
              type="button"
              aria-label={dateStr}
              aria-pressed={isSelected}
              className={`ft-day-cell ${isToday ? 'ft-day-cell--today' : ''} ${
                isSelected ? 'ft-day-cell--selected' : ''
              }`}
              onClick={() => onSelectDate(dateStr)}
            >
              <span className="ft-day-cell__weekday">{info.weekday}</span>
              <span className="ft-day-cell__num">{info.dayNum}</span>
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
