import { StyleSheet, Text, View } from 'react-native';
import { AppButton, AppModalSheet } from '../../../components/AppPrimitives';
import { formatLocalDate } from '../../../domain/dates';
import { useTheme } from '../../../theme/ThemeProvider';
import { SPACING } from '../../../theme/tokens';
import { useFocusActions } from '../../plan/queries';
import { useRoutineActions } from '../queries';
import type { RoutineRow } from '../repository';

export function RoutineActionSheet({
  routine,
  onClose,
  onEdit,
}: {
  routine: RoutineRow | null;
  onClose: () => void;
  onEdit: (routine: RoutineRow) => void;
}) {
  const { palette } = useTheme();
  const { togglePause, skipOccurrence, completeOccurrence, partialOccurrence, deleteRoutine } =
    useRoutineActions();
  const { pinToFocus } = useFocusActions();

  if (!routine) return null;
  const today = formatLocalDate(new Date());

  return (
    <AppModalSheet open={Boolean(routine)} title={routine.title} onClose={onClose}>
      <View style={styles.container}>
        <View style={styles.group}>
          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>LOG TODAY</Text>
          <AppButton
            variant="primary"
            fullWidth
            title="Log session for today"
            onPress={() => {
              completeOccurrence(routine, today);
              onClose();
            }}
          />
          <AppButton
            variant="secondary"
            fullWidth
            title="Make it smaller (partial)"
            onPress={() => {
              partialOccurrence(routine, today);
              onClose();
            }}
          />
        </View>

        <View
          style={[
            styles.group,
            { borderTopColor: palette.border, borderTopWidth: 1, paddingTop: SPACING[3] },
          ]}
        >
          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>
            SCHEDULE &amp; STATUS
          </Text>
          {!routine.paused_at ? (
            <AppButton
              variant="secondary"
              fullWidth
              title="Pin to Focus"
              onPress={() => {
                pinToFocus({ planDate: today, routineId: routine.id, title: routine.title });
                onClose();
              }}
            />
          ) : null}
          <AppButton
            variant="secondary"
            fullWidth
            title="Skip today's occurrence"
            onPress={() => {
              skipOccurrence(routine, today);
              onClose();
            }}
          />
          <AppButton
            variant="secondary"
            fullWidth
            title={routine.paused_at ? 'Resume routine' : 'Pause routine'}
            onPress={() => {
              togglePause(routine);
              onClose();
            }}
          />
        </View>

        <View
          style={[
            styles.group,
            { borderTopColor: palette.border, borderTopWidth: 1, paddingTop: SPACING[3] },
          ]}
        >
          <Text style={[styles.groupLabel, { color: palette.textMuted }]}>OTHER ACTIONS</Text>
          <AppButton
            variant="secondary"
            fullWidth
            title="Edit routine"
            onPress={() => {
              onClose();
              onEdit(routine);
            }}
          />
          <AppButton
            variant="danger"
            fullWidth
            title="Delete routine"
            onPress={() => {
              deleteRoutine(routine);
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
