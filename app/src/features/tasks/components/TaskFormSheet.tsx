import { useEffect, useState } from 'react';
import { Bell, Plus, Trash2 } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppBadge, AppButton, AppModalSheet } from '../../../components/AppPrimitives';
import { DateSelector, TimeSelector } from '../../../components/DateTimeSelectors';
import { formatDisplayDate, formatDisplayTime, formatLocalDate, formatLocalTime } from '../../../domain/dates';
import { createUuid } from '../../../lib/uuid';
import { useTheme } from '../../../theme/ThemeProvider';
import { RADII, SPACING } from '../../../theme/tokens';
import { useListsQuery } from '../../lists/queries';
import { ensureNotificationPermission } from '../../notifications/scheduler';
import { useCreateTaskMutation, useUpdateTaskMutation } from '../queries';
import type { TaskRow } from '../repository';

interface ChecklistStep {
  id: string;
  text: string;
  done: boolean;
}

function parseChecklist(raw: unknown): ChecklistStep[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (s): s is ChecklistStep =>
      Boolean(s) && typeof s === 'object' && typeof (s as ChecklistStep).text === 'string',
  );
}

export function TaskFormSheet({
  open,
  task,
  defaultDate = '',
  defaultListId = '',
  onClose,
}: {
  open: boolean;
  task?: TaskRow | null;
  defaultDate?: string;
  defaultListId?: string;
  onClose: () => void;
}) {
  const { palette } = useTheme();
  const { data: lists = [] } = useListsQuery();
  const createTask = useCreateTaskMutation();
  const updateTask = useUpdateTaskMutation();

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<'low' | 'normal' | 'high'>('normal');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [reminderTime, setReminderTime] = useState('');
  const [durationStr, setDurationStr] = useState('');
  const [listId, setListId] = useState('');
  const [checklist, setChecklist] = useState<ChecklistStep[]>([]);
  const [newStep, setNewStep] = useState('');
  const [showDetails, setShowDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (task) {
      setShowDetails(true);
      setTitle(task.title);
      setNotes(task.notes ?? '');
      setPriority(task.priority);
      setScheduledDate(task.scheduled_date ?? '');
      setScheduledTime(task.scheduled_time ?? '');
      if (task.reminder_at) {
        const remDt = new Date(task.reminder_at.replace(' ', 'T'));
        if (!Number.isNaN(remDt.getTime())) {
          setReminderDate(formatLocalDate(remDt));
          setReminderTime(formatLocalTime(remDt));
        } else {
          setReminderDate('');
          setReminderTime('');
        }
      } else {
        setReminderDate('');
        setReminderTime('');
      }
      setDurationStr(task.duration_minutes ? String(task.duration_minutes) : '');
      setListId(task.list_id ?? '');
      setChecklist(parseChecklist(task.checklist));
    } else {
      setShowDetails(Boolean(defaultDate));
      setTitle('');
      setNotes('');
      setPriority('normal');
      setScheduledDate(defaultDate);
      setScheduledTime('');
      setReminderDate('');
      setReminderTime('');
      setDurationStr('');
      setListId(defaultListId);
      setChecklist([]);
    }
    setNewStep('');
  }, [open, task, defaultDate, defaultListId]);

  const handleAddStep = () => {
    const trimmed = newStep.trim();
    if (!trimmed) return;
    setChecklist((prev) => [...prev, { id: createUuid(), text: trimmed, done: false }]);
    setNewStep('');
  };

  const handleSave = async () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Enter a task title');
      return;
    }

    if (scheduledDate.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate.trim())) {
      setError('Planned date must be YYYY-MM-DD');
      return;
    }

    if (scheduledTime.trim() && !scheduledDate.trim()) {
      setError('Pick a planned date before setting a time');
      return;
    }

    if (scheduledTime.trim() && !/^\d{2}:\d{2}$/.test(scheduledTime.trim())) {
      setError('Time must be HH:MM (e.g. 09:30)');
      return;
    }

    const parsedDuration =
      durationStr.trim() === '' ? null : Number(durationStr.trim());
    if (
      parsedDuration !== null &&
      (!Number.isInteger(parsedDuration) || parsedDuration < 1 || parsedDuration > 1440)
    ) {
      setError('Duration must be between 1 and 1440 minutes');
      return;
    }

    let reminderAt: string | null = null;
    const trimmedRemDate = reminderDate.trim();
    const trimmedRemTime = reminderTime.trim();
    if (trimmedRemDate && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedRemDate)) {
      setError('Reminder date must be YYYY-MM-DD');
      return;
    }
    if (trimmedRemTime && !/^\d{2}:\d{2}$/.test(trimmedRemTime)) {
      setError('Reminder time must be HH:MM (e.g. 09:00)');
      return;
    }
    if (trimmedRemDate || trimmedRemTime) {
      const targetDate = trimmedRemDate || scheduledDate.trim() || formatLocalDate(new Date());
      const targetTime = trimmedRemTime || '09:00';
      const [ry, rm, rd] = targetDate.split('-').map(Number);
      const [rh, rmin] = targetTime.split(':').map(Number);
      const remDt = new Date(ry, rm - 1, rd, rh, rmin, 0, 0);
      if (Number.isNaN(remDt.getTime())) {
        setError('Invalid reminder date or time');
        return;
      }
      await ensureNotificationPermission();
      reminderAt = remDt.toISOString();
    }

    if (task) {
      await updateTask.mutateAsync({
        id: task.id,
        patch: {
          title: trimmed,
          notes: notes.trim() || null,
          priority,
          scheduled_date: scheduledDate.trim() || null,
          scheduled_time: scheduledDate.trim() && scheduledTime.trim() ? scheduledTime.trim() : null,
          reminder_at: reminderAt,
          duration_minutes: parsedDuration,
          list_id: listId || null,
          checklist: checklist as unknown as TaskRow['checklist'],
        },
      });
    } else {
      await createTask.mutateAsync({
        title: trimmed,
        notes,
        priority,
        scheduled_date: scheduledDate.trim() || null,
        scheduled_time: scheduledTime.trim() || null,
        reminder_at: reminderAt,
        duration_minutes: parsedDuration,
        list_id: listId || null,
        checklist,
      });
    }
    onClose();
  };

  const inputStyle = [
    styles.input,
    {
      backgroundColor: palette.bg,
      borderColor: palette.border,
      color: palette.text,
    },
  ];

  const detailsVisible = Boolean(task) || showDetails;

  return (
    <AppModalSheet open={open} title={task ? 'Task details' : 'Quick Add'} onClose={onClose}>
      <View style={styles.form}>
        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.text }]}>Title</Text>
          <TextInput
            style={inputStyle}
            placeholder="What needs to be done?"
            placeholderTextColor={palette.textMuted}
            value={title}
            onChangeText={(v) => {
              setTitle(v);
              if (error) setError(null);
            }}
            autoFocus={!task}
            returnKeyType="done"
          />
          {error ? <Text style={[styles.error, { color: palette.danger }]}>{error}</Text> : null}
        </View>

        {!task && !showDetails ? (
          <AppButton
            variant="text"
            title="+ Add details (date, time, reminder, category)"
            onPress={() => setShowDetails(true)}
          />
        ) : null}

        {detailsVisible ? (
          <>
            <View style={[styles.section, { borderTopColor: palette.border }]}>
              <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>SCHEDULE</Text>
              <DateSelector
                value={scheduledDate}
                onChange={(next) => {
                  setScheduledDate(next);
                  if (!next) setScheduledTime('');
                }}
                placeholder="Planned date"
              />

              <View style={styles.row}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.subLabel, { color: palette.textMuted }]}>Time</Text>
                  <TimeSelector
                    value={scheduledTime}
                    onChange={setScheduledTime}
                    placeholder="Pick time"
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.subLabel, { color: palette.textMuted }]}>
                    Duration (min)
                  </Text>
                  <TextInput
                    style={inputStyle}
                    placeholder="e.g. 25"
                    placeholderTextColor={palette.textMuted}
                    keyboardType="number-pad"
                    value={durationStr}
                    onChangeText={setDurationStr}
                  />
                </View>
              </View>

              <View style={styles.field}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Bell size={14} color={palette.primaryText} />
                  <Text style={[styles.subLabel, { color: palette.textMuted }]}>
                    Reminder
                  </Text>
                </View>
                <View style={styles.pillRow}>
                  {[
                    { label: 'No reminder', offset: null },
                    { label: 'At time', offset: 0 },
                    { label: '10m before', offset: 10 },
                    { label: '30m before', offset: 30 },
                    { label: '1h before', offset: 60 },
                  ].map((preset) => (
                    <Pressable
                      key={preset.label}
                      onPress={() => {
                        if (preset.offset === null) {
                          setReminderDate('');
                          setReminderTime('');
                          return;
                        }
                        const baseDate = scheduledDate.trim() || formatLocalDate(new Date());
                        const baseTime = scheduledTime.trim() || '09:00';
                        const [by, bm, bd] = baseDate.split('-').map(Number);
                        const [bh, bmin] = baseTime.split(':').map(Number);
                        const dt = new Date(by, bm - 1, bd, bh, bmin, 0, 0);
                        dt.setMinutes(dt.getMinutes() - preset.offset);
                        setReminderDate(formatLocalDate(dt));
                        setReminderTime(formatLocalTime(dt));
                      }}
                      style={[
                        styles.pill,
                        {
                          borderColor:
                            preset.offset === null && !reminderDate && !reminderTime
                              ? palette.primary
                              : palette.border,
                          backgroundColor:
                            preset.offset === null && !reminderDate && !reminderTime
                              ? palette.primarySoft
                              : palette.bg,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '600',
                          color:
                            preset.offset === null && !reminderDate && !reminderTime
                              ? palette.primaryText
                              : palette.textMuted,
                        }}
                      >
                        {preset.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <DateSelector
                  value={reminderDate}
                  onChange={setReminderDate}
                  placeholder="Reminder date"
                />
                <TimeSelector
                  value={reminderTime}
                  onChange={setReminderTime}
                  placeholder="Reminder time"
                />
                {reminderDate && /^\d{2}:\d{2}$/.test(reminderTime) ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: RADII.input,
                      backgroundColor: palette.primarySoft,
                    }}
                  >
                    <Bell size={13} color={palette.primaryText} />
                    <Text style={{ fontSize: 12, fontWeight: '600', color: palette.primaryText }}>
                      Remind me · {formatDisplayDate(reminderDate)} · {formatDisplayTime(reminderTime)}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            <View style={[styles.section, { borderTopColor: palette.border }]}>
              <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>ORGANIZATION</Text>
              <View style={styles.pillRow}>
                {(['low', 'normal', 'high'] as const).map((p) => {
                  const active = priority === p;
                  return (
                    <Pressable
                      key={p}
                      onPress={() => setPriority(p)}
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
                          fontSize: 13,
                        }}
                      >
                        {p.charAt(0).toUpperCase() + p.slice(1)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {lists.length > 0 ? (
                <View style={styles.pillRow}>
                  <Pressable
                    onPress={() => setListId('')}
                    style={[
                      styles.pill,
                      {
                        borderColor: listId === '' ? palette.primary : palette.border,
                        backgroundColor: listId === '' ? palette.primarySoft : palette.bg,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: listId === '' ? palette.primaryText : palette.textMuted,
                        fontWeight: '600',
                        fontSize: 13,
                      }}
                    >
                      Inbox
                    </Text>
                  </Pressable>
                  {lists.map((l) => {
                    const active = listId === l.id;
                    return (
                      <Pressable
                        key={l.id}
                        onPress={() => setListId(l.id)}
                        style={{ opacity: active ? 1 : 0.65 }}
                      >
                        <AppBadge label={l.name} color={l.color} tone={active ? 'primary' : 'neutral'} />
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              <TextInput
                style={[...inputStyle, { minHeight: 72, textAlignVertical: 'top' }]}
                placeholder="Notes (optional)"
                placeholderTextColor={palette.textMuted}
                multiline
                value={notes}
                onChangeText={setNotes}
              />
            </View>

            <View style={[styles.section, { borderTopColor: palette.border }]}>
              <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>SUBTASKS</Text>
              {checklist.map((step) => (
                <View
                  key={step.id}
                  style={[styles.stepRow, { borderColor: palette.border, backgroundColor: palette.bg }]}
                >
                  <Pressable
                    style={{ flex: 1 }}
                    onPress={() =>
                      setChecklist((prev) =>
                        prev.map((s) => (s.id === step.id ? { ...s, done: !s.done } : s)),
                      )
                    }
                  >
                    <Text
                      style={{
                        color: step.done ? palette.textMuted : palette.text,
                        textDecorationLine: step.done ? 'line-through' : 'none',
                      }}
                    >
                      {step.done ? '☑ ' : '☐ '}
                      {step.text}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setChecklist((prev) => prev.filter((s) => s.id !== step.id))}
                    style={{ padding: 6 }}
                  >
                    <Trash2 size={16} color={palette.textMuted} />
                  </Pressable>
                </View>
              ))}
              <View style={styles.row}>
                <TextInput
                  style={[...inputStyle, { flex: 1 }]}
                  placeholder="Add subtask…"
                  placeholderTextColor={palette.textMuted}
                  value={newStep}
                  onChangeText={setNewStep}
                  onSubmitEditing={handleAddStep}
                />
                <AppButton
                  variant="secondary"
                  title="Add"
                  onPress={handleAddStep}
                  icon={<Plus size={16} color={palette.text} />}
                />
              </View>
            </View>
          </>
        ) : null}

        <View style={styles.actions}>
          <AppButton variant="secondary" title="Cancel" onPress={onClose} />
          <View style={{ flex: 1 }}>
            <AppButton
              variant="primary"
              title={task ? 'Save changes' : 'Add task'}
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
  subLabel: { fontSize: 12, fontWeight: '600' },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: RADII.input,
    paddingHorizontal: SPACING[3],
    paddingVertical: SPACING[2],
    fontSize: 15,
  },
  error: { fontSize: 13, fontWeight: '500' },
  section: {
    borderTopWidth: 1,
    paddingTop: SPACING[3],
    gap: SPACING[2],
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[2],
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING[2],
    alignItems: 'center',
  },
  pill: {
    paddingHorizontal: SPACING[3],
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.input,
    paddingHorizontal: SPACING[3],
    paddingVertical: SPACING[2],
    gap: SPACING[2],
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING[2],
    marginTop: SPACING[2],
  },
});
