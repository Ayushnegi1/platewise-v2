const bcrypt   = require('bcryptjs');
const supabase = require('../_supabase');
const { setCors, ok, err, authenticate } = require('../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST')   return err(res, 'Method not allowed', 405);
  const user = await authenticate(req, res);
  if (!user) return;
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) return err(res, 'Both passwords required');
  if (newPassword.length < 6)           return err(res, 'Min 6 characters');
  const { data: row } = await supabase.from('users').select('password_hash').eq('id', user.id).single();
  const valid = await bcrypt.compare(currentPassword, row.password_hash);
  if (!valid) return err(res, 'Current password incorrect', 401);
  const hash = await bcrypt.hash(newPassword, 10);
  await supabase.from('users').update({ password_hash: hash }).eq('id', user.id);
  return ok(res, { message: 'Password updated' });
};
