const bcrypt   = require('bcryptjs');
const supabase = require('../_supabase');
const { setCors, ok, err, authenticate, requireAdmin } = require('../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  const user = await authenticate(req, res); if (!user) return;
  if (!requireAdmin(user, res)) return;

  if (req.method === 'GET') {
    const { data, error } = await supabase.from('users')
      .select('id,username,full_name,email,role,student_id,room_number,qr_token,is_active,created_at')
      .order('role').order('full_name');
    if (error) return err(res, 'Database error', 500);
    return ok(res, data);
  }

  if (req.method === 'POST') {
    const { username, fullName, email, password, role, studentId, roomNumber } = req.body || {};
    if (!username || !fullName || !email || !password || !role) return err(res, 'All fields required');
    if (!['student', 'admin'].includes(role)) return err(res, 'Invalid role');
    if (password.length < 6) return err(res, 'Password min 6 chars');
    const hash = await bcrypt.hash(password, 10);
    const { data, error } = await supabase.from('users')
      .insert({ username: username.trim().toLowerCase(), full_name: fullName.trim(), email: email.trim().toLowerCase(), password_hash: hash, role, student_id: studentId || null, room_number: roomNumber || null })
      .select('id,username,full_name,email,role,student_id,room_number,qr_token').single();
    if (error) {
      if (error.code === '23505') return err(res, 'Username or email already exists', 409);
      return err(res, 'Failed to create user', 500);
    }
    return ok(res, data, 201);
  }

  return err(res, 'Method not allowed', 405);
};
