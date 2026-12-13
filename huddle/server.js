// Huddle — signaling, chat and image storage for small WebRTC calls.
// Video/audio/screen share go peer-to-peer; this server only introduces
// peers, relays their connection messages, and keeps chat history.

const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { Server } = require('socket.io');
const { createAuth } = require('./auth');
const { createDevices } = loadDevices();

// The TrueNAS start command copies only a fixed list of files out of /src, which leaves
// devices.js behind. Fetch it from the read-only source mount instead of crashing.
function loadDevices() {
  try { return require('./devices'); }
  catch (e) {
    if (e.code !== 'MODULE_NOT_FOUND' || !String(e.message).includes('./devices')) throw e;
    const src = path.join(process.env.APP_SRC || '/src', 'devices.js');
    fs.copyFileSync(src, path.join(__dirname, 'devices.js'));
    console.log(`devices.js was missing; copied it from ${src}`);
    return require('./devices');
  }
}

// ---------- Config (all via environment variables) ----------
const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const ACCESS_CODE = process.env.ACCESS_CODE || '';           // optional shared code to join
const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB || 25);
// Optional shared folder people can browse and download from (mount it read-only)
const FILES_DIR = process.env.FILES_DIR ? path.resolve(process.env.FILES_DIR) : '';
const FILES_LABEL = process.env.FILES_LABEL || 'Shared files';
const UPDATES_DIR = process.env.UPDATES_DIR ? path.resolve(process.env.UPDATES_DIR) : '';
const FILES_MAX_MB = Number(process.env.FILES_MAX_MB || 4096);   // largest upload into the shared folder
const CHAT_MAX_MB = Number(process.env.CHAT_MAX_MB || 500);      // largest file attached in chat
const HISTORY_LIMIT = Number(process.env.HISTORY_LIMIT || 300); // messages sent on join
const STUN_URLS = (process.env.STUN_URLS || 'stun:stun.l.google.com:19302,stun:stun.cloudflare.com:3478')
  .split(',').map(s => s.trim()).filter(Boolean);
const TURN_URLS = (process.env.TURN_URLS || '').split(',').map(s => s.trim()).filter(Boolean);
const TURN_SECRET = process.env.TURN_SECRET || '';           // coturn static-auth-secret
const TURN_USERNAME = process.env.TURN_USERNAME || '';       // or static credentials
const TURN_CREDENTIAL = process.env.TURN_CREDENTIAL || '';

// Sign-in with authentik (or any OpenID Connect provider). Off unless OIDC_ISSUER is set.
const PUBLIC_URL = process.env.PUBLIC_URL || '';             // e.g. https://huddle.example.com
const OIDC_ISSUER = process.env.OIDC_ISSUER || '';           // e.g. https://auth.example.com/application/o/huddle/
let SESSION_SECRET = process.env.SESSION_SECRET || '';
if (OIDC_ISSUER && !PUBLIC_URL) {
  console.error('PUBLIC_URL must be set when OIDC_ISSUER is set (used for the sign-in redirect).');
  process.exit(1);
}
if (OIDC_ISSUER && !SESSION_SECRET) {
  SESSION_SECRET = crypto.randomBytes(32).toString('hex');
  console.warn('SESSION_SECRET not set: everyone will be signed out whenever the server restarts.');
}
const auth = createAuth({
  issuer: OIDC_ISSUER,
  clientId: process.env.OIDC_CLIENT_ID || '',
  clientSecret: process.env.OIDC_CLIENT_SECRET || '',
  publicUrl: PUBLIC_URL,
  sessionSecret: SESSION_SECRET,
  allowedGroups: (process.env.OIDC_ALLOWED_GROUPS || '').split(',').map(s => s.trim()).filter(Boolean),
  sessionDays: Number(process.env.SESSION_DAYS || 14),
});

const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const HISTORY_DIR = path.join(DATA_DIR, 'history');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(HISTORY_DIR, { recursive: true });

// ---------- Helpers ----------
const ROOM_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const normRoom = r => String(r || '').trim().toLowerCase();
const cleanName = n => String(n || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40) || 'Guest';

