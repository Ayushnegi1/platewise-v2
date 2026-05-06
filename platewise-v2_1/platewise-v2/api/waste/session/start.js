const supabase = require('../../_supabase');
const { setCors, ok, err, authenticate } = require('../../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST')   return err(res, 'Method not allowed', 405);
  const caller = await authenticate(req, res);
  if (!caller) return;

  const { qrToken, sensorId = 'SENSOR-01' } = req.body || {};
  if (!qrToken) return err(res, 'qrToken is required');

  const { data: scannedUser, error: uErr } = await supabase
    .from('users')
    .select('id,full_name,student_id,room_number')
    .eq('qr_token', qrToken).eq('is_active', true).single();
  if (uErr || !scannedUser) return err(res, 'QR code not recognised', 404);

  // Expire old open sessions on this sensor
  await supabase.from('sensor_sessions').update({ status: 'expired' })
    .eq('sensor_id', sensorId).in('status', ['scanned', 'weighed']);

  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const { data: session, error: sErr } = await supabase
    .from('sensor_sessions')
    .insert({ user_id: scannedUser.id, sensor_id: sensorId, expires_at: expiresAt, status: 'scanned' })
    .select('id,expires_at').single();
  if (sErr) return err(res, 'Could not create session', 500);

  return ok(res, {
    sessionId: session.id, expiresAt: session.expires_at,
    user: { id: scannedUser.id, fullName: scannedUser.full_name, studentId: scannedUser.student_id, roomNumber: scannedUser.room_number },
  }, 201);
};
