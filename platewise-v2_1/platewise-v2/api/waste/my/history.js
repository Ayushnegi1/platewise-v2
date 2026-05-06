const supabase = require('../../_supabase');
const { setCors, ok, err, authenticate } = require('../../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET')    return err(res, 'Method not allowed', 405);
  const user = await authenticate(req, res);
  if (!user) return;

  const page  = Math.max(1, parseInt(req.query.page  || 1));
  const limit = Math.min(50, parseInt(req.query.limit || 30));
  const from  = (page - 1) * limit;

  const { data, error, count } = await supabase
    .from('waste_records')
    .select('id,weight_grams,meal_type,recorded_at,sensor_id,notes', { count: 'exact' })
    .eq('user_id', user.id).order('recorded_at', { ascending: false }).range(from, from + limit - 1);
  if (error) return err(res, 'Database error', 500);
  return ok(res, { data, total: count, page, limit });
};