function codeOk(code) {
  if (!ACCESS_CODE) return true;
  const a = Buffer.from(String(code || ''));
  const b = Buffer.from(ACCESS_CODE);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function iceServers() {
  const servers = [];
  if (STUN_URLS.length) servers.push({ urls: STUN_URLS });
  if (TURN_URLS.length) {
    if (TURN_SECRET) {
      // coturn "use-auth-secret" time-limited credentials (valid 12h)
      const username = `${Math.floor(Date.now() / 1000) + 12 * 3600}:huddle`;
      const credential = crypto.createHmac('sha1', TURN_SECRET).update(username).digest('base64');
      servers.push({ urls: TURN_URLS, username, credential });
    } else if (TURN_USERNAME) {
      servers.push({ urls: TURN_URLS, username: TURN_USERNAME, credential: TURN_CREDENTIAL });
    }
  }
  return servers;
}

// Chat history: one JSON-lines file per room, cached in memory.
const historyCache = new Map();
function historyFile(room) { return path.join(HISTORY_DIR, `${room}.jsonl`); }
function loadHistory(room) {
  if (historyCache.has(room)) return historyCache.get(room);
  let msgs = [];
  try {
    msgs = fs.readFileSync(historyFile(room), 'utf8').split('\n').filter(Boolean)
      .map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  } catch { /* no history yet */ }
  msgs = msgs.slice(-HISTORY_LIMIT);
  historyCache.set(room, msgs);
  return msgs;
}
function saveMessage(room, msg) {
  const msgs = loadHistory(room);
  msgs.push(msg);
  if (msgs.length > HISTORY_LIMIT) msgs.splice(0, msgs.length - HISTORY_LIMIT);
  fs.appendFile(historyFile(room), JSON.stringify(msg) + '\n', err => {
    if (err) console.error('history write failed', err);
  });
}

// ---------- HTTP ----------
const app = express();
app.set('trust proxy', true);
app.disable('x-powered-by');

app.get('/healthz', (_req, res) => res.send('ok'));
if (UPDATES_DIR) app.use('/updates', express.static(UPDATES_DIR, {
  index: false, dotfiles: 'ignore', redirect: false,
  setHeaders: (res, file) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Cache-Control', /\.json$/i.test(file) ? 'no-store' : 'public, max-age=0');
  },
}));
app.get('/api/config', (_req, res) => res.json({
  accessCodeRequired: !!ACCESS_CODE, maxUploadMb: CHAT_MAX_MB, filesMaxMb: FILES_MAX_MB, authEnabled: auth.enabled,
  files: FILES_DIR ? { label: FILES_LABEL } : null,
}));
auth.routes(app);
// Device sign-in for Forge3D (and other apps that can't show a sign-in page): see devices.js
const devices = createDevices({ dataDir: DATA_DIR, sessionDays: Number(process.env.DEVICE_TOKEN_DAYS || 90) });
auth.setTokenLookup(devices.userFromToken);
devices.routes(app, auth, auth.page);
app.get('/api/me', auth.requireApi, (req, res) => {
  const u = auth.user(req);
  res.json(u ? { id: u.sub || u.username || u.name, name: u.name, username: u.username } : { id: null, name: null });
});
app.get('/api/studio', auth.requireApi, (_req, res) => {
  res.json(studioState());
});

const IMAGE_TYPES = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/gif': '.gif', 'image/webp': '.webp' };
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, crypto.randomUUID() + IMAGE_TYPES[file.mimetype]),
  }),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, !!IMAGE_TYPES[file.mimetype]),
});

app.post('/api/upload', auth.requireApi, (req, res, next) => {
  if (!codeOk(req.get('x-access-code'))) return res.status(403).json({ error: 'Bad access code' });
  next();
}, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Only PNG, JPEG, GIF or WebP images are allowed' });
  res.json({ url: `/uploads/${req.file.filename}` });
});

const IMAGE_EXT = /\.(png|jpe?g|gif|webp)$/i;
app.use('/uploads', auth.requireApi, express.static(UPLOAD_DIR, {
  maxAge: '30d', immutable: true,
  setHeaders: (res, file) => {
    res.set('X-Content-Type-Options', 'nosniff');
    // Anything that isn't a plain image downloads instead of opening, so a shared
    // HTML/SVG file can never run on Huddle's own address
    if (!IMAGE_EXT.test(file)) res.set('Content-Disposition', 'attachment');
  },
}));

// ---------- Chunked uploads ----------
// Files arrive in pieces of up to 32 MB (Cloudflare refuses single requests over 100 MB),
// each appended to a hidden ".part" file that is renamed into place once complete.
const httpErr = (status, message) => Object.assign(new Error(message), { status });
const sendErr = (res, e) => {
  if (!e.status) console.error(e);
  if (!res.headersSent) res.status(e.status || 500).json({ error: e.status ? e.message : 'Upload failed' });
};
const UPLOAD_ID = /^[A-Za-z0-9_-]{8,64}$/;

function cleanFileName(n) {
  const s = String(n || '').normalize('NFC')
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_')
    .trim().replace(/^\.+/, '').replace(/[. ]+$/, '').slice(0, 180);
  if (!s || /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(s)) return null;
  return s;
}

async function receiveChunk(req, partPath, maxBytes) {
  const offset = Number(req.get('x-chunk-offset'));
  const total = Number(req.get('x-total-size'));
  if (![offset, total].every(Number.isSafeInteger) || offset < 0 || offset > total) throw httpErr(400, 'Bad upload request');
  if (total > maxBytes) throw httpErr(413, `File is larger than the ${Math.round(maxBytes / 1048576)} MB limit`);
  let have = 0;
  if (offset > 0) { try { have = (await fs.promises.stat(partPath)).size; } catch { /* none yet */ } }
  if (offset !== have) throw httpErr(409, 'Upload got out of step; please try again');
  await new Promise((resolve, reject) => {
    const ws = fs.createWriteStream(partPath, { flags: offset === 0 ? 'w' : 'a' });
    let got = 0;
    req.on('data', c => {
      got += c.length;
      if (offset + got > total) { req.unpipe(ws); ws.destroy(); reject(httpErr(400, 'Upload was larger than announced')); }
    });
    req.on('aborted', () => { ws.destroy(); reject(httpErr(400, 'Upload interrupted')); });
    req.on('error', reject);
    ws.on('error', reject);
    ws.on('finish', resolve);
    req.pipe(ws);
  });
  const size = (await fs.promises.stat(partPath)).size;
  return { done: size === total, size, total };
}

