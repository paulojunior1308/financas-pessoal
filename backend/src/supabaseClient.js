import { createClient } from '@supabase/supabase-js';
import ws from 'ws';
import { assertBackendEnv } from './lib/env.js';

assertBackendEnv();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Service-role client: bypasses RLS. Queries are scoped by SHARED_USER_ID (req.userId).
// `transport: ws` is required because Node 20 has no native WebSocket and the
// supabase-js realtime client (unused here, but initialized unconditionally) needs one.
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
  realtime: { transport: ws },
});
