import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY in .env');
  process.exit(1);
}

const supabase = createClient(url, key);

function formatLocalDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(base, delta) {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + delta);
}

async function main() {
  const now = new Date();
  const todayStr = formatLocalDate(now);
  const yesterdayStr = formatLocalDate(addDays(now, -1));
  const twoDaysAgoStr = formatLocalDate(addDays(now, -2));
  const tomorrowStr = formatLocalDate(addDays(now, 1));
  const nextWeekStr = formatLocalDate(addDays(now, 7));

  console.log('1) Testing CRUD operations on Supabase...');

  const probeId = randomUUID();
  const ins = await supabase.from('lists').insert({ id: probeId, name: '__probe_list__' });
  if (ins.error) throw new Error(`lists insert failed: ${ins.error.message}`);

  const upd = await supabase.from('lists').update({ name: '__probe_updated__' }).eq('id', probeId);
  if (upd.error) throw new Error(`lists update failed: ${upd.error.message}`);

  const del = await supabase.from('lists').delete().eq('id', probeId);
  if (del.error) throw new Error(`lists delete failed: ${del.error.message}`);
  console.log('   lists CRUD: OK');

  console.log('2) Seeding dummy data for Phases 1-5...');

  // Categories (lists)
  const listWorkId = randomUUID();
  const listHomeId = randomUUID();
  const listHealthId = randomUUID();

  const listsRes = await supabase.from('lists').upsert([
    { id: listWorkId, name: 'Work', sort_order: 0 },
    { id: listHomeId, name: 'Home', sort_order: 1 },
    { id: listHealthId, name: 'Health', sort_order: 2 },
  ]);
  if (listsRes.error) throw new Error(`Seed lists failed: ${listsRes.error.message}`);

  // Tasks: Today (timed, anytime, completed), Inbox, Yesterday (recovery + move_count=3), Tomorrow, Next week, Split parent+child
  const parentTaskId = randomUUID();
  const focusTaskId = randomUUID();
  const timedTaskId = randomUUID();

  const tasksRes = await supabase.from('tasks').upsert([
    {
      id: focusTaskId,
      list_id: listWorkId,
      title: 'Finish Q1 project outline',
      notes: 'Keep it concise — 3 bullet points per section.',
      status: 'open',
      priority: 'high',
      scheduled_date: todayStr,
      scheduled_time: '10:00',
      duration_minutes: 45,
      move_count: 0,
      checklist: [
        { id: randomUUID(), text: 'Draft goals', done: true },
        { id: randomUUID(), text: 'Review timeline', done: false },
      ],
    },
    {
      id: timedTaskId,
      list_id: listWorkId,
      title: 'Design review call',
      status: 'open',
      priority: 'normal',
      scheduled_date: todayStr,
      scheduled_time: '14:30',
      duration_minutes: 30,
      move_count: 0,
      checklist: [],
    },
    {
      id: randomUUID(),
      list_id: listHomeId,
      title: 'Water balcony plants',
      status: 'open',
      priority: 'low',
      scheduled_date: todayStr,
      duration_minutes: 10,
      move_count: 0,
      checklist: [],
    },
    {
      id: randomUUID(),
      list_id: listHomeId,
      title: 'Morning coffee & inbox zero',
      status: 'completed',
      priority: 'normal',
      scheduled_date: todayStr,
      duration_minutes: 15,
      move_count: 0,
      checklist: [],
      completed_at: now.toISOString(),
    },
    {
      id: randomUUID(),
      list_id: listHomeId,
      title: 'Buy desk lamp',
      notes: 'Warm white LED',
      status: 'open',
      priority: 'normal',
      scheduled_date: null,
      duration_minutes: 20,
      move_count: 0,
      checklist: [],
    },
    {
      id: randomUUID(),
      list_id: null,
      title: 'Read article on calm planning',
      status: 'open',
      priority: 'low',
      scheduled_date: null,
      move_count: 0,
      checklist: [],
    },
    {
      id: randomUUID(),
      list_id: listWorkId,
      title: 'Clean up old emails (moved 3x)',
      status: 'open',
      priority: 'normal',
      scheduled_date: yesterdayStr,
      duration_minutes: 40,
      move_count: 3,
      checklist: [],
    },
    {
      id: randomUUID(),
      list_id: listHomeId,
      title: 'Pay electricity bill',
      status: 'open',
      priority: 'high',
      scheduled_date: twoDaysAgoStr,
      duration_minutes: 10,
      move_count: 0,
      checklist: [],
    },
    {
      id: randomUUID(),
      list_id: listHomeId,
      title: 'Grocery run',
      status: 'open',
      priority: 'normal',
      scheduled_date: tomorrowStr,
      duration_minutes: 45,
      move_count: 0,
      checklist: [],
    },
    {
      id: randomUUID(),
      list_id: listWorkId,
      title: 'Plan sprint backlog',
      status: 'open',
      priority: 'normal',
      scheduled_date: nextWeekStr,
      duration_minutes: 30,
      move_count: 0,
      checklist: [],
    },
    {
      id: parentTaskId,
      list_id: listHomeId,
      title: 'Organize garage',
      status: 'open',
      priority: 'normal',
      archived_at: now.toISOString(),
      duration_minutes: 90,
      move_count: 0,
      checklist: [],
    },
    {
      id: randomUUID(),
      list_id: listHomeId,
      title: 'Organize garage (Part 1)',
      status: 'open',
      priority: 'normal',
      scheduled_date: todayStr,
      duration_minutes: 30,
      move_count: 0,
      checklist: [],
      parent_id: parentTaskId,
    },
  ]);
  if (tasksRes.error) throw new Error(`Seed tasks failed: ${tasksRes.error.message}`);

  // Routines: Daily, Times per week, Flexible
  const rDailyId = randomUUID();
  const rWeeklyTargetId = randomUUID();
  const rFlexibleId = randomUUID();

  const routinesRes = await supabase.from('routines').upsert([
    {
      id: rDailyId,
      list_id: listHealthId,
      title: 'Evening walk',
      priority: 'normal',
      scheduled_time: '18:30',
      duration_minutes: 20,
    },
    {
      id: rWeeklyTargetId,
      list_id: listHealthId,
      title: 'Strength workout',
      priority: 'normal',
      duration_minutes: 35,
    },
    {
      id: rFlexibleId,
      list_id: listHomeId,
      title: 'Declutter one drawer',
      priority: 'low',
      duration_minutes: 15,
    },
  ]);
  if (routinesRes.error) throw new Error(`Seed routines failed: ${routinesRes.error.message}`);

  const schedulesRes = await supabase.from('routine_schedules').upsert([
    {
      id: randomUUID(),
      routine_id: rDailyId,
      effective_from: twoDaysAgoStr,
      kind: 'daily',
    },
    {
      id: randomUUID(),
      routine_id: rWeeklyTargetId,
      effective_from: twoDaysAgoStr,
      kind: 'times_per_week',
      times_per_week: 3,
    },
    {
      id: randomUUID(),
      routine_id: rFlexibleId,
      effective_from: twoDaysAgoStr,
      kind: 'flexible',
    },
  ]);
  if (schedulesRes.error) throw new Error(`Seed schedules failed: ${schedulesRes.error.message}`);

  // Routine logs (1 completed + 1 partial for weekly target)
  const logsRes = await supabase.from('routine_logs').upsert([
    {
      id: randomUUID(),
      routine_id: rWeeklyTargetId,
      occurrence_date: yesterdayStr,
      seq: 1,
      status: 'completed',
      completed_at: now.toISOString(),
    },
    {
      id: randomUUID(),
      routine_id: rFlexibleId,
      occurrence_date: yesterdayStr,
      seq: 1,
      status: 'partial',
      completed_at: now.toISOString(),
    },
  ]);
  if (logsRes.error) throw new Error(`Seed routine_logs failed: ${logsRes.error.message}`);

  // Daily plan & focus for today
  const planRes = await supabase.from('daily_plans').upsert({
    plan_date: todayStr,
    day_mode: 'normal',
    recovery_dismissed: false,
    note: 'Keeping today focused and realistic.',
  });
  if (planRes.error) throw new Error(`Seed daily_plans failed: ${planRes.error.message}`);

  const focusRes = await supabase.from('daily_focus').upsert({
    plan_date: todayStr,
    position: 1,
    task_id: focusTaskId,
    routine_id: null,
  });
  if (focusRes.error) throw new Error(`Seed daily_focus failed: ${focusRes.error.message}`);

  // Verify task_history trigger recorded inserts
  const histRes = await supabase.from('task_history').select('id').limit(5);
  if (histRes.error) throw new Error(`task_history read failed: ${histRes.error.message}`);

  console.log('   All operations & dummy data seeded successfully!');
  console.log(`   Summary: 3 categories, 12 tasks, 3 routines, 3 schedules, 2 logs, 1 daily_plan, 1 daily_focus, ${histRes.data.length}+ task_history rows.`);
}

main().catch((err) => {
  console.error('Verification/Seed failed:', err.message);
  process.exit(1);
});
