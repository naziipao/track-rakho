import { PostgrestClient } from '@supabase/postgrest-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// The app only reads and writes tables, so we use Supabase's small database
// client instead of the full supabase-js package (which also bundles login,
// realtime and file storage code we never use). Same `supabase.from(...)` API.
export const supabase = new PostgrestClient(`${supabaseUrl}/rest/v1`, {
  headers: {
    apikey: supabaseAnonKey,
    Authorization: `Bearer ${supabaseAnonKey}`,
  },
});
