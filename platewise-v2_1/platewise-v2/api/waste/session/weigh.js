const supabase = require('../../_supabase');
const { setCors, ok, err, requireSensorKey } = require('../../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST')   return err(res, 'Method not allowed', 405);
  if (!requireSensorKey(req, res)) return;

  const { sessionId, weightGrams, sensorId } = req.body || {};
  if (!sessionId || weightGrams == null || !sensorId)
    return err(res, 'sessionId, weightGrams, sensorId required');
  if (typeof weightGrams !== 'number' || weightGrams < 0)
    return err(res, 'weightGrams must be a non-negative number');

  const now = new Date().toISOString();
  const { data: session, error } = await supabase
    .from('sensor_sessions').select('id')
    .eq('id', sessionId).eq('sensor_id', sensorId).eq('status', 'scanned').gt('expires_at', now).single();
  if (error || !session) return err(res, 'Session not found, expired, or already weighed', 404);

  await supabase.from('sensor_sessions')
    .update({ status: 'weighed', weight_grams: weightGrams, weighed_at: now }).eq('id', sessionId);

  return ok(res, { message: 'Weight recorded', sessionId, weightGrams });
};
