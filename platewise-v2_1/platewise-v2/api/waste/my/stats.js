const supabase = require('../../_supabase');
const { setCors, ok, err, authenticate } = require('../../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET')    return err(res, 'Method not allowed', 405);
  const user = await authenticate(req, res);
  if (!user) return;

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const nowIST  = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const todayUTC= new Date(new Date(nowIST.toISOString().split('T')[0]).getTime() - 5.5 * 60 * 60 * 1000).toISOString();

  const { data: records } = await supabase
    .from('waste_records').select('weight_grams,recorded_at').eq('user_id', user.id).gte('recorded_at', weekAgo);

  const weekTotal  = (records || []).reduce((a, r) => a + parseFloat(r.weight_grams), 0);
  const todayTotal = (records || []).filter(r => r.recorded_at >= todayUTC).reduce((a, r) => a + parseFloat(r.weight_grams), 0);
  const weekAvg    = weekTotal / 7;

  const { data: allRecs } = await supabase.from('waste_records').select('user_id,weight_grams').gte('recorded_at', weekAgo);
  const totals = {};
  for (const r of (allRecs || [])) totals[r.user_id] = (totals[r.user_id] || 0) + parseFloat(r.weight_grams);
  const sorted = Object.entries(totals).sort((a, b) => a[1] - b[1]);
  const rank   = sorted.findIndex(([uid]) => uid === user.id) + 1;

  return ok(res, { week_total: Math.round(weekTotal), today_total: Math.round(todayTotal), week_avg: Math.round(weekAvg), rank: rank || null, total_students: sorted.length });
};
