import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || 'https://ufsqavndpjphowuacxfi.supabase.co';
const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || 'sb_publishable_bi6FJMmLsPv85TEnpRwp6Q_uRH9I4JP';
const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
  const { data, error } = await supabase.from('personnel').select('*');
  console.log("Personnel:", data);
  if (error) console.error("Error:", error);
}

test();
