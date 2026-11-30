import { supabase, isTableMissing, markTableMissing, isMissingTableError } from '../lib/supabase';

export async function validatePromo(code) {
  if (!code || isTableMissing('promos')) return null;

  const { data, error } = await supabase
    .from('promos')
    .select('*')
    .eq('code', code.trim().toUpperCase())
    .eq('active', true)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) markTableMissing('promos');
    return null;
  }
  return data || null;
}
