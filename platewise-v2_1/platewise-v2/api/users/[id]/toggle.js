const supabase = require('../../_supabase');
const { setCors, ok, err, authenticate, requireAdmin } = require('../../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'PATCH')  return err(res, 'Method not allowed', 405);
  const user = await authenticate(req, res); if (!user) return;
  if (!requireAdmin(user, res)) return;
  const id = req.query.id;
  if (!id) return err(res, 'User ID required');
  const { data: existing } = await supabase.from('users').select('is_active').eq('id', id).single();
  if (!existing) return err(res, 'User not found', 404);
  const { data, error } = await supabase.from('users').update({ is_active: !existing.is_active }).eq('id', id).select('id,full_name,is_active').single();
  if (error) return err(res, 'Failed to update', 500);
  return ok(res, data);
};
