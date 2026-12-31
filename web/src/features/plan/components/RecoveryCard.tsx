import { useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { BottomSheet, Button } from '../../../components';
import { formatDisplayDate } from '../../../domain/dates';
import { addDays } from '../../../domain/plan';
import type { RecoveryItem } from '../../../domain/recovery';
import { useRoutineActions } from '../../routines/queries';
import { useTaskActions, useUpdateTaskMutation } from '../../tasks/queries';
import type { TaskRow } from '../../tasks/repository';

export interface RecoveryCardProps {
  items: RecoveryItem[];
  todayStr: string;
  onDismiss: () => void;
}

export function RecoveryCard({ items, todayStr, onDismiss }: RecoveryCardProps) {
  const [reviewAllOpen, setReviewAllOpen] = useState(false);
  const [pickingDateTask, setPickingDateTask] = useState<TaskRow | null>(null);
  const [pickedDate, setPickedDate] = useState(todayStr);
  const [secondaryTask, setSecondaryTask] = useState<TaskRow | null>(null);

  const { toggleComplete, skipTask, deleteTask, moveTask, splitTask } = useTaskActions();
  const updateTask = useUpdateTaskMutation();
  const { completeOccurrence, partialOccurrence, skipOccurrence } = useRoutineActions();

  if (items.length === 0) return null;

  const tomorrowStr = addDays(todayStr, 1);
  const visibleItems = items.slice(0, 3);
  const hasMore = items.length > 3;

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
        <div key={item.id} className="ft-recovery-item">
          <div>
            <p className="ft-item-row__title">{task.title}</p>
            <span className="ft-item-row__meta">
              From {formatDisplayDate(item.dateStr)}
              {task.duration_minutes ? ` · ${task.duration_minutes}m` : ''}
              {(task.move_count ?? 0) >= 3 ? ' · Moved a few times. Make it smaller?' : ''}
            </span>
          </div>
          <div className="ft-recovery-item__actions">
            <Button
              variant="secondary"
              onClick={() => moveTask(task, { scheduled_date: todayStr })}
            >
              Today
            </Button>
            <Button
              variant="secondary"
              onClick={() => moveTask(task, { scheduled_date: tomorrowStr })}
            >
              Tomorrow
            </Button>
            <button
              type="button"
              className="ft-icon-btn"
              aria-label={`More recovery options for ${task.title}`}
              title="More options"
              onClick={() => setSecondaryTask(task)}
            >
              <MoreHorizontal size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      );
    }

    const { routine } = item;
    return (
      <div key={item.id} className="ft-recovery-item">
        <div>
          <p className="ft-item-row__title">{routine.title}</p>
          <span className="ft-item-row__meta">
            Routine · from {formatDisplayDate(item.dateStr)}
          </span>
        </div>
        <div className="ft-recovery-item__actions">
          <Button
            variant="secondary"
            onClick={() => completeOccurrence(routine, item.dateStr)}
          >
            Done
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              skipOccurrence(routine, item.dateStr);
              completeOccurrence(routine, todayStr);
            }}
          >
            Do today
          </Button>
          <Button variant="text" onClick={() => partialOccurrence(routine, item.dateStr)}>
            Smaller
          </Button>
          <Button variant="text" onClick={() => skipOccurrence(routine, item.dateStr)}>
            Skip
          </Button>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="ft-recovery-card" aria-label="Still on your list">
        <div className="ft-recovery-card__header">
          <div>
            <h2 className="ft-recovery-card__title">Still on your list</h2>
            <span className="ft-section-meta">
              These tasks are still waiting. What would you like to do? ({items.length})
            </span>
          </div>
          <Button variant="text" onClick={onDismiss}>
            Dismiss
          </Button>
        </div>

        <div className="ft-recovery-guide" aria-label="Recovery guide">
          <span className="ft-recovery-guide__step">
            <span className="ft-badge ft-badge--primary">1</span> Need it now? → <strong>Today</strong>
          </span>
          <span className="ft-recovery-guide__step">
            <span className="ft-badge ft-badge--neutral">2</span> Defer? → <strong>Tomorrow</strong>
          </span>
          <span className="ft-recovery-guide__step">
            <span className="ft-badge ft-badge--warning">3</span> Too big? → <strong>More (⋯)</strong>
          </span>
        </div>

        <div className="ft-stack">{visibleItems.map(renderItem)}</div>

        {hasMore ? (
          <div style={{ marginTop: 'var(--ft-space-3)' }}>
            <Button variant="secondary" fullWidth onClick={() => setReviewAllOpen(true)}>
              Review all ({items.length})
            </Button>
          </div>
        ) : null}
      </div>

      <BottomSheet
        open={reviewAllOpen}
        title={`Still on your list (${items.length})`}
        onClose={() => setReviewAllOpen(false)}
      >
        <div className="ft-stack">{items.map(renderItem)}</div>
      </BottomSheet>

      <BottomSheet
        open={Boolean(secondaryTask)}
        title={secondaryTask ? secondaryTask.title : 'More options'}
        onClose={() => setSecondaryTask(null)}
      >
        {secondaryTask ? (
          <div className="ft-action-list">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                toggleComplete(secondaryTask);
                setSecondaryTask(null);
              }}
            >
              Mark as done
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setPickedDate(todayStr);
                setPickingDateTask(secondaryTask);
                setSecondaryTask(null);
              }}
            >
              Reschedule
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                moveTask(secondaryTask, { scheduled_date: null });
                setSecondaryTask(null);
              }}
            >
              Keep in Inbox
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                handleShorten(secondaryTask);
                setSecondaryTask(null);
              }}
            >
              Shorten duration &amp; move to Today
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                splitTask(secondaryTask, todayStr, tomorrowStr);
                setSecondaryTask(null);
              }}
            >
              Split into Part 1 &amp; Part 2
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                skipTask(secondaryTask);
                setSecondaryTask(null);
              }}
            >
              Skip
            </Button>
            <Button
              variant="danger"
              fullWidth
              onClick={() => {
                deleteTask(secondaryTask);
                setSecondaryTask(null);
              }}
            >
              Delete
            </Button>
          </div>
        ) : null}
      </BottomSheet>

      <BottomSheet
        open={Boolean(pickingDateTask)}
        title="Reschedule task"
        onClose={() => setPickingDateTask(null)}
      >
        {pickingDateTask ? (
          <div className="ft-form">
            <div className="ft-field">
              <label className="ft-label" htmlFor="recovery-pick-date">
                Choose date
              </label>
              <input
                id="recovery-pick-date"
                type="date"
                className="ft-input"
                value={pickedDate}
                onChange={(e) => setPickedDate(e.target.value)}
              />
            </div>
            <div className="ft-form__actions">
              <Button variant="secondary" onClick={() => setPickingDateTask(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (pickedDate) {
                    moveTask(pickingDateTask, { scheduled_date: pickedDate });
                  }
                  setPickingDateTask(null);
                }}
              >
                Move task
              </Button>
            </div>
          </div>
        ) : null}
      </BottomSheet>
    </>
  );
}
