import { useMemo, useState } from 'react';
import {
  Archive,
  Layers,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  Repeat,
  Tag,
  Trash2,
} from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  AppBadge,
  AppButton,
  AppCard,
  AppModalSheet,
  EmptyState,
} from '../components/AppPrimitives';
import { ItemRow, type ItemBadge } from '../components/ItemRow';
import { SyncBanner } from '../components/SyncBanner';
import { formatDisplayDate, formatDisplayTime, formatLocalDate } from '../domain/dates';
import { formatScheduleSummary, getActiveSchedule } from '../domain/routines';
import {
  useCreateListMutation,
  useDeleteListMutation,
  useListsQuery,
  useUpdateListColorMutation,
} from '../features/lists/queries';
import type { ListRow } from '../features/lists/repository';
import { RoutineActionSheet } from '../features/routines/components/RoutineActionSheet';
import { RoutineFormSheet } from '../features/routines/components/RoutineFormSheet';
import {
  useRoutineActions,
  useRoutineSchedulesQuery,
  useRoutinesQuery,
} from '../features/routines/queries';
import type { RoutineRow } from '../features/routines/repository';
import { TaskActionSheet } from '../features/tasks/components/TaskActionSheet';
import { TaskFormSheet } from '../features/tasks/components/TaskFormSheet';
import { useCreateTaskMutation, useTaskActions, useTasksQuery } from '../features/tasks/queries';
import type { TaskRow } from '../features/tasks/repository';
import { useTheme } from '../theme/ThemeProvider';
import { CATEGORY_COLORS, RADII, SPACING } from '../theme/tokens';

type StuffTab = 'inbox' | 'tasks' | 'routines';

