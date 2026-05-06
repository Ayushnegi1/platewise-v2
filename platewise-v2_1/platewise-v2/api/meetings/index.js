const supabase = require('../_supabase');
const { setCors, ok, err, authenticate, requireAdmin } = require('../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  const user = await authenticate(req, res); if (!user) return;

  if (req.method === 'GET') {
    if (!requireAdmin(user, res)) return;
    const { data, error } = await supabase.from('meetings')
      .select('id,scheduled_at,topic,location,status,notes,created_at,student:student_id(id,full_name,student_id,room_number),admin:scheduled_by(full_name)')
      .order('scheduled_at');
    if (error) return err(res, 'Database error', 500);
    return ok(res, data.map(m => ({
      id: m.id, scheduledAt: m.scheduled_at, topic: m.topic, location: m.location,
      status: m.status, notes: m.notes, createdAt: m.created_at,
      studentName: m.student?.full_name, studentId: m.student?.student_id,
      roomNumber: m.student?.room_number, studentUserId: m.student?.id, adminName: m.admin?.full_name,
    })));
  }

  if (req.method === 'POST') {
    if (!requireAdmin(user, res)) return;
    const { studentId, scheduledAt, topic, location, notes } = req.body || {};
    if (!studentId || !scheduledAt || !topic || !location) return err(res, 'studentId, scheduledAt, topic, location required');
    const { data: stu } = await supabase.from('users').select('id').eq('id', studentId).eq('role', 'student').single();
    if (!stu) return err(res, 'Student not found', 404);
    const { data, error } = await supabase.from('meetings')
      .insert({ student_id: studentId, scheduled_by: user.id, scheduled_at: scheduledAt, topic, location, notes: notes || null, status: 'upcoming' })
      .select('id,scheduled_at,topic,location,status').single();
    if (error) return err(res, 'Failed to create meeting', 500);
    return ok(res, data, 201);
  }

  return err(res, 'Method not allowed', 405);
};
