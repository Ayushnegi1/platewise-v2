const supabase = require('../../_supabase');
const { setCors, ok, err, authenticate } = require('../../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET')    return err(res, 'Method not allowed', 405);
  const caller = await authenticate(req, res); if (!caller) return;
  const token = req.query.token;
  if (!token) return err(res, 'token required');
  const { data, error } = await supabase.from('users')
    .select('id,full_name,student_id,room_number').eq('qr_token', token).eq('is_active', true).single();
  if (error || !data) return err(res, 'QR code not recognised', 404);
  return ok(res, data);
};
