const supabase = require('../_supabase');
const { setCors, ok, err, authenticate, requireAdmin } = require('../_helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  const user = await authenticate(req, res); if (!user) return;
  if (!requireAdmin(user, res)) return;
  const id = req.query.id;
  if (!id) return err(res, 'Meeting ID required');

  if (req.method === 'DELETE') {
    const { error } = await supabase.from('meetings').delete().eq('id', id);
    if (error) return err(res, 'Failed to delete', 500);
    return ok(res, { message: 'Meeting deleted', id });
  }

  if (req.method === 'PATCH') {
    const { status, scheduledAt, topic, location, notes } = req.body || {};
    const updates = {};
    if (status)             updates.status       = status;
    if (scheduledAt)        updates.scheduled_at = scheduledAt;
    if (topic)              updates.topic        = topic;
    if (location)           updates.location     = location;
    if (notes !== undefined) updates.notes       = notes;
    if (!Object.keys(updates).length) return err(res, 'Nothing to update');
    const { data, error } = await supabase.from('meetings').update(updates).eq('id', id).select().single();
    if (error) return err(res, 'Failed to update', 500);
    return ok(res, data);
  }

  return err(res, 'Method not allowed', 405);
};
