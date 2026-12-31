import { useMemo, useState, type FormEvent } from 'react';
import { Archive, Layers, MoreHorizontal, Pause, Play, Plus, Repeat, Search, Tag, Trash2 } from 'lucide-react';
import {
  BottomSheet,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ItemRow,
  PageHeader,
  Select,
  Skeleton,
} from '../../components';
import { formatDisplayDate, formatDisplayTime, formatLocalDate } from '../../domain/dates';
import { formatScheduleSummary, getActiveSchedule } from '../../domain/routines';
import { CATEGORY_COLORS, getCategoryBadgeStyle } from '../lists/colors';
import {
  useCreateListMutation,
  useDeleteListMutation,
  useListsQuery,
  useRenameListMutation,
  useUpdateListColorMutation,
} from '../lists/queries';
import type { ListRow } from '../lists/repository';
import { listFormSchema } from '../lists/schema';
import { RoutineActionSheet } from '../routines/components/RoutineActionSheet';
import { RoutineFormSheet } from '../routines/components/RoutineFormSheet';
import {
  useRoutineActions,
  useRoutineSchedulesQuery,
  useRoutinesQuery,
} from '../routines/queries';
import type { RoutineRow } from '../routines/repository';
import { TaskActionSheet } from '../tasks/components/TaskActionSheet';
import { TaskFormSheet } from '../tasks/components/TaskFormSheet';
import { useCreateTaskMutation, useTaskActions, useTasksQuery } from '../tasks/queries';
import type { TaskRow } from '../tasks/repository';

type StuffTab = 'inbox' | 'tasks' | 'routines';

const STUFF_TABS: { id: StuffTab; label: string }[] = [
  { id: 'inbox', label: 'Inbox' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'routines', label: 'Routines' },
];

