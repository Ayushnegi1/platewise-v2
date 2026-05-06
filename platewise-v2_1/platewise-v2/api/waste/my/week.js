const supabase = require('../../_supabase');
const { setCors, ok, err, authenticate } = require('../../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET')    return err(res, 'Method not allowed', 405);
  const user = await authenticate(req, res);
  if (!user) return;

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('waste_records').select('weight_grams,recorded_at')
    .eq('user_id', user.id).gte('recorded_at', since).order('recorded_at');
  if (error) return err(res, 'Database error', 500);

  const grouped = {};
  for (const row of data) {
    const ist = new Date(new Date(row.recorded_at).getTime() + 5.5 * 60 * 60 * 1000);
    const day = ist.toISOString().split('T')[0];
    grouped[day] = (grouped[day] || 0) + parseFloat(row.weight_grams);
  }
  return ok(res, Object.entries(grouped).map(([day, total]) => ({ day, total_grams: Math.round(total) })));
};
