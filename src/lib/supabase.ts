import { createClient } from '@supabase/supabase-js';

export const supabaseUrl =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL
    ? import.meta.env.VITE_SUPABASE_URL
    : 'https://hrypzwhseostkwgvsrrv.supabase.co';

export const supabaseAnonKey =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY
    ? import.meta.env.VITE_SUPABASE_ANON_KEY
    : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhyeXB6d2hzZW9zdGt3Z3ZzcnJ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY3NTY1NzAsImV4cCI6MjExMjMzMjU3MH0.NKr8LbXw5JbUA5IOFPHexJI_YE6fRspaxIryJlkJ_6k';

export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      supabaseUrl.trim() !== '' &&
      supabaseAnonKey.trim() !== '' &&
      !supabaseUrl.includes('your-project')
  );
}

// Client-side Supabase instance initialized with public anonymous key ONLY.
// Service-role keys must NEVER be exposed in frontend code.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);

export default supabase;
