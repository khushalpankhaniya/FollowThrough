export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL ?? '',
  supabasePublishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
} as const;

export function hasSupabaseConfig(): boolean {
  return Boolean(env.supabaseUrl.trim() && env.supabasePublishableKey.trim());
}
