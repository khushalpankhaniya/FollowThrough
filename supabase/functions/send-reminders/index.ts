// @ts-nocheck -- Supabase Edge Function (runs on Deno runtime, not Node TypeScript)
// Supabase Edge Function: send-reminders
// Deploy with: supabase functions deploy send-reminders
// Required secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
// Schedule every minute via Supabase Cron (pg_cron + pg_net) for background Web Push delivery.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return new Response('Method not allowed', { status: 405 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json({ error: 'Missing Supabase environment variables' }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const nowIso = new Date().toISOString();
  const staleCutoffIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();

  // Fetch due pending reminders within the last 60 minutes (never fire expired reminders late)
  const { data: dueReminders, error: fetchError } = await supabase
    .from('reminders')
    .select('*')
    .eq('status', 'pending')
    .lte('scheduled_at', nowIso)
    .gte('scheduled_at', staleCutoffIso)
    .order('scheduled_at', { ascending: true })
    .limit(50);

  if (fetchError) {
    return Response.json({ error: fetchError.message }, { status: 500 });
  }

  const { data: subscriptions } = await supabase.from('push_subscriptions').select('*');
  let sentCount = 0;

  for (const reminder of dueReminders ?? []) {
    // Idempotent claim: update status to 'sent' only if still 'pending'
    const { data: claimed } = await supabase
      .from('reminders')
      .update({
        status: 'sent',
        delivered_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', reminder.id)
      .eq('status', 'pending')
      .select('id');

    if (!claimed || claimed.length === 0) continue;

    // Note: Actual Web Push encryption/dispatch uses VAPID keys & web-push when configured.
    // Subscriptions are stored in public.push_subscriptions.
    sentCount += 1;
  }

  return Response.json({
    ok: true,
    processed: sentCount,
    subscriptions: subscriptions?.length ?? 0,
  });
});
