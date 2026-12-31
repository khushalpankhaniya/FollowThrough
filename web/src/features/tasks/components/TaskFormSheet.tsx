import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { BottomSheet, Button, Checkbox, Select } from '../../../components';
import { formatLocalDate } from '../../../domain/dates';
import { createUuid } from '../../../lib/uuid';
import { useListsQuery } from '../../lists/queries';
import { useCreateTaskMutation, useUpdateTaskMutation } from '../queries';
import type { TaskRow } from '../repository';
import { taskFormSchema, type ChecklistItem, type TaskFormValues } from '../schema';

export interface TaskFormSheetProps {
  open: boolean;
  onClose: () => void;
  task?: TaskRow | null;
  defaultListId?: string;
  defaultDate?: string;
}

function parseChecklist(raw: TaskRow['checklist'] | undefined): ChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is ChecklistItem =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as ChecklistItem).id === 'string' &&
      typeof (item as ChecklistItem).text === 'string' &&
      typeof (item as ChecklistItem).done === 'boolean',
  );
}

export function TaskFormSheet({
  open,
  onClose,
  task,
  defaultListId = '',
  defaultDate = '',
}: TaskFormSheetProps) {
  const { data: lists = [] } = useListsQuery();
  const createTask = useCreateTaskMutation();
  const updateTask = useUpdateTaskMutation();

  const [showDetails, setShowDetails] = useState(false);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newStepText, setNewStepText] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: '',
      notes: '',
      priority: 'normal',
      scheduled_date: '',
      scheduled_time: '',
      duration_minutes: '',
      list_id: defaultListId,
    },
  });

  const priority = useWatch({ control, name: 'priority' });
  const listId = useWatch({ control, name: 'list_id' }) ?? '';

  useEffect(() => {
    if (!open) return;
    if (task) {
      setShowDetails(true);
      reset({
        title: task.title,
        notes: task.notes ?? '',
        priority: task.priority,
        scheduled_date: task.scheduled_date ?? '',
        scheduled_time: task.scheduled_time ?? '',
        duration_minutes: task.duration_minutes ? String(task.duration_minutes) : '',
        list_id: task.list_id ?? '',
      });
      setChecklist(parseChecklist(task.checklist));
    } else {
      // Quick Add shows only title + Add by default (unless opened for a specific Plan date)
      setShowDetails(Boolean(defaultDate));
      reset({
        title: '',
        notes: '',
        priority: 'normal',
        scheduled_date: defaultDate,
        scheduled_time: '',
        duration_minutes: '',
        list_id: defaultListId,
      });
      setChecklist([]);
    }
    setNewStepText('');
  }, [open, task, defaultListId, defaultDate, reset]);

  const handleAddStep = () => {
    const trimmed = newStepText.trim();
    if (!trimmed) return;
    setChecklist((prev) => [...prev, { id: createUuid(), text: trimmed, done: false }]);
    setNewStepText('');
  };

  const onSubmit = async (values: TaskFormValues) => {
    if (task) {
      const nextScheduledDate = values.scheduled_date ? values.scheduled_date : null;
      const nextScheduledTime =
        nextScheduledDate && values.scheduled_time ? values.scheduled_time : null;
      const duration =
        !values.duration_minutes || values.duration_minutes.trim() === ''
          ? null
          : Number(values.duration_minutes);

      await updateTask.mutateAsync({
        id: task.id,
        patch: {
          title: values.title.trim(),
          notes: values.notes?.trim() ? values.notes.trim() : null,
          priority: values.priority,
          scheduled_date: nextScheduledDate,
          scheduled_time: nextScheduledTime,
          duration_minutes: duration,
          list_id: values.list_id ? values.list_id : null,
          checklist: checklist as unknown as TaskRow['checklist'],
        },
      });
    } else {
      await createTask.mutateAsync({
        ...values,
        checklist,
      });
    }
    onClose();
  };

  const detailsVisible = Boolean(task) || showDetails;

  return (
    <BottomSheet open={open} title={task ? 'Task details' : 'Quick Add'} onClose={onClose}>
      <form className="ft-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="ft-field">
          <label className="ft-label" htmlFor="task-title">
            Title
          </label>
          <input
            id="task-title"
            className={`ft-input ${errors.title ? 'ft-input--error' : ''}`}
            placeholder="What needs to be done?"
            autoFocus
            {...register('title')}
          />
          {errors.title ? <p className="ft-field-error">{errors.title.message}</p> : null}
        </div>

        {!task && !showDetails ? (
          <div>
            <Button variant="text" onClick={() => setShowDetails(true)} style={{ paddingLeft: 0 }}>
              + Add details (date, time, notes, category)
            </Button>
          </div>
        ) : null}

        {detailsVisible ? (
          <>
            <div className="ft-form-section">
              <h3 className="ft-form-section__title">Notes</h3>
              <div className="ft-field">
                <label className="ft-label" htmlFor="task-notes">
                  Notes
                </label>
                <textarea
                  id="task-notes"
                  className="ft-textarea"
                  placeholder="Optional details"
                  {...register('notes')}
                />
              </div>
            </div>

            <div className="ft-form-section">
              <h3 className="ft-form-section__title">Schedule</h3>
              <div className="ft-field">
                <label className="ft-label" htmlFor="task-date">
                  Planned for
                </label>
              <div className="ft-input-group">
                <input
                  id="task-date"
                  type="date"
                  className={`ft-input ${errors.scheduled_date ? 'ft-input--error' : ''}`}
                  {...register('scheduled_date')}
                />
                <Button
                  variant="secondary"
                  onClick={() => setValue('scheduled_date', formatLocalDate(new Date()))}
                >
                  Today
                </Button>
                <Button
                  variant="text"
                  onClick={() => {
                    setValue('scheduled_date', '');
                    setValue('scheduled_time', '');
                  }}
                >
                  Clear
                </Button>
              </div>
              {errors.scheduled_date ? (
                <p className="ft-field-error">{errors.scheduled_date.message}</p>
              ) : null}
              </div>

              <div className="ft-field-row">
                <div className="ft-field">
                  <label className="ft-label" htmlFor="task-time">
                    Time
                  </label>
                  <input
                    id="task-time"
                    type="time"
                    className="ft-input"
                    {...register('scheduled_time')}
                  />
                  {errors.scheduled_time ? (
                    <p className="ft-field-error">{errors.scheduled_time.message}</p>
                  ) : null}
                </div>

                <div className="ft-field">
                  <label className="ft-label" htmlFor="task-duration">
                    Duration (minutes)
                  </label>
                  <input
                    id="task-duration"
                    type="number"
                    min={1}
                    max={1440}
                    className="ft-input"
                    placeholder="e.g. 25"
                    {...register('duration_minutes')}
                  />
                  {errors.duration_minutes ? (
                    <p className="ft-field-error">{errors.duration_minutes.message}</p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="ft-form-section">
              <h3 className="ft-form-section__title">Organization</h3>
              <div className="ft-field-row">
              <div className="ft-field">
                <label className="ft-label" htmlFor="task-priority">
                  Priority
                </label>
                <Select
                  id="task-priority"
                  aria-label="Priority"
                  value={priority}
                  onChange={(next) =>
                    setValue('priority', next as TaskFormValues['priority'], {
                      shouldValidate: true,
                    })
                  }
                  options={[
                    { value: 'low', label: 'Low' },
                    { value: 'normal', label: 'Normal' },
                    { value: 'high', label: 'High' },
                  ]}
                />
              </div>

              <div className="ft-field">
                <label className="ft-label" htmlFor="task-list">
                  Category
                </label>
                <Select
                  id="task-list"
                  aria-label="List"
                  value={listId}
                  onChange={(next) => setValue('list_id', next)}
                  options={[
                    { value: '', label: 'No category (Inbox)' },
                    ...lists.map((list) => ({ value: list.id, label: list.name })),
                  ]}
                />
              </div>
            </div>
            </div>

            <div className="ft-form-section">
              <h3 className="ft-form-section__title">Subtasks</h3>
              <div className="ft-field">
                <span className="ft-label">Steps</span>
              <div className="ft-stack">
                {checklist.map((step) => (
                  <div key={step.id} className="ft-checklist-row">
                    <Checkbox
                      checked={step.done}
                      label={`Toggle step ${step.text}`}
                      onChange={() =>
                        setChecklist((prev) =>
                          prev.map((item) =>
                            item.id === step.id ? { ...item, done: !item.done } : item,
                          ),
                        )
                      }
                    />
                    <span style={{ flex: 1 }}>{step.text}</span>
                    <button
                      type="button"
                      className="ft-icon-btn"
                      aria-label={`Remove step ${step.text}`}
                      onClick={() =>
                        setChecklist((prev) => prev.filter((item) => item.id !== step.id))
                      }
                    >
                      <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="ft-input-group">
                <input
                  className="ft-input"
                  placeholder="Add subtask"
                  value={newStepText}
                  onChange={(e) => setNewStepText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddStep();
                    }
                  }}
                />
                <Button variant="secondary" onClick={handleAddStep} aria-label="Add checklist step">
                  <Plus size={18} strokeWidth={2} aria-hidden="true" />
                </Button>
              </div>
            </div>
            </div>
          </>
        ) : null}

        <div className="ft-form__actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {task ? 'Save changes' : 'Add task'}
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}
