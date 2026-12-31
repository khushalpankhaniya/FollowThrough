import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';
import { env, hasSupabaseConfig } from './env';

let client: SupabaseClient<Database> | null = null;

export function getSupabaseClient(): SupabaseClient<Database> {
  if (!hasSupabaseConfig()) {
    throw new Error(
      'Missing Supabase configuration. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in web/.env.',
    );
  }
  if (!client) {
    client = createClient<Database>(env.supabaseUrl, env.supabasePublishableKey);
  }
  return client;
}

export interface ConnectionCheckResult {
  connected: boolean;
  tablesReady: boolean;
  message: string;
}

export async function checkSupabaseConnection(): Promise<ConnectionCheckResult> {
  if (!hasSupabaseConfig()) {
    return {
      connected: false,
      tablesReady: false,
      message: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY in .env.',
    };
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase.from('tasks').select('id').limit(1);

  if (!error) {
    return {
      connected: true,
      tablesReady: true,
      message: 'Connected to Supabase and tasks table is ready.',
    };
  }

  const msg = error.message || 'Unknown Supabase error';
  const missingTable =
    error.code === '42P01' ||
    msg.includes('Could not find the table') ||
    msg.includes('does not exist');

  if (missingTable) {
    return {
      connected: true,
      tablesReady: false,
      message: 'Connected to Supabase, but tables are not created yet. Run 0001_init.sql.',
    };
  }

  return {
    connected: false,
    tablesReady: false,
    message: msg,
  };
}
