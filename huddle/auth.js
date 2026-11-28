// Sign-in with an OpenID Connect provider (built for authentik, works with any OIDC IdP).
// Authorization-code flow with PKCE. The user's identity comes from the provider's
// userinfo endpoint (fetched server-to-server over TLS), and Huddle then keeps its own
// signed session cookie, so no extra libraries are needed.

const crypto = require('crypto');

const b64url = buf => Buffer.from(buf).toString('base64url');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function createAuth({ issuer, clientId, clientSecret, publicUrl, sessionSecret, allowedGroups = [], sessionDays = 14 }) {
  const enabled = !!(issuer && clientId);
  const secure = String(publicUrl || '').startsWith('https://');
  const redirectUri = String(publicUrl || '').replace(/\/+$/, '') + '/auth/callback';
  const SESSION = 'huddle_session';
  const FLOW = 'huddle_oidc';

  let discovery = null;
  async function getDiscovery() {
    if (discovery) return discovery;
    const url = issuer.replace(/\/?$/, '/') + '.well-known/openid-configuration';
    const res = await fetch(url);
    if (!res.ok) throw new Error(`OIDC discovery failed (${res.status}) at ${url}`);
    discovery = await res.json();
    return discovery;
  }

  // ---- signed cookies ----
  const mac = body => crypto.createHmac('sha256', sessionSecret).update(body).digest('base64url');
  const sign = obj => { const body = b64url(JSON.stringify(obj)); return `${body}.${mac(body)}`; };
  function verify(token) {
    if (!token) return null;
    const [body, sig] = token.split('.');
    if (!body || !sig) return null;
    const a = Buffer.from(sig), b = Buffer.from(mac(body));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
      const obj = JSON.parse(Buffer.from(body, 'base64url').toString());
      return obj.exp && obj.exp > Date.now() ? obj : null;
    } catch { return null; }
  }
  function parseCookies(header = '') {
    const out = {};
    for (const part of header.split(';')) {
      const i = part.indexOf('=');
      if (i > 0) { try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* skip bad cookie */ } }
    }
    return out;
  }
  const cookie = (name, value, maxAgeSec) =>
    `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure ? '; Secure' : ''}`;

  const userFromHeader = header => (enabled ? verify(parseCookies(header)[SESSION]) : null);
  // Apps signed in with a device token (see devices.js) send "Authorization: Bearer <token>".
  let tokenUser = () => null;
  const setTokenLookup = fn => { tokenUser = fn; };
  const user = req => (enabled ? (userFromHeader(req.headers.cookie) || tokenUser(req.headers.authorization)) : null);
  const userFromSocket = socket => {
    if (!enabled) return null;
    const t = socket.handshake?.auth?.token;
    return userFromHeader(socket.request.headers.cookie) ||
      tokenUser(t ? 'Bearer ' + t : socket.request.headers.authorization);
  };
  const safeNext = n => (typeof n === 'string' && /^\/(?![/\\])/.test(n) ? n : '/');

  // The sign-in details (PKCE verifier, nonce, where to return) travel inside the OIDC
  // `state` value, encrypted with a key only this server knows. Sign-in therefore doesn't
  // depend on a cookie surviving the trip to authentik: it still works when the login
  // finishes in a different browser window (iPhone home-screen apps, links opened from chat
  // apps), when two sign-ins overlap, or after a slow login.
  const FLOW_MINUTES = 30;
  const stateKey = crypto.createHash('sha256').update('huddle-oidc-state:' + sessionSecret).digest();
  function seal(obj) {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', stateKey, iv);
    const ct = Buffer.concat([c.update(JSON.stringify(obj)), c.final()]);
    return b64url(Buffer.concat([iv, c.getAuthTag(), ct]));
  }
  function unseal(str) {
    try {
      const buf = Buffer.from(String(str || ''), 'base64url');
      const d = crypto.createDecipheriv('aes-256-gcm', stateKey, buf.subarray(0, 12));
      d.setAuthTag(buf.subarray(12, 28));
      const obj = JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString());
      return obj.exp > Date.now() ? obj : null;
    } catch { return null; }
  }
  // Each sign-in attempt can be completed only once
  const usedStates = new Map();
  function claimState(id) {
    const now = Date.now();
    for (const [k, exp] of usedStates) if (exp < now) usedStates.delete(k);
    if (usedStates.has(id)) return false;
    usedStates.set(id, now + FLOW_MINUTES * 60e3);
    return true;
  }

  const page = (title, msg) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Huddle</title><body style="margin:0;height:100vh;display:grid;place-items:center;background:#0d1116;color:#eef2f7;font:15px/1.5 system-ui,sans-serif;text-align:center;padding:16px;box-sizing:border-box">
