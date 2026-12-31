import {
  CheckCircle2,
  Minimize2,
  Pause,
  Pencil,
  Pin,
  Play,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { BottomSheet } from '../../../components';
import { formatLocalDate } from '../../../domain/dates';
import { useFocusActions } from '../../plan/queries';
import { useRoutineActions } from '../queries';
import type { RoutineRow } from '../repository';

export interface RoutineActionSheetProps {
  routine: RoutineRow | null;
  onClose: () => void;
  onEdit: (routine: RoutineRow) => void;
}

export function RoutineActionSheet({ routine, onClose, onEdit }: RoutineActionSheetProps) {
  const { togglePause, skipOccurrence, completeOccurrence, partialOccurrence, deleteRoutine } =
    useRoutineActions();
  const { pinToFocus } = useFocusActions();

  if (!routine) return null;

  const today = formatLocalDate(new Date());

  return (
    <BottomSheet open={Boolean(routine)} title={routine.title} onClose={onClose}>
      <div className="ft-stack" style={{ gap: 'var(--ft-space-3)' }}>
        <div className="ft-menu-group">
          <span className="ft-menu-group__label">Log activity</span>
          <button
            type="button"
            className="ft-action-menu-btn ft-action-menu-btn--primary"
            onClick={() => {
              completeOccurrence(routine, today);
              onClose();
            }}
          >
            <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />
            Log session for today
          </button>

          <button
            type="button"
            className="ft-action-menu-btn"
            onClick={() => {
              partialOccurrence(routine, today);
              onClose();
            }}
          >
            <Minimize2 size={16} strokeWidth={2} aria-hidden="true" />
            Make it smaller (partial)
          </button>
        </div>

        <div className="ft-menu-group">
          <span className="ft-menu-group__label">Schedule &amp; control</span>
          {!routine.paused_at ? (
            <button
              type="button"
              className="ft-action-menu-btn"
              onClick={() => {
                pinToFocus({ planDate: today, routineId: routine.id, title: routine.title });
                onClose();
              }}
            >
              <Pin size={16} strokeWidth={2} aria-hidden="true" />
              Pin to Focus
            </button>
          ) : null}

          <button
            type="button"
            className="ft-action-menu-btn"
            onClick={() => {
              skipOccurrence(routine, today);
              onClose();
            }}
          >
            <SkipForward size={16} strokeWidth={2} aria-hidden="true" />
            Skip today&apos;s occurrence
          </button>

          <button
            type="button"
            className="ft-action-menu-btn"
            onClick={() => {
              togglePause(routine);
              onClose();
            }}
          >
            {routine.paused_at ? (
              <Play size={16} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Pause size={16} strokeWidth={2} aria-hidden="true" />
            )}
            {routine.paused_at ? 'Resume routine' : 'Pause routine'}
          </button>
        </div>

        <div className="ft-menu-group">
          <span className="ft-menu-group__label">Manage</span>
          <button
            type="button"
            className="ft-action-menu-btn"
            onClick={() => {
              onClose();
              onEdit(routine);
            }}
          >
            <Pencil size={16} strokeWidth={2} aria-hidden="true" />
            Edit routine
          </button>

          <button
            type="button"
            className="ft-action-menu-btn ft-action-menu-btn--danger"
            onClick={() => {
              deleteRoutine(routine);
              onClose();
            }}
          >
            <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
            Delete routine
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