async function uniquePath(dir, name) {
  const ext = path.extname(name), base = name.slice(0, name.length - ext.length);
  let p = path.join(dir, name);
  for (let i = 1; fs.existsSync(p); i++) p = path.join(dir, `${base} (${i})${ext}`);
  return p;
}

// Chat attachments (any file type) go into the room's upload storage
app.post('/api/chat-upload', auth.requireApi, async (req, res) => {
  try {
    if (!codeOk(req.get('x-access-code'))) throw httpErr(403, 'Bad access code');
    const id = req.get('x-upload-id') || '';
    if (!UPLOAD_ID.test(id)) throw httpErr(400, 'Bad upload id');
    const name = cleanFileName(req.query.name);
    if (!name) throw httpErr(400, 'Bad file name');
    const part = path.join(UPLOAD_DIR, `.part-${id}`);
    const r = await receiveChunk(req, part, CHAT_MAX_MB * 1048576);
    if (!r.done) return res.json({ received: r.size });
    const ext = path.extname(name).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 12);
    const stored = crypto.randomUUID() + ext;
    await fs.promises.rename(part, path.join(UPLOAD_DIR, stored));
    res.json({ done: true, url: `/uploads/${stored}`, name, size: r.total, image: IMAGE_EXT.test(stored) });
  } catch (e) { sendErr(res, e); }
});