<div><h1 style="font-size:20px">${esc(title)}</h1><p style="color:#9aa8b8">${esc(msg)}</p>
<a href="/" style="color:#b8d0e8">Try again</a></div></body>`;

  function routes(app) {
    app.get('/auth/login', async (req, res, next) => {
      try {
        const d = await getDiscovery();
        const nonce = b64url(crypto.randomBytes(16));
        const verifier = b64url(crypto.randomBytes(32));
        const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
        const state = seal({
          id: b64url(crypto.randomBytes(12)), nonce, verifier,
          next: safeNext(req.query.next), exp: Date.now() + FLOW_MINUTES * 60e3,
        });
        const url = new URL(d.authorization_endpoint);
        for (const [k, v] of Object.entries({
          response_type: 'code', client_id: clientId, redirect_uri: redirectUri,
          scope: 'openid profile email', state, nonce,
          code_challenge: challenge, code_challenge_method: 'S256',
        })) url.searchParams.set(k, v);
        res.redirect(url.toString());
      } catch (e) { next(e); }
    });

    app.get('/auth/callback', async (req, res, next) => {
      try {
        // Clear the cookie older versions used for this; it isn't needed any more
        if (parseCookies(req.headers.cookie)[FLOW] !== undefined) res.append('Set-Cookie', cookie(FLOW, '', 0));
        if (req.query.error) {
          return res.status(403).send(page('Sign-in was cancelled', String(req.query.error_description || req.query.error)));
        }
        const flow = unseal(req.query.state);
        if (!flow || !req.query.code) {
          return res.status(400).send(page('Sign-in expired', `That sign-in link is more than ${FLOW_MINUTES} minutes old. Tap "Try again" to sign in.`));
        }
        if (!claimState(flow.id)) {
          // Already completed (e.g. the page was refreshed). If that worked, just continue.
          if (user(req)) return res.redirect(safeNext(flow.next));
          return res.status(400).send(page('Sign-in already used', 'Tap "Try again" to sign in.'));
        }
        const d = await getDiscovery();
        const tokenRes = await fetch(d.token_endpoint, {
          method: 'POST',
          headers: {
            'content-type': 'application/x-www-form-urlencoded',
            authorization: 'Basic ' + Buffer.from(`${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`).toString('base64'),
          },
          body: new URLSearchParams({
            grant_type: 'authorization_code', code: String(req.query.code),
            redirect_uri: redirectUri, code_verifier: flow.verifier,
          }),
        });
        const tok = await tokenRes.json().catch(() => ({}));
        if (!tokenRes.ok || !tok.access_token) {
          throw new Error(`Token exchange failed: ${tok.error_description || tok.error || tokenRes.status}`);
        }
        if (tok.id_token) {
          const claims = JSON.parse(Buffer.from(tok.id_token.split('.')[1] || '', 'base64url').toString() || '{}');
          if (claims.nonce && claims.nonce !== flow.nonce) throw new Error('Sign-in nonce mismatch');
        }
        const infoRes = await fetch(d.userinfo_endpoint, { headers: { authorization: `Bearer ${tok.access_token}` } });
        if (!infoRes.ok) throw new Error(`Userinfo request failed (${infoRes.status})`);
        const info = await infoRes.json();

        const groups = Array.isArray(info.groups) ? info.groups : [];
        if (allowedGroups.length && !groups.some(g => allowedGroups.includes(g))) {
          return res.status(403).send(page("You don't have access to Huddle", 'Ask the admin to add you to the Huddle group in authentik.'));
        }
        const name = String(info.name || info.preferred_username || info.nickname || info.email || 'User').trim().slice(0, 40);
        res.append('Set-Cookie', cookie(SESSION, sign({
          sub: info.sub, name, username: info.preferred_username || '', exp: Date.now() + sessionDays * 864e5,
        }), sessionDays * 86400));
        res.redirect(safeNext(flow.next));
      } catch (e) { next(e); }
    });

    app.get('/auth/logout', async (_req, res) => {
      res.setHeader('Set-Cookie', cookie(SESSION, '', 0));
      let d = null;
      try { d = await getDiscovery(); } catch { /* provider unreachable */ }
      // Also end the authentik session, otherwise the next visit signs straight back in
      res.redirect(d?.end_session_endpoint || '/');
    });
  }

  // Pages: send to sign-in. APIs/uploads: 401.
  const requirePage = (req, res, next) =>
    (!enabled || user(req) ? next() : res.redirect('/auth/login?next=' + encodeURIComponent(req.originalUrl)));
  const requireApi = (req, res, next) =>
    (!enabled || user(req) ? next() : res.status(401).json({ error: 'Not signed in' }));

  return { enabled, routes, requirePage, requireApi, user, userFromHeader, userFromSocket, setTokenLookup, page, getDiscovery };
}

module.exports = { createAuth };
