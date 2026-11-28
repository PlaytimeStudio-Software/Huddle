// Device sign-in for apps that can't show a web sign-in page (Forge3D's Huddle add-on).
//
// 1. The app calls POST /api/device/start and gets a short code plus a link.
// 2. The person opens the link in their browser, signs in with authentik as usual, checks the
//    code matches and clicks Approve (GET/POST /device).
// 3. The app polls POST /api/device/poll until it receives its token.
//
// Tokens are random, shown once, and stored only as SHA-256 hashes in DATA_DIR/tokens.json.
// They're sent as "Authorization: Bearer <token>" and can be revoked from ⚙ Settings >
// Connected apps (GET /api/devices, POST /api/devices/revoke).

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const CODE_MINUTES = 10;
const ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels: codes never spell words

function createDevices({ dataDir, sessionDays = 90 }) {
  const file = path.join(dataDir, 'tokens.json');
  const pending = new Map(); // device_code -> {userCode, app, exp, approvedBy, token}
  const hash = t => crypto.createHash('sha256').update(String(t)).digest('hex');

  function load() {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { tokens: [] }; }
  }
  function save(db) {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, file);
  }
  function sweep() {
    const now = Date.now();
    for (const [k, v] of pending) if (v.exp < now) pending.delete(k);
  }
  const userCode = () => {
    const pick = () => ALPHABET[crypto.randomInt(ALPHABET.length)];
    return `${pick()}${pick()}${pick()}${pick()}-${pick()}${pick()}${pick()}${pick()}`;
  };

  // The signed-in user behind a bearer token, or null.
  function userFromToken(header) {
    const m = /^Bearer\s+([A-Za-z0-9_-]{20,})$/.exec(String(header || ''));
    if (!m) return null;
    const db = load();
    const h = hash(m[1]);
    const t = db.tokens.find(x => x.hash === h && !x.revoked && x.exp > Date.now());
    if (!t) return null;
    return { sub: t.sub, name: t.name, username: t.username, device: t.id, app: t.app };
  }

  function routes(app, auth, page) {
    const json = require('express').json({ limit: '4kb' });

    app.post('/api/device/start', json, (req, res) => {
      sweep();
      if (pending.size > 200) return res.status(429).json({ error: 'Too many sign-ins in progress' });
      const deviceCode = crypto.randomBytes(24).toString('base64url');
      const code = userCode();
      const appName = String(req.body?.app || 'Forge3D').replace(/[^\w .()-]/g, '').slice(0, 60) || 'App';
      pending.set(deviceCode, { userCode: code, app: appName, exp: Date.now() + CODE_MINUTES * 60e3 });
      const base = `${req.protocol}://${req.get('host')}`;
      res.json({ device_code: deviceCode, user_code: code, verify_url: `${base}/device?code=${code}`,
                 expires_in: CODE_MINUTES * 60, interval: 3 });
    });

    app.post('/api/device/poll', json, (req, res) => {
      sweep();
      const p = pending.get(String(req.body?.device_code || ''));
      if (!p) return res.status(400).json({ error: 'expired_token' });
      if (p.denied) { pending.delete(String(req.body.device_code)); return res.status(403).json({ error: 'access_denied' }); }
      if (!p.token) return res.json({ status: 'pending' });
      pending.delete(String(req.body.device_code));
      res.json({ status: 'approved', token: p.token, name: p.approvedBy.name });
    });

    // Approve page (behind the normal sign-in)
    app.get('/device', auth.requirePage, (req, res) => {
      sweep();
      const code = String(req.query.code || '').toUpperCase();
      const entry = [...pending.values()].find(p => p.userCode === code && !p.token);
      if (!entry) return res.status(404).send(page('Code not found', 'That code has expired or was already used. Start the sign-in again in the app.'));
      const u = auth.user(req) || { name: 'you' };
      const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      res.send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Huddle: connect ${esc(entry.app)}</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0d1116;color:#eef2f7;font:15px/1.5 system-ui,sans-serif;text-align:center;padding:16px;box-sizing:border-box">
<form method="post" action="/device" style="max-width:420px">
<h1 style="font-size:20px">Connect ${esc(entry.app)} to Huddle?</h1>
<p style="color:#9aa8b8">Check the code matches the one ${esc(entry.app)} shows:</p>
<p style="font:600 28px/1 ui-monospace,monospace;letter-spacing:3px;color:#8fb1d4">${esc(code)}</p>
<p style="color:#9aa8b8">${esc(entry.app)} will post in chat and use the shared Projects folder as ${esc(u.name)}.
You can disconnect it any time in ⚙ Settings &gt; Connected apps.</p>
<input type="hidden" name="code" value="${esc(code)}">
<button name="answer" value="approve" style="font:inherit;padding:10px 22px;border:0;border-radius:8px;background:#8fb1d4;color:#0d1116;cursor:pointer">Approve</button>
<button name="answer" value="deny" style="font:inherit;padding:10px 22px;border:1px solid #3a4654;border-radius:8px;background:none;color:#eef2f7;cursor:pointer;margin-left:8px">Deny</button>
</form></body>`);
    });

    app.post('/device', auth.requirePage, require('express').urlencoded({ extended: false, limit: '2kb' }), (req, res) => {
      sweep();
      const code = String(req.body?.code || '').toUpperCase();
      const [key, entry] = [...pending.entries()].find(([, p]) => p.userCode === code && !p.token) || [];
      if (!entry) return res.status(404).send(page('Code not found', 'That code has expired or was already used.'));
      if (req.body?.answer !== 'approve') {
        entry.denied = true;
        return res.send(page('Not connected', `${entry.app} was not connected. You can close this page.`));
      }
      const u = auth.user(req) || { sub: 'local', name: 'Local user', username: '' };
      const token = crypto.randomBytes(32).toString('base64url');
      const db = load();
      db.tokens.push({
        id: crypto.randomBytes(6).toString('hex'), hash: hash(token), app: entry.app,
        sub: u.sub, name: u.name, username: u.username || '',
        created: Date.now(), exp: Date.now() + sessionDays * 864e5, revoked: false,
      });
      save(db);
      entry.token = token;
      entry.approvedBy = u;
      pending.set(key, entry);
      res.send(page('Connected', `${entry.app} is now connected as ${u.name}. You can close this page.`));
    });

    // Connected apps (for ⚙ Settings)
    app.get('/api/devices', auth.requireApi, (req, res) => {
      const u = auth.user(req);
      const mine = load().tokens.filter(t => !t.revoked && t.exp > Date.now() && (!u || t.sub === u.sub));
      res.json({ devices: mine.map(t => ({ id: t.id, app: t.app, created: t.created, expires: t.exp })) });
    });
    app.post('/api/devices/revoke', auth.requireApi, json, (req, res) => {
      const u = auth.user(req);
      const db = load();
      const t = db.tokens.find(x => x.id === String(req.body?.id || '') && (!u || x.sub === u.sub));
      if (!t) return res.status(404).json({ error: 'Not found' });
      t.revoked = true;
      save(db);
      res.json({ ok: true });
    });
  }

  return { routes, userFromToken };
}

module.exports = { createDevices };
