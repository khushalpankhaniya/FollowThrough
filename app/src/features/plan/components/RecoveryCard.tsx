import { useState } from 'react';
import { MoreHorizontal } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppBadge, AppButton, AppCard, AppModalSheet } from '../../../components/AppPrimitives';
import { formatDisplayDate } from '../../../domain/dates';
import { addDays } from '../../../domain/plan';
import type { RecoveryItem } from '../../../domain/recovery';
import { useTheme } from '../../../theme/ThemeProvider';
import { RADII, SPACING } from '../../../theme/tokens';
import { useRoutineActions } from '../../routines/queries';
import { useTaskActions, useUpdateTaskMutation } from '../../tasks/queries';
import type { TaskRow } from '../../tasks/repository';

export function RecoveryCard({
  items,
  todayStr,
  onDismiss,
}: {
  items: RecoveryItem[];
  todayStr: string;
  onDismiss: () => void;
}) {
  const { palette } = useTheme();
  const [reviewAllOpen, setReviewAllOpen] = useState(false);
  const [secondaryTask, setSecondaryTask] = useState<TaskRow | null>(null);
  const [pickingDateTask, setPickingDateTask] = useState<TaskRow | null>(null);
  const [pickedDate, setPickedDate] = useState(todayStr);

  const { toggleComplete, skipTask, deleteTask, moveTask, splitTask } = useTaskActions();
  const updateTask = useUpdateTaskMutation();
  const { completeOccurrence, partialOccurrence, skipOccurrence } = useRoutineActions();

  if (items.length === 0) return null;
  const tomorrowStr = addDays(todayStr, 1);
  const visibleItems = items.slice(0, 3);

  const handleShorten = (task: TaskRow) => {
    const current = task.duration_minutes ?? 30;
    const nextDuration = current <= 1 ? 1 : Math.max(1, Math.floor(current / 2));
    void updateTask.mutateAsync({
      id: task.id,
      patch: { duration_minutes: nextDuration, scheduled_date: todayStr },
    });
  };

  const renderItem = (item: RecoveryItem) => {
    if (item.kind === 'task') {
      const { task } = item;
      return (
        <View
          key={item.id}
          style={[styles.itemBox, { backgroundColor: palette.bg, borderColor: palette.border }]}
        >
          <View style={{ gap: 2 }}>
            <Text style={[styles.itemTitle, { color: palette.text }]}>{task.title}</Text>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>
              From {formatDisplayDate(item.dateStr)}
              {task.duration_minutes ? ` · ${task.duration_minutes}m` : ''}
              {(task.move_count ?? 0) >= 3 ? ' · Moved a few times. Make it smaller?' : ''}
            </Text>
          </View>
          <View style={styles.actionsRow}>
            <AppButton
              variant="secondary"
              title="Today"
              onPress={() => moveTask(task, { scheduled_date: todayStr })}
            />
            <AppButton
              variant="secondary"
              title="Tomorrow"
              onPress={() => moveTask(task, { scheduled_date: tomorrowStr })}
            />
            <Pressable
              onPress={() => setSecondaryTask(task)}
              accessibilityLabel={`More recovery options for ${task.title}`}
              style={styles.moreBtn}
            >
              <MoreHorizontal size={18} color={palette.textMuted} />
            </Pressable>
          </View>
        </View>
      );
    }

    const { routine } = item;
    return (
      <View
        key={item.id}
        style={[styles.itemBox, { backgroundColor: palette.bg, borderColor: palette.border }]}
      >
        <View style={{ gap: 2 }}>
          <Text style={[styles.itemTitle, { color: palette.text }]}>{routine.title}</Text>
          <Text style={{ fontSize: 12, color: palette.textMuted }}>
            Routine · from {formatDisplayDate(item.dateStr)}
          </Text>
        </View>
        <View style={styles.actionsRow}>
          <AppButton
            variant="secondary"
            title="Done"
            onPress={() => completeOccurrence(routine, item.dateStr)}
          />
          <AppButton
            variant="secondary"
            title="Do today"
            onPress={() => {
              skipOccurrence(routine, item.dateStr);
              completeOccurrence(routine, todayStr);
            }}
          />
          <AppButton
            variant="text"
            title="Smaller"
            onPress={() => partialOccurrence(routine, item.dateStr)}
          />
          <AppButton
            variant="text"
            title="Skip"
            onPress={() => skipOccurrence(routine, item.dateStr)}
          />
        </View>
      </View>
    );
  };

  return (
    <>
      <AppCard
        accent="warning"
        style={{
          marginBottom: SPACING[4],
          gap: SPACING[3],
          backgroundColor: palette.recoveryBg,
          borderColor: palette.recoveryAccent,
          borderLeftWidth: 4,
          borderLeftColor: palette.recoveryAccent,
        }}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: palette.text }]}>Still on your list</Text>
            <Text style={{ fontSize: 13, color: palette.textMuted }}>
              These tasks are still waiting. What would you like to do? ({items.length})
            </Text>
          </View>
          <AppButton variant="text" title="Dismiss" onPress={onDismiss} />
        </View>

        <View style={[styles.guide, { backgroundColor: palette.bg, borderColor: palette.border }]}>
          <AppBadge label="1. Need it? → Today" tone="primary" />
          <AppBadge label="2. Defer? → Tomorrow" tone="neutral" />
          <AppBadge label="3. Too big? → ⋯" tone="warning" />
        </View>

        <View style={{ gap: SPACING[2] }}>{visibleItems.map(renderItem)}</View>

        {items.length > 3 ? (
          <AppButton
            variant="secondary"
            fullWidth
            title={`Review all (${items.length})`}
            onPress={() => setReviewAllOpen(true)}
          />
        ) : null}
      </AppCard>

      <AppModalSheet
        open={reviewAllOpen}
        title={`Still on your list (${items.length})`}
        onClose={() => setReviewAllOpen(false)}
      >
        <View style={{ gap: SPACING[2] }}>{items.map(renderItem)}</View>
      </AppModalSheet>

      <AppModalSheet
        open={Boolean(secondaryTask)}
        title={secondaryTask?.title ?? 'More options'}
        onClose={() => setSecondaryTask(null)}
      >
        {secondaryTask ? (
          <View style={{ gap: SPACING[2] }}>
            <AppButton
              variant="secondary"
              fullWidth
              title="Mark as done"
              onPress={() => {
                toggleComplete(secondaryTask);
                setSecondaryTask(null);
              }}
            />
            <AppButton
              variant="secondary"
              fullWidth
              title="Reschedule"
              onPress={() => {
                setPickedDate(todayStr);
                setPickingDateTask(secondaryTask);
                setSecondaryTask(null);
              }}
            />
            <AppButton
              variant="secondary"
              fullWidth
              title="Keep in Inbox"
              onPress={() => {
                moveTask(secondaryTask, { scheduled_date: null });
                setSecondaryTask(null);
              }}
            />
            <AppButton
              variant="secondary"
              fullWidth
              title="Shorten duration & move to Today"
              onPress={() => {
                handleShorten(secondaryTask);
                setSecondaryTask(null);
              }}
            />
            <AppButton
              variant="secondary"
              fullWidth
              title="Split into Part 1 & Part 2"
              onPress={() => {
                splitTask(secondaryTask, todayStr, tomorrowStr);
                setSecondaryTask(null);
              }}
            />
            <AppButton
              variant="secondary"
              fullWidth
              title="Skip"
              onPress={() => {
                skipTask(secondaryTask);
                setSecondaryTask(null);
              }}
            />
            <AppButton
              variant="danger"
              fullWidth
              title="Delete"
              onPress={() => {
                deleteTask(secondaryTask);
                setSecondaryTask(null);
              }}
            />
          </View>
        ) : null}
      </AppModalSheet>

      <AppModalSheet
        open={Boolean(pickingDateTask)}
        title="Reschedule task"
        onClose={() => setPickingDateTask(null)}
      >
        {pickingDateTask ? (
          <View style={{ gap: SPACING[3] }}>
            <TextInput
              style={{
                minHeight: 44,
                borderWidth: 1,
                borderColor: palette.border,
                borderRadius: RADII.input,
                paddingHorizontal: SPACING[3],
                color: palette.text,
                backgroundColor: palette.bg,
              }}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={palette.textMuted}
              value={pickedDate}
              onChangeText={setPickedDate}
            />
            <AppButton
              variant="primary"
              fullWidth
              title="Move task"
              onPress={() => {
                if (pickedDate.trim()) {
                  moveTask(pickingDateTask, { scheduled_date: pickedDate.trim() });
                }
                setPickingDateTask(null);
              }}
            />
          </View>
        ) : null}
      </AppModalSheet>
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 16, fontWeight: '700' },
  guide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    padding: SPACING[2],
    borderRadius: RADII.input,
    borderWidth: 1,
  },
  itemBox: {
    borderWidth: 1,
    borderRadius: RADII.input,
    padding: SPACING[3],
    gap: SPACING[2],
  },
  itemTitle: { fontSize: 15, fontWeight: '600' },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  moreBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
