import { supabase, isSupabaseConfigured } from './supabase';

export function isInsForgeConfigured(): boolean {
  return isSupabaseConfigured();
}

/**
 * Compatibility adapter mapping legacy `insforge.*` service calls directly
 * to the Supabase client (`supabase.from`, `supabase.rpc`, `supabase.functions`, `supabase.auth`).
 */
export const insforge = {
  database: supabase,
  functions: supabase.functions,
  auth: {
    getCurrentUser: async () => {
      const { data, error } = await supabase.auth.getUser();
      return { data: { user: data?.user ?? null }, error };
    },
    getCurrentSession: async () => {
      const { data, error } = await supabase.auth.getSession();
      return { data: { session: data?.session ?? null }, error };
    },
    onAuthStateChange: (cb: (event: string, session: any) => void) => {
      const { data } = supabase.auth.onAuthStateChange((event, session) => cb(event, session));
      return () => data.subscription.unsubscribe();
    },
    signOut: () => supabase.auth.signOut(),
    signInWithPassword: (creds: { email: string; password: string }) =>
      supabase.auth.signInWithPassword(creds),
    getProfile: async (_userId?: string) => {
      const { data, error } = await supabase.auth.getUser();
      const meta = data?.user?.user_metadata || {};
      return {
        data: { profile: meta, addresses: Array.isArray(meta.addresses) ? meta.addresses : [] },
        error
      };
    },
    setProfile: async (profileData: Record<string, unknown>) => {
      const { data, error } = await supabase.auth.updateUser({ data: profileData });
      return { data: { user: data?.user ?? null }, error };
    }
  }
};

export default insforge;
