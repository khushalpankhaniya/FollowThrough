import { BottomSheet, Button } from '../../../components';
import { formatLocalDate } from '../../../domain/dates';
import { useTaskActions } from '../../tasks/queries';
import type { TaskRow } from '../../tasks/repository';

export interface LightDayMoveSheetProps {
  open: boolean;
  onClose: () => void;
  tasks: TaskRow[];
}

function getTomorrowStr(): string {
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return formatLocalDate(tomorrow);
}

export function LightDayMoveSheet({ open, onClose, tasks }: LightDayMoveSheetProps) {
  const { moveTask } = useTaskActions();
  const openTasks = tasks.filter((t) => t.status === 'open');
  const tomorrowStr = getTomorrowStr();

  return (
    <BottomSheet open={open} title="Make room for today" onClose={onClose}>
      {openTasks.length === 0 ? (
        <p style={{ margin: 0, color: 'var(--ft-text-muted)' }}>
          No open tasks left to move from today.
        </p>
      ) : (
        <div className="ft-stack">
          <p style={{ margin: '0 0 var(--ft-space-2)', color: 'var(--ft-text-muted)' }}>
            Choose items to move to tomorrow or keep in Inbox. Nothing moves automatically.
          </p>
          {openTasks.map((task) => (
            <div key={task.id} className="ft-item-row">
              <div className="ft-item-row__body">
                <p className="ft-item-row__title">{task.title}</p>
                {task.duration_minutes ? (
                  <span className="ft-item-row__meta">{task.duration_minutes}m</span>
                ) : null}
              </div>
              <Button
                variant="secondary"
                onClick={() => moveTask(task, { scheduled_date: tomorrowStr })}
              >
                Tomorrow
              </Button>
              <Button variant="text" onClick={() => moveTask(task, { scheduled_date: null })}>
                Inbox
              </Button>
            </div>
          ))}
        </div>
      )}
    </BottomSheet>
  );
}
