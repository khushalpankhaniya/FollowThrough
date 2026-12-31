import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppBadge, AppButton, AppModalSheet } from '../../../components/AppPrimitives';
import { DateSelector, TimeSelector } from '../../../components/DateTimeSelectors';
import { formatLocalDate } from '../../../domain/dates';
import type { RoutineScheduleRow } from '../../../domain/routines';
import { useTheme } from '../../../theme/ThemeProvider';
import { RADII, SPACING } from '../../../theme/tokens';
import { useListsQuery } from '../../lists/queries';
import { ensureNotificationPermission } from '../../notifications/scheduler';
import {
  useCreateRoutineMutation,
  useUpdateRoutineWithScheduleMutation,
} from '../queries';
import type { RoutineRow } from '../repository';

const WEEKDAY_BUTTONS = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
] as const;

const KIND_OPTIONS: Array<{ value: RoutineScheduleRow['kind']; label: string }> = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Selected days' },
  { value: 'every_n_days', label: 'Every N days' },
  { value: 'times_per_week', label: 'X times/week' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'flexible', label: 'Flexible' },
];

export function RoutineFormSheet({
  open,
  routine,
  activeSchedule,
  onClose,
}: {
  open: boolean;
  routine?: RoutineRow | null;
  activeSchedule?: RoutineScheduleRow | null;
  onClose: () => void;
}) {
  const { palette } = useTheme();
  const { data: lists = [] } = useListsQuery();
  const createRoutine = useCreateRoutineMutation();
  const updateRoutine = useUpdateRoutineWithScheduleMutation();

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [kind, setKind] = useState<RoutineScheduleRow['kind']>('daily');
  const [weekdays, setWeekdays] = useState<number[]>([1, 3, 5]);
  const [intervalDays, setIntervalDays] = useState('2');
  const [timesPerWeek, setTimesPerWeek] = useState('3');
  const [monthDay, setMonthDay] = useState('1');
  const [scheduledTime, setScheduledTime] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [reminderTime, setReminderTime] = useState('');
  const [durationStr, setDurationStr] = useState('');
  const [priority, setPriority] = useState<'low' | 'normal' | 'high'>('normal');
  const [listId, setListId] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (routine) {
      setTitle(routine.title);
      setNotes(routine.notes ?? '');
      setKind(activeSchedule?.kind ?? 'daily');
      setWeekdays(activeSchedule?.weekdays ?? [1, 3, 5]);
      setIntervalDays(activeSchedule?.interval_days ? String(activeSchedule.interval_days) : '2');
      setTimesPerWeek(activeSchedule?.times_per_week ? String(activeSchedule.times_per_week) : '3');
      setMonthDay(activeSchedule?.month_day ? String(activeSchedule.month_day) : '1');
      setScheduledTime(routine.scheduled_time ?? '');
      setReminderDate(activeSchedule?.effective_from ?? '');
      setReminderTime(routine.reminder_time ?? '');
      setDurationStr(routine.duration_minutes ? String(routine.duration_minutes) : '');
      setPriority(routine.priority);
      setListId(routine.list_id ?? '');
    } else {
      setTitle('');
      setNotes('');
      setKind('daily');
      setWeekdays([1, 3, 5]);
      setIntervalDays('2');
      setTimesPerWeek('3');
      setMonthDay('1');
      setScheduledTime('');
      setReminderDate('');
      setReminderTime('');
      setDurationStr('');
      setPriority('normal');
      setListId('');
    }
  }, [open, routine, activeSchedule]);

  const toggleWeekday = (day: number) => {
    if (kind === 'weekly') {
      setWeekdays([day]);
      return;
    }
    setWeekdays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const recurrencePreview = (() => {
    switch (kind) {
      case 'daily':
        return {
          activeDays: [0, 1, 2, 3, 4, 5, 6],
          example: 'Appears every day on Today & Plan.',
        };
      case 'weekdays':
        return {
          activeDays: weekdays,
          example: 'Appears only on the selected days each week.',
        };
      case 'every_n_days': {
        const n = Math.max(2, Number(intervalDays) || 2);
        return {
          activeDays: [1, (1 + n) % 7],
          example: `Repeats every ${n} days from today.`,
        };
      }
      case 'times_per_week': {
        const n = Math.max(1, Number(timesPerWeek) || 1);
        return {
          activeDays: [],
          example: `Target: ${n} session(s) per week on any days.`,
        };
      }
      case 'weekly': {
        const d = weekdays[0] ?? 1;
        const lbl = WEEKDAY_BUTTONS.find((b) => b.value === d)?.label ?? 'Mon';
        return {
          activeDays: [d],
          example: `Appears once a week every ${lbl}.`,
        };
      }
      case 'monthly': {
        const d = Math.min(31, Math.max(1, Number(monthDay) || 1));
        return {
          activeDays: [],
          example: `Appears on day ${d} each month (uses last day of Feb).`,
        };
      }
      case 'flexible':
        return {
          activeDays: [],
          example: 'No fixed schedule — log anytime from Flexible routines.',
        };
    }
  })();

  const handleSave = async () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Enter a routine title');
      return;
    }
    if ((kind === 'weekdays' || kind === 'weekly') && weekdays.length === 0) {
      setError('Select at least one weekday');
      return;
    }
    if (scheduledTime.trim() && !/^\d{2}:\d{2}$/.test(scheduledTime.trim())) {
      setError('Time must be HH:MM (e.g. 07:30)');
      return;
    }
    const parsedDuration = durationStr.trim() ? Number(durationStr.trim()) : null;
    if (
      parsedDuration !== null &&
      (!Number.isInteger(parsedDuration) || parsedDuration < 1 || parsedDuration > 1440)
    ) {
      setError('Duration must be between 1 and 1440 minutes');
      return;
    }
    if (kind === 'every_n_days') {
      const iv = Number(intervalDays);
      if (!Number.isInteger(iv) || iv < 2 || iv > 365) {
        setError('Interval must be between 2 and 365 days');
        return;
      }
    }
    if (kind === 'times_per_week') {
      const tp = Number(timesPerWeek);
      if (!Number.isInteger(tp) || tp < 1 || tp > 21) {
        setError('Times per week must be between 1 and 21');
        return;
      }
    }
    if (kind === 'monthly') {
      const md = Number(monthDay);
      if (!Number.isInteger(md) || md < 1 || md > 31) {
        setError('Day of month must be between 1 and 31');
        return;
      }
    }
    const trimmedRemDate = reminderDate.trim();
    const trimmedRemTime = reminderTime.trim();
    if (trimmedRemDate && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedRemDate)) {
      setError('Start / reminder date must be YYYY-MM-DD');
      return;
    }
    if (trimmedRemTime && !/^\d{2}:\d{2}$/.test(trimmedRemTime)) {
      setError('Reminder time must be HH:MM (e.g. 07:30)');
      return;
    }
    if (trimmedRemTime) {
      await ensureNotificationPermission();
    }
    const input = {
      title: trimmed,
      notes,
      priority,
      scheduled_time: scheduledTime.trim() || undefined,
      reminder_time: trimmedRemTime || (trimmedRemDate ? '09:00' : undefined),
      effective_from: trimmedRemDate || undefined,
      duration_minutes: parsedDuration,
      list_id: listId || null,
      kind,
      weekdays,
      interval_days: kind === 'every_n_days' ? Math.max(2, Number(intervalDays) || 2) : null,
      times_per_week: kind === 'times_per_week' ? Math.max(1, Number(timesPerWeek) || 1) : null,
      month_day: kind === 'monthly' ? Math.min(31, Math.max(1, Number(monthDay) || 1)) : null,
    };

    if (routine) {
      await updateRoutine.mutateAsync({ routine, input });
    } else {
      await createRoutine.mutateAsync(input);
    }
    onClose();
  };

  const inputStyle = [
    styles.input,
    { backgroundColor: palette.bg, borderColor: palette.border, color: palette.text },
  ];

  return (
    <AppModalSheet open={open} title={routine ? 'Edit routine' : 'New routine'} onClose={onClose}>
      <View style={styles.form}>
        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.text }]}>Title</Text>
          <TextInput
            style={inputStyle}
            placeholder="e.g. Evening walk"
            placeholderTextColor={palette.textMuted}
            value={title}
            onChangeText={(v) => {
              setTitle(v);
              if (error) setError(null);
            }}
            autoFocus={!routine}
          />
          {error ? <Text style={[styles.error, { color: palette.danger }]}>{error}</Text> : null}
        </View>

        <View style={[styles.section, { borderTopColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>RECURRENCE</Text>
          <View style={styles.pillRow}>
            {KIND_OPTIONS.map((opt) => {
              const active = kind === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setKind(opt.value)}
                  style={[
                    styles.pill,
                    {
                      borderColor: active ? palette.primary : palette.border,
                      backgroundColor: active ? palette.primarySoft : palette.bg,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? palette.primaryText : palette.textMuted,
                      fontWeight: '600',
                      fontSize: 12,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {kind === 'weekdays' || kind === 'weekly' ? (
            <View style={styles.pillRow}>
              {WEEKDAY_BUTTONS.map((d) => {
                const selected =
                  kind === 'weekly' ? weekdays[0] === d.value : weekdays.includes(d.value);
                return (
                  <Pressable
                    key={d.value}
                    onPress={() => toggleWeekday(d.value)}
                    style={[
                      styles.pill,
                      {
                        borderColor: selected ? palette.primary : palette.border,
                        backgroundColor: selected ? palette.primarySoft : palette.bg,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected ? palette.primaryText : palette.textMuted,
                        fontWeight: '600',
                        fontSize: 12,
                      }}
                    >
                      {d.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {kind === 'every_n_days' ? (
            <TextInput
              style={inputStyle}
              keyboardType="number-pad"
              placeholder="Every N days (e.g. 2)"
              placeholderTextColor={palette.textMuted}
              value={intervalDays}
              onChangeText={setIntervalDays}
            />
          ) : null}

          {kind === 'times_per_week' ? (
            <TextInput
              style={inputStyle}
              keyboardType="number-pad"
              placeholder="Times per week (e.g. 3)"
              placeholderTextColor={palette.textMuted}
              value={timesPerWeek}
              onChangeText={setTimesPerWeek}
            />
          ) : null}

          {kind === 'monthly' ? (
            <TextInput
              style={inputStyle}
              keyboardType="number-pad"
              placeholder="Day of month (1-31)"
              placeholderTextColor={palette.textMuted}
              value={monthDay}
              onChangeText={setMonthDay}
            />
          ) : null}

          <View
            style={[
              styles.previewBox,
              { backgroundColor: palette.bg, borderColor: palette.border },
            ]}
          >
            <View style={styles.previewDays}>
              {WEEKDAY_BUTTONS.map((d) => {
                const active = recurrencePreview.activeDays.includes(d.value);
                return (
                  <View
                    key={d.value}
                    style={[
                      styles.previewDay,
                      {
                        backgroundColor: active ? palette.primarySoft : palette.surface,
                        borderColor: active ? palette.primaryBorder : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '600',
                        color: active ? palette.primaryText : palette.textMuted,
                      }}
                    >
                      {d.label}
                    </Text>
                  </View>
                );
              })}
            </View>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>
              {recurrencePreview.example}
            </Text>
          </View>
        </View>

        <View style={[styles.section, { borderTopColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>
            TIMING &amp; REMINDER
          </Text>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontSize: 12, color: palette.textMuted }}>Time</Text>
              <TimeSelector
                value={scheduledTime}
                onChange={setScheduledTime}
                placeholder="Pick time"
              />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontSize: 12, color: palette.textMuted }}>Duration (min)</Text>
              <TextInput
                style={inputStyle}
                keyboardType="number-pad"
                placeholder="e.g. 20"
                placeholderTextColor={palette.textMuted}
                value={durationStr}
                onChangeText={setDurationStr}
              />
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Bell size={14} color={palette.primaryText} />
              <Text style={{ fontSize: 12, color: palette.textMuted }}>
                Reminder start date &amp; time (optional)
              </Text>
            </View>
            <DateSelector
              value={reminderDate}
              onChange={setReminderDate}
              placeholder="Start date"
            />
            <TimeSelector
              value={reminderTime}
              onChange={setReminderTime}
              placeholder="Reminder time"
            />
          </View>

          {lists.length > 0 ? (
            <View style={styles.pillRow}>
              {lists.map((l) => (
                <Pressable
                  key={l.id}
                  onPress={() => setListId((prev) => (prev === l.id ? '' : l.id))}
                  style={{ opacity: listId === l.id ? 1 : 0.65 }}
                >
                  <AppBadge
                    label={l.name}
                    color={l.color}
                    tone={listId === l.id ? 'primary' : 'neutral'}
                  />
                </Pressable>
              ))}
            </View>
          ) : null}

          <TextInput
            style={[...inputStyle, { minHeight: 64, textAlignVertical: 'top' }]}
            placeholder="Notes (optional)"
            placeholderTextColor={palette.textMuted}
            multiline
            value={notes}
            onChangeText={setNotes}
          />
        </View>

        <View style={styles.actions}>
          <AppButton variant="secondary" title="Cancel" onPress={onClose} />
          <View style={{ flex: 1 }}>
            <AppButton
              variant="primary"
              title={routine ? 'Save changes' : 'Add routine'}
              onPress={() => void handleSave()}
              fullWidth
            />
          </View>
        </View>
      </View>
    </AppModalSheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: SPACING[3] },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600' },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: RADII.input,
    paddingHorizontal: SPACING[3],
    paddingVertical: SPACING[2],
    fontSize: 15,
  },
  error: { fontSize: 13, fontWeight: '500' },
  section: { borderTopWidth: 1, paddingTop: SPACING[3], gap: SPACING[2] },
  sectionTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  row: { flexDirection: 'row', gap: SPACING[2] },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  previewBox: {
    borderWidth: 1,
    borderRadius: RADII.input,
    padding: SPACING[2],
    gap: 6,
  },
  previewDays: { flexDirection: 'row', gap: 4 },
  previewDay: {
    flex: 1,
    height: 24,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', gap: SPACING[2], marginTop: SPACING[2] },
});
