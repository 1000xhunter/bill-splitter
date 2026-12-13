// Live trip sync for Bill Splitter.
// Stores each shared trip in Upstash Redis under a secret code that only people with the link know.
// GET  /api/trip?ping=1            -> { ok } whether a database is connected
// GET  /api/trip?id=CODE&since=REV -> { rev, trip } or { rev, same:true } when nothing changed
// PUT  /api/trip?id=CODE           -> body { baseRev, trip }; saves only if baseRev is still current,
//                                     otherwise 409 with the newer { rev, trip } so the app can merge.

const ID = /^[A-Za-z0-9_-]{16,48}$/;
const TTL = 60 * 60 * 24 * 180; // shared trips expire 180 days after the last change
const MAX = 400000; // bytes of trip JSON

// Compare-and-set in one step, so two phones saving at once can't overwrite each other.
const CAS = `
local rev = tonumber(redis.call('GET', KEYS[2]) or '0')
if tonumber(ARGV[1]) ~= rev then
  return {0, rev, redis.call('GET', KEYS[1]) or ''}
end
rev = rev + 1
redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
redis.call('SET', KEYS[2], rev, 'EX', ARGV[3])
return {1, rev}
`;

function creds() {
  const e = process.env;
  let url = e.UPSTASH_REDIS_REST_URL || e.KV_REST_API_URL;
  let token = e.UPSTASH_REDIS_REST_TOKEN || e.KV_REST_API_TOKEN;
  if (!url || !token) {
    for (const k of Object.keys(e)) {
      if (!url && /(REST_API_URL|REDIS_REST_URL)$/.test(k)) url = e[k];
      if (!token && /(REST_API_TOKEN|REDIS_REST_TOKEN)$/.test(k) && !/READ_ONLY/.test(k)) token = e[k];
    }
  }
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

async function redis(c, cmd) {
  const r = await fetch(c.url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || 'redis ' + r.status);
  return j.result;
}

function readBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  if (typeof req.body === 'string') {
    try { return Promise.resolve(JSON.parse(req.body)); } catch (e) { return Promise.resolve(null); }
  }
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (ch) => { data += ch; if (data.length > MAX * 2) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(data)); } catch (e) { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  const c = creds();

  if (q.ping !== undefined) {
    const out = { ok: !!c };
    if (!c) out.hint = 'Connect an Upstash Redis database to this project in Vercel, then redeploy.';
    return res.status(200).json(out);
  }
  if (!c) return res.status(503).json({ error: 'No database connected' });

  const id = String(q.id || '');
  if (!ID.test(id)) return res.status(400).json({ error: 'Bad trip code' });
  const k = 'trip:' + id;
  const kr = k + ':rev';

  try {
    if (req.method === 'GET') {
      const rev = +((await redis(c, ['GET', kr])) || 0);
      if (!rev) return res.status(404).json({ error: 'Not found' });
      if (+q.since === rev) return res.status(200).json({ rev, same: true });
      const doc = await redis(c, ['GET', k]);
      return res.status(200).json({ rev, trip: doc ? JSON.parse(doc) : null });
    }
    if (req.method === 'PUT' || req.method === 'POST') {
      const body = await readBody(req);
      if (!body || !body.trip || typeof body.trip !== 'object' || !Array.isArray(body.trip.bills)) {
        return res.status(400).json({ error: 'Missing trip' });
      }
      const json = JSON.stringify(body.trip);
      if (json.length > MAX) return res.status(413).json({ error: 'Trip too large' });
      const r = await redis(c, ['EVAL', CAS, '2', k, kr, String(+body.baseRev || 0), json, String(TTL)]);
      if (+r[0] === 1) return res.status(200).json({ ok: true, rev: +r[1] });
      return res.status(409).json({ rev: +r[1], trip: r[2] ? JSON.parse(r[2]) : null });
    }
    res.setHeader('Allow', 'GET, PUT');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    return res.status(502).json({ error: 'Database error' });
  }
};