// ---------- Shared folder (read-only) ----------
// Resolves a user-supplied relative path inside FILES_DIR, following symlinks,
// and refuses anything that ends up outside it or is hidden (dotfiles).
async function resolveShared(rel) {
  if (!FILES_DIR) return null;
  const clean = String(rel || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (clean.split('/').some(seg => seg === '..' || seg.startsWith('.'))) return null;
  try {
    const root = await fs.promises.realpath(FILES_DIR);
    const full = await fs.promises.realpath(path.join(root, clean));
    if (full !== root && !full.startsWith(root + path.sep)) return null;
    return { full, rel: path.relative(root, full).split(path.sep).join('/') };
  } catch { return null; }
}

app.get('/api/files', auth.requireApi, async (req, res) => {
  if (!FILES_DIR) return res.status(404).json({ error: 'No shared folder is set up' });
  const target = await resolveShared(req.query.path);
  if (!target) return res.status(404).json({ error: 'Folder not found' });
  try {
    const entries = await fs.promises.readdir(target.full, { withFileTypes: true });
    const items = [];
    for (const e of entries) {
      if (e.name.startsWith('.')) continue;
      try {
        const st = await fs.promises.stat(path.join(target.full, e.name));   // follows symlinks
        items.push({ name: e.name, dir: st.isDirectory(), size: st.isDirectory() ? null : st.size, mtime: st.mtimeMs });
      } catch { /* broken link or no permission: skip */ }
    }
    items.sort((a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    res.json({ label: FILES_LABEL, path: target.rel, items });
  } catch (e) {
    res.status(e.code === 'ENOTDIR' ? 400 : 500).json({ error: e.code === 'ENOTDIR' ? 'Not a folder' : "Couldn't read that folder" });
  }
});

app.get('/api/files/raw', auth.requireApi, async (req, res) => {
  const target = await resolveShared(req.query.path);
  if (!target) return res.status(404).send('Not found');
  try {
    if (!(await fs.promises.stat(target.full)).isFile()) return res.status(400).send('Not a file');
  } catch { return res.status(404).send('Not found'); }
  res.set('X-Content-Type-Options', 'nosniff');
  if (req.query.download) return res.download(target.full, path.basename(target.full));
  // Never let a shared HTML/SVG file run scripts on Huddle's own address: download those instead of opening them
  if (/\.(html?|xhtml|svg|xml|js|mjs)$/i.test(target.full)) return res.download(target.full, path.basename(target.full));
  res.sendFile(target.full, { dotfiles: 'deny' });
});

async function sharedDir(rel) {
  if (!FILES_DIR) throw httpErr(404, 'No shared folder is set up');
  const dir = await resolveShared(rel);
  if (!dir) throw httpErr(404, 'Folder not found');
  let st;
  try { st = await fs.promises.stat(dir.full); } catch { throw httpErr(404, 'Folder not found'); }
  if (!st.isDirectory()) throw httpErr(400, 'Not a folder');
  return dir;
}
const writeErr = e => (e.code === 'EROFS' || e.code === 'EACCES' || e.code === 'EPERM')
  ? httpErr(403, "The shared folder is read-only on the server. Remove ':ro' from its line in the TrueNAS YAML.")
  : e;

app.post('/api/files/upload', auth.requireApi, async (req, res) => {
  try {
    if (!codeOk(req.get('x-access-code'))) throw httpErr(403, 'Bad access code');
    const id = req.get('x-upload-id') || '';
    if (!UPLOAD_ID.test(id)) throw httpErr(400, 'Bad upload id');
    const name = cleanFileName(req.query.name);
    if (!name) throw httpErr(400, 'That file name isn’t allowed');
    const dir = await sharedDir(req.query.path);
    const part = path.join(dir.full, `.huddle-upload-${id}.part`);
    let r;
    try { r = await receiveChunk(req, part, FILES_MAX_MB * 1048576); } catch (e) { throw writeErr(e); }
    if (!r.done) return res.json({ received: r.size });
    const final = await uniquePath(dir.full, name);
    await fs.promises.rename(part, final);
    console.log(`Shared folder: ${auth.user(req)?.name || 'someone'} uploaded ${path.relative(FILES_DIR, final)}`);
    res.json({ done: true, name: path.basename(final) });
  } catch (e) { sendErr(res, e); }
});

app.post('/api/files/mkdir', auth.requireApi, express.json({ limit: '4kb' }), async (req, res) => {
  try {
    if (!codeOk(req.get('x-access-code'))) throw httpErr(403, 'Bad access code');
    const dir = await sharedDir(req.body?.path);
    const name = cleanFileName(req.body?.name);
    if (!name) throw httpErr(400, 'That folder name isn’t allowed');
    try { await fs.promises.mkdir(path.join(dir.full, name)); }
    catch (e) { throw e.code === 'EEXIST' ? httpErr(409, 'Something with that name already exists') : writeErr(e); }
    res.json({ ok: true });
  } catch (e) { sendErr(res, e); }
});

app.post('/api/files/delete', auth.requireApi, express.json({ limit: '4kb' }), async (req, res) => {
  try {
    if (!codeOk(req.get('x-access-code'))) throw httpErr(403, 'Bad access code');
    if (!FILES_DIR) throw httpErr(404, 'No shared folder is set up');
    const target = await resolveShared(req.body?.path);
    if (!target || !target.rel) throw httpErr(400, 'Can’t delete that');
    try { await fs.promises.rm(target.full, { recursive: true }); } catch (e) { throw writeErr(e); }
    console.log(`Shared folder: ${auth.user(req)?.name || 'someone'} deleted ${target.rel}`);
    res.json({ ok: true });
  } catch (e) { sendErr(res, e); }
});
// The app page needs a signed-in user; scripts, styles, icons and the manifest stay public
// Stamp script/style links with a hash of their contents, so browsers and Cloudflare
// fetch new versions right after an update instead of reusing cached copies for hours.
const PUBLIC = path.join(__dirname, 'public');
const assetVersion = f => crypto.createHash('sha1').update(fs.readFileSync(path.join(PUBLIC, f))).digest('hex').slice(0, 10);
const indexHtml = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8')
  .replace('href="/style.css"', `href="/style.css?v=${assetVersion('style.css')}"`)
  .replace('src="/app.js"', `src="/app.js?v=${assetVersion('app.js')}"`);
const sendApp = (_req, res) => {
  res.set('Cache-Control', 'no-cache');   // the page itself is always checked for updates
  res.type('html').send(indexHtml);
};
app.get(['/', '/index.html', '/r/:room'], auth.requirePage, sendApp);
app.use(express.static(PUBLIC, {
  index: false,
  setHeaders: (res, file) => {
    // The service worker and manifest must never be held in a cache, or updates get stuck
    if (/[\\/](sw\.js|manifest\.webmanifest)$/.test(file)) res.set('Cache-Control', 'no-cache');
  },
}));

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    return res.status(413).json({ error: err.code === 'LIMIT_FILE_SIZE' ? `Image is larger than ${MAX_UPLOAD_MB} MB` : err.message });
  }
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

// ---------- Screen-share drawings (kept in memory while the share is live) ----------
const ANNOT_COLORS = ['#ff5c5c', '#ffd23f', '#3ddc84', '#4fc3ff', '#b388ff', '#ffffff'];
const annotRooms = new Map();   // room -> Map(boardId -> Map(strokeId -> stroke))
const stageAssets = new Map();  // room -> { rel, url, name, kind, by, byId, paused, time, ts }
const STAGE_IMG_EXT = /\.(png|jpe?g|gif|webp|bmp|avif)$/i;
const STAGE_VID_EXT = /\.(mp4|webm|mov|m4v)$/i;
const annotBoards = room => {
  if (!annotRooms.has(room)) annotRooms.set(room, new Map());
  return annotRooms.get(room);
};
const annotSnapshot = room => {
  const out = {};
  for (const [board, strokes] of annotRooms.get(room) || []) out[board] = [...strokes.values()];
  return out;
};
const cleanPt = p => (Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
  ? [Math.min(Math.max(p[0], 0), 1), Math.min(Math.max(p[1], 0), 1)].map(n => Math.round(n * 10000) / 10000)
  : null);
const trimBoard = strokes => {   // keep memory bounded
  while (strokes.size > 1500) strokes.delete(strokes.keys().next().value);
};

// ---------- Signaling + chat ----------
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e6 });

io.use((socket, next) => {
  if (!auth.enabled) return next();
  const user = auth.userFromSocket(socket);
  if (!user) return next(new Error('unauthorized'));
  socket.data.user = user;
  next();
});


