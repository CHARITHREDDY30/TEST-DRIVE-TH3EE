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

// Safe in-memory mutex lock with timeout to prevent browser navigator.locks deadlocks
// across suspended tabs or multi-tab sessions in @supabase/supabase-js v2.
const authLocks = new Map<string, Promise<unknown>>();

async function safeAuthLock<R>(name: string, acquireTimeout: number, fn: () => Promise<R>): Promise<R> {
  const prev = authLocks.get(name) || Promise.resolve();
  const timeoutMs = acquireTimeout > 0 ? Math.min(acquireTimeout, 4000) : 4000;

  let release!: () => void;
  const current = new Promise<void>((res) => {
    release = res;
  });
  authLocks.set(name, current);

  try {
    await Promise.race([
      prev.catch(() => undefined),
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs))
    ]);
    return await fn();
  } finally {
    release();
    if (authLocks.get(name) === current) {
      authLocks.delete(name);
    }
  }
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
      detectSessionInUrl: true,
      lock: safeAuthLock
    }
  }
);

export default supabase;
