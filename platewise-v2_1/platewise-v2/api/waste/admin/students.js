const supabase = require('../../_supabase');
const { setCors, ok, err, authenticate, requireAdmin } = require('../../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET')    return err(res, 'Method not allowed', 405);
  const user = await authenticate(req, res); if (!user) return;
  if (!requireAdmin(user, res)) return;

  const weekAgo  = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const nowIST   = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const todayUTC = new Date(new Date(nowIST.toISOString().split('T')[0]).getTime() - 5.5 * 60 * 60 * 1000).toISOString();

  const [{ data: students }, { data: records }] = await Promise.all([
    supabase.from('users').select('id,username,full_name,student_id,room_number').eq('role', 'student').eq('is_active', true).order('full_name'),
    supabase.from('waste_records').select('user_id,weight_grams,recorded_at').gte('recorded_at', weekAgo),
  ]);

  const agg = {};
  for (const r of (records || [])) {
    if (!agg[r.user_id]) agg[r.user_id] = { week: 0, today: 0 };
    agg[r.user_id].week += parseFloat(r.weight_grams);
    if (r.recorded_at >= todayUTC) agg[r.user_id].today += parseFloat(r.weight_grams);
  }

  const result = (students || []).map(s => {
    const a = agg[s.id] || { week: 0, today: 0 };
    return { id: s.id, username: s.username, full_name: s.full_name, student_id: s.student_id, room_number: s.room_number, week_total: Math.round(a.week), week_avg: Math.round(a.week / 7), today_total: Math.round(a.today) };
  }).sort((a, b) => b.week_total - a.week_total);

  return ok(res, result);
};