// ---------- Studio presence, active rooms & direct ring ----------
const VALID_APPS = new Set(['Forge3D', 'ForgeCut', 'ForgeVector', 'ForgePaint', 'ForgeEngine', 'Slate']);
const cleanApp = a => {
  if (typeof a !== 'string') return null;
  const match = [...VALID_APPS].find(x => x.toLowerCase() === a.trim().toLowerCase());
  return match || null;
};
const presence = new Map();   // socketId -> { userId, name, status, app, room }
const userKey = socket => socket.data.user?.sub || socket.data.user?.username || socket.id;

function activeRooms() {
  const byRoom = new Map();
  for (const s of io.sockets.sockets.values()) {
    const room = s.data.room;
    if (!room || s.data.chatOnly) continue;
    const entry = byRoom.get(room) || { room, count: 0, members: [], apps: new Set() };
    entry.count++;
    if (s.data.name && entry.members.length < 6) entry.members.push(s.data.name);
    const pr = presence.get(s.id);
    if (pr?.app) entry.apps.add(pr.app);
    byRoom.set(room, entry);
  }
  for (const [room, r] of forgeRooms) {
    if (!r.members.size) continue;
    const entry = byRoom.get(room) || { room, count: 0, members: [], apps: new Set() };
    for (const m of r.members.values()) entry.apps.add(m.app || 'Forge3D');
    byRoom.set(room, entry);
  }
  return [...byRoom.values()]
    .map(r => ({ room: r.room, count: r.count, members: r.members, apps: [...r.apps] }))
    .sort((a, b) => (b.count - a.count) || a.room.localeCompare(b.room));
}

function studioRoster() {
  const rank = { in_call: 3, online: 2, away: 1 };
  const byUser = new Map();
  const upsert = (userId, name, status, app, room) => {
    if (!userId || !name) return;
    const prev = byUser.get(userId);
    if (!prev || (rank[status] || 0) > (rank[prev.status] || 0)) {
      byUser.set(userId, { userId, name, status, app: app || prev?.app || null, room: room || prev?.room || null });
    } else {
      if (app && !prev.app) prev.app = app;
      if (room && !prev.room) prev.room = room;
    }
  };
  for (const pr of presence.values()) {
    upsert(pr.userId, pr.name, pr.status, pr.app, pr.room);
  }
  for (const [room, r] of forgeRooms) {
    for (const [sid, m] of r.members) {
      const fsock = forge.sockets.get(sid);
      const uid = fsock?.data.user?.sub || fsock?.data.user?.username || `forge:${sid}`;
      upsert(uid, m.name, 'online', m.app || 'Forge3D', room);
    }
  }
  return [...byUser.values()].sort((a, b) => ((rank[b.status] || 0) - (rank[a.status] || 0)) || a.name.localeCompare(b.name));
}

function studioState() {
  return { rooms: activeRooms(), roster: studioRoster() };
}

let studioTimer = null;
function broadcastStudioState() {
  if (studioTimer) return;
  studioTimer = setTimeout(() => {
    studioTimer = null;
    io.emit('studio-state', studioState());
  }, 150);
}

