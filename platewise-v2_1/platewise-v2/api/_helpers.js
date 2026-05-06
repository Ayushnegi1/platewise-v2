const jwt       = require('jsonwebtoken');
const supabase  = require('./_supabase');

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,x-sensor-key');
}

const ok  = (res, data, status = 200) => res.status(status).json(data);
const err = (res, msg,  status = 400) => res.status(status).json({ error: msg });

async function authenticate(req, res) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) { err(res, 'No token provided', 401); return null; }
  const token = header.split(' ')[1];
  let decoded;
  try { decoded = jwt.verify(token, process.env.JWT_SECRET); }
  catch { err(res, 'Invalid or expired token', 401); return null; }

  const { data: user, error } = await supabase
    .from('users')
    .select('id,username,full_name,role,student_id,room_number,qr_token,is_active')
    .eq('id', decoded.id)
    .single();

  if (error || !user || !user.is_active) { err(res, 'User not found or deactivated', 401); return null; }
  return user;
}

function requireAdmin(user, res) {
  if (user.role !== 'admin') { err(res, 'Admin access required', 403); return false; }
  return true;
}

function requireSensorKey(req, res) {
  if (req.headers['x-sensor-key'] !== process.env.SENSOR_API_KEY) {
    err(res, 'Invalid sensor API key', 401); return false;
  }
  return true;
}

module.exports = { setCors, ok, err, authenticate, requireAdmin, requireSensorKey };
