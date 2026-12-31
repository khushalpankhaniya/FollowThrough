import { StyleSheet, Text, View } from 'react-native';
import { AppButton, AppModalSheet } from '../../../components/AppPrimitives';
import { formatLocalDate } from '../../../domain/dates';
import { addDays } from '../../../domain/plan';
import { useTheme } from '../../../theme/ThemeProvider';
import { SPACING } from '../../../theme/tokens';
import { useFocusActions } from '../../plan/queries';
import { useTaskActions } from '../queries';
import type { TaskRow } from '../repository';

export function TaskActionSheet({
  task,
  onClose,
  onEdit,
}: {
  task: TaskRow | null;
  onClose: () => void;
  onEdit: (task: TaskRow) => void;
}) {
  const { palette } = useTheme();
  const { skipTask, archiveTask, restoreTask, deleteTask, moveTask } = useTaskActions();
  const { pinToFocus } = useFocusActions();

  if (!task) return null;

  const todayStr = formatLocalDate(new Date());
  const tomorrowStr = addDays(todayStr, 1);

  return (
    <AppModalSheet open={Boolean(task)} title={task.title} onClose={onClose}>
      <View style={styles.container}>
        <View style={styles.group}>
          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>SCHEDULE</Text>
          {task.scheduled_date === todayStr && task.status === 'open' ? (
            <AppButton
              variant="secondary"
              fullWidth
              title="Pin to Focus"
              onPress={() => {
                pinToFocus({ planDate: todayStr, taskId: task.id, title: task.title });
                onClose();
              }}
            />
          ) : null}
          {task.scheduled_date !== todayStr ? (
            <AppButton
              variant="secondary"
              fullWidth
              title="Move to Today"
              onPress={() => {
                moveTask(task, { scheduled_date: todayStr });
                onClose();
              }}
            />
          ) : null}
          {task.scheduled_date !== tomorrowStr ? (
            <AppButton
              variant="secondary"
              fullWidth
              title="Move to Tomorrow"
              onPress={() => {
                moveTask(task, { scheduled_date: tomorrowStr });
                onClose();
              }}
            />
          ) : null}
          {task.scheduled_date !== null ? (
            <AppButton
              variant="secondary"
              fullWidth
              title="Keep in Inbox"
              onPress={() => {
                moveTask(task, { scheduled_date: null });
                onClose();
              }}
            />
          ) : null}
        </View>

        <View style={[styles.group, { borderTopColor: palette.border, borderTopWidth: 1, paddingTop: SPACING[3] }]}>
          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>MANAGE</Text>
          <AppButton
            variant="secondary"
            fullWidth
            title="Edit details"
            onPress={() => {
              onClose();
              onEdit(task);
            }}
          />
        </View>

        <View style={[styles.group, { borderTopColor: palette.border, borderTopWidth: 1, paddingTop: SPACING[3] }]}>
          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>OTHER ACTIONS</Text>
          {task.status === 'open' ? (
            <AppButton
              variant="secondary"
              fullWidth
              title="Skip"
              onPress={() => {
                skipTask(task);
                onClose();
              }}
            />
          ) : null}
          {task.archived_at ? (
            <AppButton
              variant="secondary"
              fullWidth
              title="Restore from Archive"
              onPress={() => {
                restoreTask(task);
                onClose();
              }}
            />
          ) : (
            <AppButton
              variant="secondary"
              fullWidth
              title="Archive"
              onPress={() => {
                archiveTask(task);
                onClose();
              }}
            />
          )}
          <AppButton
            variant="danger"
            fullWidth
            title="Delete"
            onPress={() => {
              deleteTask(task);
              onClose();
            }}
          />
        </View>
      </View>
    </AppModalSheet>
  );
}

const styles = StyleSheet.create({
  container: { gap: SPACING[3] },
  group: { gap: SPACING[2] },
  groupLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
});
