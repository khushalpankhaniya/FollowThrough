import { useMemo, useState } from 'react';
import { Settings } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppBadge, AppCard, ProgressBar, SectionHeader } from '../components/AppPrimitives';
import { SyncBanner } from '../components/SyncBanner';
import { formatDisplayDate, formatLocalDate } from '../domain/dates';
import { addDays } from '../domain/plan';
import { buildActivityCalendar, computeProgressSummary } from '../domain/progress';
import { useProfileQuery } from '../features/plan/queries';
import {
  useRoutineLogsQuery,
  useRoutineSchedulesQuery,
  useRoutinesQuery,
} from '../features/routines/queries';
import { useTasksQuery } from '../features/tasks/queries';
import { useTheme } from '../theme/ThemeProvider';
import { RADII, SPACING } from '../theme/tokens';

export function ProgressScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { palette } = useTheme();
  const [now] = useState(() => new Date());
  const todayStr = formatLocalDate(now);

  const profileQuery = useProfileQuery();
  const tasksQuery = useTasksQuery();
  const routinesQuery = useRoutinesQuery();
  const schedulesQuery = useRoutineSchedulesQuery();
  const logsQuery = useRoutineLogsQuery();

  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const routines = useMemo(() => routinesQuery.data ?? [], [routinesQuery.data]);
  const schedules = useMemo(() => schedulesQuery.data ?? [], [schedulesQuery.data]);
  const logs = useMemo(() => logsQuery.data ?? [], [logsQuery.data]);
  const weekStartsOn = profileQuery.data?.week_starts_on ?? 1;

  const summary = useMemo(
    () =>
      computeProgressSummary({
        todayStr,
        weekStartsOn,
        tasks,
        routines,
        schedules,
        logs,
      }),
    [todayStr, weekStartsOn, tasks, routines, schedules, logs],
  );

  const fullSessions = useMemo(
    () => summary.routineConsistency.reduce((s, i) => s + i.completedThisWeek, 0),
    [summary.routineConsistency],
  );
  const partialSessions = useMemo(
    () => summary.routineConsistency.reduce((s, i) => s + i.partialThisWeek, 0),
    [summary.routineConsistency],
  );
  const totalSessions = fullSessions + partialSessions;
  const fullPct = totalSessions > 0 ? Math.round((fullSessions / totalSessions) * 100) : 0;

  const activityCells = useMemo(
    () => buildActivityCalendar({ todayStr, daysCount: 35, tasks, logs }),
    [todayStr, tasks, logs],
  );

  const weeklyComparison = useMemo(() => {
    const weeks = [-3, -2, -1, 0].map((offset) => {
      const start = addDays(summary.weekStart, offset * 7);
      const end = addDays(start, 6);
      let count = 0;
      for (const t of tasks) {
        if (t.deleted_at || t.archived_at || t.status !== 'completed') continue;
        const dStr = t.completed_at
          ? formatLocalDate(new Date(t.completed_at))
          : t.scheduled_date;
        if (dStr && dStr >= start && dStr <= end) count += 1;
      }
      const [, m, d] = start.split('-');
      return {
        weekStart: start,
        label: offset === 0 ? 'This wk' : `${d}/${m}`,
        count,
        isCurrent: offset === 0,
      };
    });
    const max = Math.max(1, ...weeks.map((w) => w.count));
    return { weeks, max };
  }, [summary.weekStart, tasks]);

  const levelBg = (lvl: number) => {
    if (lvl === 1) return palette.primarySoft;
    if (lvl === 2) return palette.primaryBorder;
    if (lvl >= 3) return palette.primary;
    return palette.bg;
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.scrollContent}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.pageTitle, { color: palette.text }]}>Progress</Text>
          <Text style={{ fontSize: 13, color: palette.textMuted }}>
            Week of {formatDisplayDate(summary.weekStart)} · A missed day erases nothing
          </Text>
        </View>
        <Pressable onPress={onOpenSettings} style={styles.settingsBtn}>
          <Settings size={22} color={palette.textMuted} />
        </Pressable>
      </View>

      <SyncBanner />

      <AppCard style={{ gap: SPACING[3] }}>
        <View style={styles.statsRow}>
          <View style={styles.statCol}>
            <Text style={[styles.statVal, { color: palette.text }]}>
              {summary.tasksCompletedThisWeek}
            </Text>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>tasks done</Text>
          </View>
          <View style={styles.statCol}>
            <Text style={[styles.statVal, { color: palette.text }]}>
              {summary.activeDaysThisWeek}
            </Text>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>active days</Text>
          </View>
          <View style={styles.statCol}>
            <Text style={[styles.statVal, { color: palette.text }]}>
              {summary.routineSessionsThisWeek}
            </Text>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>sessions</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <AppBadge label={`${fullSessions} full`} tone="primary" />
          <AppBadge label={`${partialSessions} smaller`} tone="neutral" />
        </View>

        {totalSessions > 0 ? (
          <View
            style={[
              styles.splitBar,
              { backgroundColor: palette.bg, borderColor: palette.border },
            ]}
          >
            {fullPct > 0 ? (
              <View style={{ width: `${fullPct}%`, backgroundColor: palette.primary }} />
            ) : null}
            {100 - fullPct > 0 ? (
              <View style={{ width: `${100 - fullPct}%`, backgroundColor: palette.warning }} />
            ) : null}
          </View>
        ) : null}
      </AppCard>

      <AppCard style={{ marginTop: SPACING[3], gap: SPACING[2] }}>
        <View style={styles.cardTitleRow}>
          <Text style={[styles.cardTitle, { color: palette.text }]}>Activity calendar</Text>
          <Text style={{ fontSize: 12, color: palette.textMuted }}>Last 35 days</Text>
        </View>
        <View style={styles.heatmapWeekdays}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <Text key={d} style={{ flex: 1, textAlign: 'center', fontSize: 11, color: palette.textMuted }}>
              {d}
            </Text>
          ))}
        </View>
        {Array.from({ length: 5 }, (_, rowIdx) => (
          <View key={rowIdx} style={styles.heatmapRow}>
            {activityCells.slice(rowIdx * 7, rowIdx * 7 + 7).map((cell) => (
              <View
                key={cell.dateStr}
                style={[
                  styles.heatmapCell,
                  {
                    backgroundColor: levelBg(cell.level),
                    borderColor: cell.level > 0 ? 'transparent' : palette.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color:
                      cell.level >= 3
                        ? palette.onPrimary
                        : cell.level === 1
                          ? palette.primaryText
                          : palette.textMuted,
                  }}
                >
                  {cell.count > 0 ? cell.count : ''}
                </Text>
              </View>
            ))}
          </View>
        ))}
      </AppCard>

      <AppCard style={{ marginTop: SPACING[3], gap: SPACING[3] }}>
        <View style={styles.cardTitleRow}>
          <Text style={[styles.cardTitle, { color: palette.text }]}>Weekly comparison</Text>
          <Text style={{ fontSize: 12, color: palette.textMuted }}>Tasks completed (4 wks)</Text>
        </View>
        <View style={styles.compareRow}>
          {weeklyComparison.weeks.map((w) => {
            const h = w.count > 0 ? Math.max(10, Math.round((w.count / weeklyComparison.max) * 60)) : 0;
            return (
              <View key={w.weekStart} style={styles.compareCol}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '700',
                    color: w.isCurrent ? palette.primaryText : palette.text,
                  }}
                >
                  {w.count}
                </Text>
                <View
                  style={[
                    styles.compareBarTrack,
                    { backgroundColor: palette.bg, borderColor: palette.border },
                  ]}
                >
                  {h > 0 ? (
                    <View
                      style={{
                        width: '100%',
                        height: h,
                        borderRadius: 4,
                        backgroundColor: w.isCurrent ? palette.primary : palette.primaryBorder,
                      }}
                    />
                  ) : (
                    <View
                      style={{
                        width: '100%',
                        height: 3,
                        backgroundColor: palette.border,
                      }}
                    />
                  )}
                </View>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: w.isCurrent ? '700' : '500',
                    color: w.isCurrent ? palette.text : palette.textMuted,
                  }}
                  numberOfLines={1}
                >
                  {w.label}
                </Text>
              </View>
            );
          })}
        </View>
      </AppCard>

      {summary.weeklyTargets.length > 0 ? (
        <View style={{ marginTop: SPACING[2] }}>
          <SectionHeader title="Weekly targets" />
          <AppCard style={{ gap: SPACING[3] }}>
            {summary.weeklyTargets.map((item) => (
              <View key={item.routine.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: palette.text }}>
                    {item.routine.title}
                  </Text>
                  <Text style={{ fontSize: 13, color: palette.textMuted }}>
                    {item.completed}/{item.target}
                  </Text>
                </View>
                <ProgressBar value={item.completed} max={item.target} />
              </View>
            ))}
          </AppCard>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: { padding: SPACING[4], paddingBottom: 120 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: SPACING[3],
    gap: SPACING[2],
  },
  pageTitle: { fontSize: 24, fontWeight: '700' },
  settingsBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  statsRow: { flexDirection: 'row', gap: SPACING[2] },
  statCol: { flex: 1, gap: 2 },
  statVal: { fontSize: 20, fontWeight: '700' },
  splitBar: { height: 8, borderRadius: 999, overflow: 'hidden', flexDirection: 'row', borderWidth: 1 },
  heatmapWeekdays: { flexDirection: 'row', gap: 6 },
  heatmapRow: { flexDirection: 'row', gap: 6 },
  heatmapCell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: SPACING[3],
    paddingTop: SPACING[1],
  },
  compareCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING[2],
    flexWrap: 'wrap',
  },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  compareBarTrack: {
    width: 32,
    height: 64,
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    overflow: 'hidden',
  },
  textarea: {
    minHeight: 96,
    borderWidth: 1,
    borderRadius: RADII.input,
    padding: SPACING[3],
    textAlignVertical: 'top',
    fontSize: 15,
  },
});
