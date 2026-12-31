import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { BottomSheet, Button, Select } from '../../../components';
import type { RoutineScheduleRow } from '../../../domain/routines';
import { useListsQuery } from '../../lists/queries';
import {
  useCreateRoutineMutation,
  useUpdateRoutineWithScheduleMutation,
} from '../queries';
import type { RoutineRow } from '../repository';
import { routineFormSchema, type RoutineFormValues } from '../schema';

export interface RoutineFormSheetProps {
  open: boolean;
  onClose: () => void;
  routine?: RoutineRow | null;
  activeSchedule?: RoutineScheduleRow | null;
}

const WEEKDAY_BUTTONS = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
] as const;

export function RoutineFormSheet({
  open,
  onClose,
  routine,
  activeSchedule,
}: RoutineFormSheetProps) {
  const { data: lists = [] } = useListsQuery();
  const createRoutine = useCreateRoutineMutation();
  const updateRoutine = useUpdateRoutineWithScheduleMutation();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RoutineFormValues>({
    resolver: zodResolver(routineFormSchema),
    defaultValues: {
      title: '',
      notes: '',
      priority: 'normal',
      scheduled_time: '',
      duration_minutes: '',
      list_id: '',
      kind: 'daily',
      weekdays: [1, 3, 5],
      interval_days: '2',
      times_per_week: '3',
      month_day: '1',
    },
  });

  const kind = useWatch({ control, name: 'kind' });
  const weekdays = useWatch({ control, name: 'weekdays' });
  const intervalDays = useWatch({ control, name: 'interval_days' });
  const timesPerWeek = useWatch({ control, name: 'times_per_week' });
  const monthDay = useWatch({ control, name: 'month_day' });
  const priority = useWatch({ control, name: 'priority' });
  const listId = useWatch({ control, name: 'list_id' }) ?? '';

  useEffect(() => {
    if (!open) return;
    if (routine) {
      reset({
        title: routine.title,
        notes: routine.notes ?? '',
        priority: routine.priority,
        scheduled_time: routine.scheduled_time ?? '',
        duration_minutes: routine.duration_minutes ? String(routine.duration_minutes) : '',
        list_id: routine.list_id ?? '',
        kind: activeSchedule?.kind ?? 'daily',
        weekdays: activeSchedule?.weekdays ?? [1, 3, 5],
        interval_days: activeSchedule?.interval_days ? String(activeSchedule.interval_days) : '2',
        times_per_week: activeSchedule?.times_per_week
          ? String(activeSchedule.times_per_week)
          : '3',
        month_day: activeSchedule?.month_day ? String(activeSchedule.month_day) : '1',
      });
    } else {
      reset({
        title: '',
        notes: '',
        priority: 'normal',
        scheduled_time: '',
        duration_minutes: '',
        list_id: '',
        kind: 'daily',
        weekdays: [1, 3, 5],
        interval_days: '2',
        times_per_week: '3',
        month_day: '1',
      });
    }
  }, [open, routine, activeSchedule, reset]);

  const toggleWeekday = (day: number) => {
    if (kind === 'weekly') {
      setValue('weekdays', [day], { shouldValidate: true });
      return;
    }
    const exists = weekdays.includes(day);
    const next = exists ? weekdays.filter((d) => d !== day) : [...weekdays, day];
    setValue('weekdays', next, { shouldValidate: true });
  };

  const onSubmit = async (values: RoutineFormValues) => {
    if (routine) {
      await updateRoutine.mutateAsync({ routine, values });
    } else {
      await createRoutine.mutateAsync(values);
    }
    onClose();
  };

  const recurrencePreview = (() => {
    switch (kind) {
      case 'daily':
        return {
          activeDays: [0, 1, 2, 3, 4, 5, 6],
          example: 'Example: Appears every day on Today & Plan.',
        };
      case 'weekdays':
        return {
          activeDays: weekdays,
          example: 'Example: Appears only on the selected days each week.',
        };
      case 'every_n_days': {
        const n = Math.max(2, Number(intervalDays) || 2);
        return {
          activeDays: [1, (1 + n) % 7],
          example: `Example: Every ${n} days from today (e.g. Day 1, Day ${1 + n}, Day ${1 + n * 2}).`,
        };
      }
      case 'times_per_week': {
        const n = Math.max(1, Number(timesPerWeek) || 1);
        return {
          activeDays: [],
          example: `Example: ${n} session(s) per week on any days. Logging twice on one day counts as 2.`,
        };
      }
      case 'weekly': {
        const day = weekdays[0] ?? 1;
        const label = WEEKDAY_BUTTONS.find((b) => b.value === day)?.label ?? 'Mon';
        return {
          activeDays: [day],
          example: `Example: Appears once a week every ${label}.`,
        };
      }
      case 'monthly': {
        const d = Math.min(31, Math.max(1, Number(monthDay) || 1));
        return {
          activeDays: [],
          example: `Example: Appears on day ${d} each month (uses last day of Feb for 29–31).`,
        };
      }
      case 'flexible':
        return {
          activeDays: [],
          example: 'Example: No fixed day — log anytime from Flexible routines on Today.',
        };
    }
  })();

  return (
    <BottomSheet
      open={open}
      title={routine ? 'Edit routine' : 'New routine'}
      onClose={onClose}
    >
      <form className="ft-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="ft-field">
          <label className="ft-label" htmlFor="routine-title">
            Title
          </label>
          <input
            id="routine-title"
            className={`ft-input ${errors.title ? 'ft-input--error' : ''}`}
            placeholder="e.g. Evening walk"
            autoFocus
            {...register('title')}
          />
          {errors.title ? <p className="ft-field-error">{errors.title.message}</p> : null}
        </div>

        <div className="ft-form-section">
          <h3 className="ft-form-section__title">Recurrence</h3>
          <div className="ft-field">
            <label className="ft-label" htmlFor="routine-kind">
              Repeat
            </label>
            <Select
              id="routine-kind"
              aria-label="Repeat"
              value={kind}
              onChange={(next) =>
                setValue('kind', next as RoutineFormValues['kind'], { shouldValidate: true })
              }
              options={[
                { value: 'daily', label: 'Every day' },
                { value: 'weekdays', label: 'Selected days' },
                { value: 'every_n_days', label: 'Every N days' },
                { value: 'times_per_week', label: 'X times per week' },
                { value: 'weekly', label: 'Weekly' },
                { value: 'monthly', label: 'Monthly' },
                { value: 'flexible', label: 'Flexible (no fixed days)' },
              ]}
            />
          </div>

        {kind === 'weekdays' || kind === 'weekly' ? (
          <div className="ft-field">
            <span className="ft-label">
              {kind === 'weekly' ? 'Day of week' : 'Days of week'}
            </span>
            <div className="ft-pills" style={{ marginBottom: 0 }}>
              {WEEKDAY_BUTTONS.map((day) => {
                const selected =
                  kind === 'weekly' ? weekdays[0] === day.value : weekdays.includes(day.value);
                return (
                  <button
                    key={day.value}
                    type="button"
                    aria-pressed={selected}
                    className={`ft-pill ${selected ? 'ft-pill--active' : ''}`}
                    onClick={() => toggleWeekday(day.value)}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
            {errors.weekdays ? (
              <p className="ft-field-error">{errors.weekdays.message}</p>
            ) : null}
          </div>
        ) : null}

        {kind === 'every_n_days' ? (
          <div className="ft-field">
            <label className="ft-label" htmlFor="routine-interval">
              Every N days
            </label>
            <input
              id="routine-interval"
              type="number"
              min={2}
              max={365}
              className="ft-input"
              {...register('interval_days')}
            />
            {errors.interval_days ? (
              <p className="ft-field-error">{errors.interval_days.message}</p>
            ) : null}
          </div>
        ) : null}

        {kind === 'times_per_week' ? (
          <div className="ft-field">
            <label className="ft-label" htmlFor="routine-times">
              Times per week
            </label>
            <input
              id="routine-times"
              type="number"
              min={1}
              max={21}
              className="ft-input"
              {...register('times_per_week')}
            />
            {errors.times_per_week ? (
              <p className="ft-field-error">{errors.times_per_week.message}</p>
            ) : null}
          </div>
        ) : null}

        {kind === 'monthly' ? (
          <div className="ft-field">
            <label className="ft-label" htmlFor="routine-month-day">
              Day of month (1–31)
            </label>
            <input
              id="routine-month-day"
              type="number"
              min={1}
              max={31}
              className="ft-input"
              {...register('month_day')}
            />
            {errors.month_day ? (
              <p className="ft-field-error">{errors.month_day.message}</p>
            ) : null}
          </div>
        ) : null}

        <div className="ft-recurrence-preview" aria-label="Recurrence preview">
          <div className="ft-recurrence-preview__days" aria-hidden="true">
            {WEEKDAY_BUTTONS.map((day) => (
              <span
                key={day.value}
                className={`ft-recurrence-day ${
                  recurrencePreview.activeDays.includes(day.value) ? 'ft-recurrence-day--active' : ''
                }`}
              >
                {day.label}
              </span>
            ))}
          </div>
          <span className="ft-section-meta">{recurrencePreview.example}</span>
        </div>
        </div>

        <div className="ft-form-section">
          <h3 className="ft-form-section__title">Timing &amp; Organization</h3>
          <div className="ft-field-row">
          <div className="ft-field">
            <label className="ft-label" htmlFor="routine-time">
              Time (optional)
            </label>
            <input
              id="routine-time"
              type="time"
              className="ft-input"
              {...register('scheduled_time')}
            />
            {errors.scheduled_time ? (
              <p className="ft-field-error">{errors.scheduled_time.message}</p>
            ) : null}
          </div>

          <div className="ft-field">
            <label className="ft-label" htmlFor="routine-duration">
              Duration (minutes)
            </label>
            <input
              id="routine-duration"
              type="number"
              min={1}
              max={1440}
              className="ft-input"
              placeholder="e.g. 20"
              {...register('duration_minutes')}
            />
          </div>
        </div>

        <div className="ft-recurrence-preview" aria-label="Recurrence preview">
          <div className="ft-recurrence-preview__days" aria-hidden="true">
            {WEEKDAY_BUTTONS.map((day) => (
              <span
                key={day.value}
                className={`ft-recurrence-day ${
                  recurrencePreview.activeDays.includes(day.value) ? 'ft-recurrence-day--active' : ''
                }`}
              >
                {day.label}
              </span>
            ))}
          </div>
          <span className="ft-section-meta">{recurrencePreview.example}</span>
        </div>
        </div>

        <div className="ft-form-section">
          <h3 className="ft-form-section__title">Timing &amp; Organization</h3>
          <div className="ft-field-row">
          <div className="ft-field">
            <label className="ft-label" htmlFor="routine-priority">
              Priority
            </label>
            <Select
              id="routine-priority"
              aria-label="Priority"
              value={priority}
              onChange={(next) =>
                setValue('priority', next as RoutineFormValues['priority'], {
                  shouldValidate: true,
                })
              }
              options={[
                { value: 'low', label: 'Low' },
                { value: 'normal', label: 'Normal' },
                { value: 'high', label: 'High' },
              ]}
            />
          </div>

          <div className="ft-field">
            <label className="ft-label" htmlFor="routine-list">
              List
            </label>
            <Select
              id="routine-list"
              aria-label="List"
              value={listId}
              onChange={(next) => setValue('list_id', next)}
              options={[
                { value: '', label: 'No list' },
                ...lists.map((list) => ({ value: list.id, label: list.name })),
              ]}
            />
          </div>
        </div>

        <div className="ft-field">
          <label className="ft-label" htmlFor="routine-notes">
            Notes
          </label>
          <textarea
            id="routine-notes"
            className="ft-textarea"
            placeholder="Optional details"
            {...register('notes')}
          />
        </div>
        </div>

        <div className="ft-form__actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {routine ? 'Save changes' : 'Add routine'}
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}
