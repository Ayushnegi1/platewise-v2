const supabase = require('../_supabase');
const { setCors, ok, err, authenticate } = require('../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET')    return err(res, 'Method not allowed', 405);
  const user = await authenticate(req, res); if (!user) return;
  const { data, error } = await supabase.from('meetings')
    .select('id,scheduled_at,topic,location,status,notes,admin:scheduled_by(full_name)')
    .eq('student_id', user.id).order('scheduled_at');
  if (error) return err(res, 'Database error', 500);
  return ok(res, data.map(m => ({ id: m.id, scheduledAt: m.scheduled_at, topic: m.topic, location: m.location, status: m.status, notes: m.notes, adminName: m.admin?.full_name })));
};