function formatTaskMeta(task: TaskRow): string | undefined {
  const parts: string[] = [];
  if (task.scheduled_date) {
    const displayDate = formatDisplayDate(task.scheduled_date);
    parts.push(
      task.scheduled_time
        ? `${displayDate} · ${formatDisplayTime(task.scheduled_time)}`
        : displayDate,
    );
  }
  if (task.duration_minutes) {
    parts.push(`${task.duration_minutes}m`);
  }
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

function buildTaskBadges(task: TaskRow, listMap: Map<string, ListRow>) {
  const badges: Array<{ label: string; tone?: 'primary' | 'warning' | 'neutral'; color?: string | null }> = [];
  if (task.priority === 'high') {
    badges.push({ label: 'High', tone: 'warning' });
  }
  if (task.list_id && listMap.has(task.list_id)) {
    const list = listMap.get(task.list_id)!;
    badges.push({ label: list.name, tone: 'neutral', color: list.color });
  }
  return badges.length > 0 ? badges : undefined;
}

export function StuffPage() {
  const [activeTab, setActiveTab] = useState<StuffTab>('inbox');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);

  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [confirmDeleteTask, setConfirmDeleteTask] = useState<TaskRow | null>(null);

  const [newListName, setNewListName] = useState('');
  const [newListColor, setNewListColor] = useState<string>('');
  const [listError, setListError] = useState<string | null>(null);

  const [editingTask, setEditingTask] = useState<TaskRow | null>(null);
  const [menuTask, setMenuTask] = useState<TaskRow | null>(null);
  const [isNewRoutineOpen, setIsNewRoutineOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<RoutineRow | null>(null);
  const [menuRoutine, setMenuRoutine] = useState<RoutineRow | null>(null);

  const tasksQuery = useTasksQuery();
  const listsQuery = useListsQuery();
  const routinesQuery = useRoutinesQuery();
  const schedulesQuery = useRoutineSchedulesQuery();
  const createTask = useCreateTaskMutation();
  const createList = useCreateListMutation();
  const renameList = useRenameListMutation();
  const updateListColor = useUpdateListColorMutation();
  const deleteList = useDeleteListMutation();
  const { toggleComplete, restoreTask, deleteTask } = useTaskActions();
  const { togglePause } = useRoutineActions();

  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const lists = useMemo(() => listsQuery.data ?? [], [listsQuery.data]);
  const routines = useMemo(
    () => (routinesQuery.data ?? []).filter((r) => !r.deleted_at && !r.archived_at),
    [routinesQuery.data],
  );
  const schedules = useMemo(() => schedulesQuery.data ?? [], [schedulesQuery.data]);
  const todayStr = formatLocalDate(new Date());

  const listMap = useMemo(() => {
    const map = new Map<string, ListRow>();
    for (const l of lists) map.set(l.id, l);
    return map;
  }, [lists]);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const matchesSearch = (title: string, notes?: string | null) => {
    if (!normalizedSearch) return true;
    return (
      title.toLowerCase().includes(normalizedSearch) ||
      Boolean(notes && notes.toLowerCase().includes(normalizedSearch))
    );
  };

  const inboxTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          !t.deleted_at &&
          !t.archived_at &&
          t.status !== 'skipped' &&
          t.scheduled_date === null &&
          matchesSearch(t.title, t.notes),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, normalizedSearch],
  );

  const activeTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          !t.deleted_at &&
          !t.archived_at &&
          t.status !== 'skipped' &&
          (!categoryFilter || t.list_id === categoryFilter) &&
          matchesSearch(t.title, t.notes),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, normalizedSearch, categoryFilter],
  );

  const archivedTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          !t.deleted_at &&
          (Boolean(t.archived_at) || t.status === 'skipped') &&
          matchesSearch(t.title, t.notes),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, normalizedSearch],
  );

  const filteredRoutines = useMemo(
    () => routines.filter((r) => matchesSearch(r.title, r.notes)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [routines, normalizedSearch],
  );

  const handleQuickAdd = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) {
      setQuickError('Enter a task title');
      return;
    }
    setQuickError(null);
    await createTask.mutateAsync({
      title: trimmed,
      priority: 'normal',
      list_id: activeTab === 'tasks' ? categoryFilter : '',
    });
    setQuickTitle('');
  };

  const handleCreateList = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = listFormSchema.safeParse({ name: newListName });
    if (!parsed.success) {
      setListError(parsed.error.issues[0]?.message ?? 'Invalid category name');
      return;
    }
    const normalized = parsed.data.name.toLowerCase();
    if (lists.some((l) => l.name.trim().toLowerCase() === normalized)) {
      setListError('A category with this name already exists');
      return;
    }
    setListError(null);
    await createList.mutateAsync({ name: parsed.data.name, color: newListColor || null });
    setNewListName('');
    setNewListColor('');
  };

  if (tasksQuery.isPending || listsQuery.isPending) {
    return (
      <section aria-labelledby="stuff-heading">
        <header className="ft-page-header">
          <h1 id="stuff-heading" className="ft-page-title">
            My Stuff
          </h1>
        </header>
        <div className="ft-stack">
          <Skeleton height="56px" />
          <Skeleton height="56px" />
          <Skeleton height="56px" />
        </div>
      </section>
    );
  }

  if (tasksQuery.isError) {
    return (
      <ErrorState
        description={tasksQuery.error.message}
        onRetry={() => void tasksQuery.refetch()}
      />
    );
  }

  const renderTaskList = (items: TaskRow[], emptyTitle: string, emptyDescription: string) => {
    if (items.length === 0) {
      return (
        <EmptyState
          icon={<Layers size={24} strokeWidth={2} />}
          title={emptyTitle}
          description={emptyDescription}
        />
      );
    }

    return (
      <div className="ft-list-group">
        {items.map((task) => (
          <ItemRow
            key={task.id}
            title={task.title}
            meta={formatTaskMeta(task)}
            badges={buildTaskBadges(task, listMap)}
            completed={task.status === 'completed'}
            onToggle={() => toggleComplete(task)}
            onPress={() => setEditingTask(task)}
            onMenuClick={() => setMenuTask(task)}
          />
        ))}
      </div>
    );
  };

  return (
    <section aria-labelledby="stuff-heading">
      <PageHeader
        id="stuff-heading"
        title="My Stuff"
        subtitle="Inbox, Tasks, and Routines"
        action={
          <div style={{ display: 'flex', gap: 'var(--ft-space-1)', flexWrap: 'wrap' }}>
            <Button variant="text" onClick={() => setCategoriesOpen(true)}>
              <Tag size={16} strokeWidth={2} aria-hidden="true" />
              Categories
            </Button>
            <Button variant="text" onClick={() => setArchiveOpen(true)}>
              <Archive size={16} strokeWidth={2} aria-hidden="true" />
              Archive ({archivedTasks.length})
            </Button>
          </div>
        }
      />

      <div className="ft-pills" role="tablist" aria-label="My Stuff sections">
        {STUFF_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`ft-pill ${activeTab === tab.id ? 'ft-pill--active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Quick Add inside Inbox & Tasks */}
      {activeTab === 'inbox' || activeTab === 'tasks' ? (
        <form className="ft-quick-form" onSubmit={handleQuickAdd} noValidate>
          <div className="ft-quick-row">
            <input
              className={`ft-input ${quickError ? 'ft-input--error' : ''}`}
              aria-label="Quick add task"
              placeholder={activeTab === 'inbox' ? 'Add to Inbox…' : 'Quick add task…'}
              value={quickTitle}
              onChange={(e) => {
                setQuickTitle(e.target.value);
                if (quickError) setQuickError(null);
              }}
            />
            <Button type="submit" variant="primary">
              <Plus size={18} strokeWidth={2} aria-hidden="true" />
              Add
            </Button>
          </div>
          {quickError ? <p className="ft-field-error">{quickError}</p> : null}
        </form>
      ) : null}

      {/* Simple search (and category filter in Tasks) */}
      {activeTab === 'tasks' || activeTab === 'routines' ? (
        <div style={{ marginBottom: 'var(--ft-space-4)' }}>
          <div className="ft-quick-row" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="ft-input-group" style={{ flex: 1, minWidth: 200 }}>
              <input
                className="ft-input"
                aria-label="Search tasks and routines"
                placeholder="Search…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery ? (
                <Button variant="secondary" onClick={() => setSearchQuery('')}>
                  Clear
                </Button>
              ) : (
                <span className="ft-icon-btn" aria-hidden="true" style={{ pointerEvents: 'none' }}>
                  <Search size={18} strokeWidth={2} />
                </span>
              )}
            </div>

            {activeTab === 'tasks' && lists.length > 0 ? (
              <div style={{ minWidth: 160 }}>
                <Select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                  options={[
                    { value: '', label: 'All categories' },
                    ...lists.map((l) => ({ value: l.id, label: l.name })),
                  ]}
                />
              </div>
            ) : null}

            {activeTab === 'routines' ? (
              <Button variant="primary" onClick={() => setIsNewRoutineOpen(true)}>
                <Plus size={18} strokeWidth={2} aria-hidden="true" />
                New routine
              </Button>
            ) : null}
          </div>

          {normalizedSearch ? (
            <div className="ft-recovery-guide" style={{ marginTop: 'var(--ft-space-2)', marginBottom: 0 }}>
              <span className="ft-recovery-guide__step">
                Matches: <strong>Tasks ({activeTasks.length})</strong>
              </span>
              <span className="ft-recovery-guide__step">
                <strong>Routines ({filteredRoutines.length})</strong>
              </span>
              <span className="ft-recovery-guide__step">
                <strong>Archive ({archivedTasks.length})</strong>
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      {activeTab === 'inbox' ? (
        <div>
          <p className="ft-section-meta" style={{ margin: '0 0 var(--ft-space-3)' }}>
            Tasks without a planned date stay here. They are never overdue.
          </p>
          {renderTaskList(
            inboxTasks,
            'Inbox is clear',
            'Add a task above when something comes to mind.',
          )}
        </div>
      ) : null}

      {activeTab === 'tasks'
        ? renderTaskList(
            activeTasks,
            'No matching tasks',
            'Tap Add above or adjust your search filter.',
          )
        : null}

      {activeTab === 'routines' ? (
        <div>
          {filteredRoutines.length === 0 ? (
            <EmptyState
              icon={<Layers size={24} strokeWidth={2} />}
              title="No routines yet"
              description="Create daily, weekly, interval, or flexible routines."
            />
          ) : (
            <div className="ft-list-group">
              {filteredRoutines.map((routine) => {
                const routineSchedules = schedules.filter((s) => s.routine_id === routine.id);
                const activeSchedule = getActiveSchedule(routineSchedules, todayStr);
                const summary = formatScheduleSummary(activeSchedule);
                const metaParts = [summary];
                if (routine.duration_minutes) metaParts.push(`${routine.duration_minutes}m`);

                return (
                  <div key={routine.id} className="ft-item-row">
                    <Repeat
                      size={16}
                      strokeWidth={2}
                      aria-hidden="true"
                      style={{
                        color: routine.paused_at ? 'var(--ft-text-muted)' : 'var(--ft-routine-accent)',
                        flexShrink: 0,
                        marginLeft: 4,
                      }}
                    />
                    <button
                      type="button"
                      className="ft-item-row__press"
                      onClick={() => setEditingRoutine(routine)}
                    >
                      <span className="ft-item-row__title">{routine.title}</span>
                      <span className="ft-item-row__meta-row">
                        {routine.paused_at ? (
                          <span className="ft-badge ft-badge--warning">Paused</span>
                        ) : null}
                        <span className="ft-item-row__meta">{metaParts.join(' · ')}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="ft-icon-btn"
                      aria-label={routine.paused_at ? `Resume ${routine.title}` : `Pause ${routine.title}`}
                      onClick={() => togglePause(routine)}
                    >
                      {routine.paused_at ? (
                        <Play size={18} strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Pause size={18} strokeWidth={2} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      className="ft-icon-btn"
                      aria-label={`More actions for ${routine.title}`}
                      title="More actions"
                      onClick={() => setMenuRoutine(routine)}
                    >
                      <MoreHorizontal size={18} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* Categories management sheet (secondary, not a main tab) */}
      <BottomSheet
        open={categoriesOpen}
        title="Categories"
        onClose={() => setCategoriesOpen(false)}
      >
        <div className="ft-form">
          <form className="ft-quick-form" onSubmit={handleCreateList} noValidate style={{ marginBottom: 0 }}>
            <div className="ft-quick-row">
              <input
                className={`ft-input ${listError ? 'ft-input--error' : ''}`}
                aria-label="New list name"
                placeholder="Create a category…"
                value={newListName}
                onChange={(e) => {
                  setNewListName(e.target.value);
                  if (listError) setListError(null);
                }}
              />
              <Button type="submit" variant="secondary">
                Create category
              </Button>
            </div>
            <div className="ft-color-swatches" role="radiogroup" aria-label="Category color">
              {CATEGORY_COLORS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  role="radio"
                  aria-checked={newListColor === c.value}
                  aria-label={`Color ${c.label}`}
                  title={c.label}
                  className={`ft-color-swatch ${newListColor === c.value ? 'ft-color-swatch--active' : ''}`}
                  style={c.value ? { backgroundColor: c.value, borderColor: c.value } : undefined}
                  onClick={() => setNewListColor(c.value)}
                />
              ))}
            </div>
            {listError ? <p className="ft-field-error">{listError}</p> : null}
          </form>

          {lists.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--ft-text-muted)' }}>
              No categories yet. Categories are optional labels for your tasks.
            </p>
          ) : (
            <div className="ft-stack">
              {lists.map((list) => (
                <div key={list.id} className="ft-item-row">
                  <div className="ft-item-row__body">
                    <span
                      className="ft-badge ft-badge--neutral"
                      style={{ ...getCategoryBadgeStyle(list.color), alignSelf: 'flex-start' }}
                    >
                      {list.color ? (
                        <span
                          className="ft-badge__dot"
                          style={{ backgroundColor: list.color }}
                          aria-hidden="true"
                        />
                      ) : null}
                      {list.name}
                    </span>
                    <div className="ft-color-swatches" style={{ marginTop: 6 }}>
                      {CATEGORY_COLORS.map((c) => {
                        const isSelected = (list.color ?? '') === c.value;
                        return (
                          <button
                            key={c.label}
                            type="button"
                            aria-label={`Set ${list.name} color to ${c.label}`}
                            title={c.label}
                            className={`ft-color-swatch ${isSelected ? 'ft-color-swatch--active' : ''}`}
                            style={c.value ? { backgroundColor: c.value, borderColor: c.value } : undefined}
                            onClick={() =>
                              void updateListColor.mutateAsync({
                                id: list.id,
                                color: c.value || null,
                              })
                            }
                          />
                        );
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="ft-icon-btn"
                    aria-label={`Rename category ${list.name}`}
                    onClick={() => {
                      const next = window.prompt('Rename category', list.name);
                      if (next && next.trim()) {
                        void renameList.mutateAsync({ id: list.id, name: next.trim() });
                      }
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="ft-icon-btn"
                    aria-label={`Delete category ${list.name}`}
                    onClick={() => {
                      if (categoryFilter === list.id) setCategoryFilter('');
                      void deleteList.mutateAsync(list.id);
                    }}
                  >
                    <Trash2 size={18} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Secondary Archive sheet */}
      <BottomSheet
        open={archiveOpen}
        title={`Archive (${archivedTasks.length})`}
        onClose={() => setArchiveOpen(false)}
      >
        {archivedTasks.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--ft-text-muted)' }}>
            Archived or skipped tasks appear here and can be restored anytime.
          </p>
        ) : (
          <div className="ft-stack">
            {archivedTasks.map((task) => {
              const badges = buildTaskBadges(task, listMap);
              const meta = formatTaskMeta(task);
              return (
                <div key={task.id} className="ft-item-row">
                  <div className="ft-item-row__body">
                    <p className="ft-item-row__title">{task.title}</p>
                    {badges || meta ? (
                      <span className="ft-item-row__meta-row">
                        {badges?.map((b, i) => (
                          <span key={`${b.label}-${i}`} className={`ft-badge ft-badge--${b.tone ?? 'neutral'}`}>
                            {b.label}
                          </span>
                        ))}
                        {meta ? <span className="ft-item-row__meta">{meta}</span> : null}
                      </span>
                    ) : null}
                  </div>
                  <Button variant="secondary" onClick={() => restoreTask(task)}>
                    Restore
                  </Button>
                  <Button variant="danger" onClick={() => setConfirmDeleteTask(task)}>
                    Delete
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(confirmDeleteTask)}
        title="Delete permanently?"
        message={
          confirmDeleteTask
            ? `Permanently delete "${confirmDeleteTask.title}"?`
            : ''
        }
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDeleteTask(null)}
        onConfirm={() => {
          if (confirmDeleteTask) {
            deleteTask(confirmDeleteTask);
          }
          setConfirmDeleteTask(null);
        }}
      />

      <TaskActionSheet
        task={menuTask}
        onClose={() => setMenuTask(null)}
        onEdit={(task) => setEditingTask(task)}
      />

      <TaskFormSheet
        open={Boolean(editingTask)}
        task={editingTask}
        onClose={() => setEditingTask(null)}
      />

      <RoutineActionSheet
        routine={menuRoutine}
        onClose={() => setMenuRoutine(null)}
        onEdit={(routine) => setEditingRoutine(routine)}
      />

      <RoutineFormSheet
        open={isNewRoutineOpen || Boolean(editingRoutine)}
        routine={editingRoutine}
        activeSchedule={
          editingRoutine
            ? getActiveSchedule(
                schedules.filter((s) => s.routine_id === editingRoutine.id),
                todayStr,
              )
            : null
        }
        onClose={() => {
          setIsNewRoutineOpen(false);
          setEditingRoutine(null);
        }}
      />
    </section>
  );
}
