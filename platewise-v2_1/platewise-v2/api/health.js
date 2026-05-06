const { setCors, ok } = require('./_helpers');
module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  return ok(res, { status: 'ok', timestamp: new Date().toISOString() });
};