io.on('connection', socket => {
  if (socket.data.user) {
    presence.set(socket.id, {
      userId: userKey(socket), name: cleanName(socket.data.user.name),
      status: 'online', app: null, room: null,
    });
    broadcastStudioState();
  }
  socket.emit('studio-state', studioState());

  socket.on('presence-hello', (payload = {}) => {
    const name = socket.data.user ? cleanName(socket.data.user.name) : cleanName(payload.name);
    const status = socket.data.room ? 'in_call' : (payload.status === 'away' ? 'away' : 'online');
    const app = cleanApp(payload.app);
    presence.set(socket.id, { userId: userKey(socket), name, status, app, room: socket.data.room || null });
    broadcastStudioState();
  });

  socket.on('ring-user', (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const targetUserId = typeof payload?.targetUserId === 'string' ? payload.targetUserId.slice(0, 128) : '';
    const room = normRoom(payload?.room || socket.data.room);
    if (!targetUserId || !ROOM_RE.test(room)) return reply({ ok: false, error: 'Invalid ring request' });
    const fromUserId = userKey(socket);
    if (targetUserId === fromUserId) return reply({ ok: false, error: 'Cannot ring yourself' });
    const fromName = socket.data.name || (socket.data.user ? cleanName(socket.data.user.name) : presence.get(socket.id)?.name) || 'Teammate';
    const ringPayload = { from: fromName, fromUserId, room, ts: Date.now() };
    let delivered = 0;
    for (const [sid, pr] of presence) {
      if (pr.userId === targetUserId && sid !== socket.id) {
        io.to(sid).emit('incoming-ring', ringPayload);
        delivered++;
      }
    }
    for (const fsock of forge.sockets.values()) {
      const uid = fsock.data.user?.sub || fsock.data.user?.username;
      if (uid && uid === targetUserId) {
        fsock.emit('incoming-ring', ringPayload);
        delivered++;
      }
    }
    if (!delivered) return reply({ ok: false, error: 'Teammate is offline' });
    reply({ ok: true, delivered });
  });

  socket.on('join', (payload, ack) => {
    if (typeof ack !== 'function') return;
    const room = normRoom(payload?.room);
    if (!ROOM_RE.test(room)) return ack({ error: 'Room names can use letters, numbers, - and _' });
    if (!codeOk(payload?.code)) return ack({ error: 'Wrong access code' });
    if (socket.data.room) return ack({ error: 'Already in a room' });

    socket.data.room = room;
    // Signed-in users always appear under their authentik name
    socket.data.name = socket.data.user ? cleanName(socket.data.user.name) : cleanName(payload?.name);
    socket.data.media = {};
    // Native Forge suite add-ons can join chat-only (no video tile).
    const clientApp = cleanApp(payload?.client);
    socket.data.chatOnly = !!clientApp;
    socket.join(room);

    const peers = [];
    for (const s of io.sockets.adapter.rooms.get(room) || []) {
      if (s === socket.id) continue;
      const other = io.sockets.sockets.get(s);
      if (other && !other.data.chatOnly) peers.push({ id: s, name: other.data.name, media: other.data.media });
    }
    if (!socket.data.chatOnly) socket.to(room).emit('peer-joined', { id: socket.id, name: socket.data.name });
    const prevPr = presence.get(socket.id);
    presence.set(socket.id, {
      userId: userKey(socket), name: socket.data.name,
      status: socket.data.chatOnly ? (prevPr?.status || 'online') : 'in_call',
      app: cleanApp(payload?.app) || clientApp || prevPr?.app || null,
      room,
    });
    broadcastStudioState();
    ack({ id: socket.id, userId: userKey(socket), room, peers, history: loadHistory(room), iceServers: iceServers(), annotations: annotSnapshot(room), forge: forgePeople(room), stageAsset: stageAssets.get(room) || null });
    console.log(`[${room}] ${socket.data.name} joined (${peers.length + 1} in room)`);
  });

  // WebRTC offers/answers/candidates, only between members of the same room
  socket.on('signal', ({ to, data } = {}) => {
    const room = socket.data.room;
    const target = io.sockets.sockets.get(to);
    if (!room || !target || target.data.room !== room) return;
    target.emit('signal', { from: socket.id, data });
  });

  // Drawings on a screen share. A "board" is the id of the person sharing.
  socket.on('annot', msg => {
    const room = socket.data.room;
    if (!room || !msg || typeof msg !== 'object') return;
    const board = typeof msg.board === 'string' ? msg.board.slice(0, 40) : '';
    const isAssetBoard = board === 'asset' && stageAssets.has(room);
    const member = isAssetBoard ? null : io.sockets.sockets.get(board);
    if (!isAssetBoard && (!member || member.data.room !== room)) return;
    const id = typeof msg.id === 'string' ? msg.id.slice(0, 40) : '';
    const out = { board, op: msg.op, from: socket.id, name: socket.data.name };
    const boards = annotBoards(room);
    const strokes = boards.get(board) || new Map();
    switch (msg.op) {
      case 'start': {
        const pt = cleanPt(msg.pt);
        if (!id || !pt) return;
        const s = {
          id, by: socket.id, name: socket.data.name, pts: [pt],
          color: ANNOT_COLORS.includes(msg.color) ? msg.color : ANNOT_COLORS[0],
          size: Math.min(Math.max(Number(msg.size) || 4, 2), 16),
          mode: msg.mode === 'laser' ? 'laser' : 'pen',
        };
        if (s.mode === 'pen') { strokes.set(id, s); boards.set(board, strokes); trimBoard(strokes); }
        Object.assign(out, { id, color: s.color, size: s.size, mode: s.mode, pt });
        break;
      }
      case 'pts': {
        const pts = Array.isArray(msg.pts) ? msg.pts.slice(0, 200).map(cleanPt).filter(Boolean) : [];
        if (!id || !pts.length) return;
        const s = strokes.get(id);
        if (s && s.by === socket.id && s.pts.length < 5000) s.pts.push(...pts);
        Object.assign(out, { id, pts });
        break;
      }
      case 'end':
        if (!id) return;
        out.id = id;
        break;
      case 'undo': {
        const mine = [...strokes.values()].filter(s => s.by === socket.id).pop();
        if (!mine) return;
        strokes.delete(mine.id);
        out.id = mine.id;
        break;
      }
      case 'clear':
        boards.delete(board);
        break;
      default: return;
    }
    socket.to(room).emit('annot', out);
  });

  socket.on('media-state', state => {
    if (!socket.data.room || typeof state !== 'object' || !state) return;
    // A new or stopped screen share starts with a clean drawing board
    const newScreen = typeof state.screenStreamId === 'string' ? state.screenStreamId.slice(0, 100) : null;
    if (newScreen !== (socket.data.media?.screenStreamId || null)) {
      annotBoards(socket.data.room).delete(socket.id);
    }
    socket.data.media = {
      mic: !!state.mic, cam: !!state.cam,
      screenStreamId: typeof state.screenStreamId === 'string' ? state.screenStreamId.slice(0, 100) : null,
      camError: typeof state.camError === 'string' ? state.camError.slice(0, 60) : null,
      micError: typeof state.micError === 'string' ? state.micError.slice(0, 60) : null,
    };
    socket.to(socket.data.room).emit('media-state', { id: socket.id, ...socket.data.media });
  });

  socket.on('chat', (payload, ack) => {
    const room = socket.data.room;
    if (!room || typeof payload !== 'object' || !payload) return;
    const msg = { id: crypto.randomUUID(), ts: Date.now(), from: socket.data.name, fromId: socket.id };
    const text = typeof payload.text === 'string' ? payload.text.slice(0, 4000).trim() : '';
    const image = typeof payload.image === 'string' ? payload.image : '';
    const isUpload = u => typeof u === 'string' && u === `/uploads/${path.basename(u)}` &&
      !path.basename(u).startsWith('.') && fs.existsSync(path.join(UPLOAD_DIR, path.basename(u)));
    if (image) {
      if (!isUpload(image)) return;
      msg.image = image;
      if (text) msg.text = text;
    } else if (payload.file && typeof payload.file === 'object') {
      const f = payload.file;
      const name = cleanFileName(f.name);
      if (!isUpload(f.url) || !name) return;
      msg.file = { url: f.url, name, size: Number.isFinite(f.size) ? f.size : null };
      if (text) msg.text = text;
    } else if (text) {
      msg.text = text;
    } else return;
    saveMessage(room, msg);
    io.to(room).emit('chat', msg);
    if (typeof ack === 'function') ack({ ok: true });
  });

  // Wipe a room's chat for everyone: its messages and the images/files shared in it
  socket.on('clear-chat', ack => {
    const room = socket.data.room;
    if (!room) return;
    const images = loadHistory(room).map(m => m.image || m.file?.url).filter(Boolean);
    historyCache.set(room, []);
    fs.writeFile(historyFile(room), '', err => { if (err) console.error('clear history failed', err); });
    for (const img of images) {
      fs.unlink(path.join(UPLOAD_DIR, path.basename(img)), () => {});
    }
    io.to(room).emit('chat-cleared', { by: socket.data.name });
    console.log(`[${room}] chat cleared by ${socket.data.name} (${images.length} file(s) deleted)`);
    if (typeof ack === 'function') ack({ ok: true });
  });

  // Synced asset review on the central stage (images & videos from the shared folder)
  socket.on('stage-asset', async (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const room = socket.data.room;
    if (!room || !payload || typeof payload !== 'object') return reply({ ok: false, error: 'Not in a room' });
    if (payload.action === 'close') {
      stageAssets.delete(room);
      annotBoards(room).delete('asset');
      io.to(room).emit('stage-asset', null);
      return reply({ ok: true });
    }
    if (payload.action === 'sync') {
      const cur = stageAssets.get(room);
      if (!cur || cur.kind !== 'video') return reply({ ok: false });
      cur.paused = !!payload.paused;
      if (Number.isFinite(payload.time) && payload.time >= 0) cur.time = Math.round(payload.time * 100) / 100;
      cur.ts = Date.now();
      socket.to(room).emit('stage-sync', { paused: cur.paused, time: cur.time, by: socket.data.name });
      return reply({ ok: true });
    }
    if (payload.action === 'open') {
      const target = await resolveShared(payload.path);
      if (!target || !target.rel) return reply({ ok: false, error: 'File not found' });
      try { if (!(await fs.promises.stat(target.full)).isFile()) return reply({ ok: false, error: 'Not a file' }); }
      catch { return reply({ ok: false, error: 'File not found' }); }
      const name = path.basename(target.full);
      const kind = STAGE_IMG_EXT.test(name) ? 'image' : STAGE_VID_EXT.test(name) ? 'video' : null;
      if (!kind) return reply({ ok: false, error: 'Only image and video files can be reviewed on stage' });
      const asset = {
        rel: target.rel,
        url: `/api/files/raw?path=${encodeURIComponent(target.rel)}`,
        name, kind, by: socket.data.name, byId: socket.id,
        paused: true, time: 0, ts: Date.now(),
      };
      stageAssets.set(room, asset);
      annotBoards(room).delete('asset');
      io.to(room).emit('stage-asset', asset);
      return reply({ ok: true, asset });
    }
    reply({ ok: false, error: 'Unknown stage action' });
  });


  socket.on('disconnect', () => {
    const hadPresence = presence.delete(socket.id);
    if (hadPresence || socket.data.room) broadcastStudioState();
    if (!socket.data.room) return;
    const boards = annotBoards(socket.data.room);
    boards.delete(socket.id);
    if (!boards.size) annotRooms.delete(socket.data.room);
    const remaining = io.sockets.adapter.rooms.get(socket.data.room)?.size || 0;
    if (!remaining) { stageAssets.delete(socket.data.room); annotRooms.delete(socket.data.room); }
    if (!socket.data.chatOnly) socket.to(socket.data.room).emit('peer-left', { id: socket.id });
    console.log(`[${socket.data.room}] ${socket.data.name} left`);
  });
});

