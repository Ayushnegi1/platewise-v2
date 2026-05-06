const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const supabase = require('../_supabase');
const { setCors, ok, err } = require('../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST')   return err(res, 'Method not allowed', 405);

  const { username, password } = req.body || {};
  if (!username || !password)  return err(res, 'Username and password required');

  const { data: user, error } = await supabase
    .from('users')
    .select('id,username,full_name,email,password_hash,role,student_id,room_number,qr_token,is_active')
    .eq('username', username.trim().toLowerCase())
    .single();

  if (error || !user)  return err(res, 'Invalid username or password', 401);
  if (!user.is_active) return err(res, 'Account is deactivated', 403);

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) return err(res, 'Invalid username or password', 401);

  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

  return ok(res, {
    token,
    user: {
      id: user.id, username: user.username, fullName: user.full_name,
      email: user.email, role: user.role, studentId: user.student_id,
      roomNumber: user.room_number, qrToken: user.qr_token,
    },
  });
};
