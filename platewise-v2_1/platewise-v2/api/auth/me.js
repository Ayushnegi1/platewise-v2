const supabase = require('../_supabase');
const { setCors, ok, err, authenticate } = require('../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET')    return err(res, 'Method not allowed', 405);
  const user = await authenticate(req, res);
  if (!user) return;
  const { data, error } = await supabase
    .from('users')
    .select('id,username,full_name,email,role,student_id,room_number,qr_token,created_at')
    .eq('id', user.id).single();
  if (error) return err(res, 'User not found', 404);
  return ok(res, {
    id: data.id, username: data.username, fullName: data.full_name,
    email: data.email, role: data.role, studentId: data.student_id,
    roomNumber: data.room_number, qrToken: data.qr_token, createdAt: data.created_at,
  });
};
