import { useEffect, useState } from 'react';
import { BottomSheet, Button, SectionHeader } from '../../../components';
import { formatDisplayDate } from '../../../domain/dates';
import { addDays } from '../../../domain/plan';
import { useDailyFocusQuery, useFocusActions, useSaveDayNoteMutation } from '../../plan/queries';
import { useTaskActions } from '../../tasks/queries';
import type { TaskRow } from '../../tasks/repository';

export interface EveningCheckInSheetProps {
  open: boolean;
  onClose: () => void;
  todayStr: string;
  doneCount: number;
  totalCount: number;
  openTodayTasks: TaskRow[];
  allOpenTasks: TaskRow[];
  initialNote: string;
}

export function EveningCheckInSheet({
  open,
  onClose,
  todayStr,
  doneCount,
  totalCount,
  openTodayTasks,
  allOpenTasks,
  initialNote,
}: EveningCheckInSheetProps) {
  const tomorrowStr = addDays(todayStr, 1);
  const [note, setNote] = useState(initialNote);
  const saveNote = useSaveDayNoteMutation();
  const { moveTask } = useTaskActions();
  const { pinToFocus, unpinFromFocus } = useFocusActions();
  const dailyFocusQuery = useDailyFocusQuery();

  useEffect(() => {
    if (open) {
      setNote(initialNote);
    }
  }, [open, initialNote]);

  const tomorrowFocus = (dailyFocusQuery.data ?? []).filter((f) => f.plan_date === tomorrowStr);
  const tomorrowFocusTaskIds = new Set(tomorrowFocus.map((f) => f.task_id).filter(Boolean));
  const tomorrowCandidates = allOpenTasks.filter(
    (t) => t.scheduled_date === tomorrowStr || t.scheduled_date === null,
  );

  const handleSave = async () => {
    await saveNote.mutateAsync({ planDate: todayStr, note });
    onClose();
  };

  return (
    <BottomSheet open={open} title="Evening check-in" onClose={onClose}>
      <div className="ft-form">
        <p style={{ margin: 0, color: 'var(--ft-text-muted)' }}>
          Today: <strong>{doneCount}</strong> of <strong>{totalCount}</strong> completed.
        </p>

        {openTodayTasks.length > 0 ? (
          <div>
            <SectionHeader title="Still open today" meta="Move if needed" />
            <div className="ft-stack">
              {openTodayTasks.map((task) => (
                <div key={task.id} className="ft-item-row">
                  <div className="ft-item-row__body">
                    <p className="ft-item-row__title">{task.title}</p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => moveTask(task, { scheduled_date: tomorrowStr })}
                  >
                    Tomorrow
                  </Button>
                  <Button
                    variant="text"
                    onClick={() => moveTask(task, { scheduled_date: null })}
                  >
                    Inbox
                  </Button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="ft-field">
          <label className="ft-label" htmlFor="evening-note">
            Short note
          </label>
          <textarea
            id="evening-note"
            className="ft-textarea"
            placeholder="How did today go?"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div>
          <SectionHeader
            title={`Plan Tomorrow (${formatDisplayDate(tomorrowStr)})`}
            meta={`${tomorrowFocus.length} of 3 priorities`}
          />
          {tomorrowCandidates.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--ft-text-muted)' }}>
              No tasks scheduled for tomorrow or Inbox yet.
            </p>
          ) : (
            <div className="ft-stack">
              {tomorrowCandidates.slice(0, 6).map((task) => {
                const pinned = tomorrowFocus.find((f) => f.task_id === task.id);
                const isPinned = tomorrowFocusTaskIds.has(task.id);
                return (
                  <div key={task.id} className="ft-item-row">
                    <div className="ft-item-row__body">
                      <p className="ft-item-row__title">{task.title}</p>
                    </div>
                    {isPinned && pinned ? (
                      <Button
                        variant="primary"
                        onClick={() => unpinFromFocus(tomorrowStr, pinned.position)}
                      >
                        Pinned
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        onClick={() => {
                          if (task.scheduled_date !== tomorrowStr) {
                            moveTask(task, { scheduled_date: tomorrowStr });
                          }
                          pinToFocus({
                            planDate: tomorrowStr,
                            taskId: task.id,
                            title: task.title,
                          });
                        }}
                      >
                        Pick
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="ft-form__actions">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button variant="primary" onClick={() => void handleSave()}>
            Save check-in
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
