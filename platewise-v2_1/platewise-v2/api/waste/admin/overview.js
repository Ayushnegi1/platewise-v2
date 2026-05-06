const supabase = require('../../_supabase');
const { setCors, ok, err, authenticate, requireAdmin } = require('../../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET')    return err(res, 'Method not allowed', 405);
  const user = await authenticate(req, res); if (!user) return;
  if (!requireAdmin(user, res)) return;

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const [{ data: records }, { data: students }] = await Promise.all([
    supabase.from('waste_records').select('user_id,weight_grams,meal_type,recorded_at').gte('recorded_at', weekAgo),
    supabase.from('users').select('id,full_name,student_id,room_number').eq('role', 'student').eq('is_active', true),
  ]);

  const stuMap = {};
  for (const s of (students || [])) stuMap[s.id] = s;

  // Daily averages
  const dayMap = {};
  for (const r of (records || [])) {
    const ist = new Date(new Date(r.recorded_at).getTime() + 5.5 * 60 * 60 * 1000);
    const day = ist.toISOString().split('T')[0];
    if (!dayMap[day]) dayMap[day] = { total: 0, users: new Set() };
    dayMap[day].total += parseFloat(r.weight_grams);
    dayMap[day].users.add(r.user_id);
  }
  const daily = Object.entries(dayMap)
    .map(([day, v]) => ({ day, total_grams: Math.round(v.total), avg_grams: Math.round(v.total / Math.max(1, v.users.size)), student_count: v.users.size }))
    .sort((a, b) => a.day.localeCompare(b.day));

  // By meal
  const mealMap = {};
  for (const r of (records || [])) {
    if (!mealMap[r.meal_type]) mealMap[r.meal_type] = { total: 0, count: 0 };
    mealMap[r.meal_type].total += parseFloat(r.weight_grams);
    mealMap[r.meal_type].count++;
  }
  const byMeal = Object.entries(mealMap).map(([meal_type, v]) => ({ meal_type, avg_grams: Math.round(v.total / v.count) }));

  // Top wasters
  const userTotals = {};
  for (const r of (records || [])) userTotals[r.user_id] = (userTotals[r.user_id] || 0) + parseFloat(r.weight_grams);
  const topWasters = Object.entries(userTotals).sort((a, b) => b[1] - a[1]).slice(0, 10)
    .map(([uid, total]) => ({ ...(stuMap[uid] || { full_name: 'Unknown', student_id: '—' }), week_total: Math.round(total) }));

  return ok(res, { daily, byMeal, topWasters, totalStudents: students?.length || 0 });
};
