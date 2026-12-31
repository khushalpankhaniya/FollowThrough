import { useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Calendar,
  CalendarDays,
  Inbox,
  Pencil,
  Pin,
  SkipForward,
  Split,
  Trash2,
} from 'lucide-react';
import { BottomSheet, Button, Select } from '../../../components';
import { formatLocalDate } from '../../../domain/dates';
import { addDays } from '../../../domain/plan';
import { useListsQuery } from '../../lists/queries';
import { useFocusActions } from '../../plan/queries';
import { useTaskActions } from '../queries';
import type { TaskRow } from '../repository';

export interface TaskActionSheetProps {
  task: TaskRow | null;
  onClose: () => void;
  onEdit: (task: TaskRow) => void;
}

export function TaskActionSheet({ task, onClose, onEdit }: TaskActionSheetProps) {
  const { data: lists = [] } = useListsQuery();
  const { skipTask, archiveTask, restoreTask, deleteTask, moveTask, splitTask } = useTaskActions();
  const { pinToFocus } = useFocusActions();
  const [pickingDate, setPickingDate] = useState(false);
  const [chosenDate, setChosenDate] = useState(() => formatLocalDate(new Date()));

  if (!task) return null;

  const todayStr = formatLocalDate(new Date());
  const tomorrowStr = addDays(todayStr, 1);

  return (
    <BottomSheet
      open={Boolean(task)}
      title={task.title}
      onClose={() => {
        setPickingDate(false);
        onClose();
      }}
    >
      <div className="ft-stack" style={{ gap: 'var(--ft-space-3)' }}>
        <div className="ft-menu-group">
          <span className="ft-menu-group__label">Schedule</span>
          {task.scheduled_date !== todayStr ? (
            <button
              type="button"
              className="ft-action-menu-btn"
              onClick={() => {
                moveTask(task, { scheduled_date: todayStr });
                onClose();
              }}
            >
              <Calendar size={16} strokeWidth={2} aria-hidden="true" />
              Today
            </button>
          ) : null}

          {task.scheduled_date !== tomorrowStr ? (
            <button
              type="button"
              className="ft-action-menu-btn"
              onClick={() => {
                moveTask(task, { scheduled_date: tomorrowStr });
                onClose();
              }}
            >
              <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
              Tomorrow
            </button>
          ) : null}

          {!pickingDate ? (
            <button
              type="button"
              className="ft-action-menu-btn"
              onClick={() => {
                setChosenDate(task.scheduled_date ?? todayStr);
                setPickingDate(true);
              }}
            >
              <CalendarDays size={16} strokeWidth={2} aria-hidden="true" />
              Choose date
            </button>
          ) : (
            <div className="ft-input-group">
              <input
                type="date"
                aria-label="Choose planned date"
                className="ft-input"
                value={chosenDate}
                onChange={(e) => setChosenDate(e.target.value)}
              />
              <Button
                variant="primary"
                onClick={() => {
                  if (chosenDate) {
                    moveTask(task, { scheduled_date: chosenDate });
                  }
                  setPickingDate(false);
                  onClose();
                }}
              >
                Set
              </Button>
            </div>
          )}

          {task.scheduled_date !== null ? (
            <button
              type="button"
              className="ft-action-menu-btn"
              onClick={() => {
                moveTask(task, { scheduled_date: null });
                onClose();
              }}
            >
              <Inbox size={16} strokeWidth={2} aria-hidden="true" />
              Keep in Inbox
            </button>
          ) : null}
        </div>

        <div className="ft-menu-group">
          <span className="ft-menu-group__label">Organize</span>
          <button
            type="button"
            className="ft-action-menu-btn"
            onClick={() => {
              setPickingDate(false);
              onClose();
              onEdit(task);
            }}
          >
            <Pencil size={16} strokeWidth={2} aria-hidden="true" />
            Edit details
          </button>

          {task.scheduled_date === todayStr && task.status === 'open' ? (
            <button
              type="button"
              className="ft-action-menu-btn"
              onClick={() => {
                pinToFocus({ planDate: todayStr, taskId: task.id, title: task.title });
                onClose();
              }}
            >
              <Pin size={16} strokeWidth={2} aria-hidden="true" />
              Pin to Focus
            </button>
          ) : null}

          {lists.length > 0 ? (
            <div className="ft-field">
              <label className="ft-label" htmlFor="move-task-list">
                Category
              </label>
              <Select
                id="move-task-list"
                aria-label="Move to list"
                value={task.list_id ?? ''}
                onChange={(next) => {
                  moveTask(task, { list_id: next || null });
                  onClose();
                }}
                options={[
                  { value: '', label: 'No category' },
                  ...lists.map((list) => ({ value: list.id, label: list.name })),
                ]}
              />
            </div>
          ) : null}
        </div>

        <div className="ft-menu-group">
          <span className="ft-menu-group__label">Other actions</span>
          {task.status === 'open' ? (
            <>
              <button
                type="button"
                className="ft-action-menu-btn"
                onClick={() => {
                  splitTask(task, todayStr, tomorrowStr);
                  onClose();
                }}
              >
                <Split size={16} strokeWidth={2} aria-hidden="true" />
                Split into Part 1 &amp; Part 2
              </button>
              <button
                type="button"
                className="ft-action-menu-btn"
                onClick={() => {
                  skipTask(task);
                  onClose();
                }}
              >
                <SkipForward size={16} strokeWidth={2} aria-hidden="true" />
                Skip
              </button>
            </>
          ) : null}

          {task.archived_at ? (
            <button
              type="button"
              className="ft-action-menu-btn"
              onClick={() => {
                restoreTask(task);
                onClose();
              }}
            >
              <ArchiveRestore size={16} strokeWidth={2} aria-hidden="true" />
              Restore from Archive
            </button>
          ) : (
            <button
              type="button"
              className="ft-action-menu-btn"
              onClick={() => {
                archiveTask(task);
                onClose();
              }}
            >
              <Archive size={16} strokeWidth={2} aria-hidden="true" />
              Archive
            </button>
          )}

          <button
            type="button"
            className="ft-action-menu-btn ft-action-menu-btn--danger"
            onClick={() => {
              deleteTask(task);
              onClose();
            }}
          >
            <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
            Delete
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