export function StuffScreen() {
  const { palette } = useTheme();
  const [activeTab, setActiveTab] = useState<StuffTab>('inbox');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListColor, setNewListColor] = useState('');

  const [editingTask, setEditingTask] = useState<TaskRow | null>(null);
  const [menuTask, setMenuTask] = useState<TaskRow | null>(null);
  const [newRoutineOpen, setNewRoutineOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<RoutineRow | null>(null);
  const [menuRoutine, setMenuRoutine] = useState<RoutineRow | null>(null);

  const tasksQuery = useTasksQuery();
  const listsQuery = useListsQuery();
  const routinesQuery = useRoutinesQuery();
  const schedulesQuery = useRoutineSchedulesQuery();

  const createTask = useCreateTaskMutation();
  const createList = useCreateListMutation();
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
  const matchesSearch = (title: string, notes?: string | null) =>
    !normalizedSearch ||
    title.toLowerCase().includes(normalizedSearch) ||
    Boolean(notes && notes.toLowerCase().includes(normalizedSearch));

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

  const handleQuickAdd = async () => {
    const trimmed = quickTitle.trim();
    if (!trimmed) {
      setQuickError('Enter a task title');
      return;
    }
    setQuickError(null);
    await createTask.mutateAsync({
      title: trimmed,
      priority: 'normal',
      list_id: activeTab === 'tasks' && categoryFilter ? categoryFilter : null,
    });
    setQuickTitle('');
  };

  const renderTaskList = (items: TaskRow[], emptyTitle: string, emptyDesc: string) => {
    if (items.length === 0) {
      return (
        <EmptyState
          icon={<Layers size={26} color={palette.primaryText} />}
          title={emptyTitle}
          description={emptyDesc}
        />
      );
    }

    return (
      <AppCard style={{ padding: 0, overflow: 'hidden' }}>
        {items.map((task, idx) => {
          const metaParts: string[] = [];
          if (task.scheduled_date) {
            const d = formatDisplayDate(task.scheduled_date);
            metaParts.push(
              task.scheduled_time ? `${d} · ${formatDisplayTime(task.scheduled_time)}` : d,
            );
          }
          if (task.duration_minutes) metaParts.push(`${task.duration_minutes}m`);
          const badges: ItemBadge[] = [];
          if (task.priority === 'high') badges.push({ label: 'High', tone: 'warning' });
          if (task.list_id && listMap.has(task.list_id)) {
            const l = listMap.get(task.list_id)!;
            badges.push({ label: l.name, tone: 'neutral', color: l.color });
          }

          return (
            <ItemRow
              key={task.id}
              title={task.title}
              meta={metaParts.length > 0 ? metaParts.join(' · ') : undefined}
              badges={badges.length > 0 ? badges : undefined}
              completed={task.status === 'completed'}
              onToggle={() => toggleComplete(task)}
              onPress={() => setEditingTask(task)}
              onMenuPress={() => setMenuTask(task)}
              isLast={idx === items.length - 1}
            />
          );
        })}
      </AppCard>
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <View style={{ flex: 1, minWidth: 140 }}>
          <Text style={[styles.pageTitle, { color: palette.text }]}>My Stuff</Text>
          <Text style={{ fontSize: 13, color: palette.textMuted }}>
            Inbox, Tasks, and Routines
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 4, flexShrink: 0 }}>
          <AppButton
            variant="text"
            title="Categories"
            icon={<Tag size={15} color={palette.primaryText} />}
            onPress={() => setCategoriesOpen(true)}
          />
          <AppButton
            variant="text"
            title={`Archive (${archivedTasks.length})`}
            icon={<Archive size={15} color={palette.primaryText} />}
            onPress={() => setArchiveOpen(true)}
          />
        </View>
      </View>

      <SyncBanner />

      <View style={styles.tabRow}>
        {(['inbox', 'tasks', 'routines'] as const).map((tab) => {
          const active = activeTab === tab;
          const label = tab === 'inbox' ? 'Inbox' : tab === 'tasks' ? 'Tasks' : 'Routines';
          return (
            <Pressable
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[
                styles.tabPill,
                {
                  backgroundColor: active ? palette.primarySoft : palette.surface,
                  borderColor: active ? palette.primary : palette.border,
                },
              ]}
            >
              <Text
                style={{
                  fontWeight: '600',
                  color: active ? palette.primaryText : palette.textMuted,
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {activeTab === 'inbox' || activeTab === 'tasks' ? (
        <View style={{ marginBottom: SPACING[3], gap: 4 }}>
          <View style={styles.quickRow}>
            <TextInput
              style={[
                styles.input,
                { flex: 1, backgroundColor: palette.surface, borderColor: palette.border, color: palette.text },
              ]}
              placeholder="Add a task title…"
              placeholderTextColor={palette.textMuted}
              value={quickTitle}
              onChangeText={(v) => {
                setQuickTitle(v);
                if (quickError) setQuickError(null);
              }}
              onSubmitEditing={() => void handleQuickAdd()}
            />
            <AppButton
              variant="primary"
              title="Add"
              icon={<Plus size={16} color={palette.onPrimary} />}
              onPress={() => void handleQuickAdd()}
            />
          </View>
          {quickError ? <Text style={{ color: palette.danger, fontSize: 13 }}>{quickError}</Text> : null}
        </View>
      ) : null}

      {activeTab === 'tasks' || activeTab === 'routines' ? (
        <View style={{ marginBottom: SPACING[3], gap: SPACING[2] }}>
          <View style={styles.quickRow}>
            <TextInput
              style={[
                styles.input,
                { flex: 1, backgroundColor: palette.surface, borderColor: palette.border, color: palette.text },
              ]}
              placeholder="Search…"
              placeholderTextColor={palette.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {activeTab === 'routines' ? (
              <AppButton
                variant="primary"
                title="New"
                icon={<Plus size={16} color={palette.onPrimary} />}
                onPress={() => setNewRoutineOpen(true)}
              />
            ) : null}
          </View>

          {activeTab === 'tasks' && lists.length > 0 ? (
            <View style={styles.tabRow}>
              <Pressable
                onPress={() => setCategoryFilter('')}
                style={[
                  styles.smallPill,
                  {
                    backgroundColor: categoryFilter === '' ? palette.primarySoft : palette.surface,
                    borderColor: categoryFilter === '' ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: categoryFilter === '' ? palette.primaryText : palette.textMuted,
                  }}
                >
                  All
                </Text>
              </Pressable>
              {lists.map((l) => (
                <Pressable
                  key={l.id}
                  onPress={() => setCategoryFilter((prev) => (prev === l.id ? '' : l.id))}
                  style={{ opacity: categoryFilter === l.id ? 1 : 0.7 }}
                >
                  <AppBadge
                    label={l.name}
                    color={l.color}
                    tone={categoryFilter === l.id ? 'primary' : 'neutral'}
                  />
                </Pressable>
              ))}
            </View>
          ) : null}

          {normalizedSearch ? (
            <Text style={{ fontSize: 12, color: palette.textMuted }}>
              Matches — Tasks ({activeTasks.length}) · Routines ({filteredRoutines.length}) · Archive ({archivedTasks.length})
            </Text>
          ) : null}
        </View>
      ) : null}

      {activeTab === 'inbox' ? (
        <View style={{ gap: SPACING[2] }}>
          <Text style={{ fontSize: 13, color: palette.textMuted }}>
            Tasks without a planned date stay here and are never overdue.
          </Text>
          {renderTaskList(
            inboxTasks,
            'Inbox is clear',
            'Add a task above when something comes to mind.',
          )}
        </View>
      ) : null}

      {activeTab === 'tasks'
        ? renderTaskList(
            activeTasks,
            'No matching tasks',
            'Tap Add above or adjust your search filter.',
          )
        : null}

      {activeTab === 'routines' ? (
        filteredRoutines.length === 0 ? (
          <EmptyState
            icon={<Repeat size={26} color={palette.primaryText} />}
            title="No routines yet"
            description="Create daily, weekly, interval, or flexible routines."
          />
        ) : (
          <AppCard style={{ padding: 0, overflow: 'hidden' }}>
            {filteredRoutines.map((routine, idx) => {
              const activeSched = getActiveSchedule(
                schedules.filter((s) => s.routine_id === routine.id),
                todayStr,
              );
              const summary = formatScheduleSummary(activeSched);
              return (
                <View
                  key={routine.id}
                  style={[
                    styles.routineRow,
                    {
                      borderBottomColor: palette.border,
                      borderBottomWidth: idx === filteredRoutines.length - 1 ? 0 : 1,
                    },
                  ]}
                >
                  <Repeat
                    size={16}
                    color={routine.paused_at ? palette.textMuted : palette.primaryText}
                  />
                  <Pressable
                    onPress={() => setEditingRoutine(routine)}
                    style={{ flex: 1, flexShrink: 1, gap: 2 }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: '600', color: palette.text }}>
                      {routine.title}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {routine.paused_at ? <AppBadge label="Paused" tone="warning" /> : null}
                      <Text style={{ fontSize: 13, color: palette.textMuted }}>
                        {summary}
                        {routine.duration_minutes ? ` · ${routine.duration_minutes}m` : ''}
                      </Text>
                    </View>
                  </Pressable>
                  <Pressable onPress={() => togglePause(routine)} style={styles.iconHit}>
                    {routine.paused_at ? (
                      <Play size={18} color={palette.primaryText} />
                    ) : (
                      <Pause size={18} color={palette.textMuted} />
                    )}
                  </Pressable>
                  <Pressable
                    onPress={() => setMenuRoutine(routine)}
                    accessibilityLabel={`More actions for ${routine.title}`}
                    style={styles.iconHit}
                  >
                    <MoreHorizontal size={20} color={palette.textMuted} />
                  </Pressable>
                </View>
              );
            })}
          </AppCard>
        )
      ) : null}

      {/* Categories Sheet */}
      <AppModalSheet
        open={categoriesOpen}
        title="Categories"
        onClose={() => setCategoriesOpen(false)}
      >
        <View style={{ gap: SPACING[3] }}>
          <View style={styles.quickRow}>
            <TextInput
              style={[
                styles.input,
                { flex: 1, backgroundColor: palette.bg, borderColor: palette.border, color: palette.text },
              ]}
              placeholder="Create a category…"
              placeholderTextColor={palette.textMuted}
              value={newListName}
              onChangeText={setNewListName}
            />
            <AppButton
              variant="secondary"
              title="Create"
              onPress={() => {
                const trimmed = newListName.trim();
                if (!trimmed) return;
                void createList.mutateAsync({ name: trimmed, color: newListColor || null });
                setNewListName('');
                setNewListColor('');
              }}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {CATEGORY_COLORS.map((c) => (
              <Pressable
                key={c.label}
                onPress={() => setNewListColor(c.value)}
                style={[
                  styles.swatch,
                  {
                    backgroundColor: c.value || palette.bg,
                    borderColor: newListColor === c.value ? palette.text : palette.border,
                  },
                ]}
              />
            ))}
          </View>

          {lists.map((list) => (
            <View
              key={list.id}
              style={[styles.catRow, { borderColor: palette.border, backgroundColor: palette.bg }]}
            >
              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ alignSelf: 'flex-start' }}>
                  <AppBadge label={list.name} color={list.color} />
                </View>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  {CATEGORY_COLORS.map((c) => (
                    <Pressable
                      key={c.label}
                      onPress={() =>
                        void updateListColor.mutateAsync({ id: list.id, color: c.value || null })
                      }
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: c.value || palette.surface,
                          borderColor:
                            (list.color ?? '') === c.value ? palette.text : palette.border,
                        },
                      ]}
                    />
                  ))}
                </View>
              </View>
              <Pressable
                onPress={() => {
                  if (categoryFilter === list.id) setCategoryFilter('');
                  void deleteList.mutateAsync(list.id);
                }}
                style={styles.iconHit}
              >
                <Trash2 size={18} color={palette.danger} />
              </Pressable>
            </View>
          ))}
        </View>
      </AppModalSheet>

      {/* Archive Sheet */}
      <AppModalSheet
        open={archiveOpen}
        title={`Archive (${archivedTasks.length})`}
        onClose={() => setArchiveOpen(false)}
      >
        {archivedTasks.length === 0 ? (
          <Text style={{ color: palette.textMuted }}>
            Archived or skipped tasks appear here and can be restored anytime.
          </Text>
        ) : (
          <View style={{ gap: SPACING[2] }}>
            {archivedTasks.map((task) => (
              <View
                key={task.id}
                style={[styles.catRow, { borderColor: palette.border, backgroundColor: palette.bg }]}
              >
                <Text style={{ flex: 1, color: palette.text, fontSize: 15 }}>{task.title}</Text>
                <AppButton variant="secondary" title="Restore" onPress={() => restoreTask(task)} />
                <AppButton
                  variant="danger"
                  title="Delete"
                  onPress={() => deleteTask(task, true)}
                />
              </View>
            ))}
          </View>
        )}
      </AppModalSheet>

      <TaskActionSheet
        task={menuTask}
        onClose={() => setMenuTask(null)}
        onEdit={(t) => setEditingTask(t)}
      />
      <TaskFormSheet
        open={Boolean(editingTask)}
        task={editingTask}
        onClose={() => setEditingTask(null)}
      />
      <RoutineActionSheet
        routine={menuRoutine}
        onClose={() => setMenuRoutine(null)}
        onEdit={(r) => setEditingRoutine(r)}
      />
      <RoutineFormSheet
        open={newRoutineOpen || Boolean(editingRoutine)}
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
          setNewRoutineOpen(false);
          setEditingRoutine(null);
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: { padding: SPACING[4], paddingBottom: 120 },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING[3],
    gap: 8,
  },
  pageTitle: { fontSize: 24, fontWeight: '700' },
  tabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: SPACING[3] },
  tabPill: {
    paddingHorizontal: SPACING[4],
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  smallPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  quickRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: RADII.input,
    paddingHorizontal: SPACING[3],
    fontSize: 15,
  },
  routineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING[3],
    gap: SPACING[2],
  },
  iconHit: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 22, height: 22, borderRadius: 999, borderWidth: 2 },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.input,
    padding: SPACING[3],
    gap: 8,
  },
});
