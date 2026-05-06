const supabase = require('../../_supabase');
const { setCors, ok, err, authenticate } = require('../../_helpers');

function getMealType() {
  const h = (new Date().getUTCHours() + 5) % 24;
  return h >= 6 && h < 11 ? 'breakfast' : h >= 11 && h < 16 ? 'lunch' : 'dinner';
}

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST')   return err(res, 'Method not allowed', 405);
  const caller = await authenticate(req, res);
  if (!caller) return;

  const { sessionId } = req.body || {};
  if (!sessionId) return err(res, 'sessionId required');
  const now = new Date().toISOString();

  const { data: session, error } = await supabase
    .from('sensor_sessions').select('id,user_id,weight_grams,sensor_id')
    .eq('id', sessionId).eq('status', 'weighed').gt('expires_at', now).single();
  if (error || !session) return err(res, 'Session not found, not weighed, or expired', 404);

  const { data: record, error: recErr } = await supabase
    .from('waste_records')
    .insert({ user_id: session.user_id, weight_grams: session.weight_grams, meal_type: getMealType(), sensor_id: session.sensor_id, recorded_at: now })
    .select('id,weight_grams,meal_type,recorded_at').single();
  if (recErr) return err(res, 'Failed to save record', 500);

  await supabase.from('sensor_sessions').update({ status: 'confirmed' }).eq('id', sessionId);

  return ok(res, {
    message: 'Waste record saved',
    wasteRecord: { id: record.id, weightGrams: parseFloat(record.weight_grams), mealType: record.meal_type, recordedAt: record.recorded_at },
  }, 201);
};
