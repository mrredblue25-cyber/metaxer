'use strict'
import { createClient } from
    "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL =
    "https://xkjnrdfjtcjjloahneme.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_gx5tDXileEFyRVt84Pjyvw_0Cem_oy_";

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);
