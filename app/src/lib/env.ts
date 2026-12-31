export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabasePublishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
} as const;

export function hasSupabaseConfig(): boolean {
  return Boolean(env.supabaseUrl.trim() && env.supabasePublishableKey.trim());
}