const FORGE_FRAME_MAX = 130000;
const forgeRooms = new Map();
function forgePeople(room) {
  const r = forgeRooms.get(room);
  return r ? [...r.members].map(([id, m]) => ({
    id, name: m.name, host: r.host === id, app: m.app || 'Forge3D',
    activeFile: m.activeFile || null, frame: m.frame ?? null, fps: m.fps ?? null,
  })) : [];
}
function forgeChanged(room) {
  const people = forgePeople(room);
  io.to(room).emit('forge-people', people);
  forge.to(room).emit('forge-people', people);
  broadcastStudioState();
}
const forge = io.of('/forge');
forge.use((socket, next) => {
  if (!codeOk(socket.handshake.auth?.code)) return next(new Error('Wrong access code'));
  if (!auth.enabled) return next();
  const user = auth.userFromSocket(socket);
  if (!user) return next(new Error('unauthorized'));
  socket.data.user = user;
  next();
});
forge.on('connection', socket => {
  socket.on('forge-hello', (payload, ack) => {
    if (typeof ack !== 'function') return;
    const room = normRoom(payload?.room);
    if (!ROOM_RE.test(room)) return ack({ error: 'Room names can use letters, numbers, - and _' });
    if (socket.data.room) return ack({ error: 'Already in a room' });
    const r = forgeRooms.get(room) || { host: null, members: new Map() };
    const want = payload?.want;
    if (want === 'host' && r.host) return ack({ error: 'Someone is already hosting Forge3D in this room', hosted: true });
    if (want === 'guest' && !r.host) return ack({ error: 'Nobody is hosting Forge3D in this room', nohost: true });
    const role = r.host ? 'guest' : 'host';
    const name = socket.data.user ? cleanName(socket.data.user.name) : cleanName(payload?.name);
    const app = cleanApp(payload?.app) || 'Forge3D';
    const activeFile = typeof payload?.activeFile === 'string' ? cleanFileName(payload.activeFile) : null;
    const frame = Number.isFinite(payload?.frame) ? Math.round(payload.frame) : null;
    const fps = Number.isFinite(payload?.fps) ? Math.round(payload.fps * 100) / 100 : null;
    socket.data.room = room;
    socket.data.name = name;
    socket.data.app = app;
    if (role === 'host') r.host = socket.id;
    r.members.set(socket.id, { name, app, activeFile, frame, fps });
    forgeRooms.set(room, r);
    socket.join(room);
    ack({ id: socket.id, room, role, name, app, signedIn: !!socket.data.user, people: forgePeople(room) });
    forgeChanged(room);
    console.log(`[${room}] ${name} connected from ${app}${role === 'host' ? ' and is hosting' : ''}`);
  });

  socket.on('forge-meta', meta => {
    const room = socket.data.room;
    const r = room && forgeRooms.get(room);
    const m = r?.members.get(socket.id);
    if (!m || !meta || typeof meta !== 'object') return;
    if ('activeFile' in meta) m.activeFile = typeof meta.activeFile === 'string' ? cleanFileName(meta.activeFile) : null;
    if ('frame' in meta) m.frame = Number.isFinite(meta.frame) ? Math.round(meta.frame) : null;
    if ('fps' in meta) m.fps = Number.isFinite(meta.fps) ? Math.round(meta.fps * 100) / 100 : null;
    forgeChanged(room);
  });

  socket.on('forge-frame', f => {
    const room = socket.data.room;
    const r = room && forgeRooms.get(room);
    if (!r || !f || typeof f !== 'object') return;
    const rid = typeof f.rid === 'string' ? f.rid.slice(0, 40) : '';
    const d = typeof f.d === 'string' ? f.d : '';
    if (!rid || d.length > FORGE_FRAME_MAX) return;
    const to = f.to === 'host' ? r.host : String(f.to || '');
    if (!to || to === socket.id || !r.members.has(to)) {
      if (f.to === 'host') socket.emit('forge-frame', { k: 'nohost', rid, from: 'server' });
      return;
    }
    const out = { k: String(f.k || '').slice(0, 8), rid, d, end: !!f.end, from: socket.id };
    if (typeof f.m === 'string') out.m = f.m.slice(0, 8);
    if (typeof f.p === 'string') out.p = f.p.slice(0, 300);
    if (Number.isInteger(f.s)) out.s = f.s;
    if (typeof f.c === 'string') out.c = f.c.slice(0, 60);
    forge.to(to).emit('forge-frame', out);
  });

  socket.on('disconnect', () => {
    const room = socket.data.room;
    const r = room && forgeRooms.get(room);
    if (!r) return;
    r.members.delete(socket.id);
    if (r.host === socket.id) {
      r.host = null;
      socket.to(room).emit('forge-host-left');
    } else if (r.host) {
      forge.to(r.host).emit('forge-left', { id: socket.id });
    }
    if (!r.members.size) forgeRooms.delete(room);
    forgeChanged(room);
    console.log(`[${room}] ${socket.data.name} left ${socket.data.app || 'Forge'}`);
  });
});

server.listen(PORT, () => {
  console.log(`Huddle listening on http://localhost:${PORT}  (data: ${DATA_DIR})`);
  if (ACCESS_CODE) console.log('Access code required to join');
  if (FILES_DIR) console.log(`Shared folder: ${FILES_DIR}${fs.existsSync(FILES_DIR) ? '' : '  (WARNING: does not exist)'}`);
  if (auth.enabled) {
    console.log(`Sign-in required via ${OIDC_ISSUER}`);
    auth.getDiscovery().catch(e => console.error(`WARNING: ${e.message}`));
  }
  if (!TURN_URLS.length) console.log('No TURN server configured — calls rely on direct connections');
});
