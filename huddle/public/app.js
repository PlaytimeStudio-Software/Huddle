'use strict';
/* Huddle client: mesh WebRTC (every participant connects to every other),
   "perfect negotiation" so either side can add/remove tracks at any time. */

// ---------- Icons ----------
const ICONS = {
  mic: 'M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z',
  micOff: 'M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.02.17c0-.06.02-.11.02-.17V5c0-1.66-1.34-3-3-3S9 3.34 9 5v.18l5.98 5.99zM4.27 3L3 4.27l6.01 6.01V11c0 1.66 1.33 3 2.99 3 .22 0 .44-.03.65-.08l1.66 1.66c-.71.33-1.5.52-2.31.52-2.76 0-5.3-2.1-5.3-5.1H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c.91-.13 1.77-.45 2.54-.9L19.73 21 21 19.73 4.27 3z',
  cam: 'M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z',
  camOff: 'M21 6.5l-4 4V7c0-.55-.45-1-1-1H9.82L21 17.18V6.5zM3.27 2L2 3.27 4.73 6H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.21 0 .39-.08.54-.18L19.73 21 21 19.73 3.27 2z',
  screen: 'M21 3H3c-1.11 0-2 .89-2 2v14c0 1.11.89 2 2 2h18c1.11 0 2-.89 2-2V5c0-1.11-.89-2-2-2zm0 16.02H3V4.98h18v14.04zM10 12H8l4-4 4 4h-2v4h-4v-4z',
  snap: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z',
  chat: 'M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 9h12v2H6V9zm8 5H6v-2h8v2zm4-6H6V6h12v2z',
  link: 'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z',
  leave: 'M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08a.956.956 0 0 1-.29-.7c0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28a11.27 11.27 0 0 0-2.67-1.85.996.996 0 0 1-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z',
  attach: 'M16.5 6v11.5c0 2.21-1.79 4-4 4s-4-1.79-4-4V5a2.5 2.5 0 0 1 5 0v10.5c0 .55-.45 1-1 1s-1-.45-1-1V6H10v9.5a2.5 2.5 0 0 0 5 0V5c0-2.21-1.79-4-4-4S7 2.79 7 5v12.5c0 3.04 2.46 5.5 5.5 5.5s5.5-2.46 5.5-5.5V6h-1.5z',
  send: 'M2.01 21L23 12 2.01 3 2 10l15 2-15 2z',
  fullscreen: 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z',
  settings: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  folder: 'M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z',
  file: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
  download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  pen: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  laser: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm-7 3H1v2h4v-2zm18 0h-4v2h4v-2zM11 1v4h2V1h-2zm0 18v4h2v-4h-2zM4.22 5.64l2.83 2.83 1.41-1.41-2.83-2.83-1.41 1.41zm11.31 11.31 2.83 2.83 1.41-1.41-2.83-2.83-1.41 1.41z',
  undo: 'M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z',
  trash: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
  upload: 'M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z',
  newFolder: 'M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-1 8h-3v3h-2v-3h-3v-2h3V9h2v3h3v2z',
  personAdd: 'M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  compact: 'M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z',
  expand: 'M15 3h6v6h-2V5h-4V3zM9 3v2H5v4H3V3h6zm6 18v-2h4v-4h2v6h-6zM9 21H3v-6h2v4h4v2z',
  popout: 'M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z',
};
const svg = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
// A pop-out window (chat or main view moved outside the browser) holds part of the page;
// $ looks there too so the rest of the app keeps finding those elements.
const pop = { win: null, kind: null, el: null, home: null, next: null, timer: null };
const popDoc = () => (pop.win && !pop.win.closed ? pop.win.document : null);
const $ = sel => document.querySelector(sel) || popDoc()?.querySelector(sel) || null;

// ---------- State ----------
const S = {
  config: { accessCodeRequired: false, maxUploadMb: 25 },
  me: null, room: '', name: '', code: '',
  iceServers: [],
  local: new MediaStream(),   // camera + mic
  screen: null,               // screen share stream
  screenSince: 0,
  mic: true, cam: true,
  mediaErr: { audio: null, video: null },   // why the mic/camera couldn't start (error name)
  peers: new Map(),
  forge: [],
  pinned: null,
  mediaReady: Promise.resolve(),
  wantJoin: false, joined: false,
  chatOpen: window.innerWidth > 760, unread: 0, uploading: 0,
  noiseSuppression: true, outputDevice: '', dockMode: false, railTab: 'chat',
  myUserId: null, studio: { rooms: [], roster: [] }, ringing: new Set(), stageAsset: null, popout: null,
};
const socket = io({ autoConnect: false });

const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 3000);
}

// ---------- Camera & microphone ----------
const isMac = /Mac/.test(navigator.platform || navigator.userAgent);
const DEV = { video: ['camera', 'Camera'], audio: ['microphone', 'Microphone'] };

const isCamNotFound = () => S.mediaErr.video === 'NotFoundError' || S.mediaErr.video === 'DevicesNotFoundError';

function constraintsFor(kind, deviceId) {
  const base = kind === 'video'
    ? { width: { ideal: 1280 }, height: { ideal: 720 } }
    : { echoCancellation: true, noiseSuppression: S.noiseSuppression, autoGainControl: S.noiseSuppression };
  const id = deviceId || lsGet(`huddle.${kind}Device`);
  if (!id) return base;
  return { ...base, deviceId: deviceId ? { exact: id } : { ideal: id } };
}

// Explains, in plain words, why a camera or mic didn't start and what to do about it
function mediaErrorText(kind, err) {
  const [dev, Dev] = DEV[kind];
  switch (err) {
    case 'NotAllowedError': case 'SecurityError': case 'PermissionDeniedError':
      return `${Dev} access is blocked. Click the icon at the left of the address bar and allow the ${dev}` +
        (isMac ? `, and check System Settings → Privacy & Security → ${Dev}` : '') + '. Then press Retry.';
    case 'NotReadableError': case 'TrackStartError': case 'AbortError':
      return `Your ${dev} is being used by another app (Zoom, Teams, OBS, Google Meet, another tab…). Close it, then press Retry.`;
    case 'NotFoundError': case 'DevicesNotFoundError': case 'OverconstrainedError':
      return `No ${dev} was found. Plug one in, then press Retry.`;
    case 'insecure':
      return `${Dev} needs a secure (https) connection.`;
    default:
      return `Your ${dev} couldn't start (${err}). Press Retry, or pick a different ${dev} below.`;
  }
}
// Short version shown on someone's tile
function mediaErrorShort(err) {
  switch (err) {
    case 'NotAllowedError': case 'SecurityError': case 'PermissionDeniedError': return 'access blocked';
    case 'NotReadableError': case 'TrackStartError': case 'AbortError': return 'in use by another app';
    case 'NotFoundError': case 'DevicesNotFoundError': case 'OverconstrainedError': return 'not found';
    default: return "couldn't start";
  }
}

async function getTrack(kind, deviceId) {
  const s = await navigator.mediaDevices.getUserMedia({ [kind]: constraintsFor(kind, deviceId) });
  return s.getTracks()[0];
}

async function acquireMedia() {
  S.mediaErr = { audio: null, video: null };
  const stream = new MediaStream();
  if (!navigator.mediaDevices?.getUserMedia) {
    S.mediaErr = { audio: 'insecure', video: 'insecure' };
    return stream;
  }
  // Ask for both at once first, so the browser shows a single permission prompt
  try {
    const both = await navigator.mediaDevices.getUserMedia({ video: constraintsFor('video'), audio: constraintsFor('audio') });
    both.getTracks().forEach(t => stream.addTrack(t));
    return stream;
  } catch (e) { console.warn('getUserMedia (camera + mic)', e.name, e.message); }
  // Then each on its own, so one broken device doesn't take the other down, and we know which failed
  for (const kind of ['audio', 'video']) {
    try { stream.addTrack(await getTrack(kind)); }
    catch (e) { S.mediaErr[kind] = e.name || 'Error'; console.warn(`getUserMedia (${kind})`, e.name, e.message); }
  }
  return stream;
}

function updatePreviewMeta() {
  const status = $('#preview-status');
  const avatar = $('#preview-avatar');
  if (status) status.textContent = isCamNotFound() ? 'Audio-only · No camera detected' : 'Camera is off';
  if (avatar) avatar.textContent = initials($('#name')?.value || S.name || '?');
}

function showMediaErrors() {
  const msgs = ['video', 'audio']
    .filter(k => S.mediaErr[k] && !(k === 'video' && isCamNotFound()))
    .map(k => mediaErrorText(k, S.mediaErr[k]));
  const box = $('#media-msg');
  box.querySelector('p').textContent = msgs.join(' ');
  box.classList.toggle('hidden', !msgs.length);
  $('#media-retry').classList.toggle('hidden', !msgs.length || S.mediaErr.video === 'insecure');
  updatePreviewMeta();
}

async function applyOutputDevice(deviceId) {
  S.outputDevice = deviceId || '';
  if (deviceId) lsSet('huddle.outputDevice', deviceId);
  if (!('setSinkId' in HTMLMediaElement.prototype)) return;
  for (const el of tileEls.values()) {
    const v = el.querySelector('video');
    if (v && !v.muted && v.setSinkId) v.setSinkId(S.outputDevice).catch(() => {});
  }
}

async function setNoiseSuppression(on) {
  S.noiseSuppression = !!on;
  lsSet('huddle.noise', S.noiseSuppression ? '1' : '0');
  const track = S.local.getAudioTracks()[0];
  if (track?.applyConstraints) {
    try { await track.applyConstraints({ echoCancellation: true, noiseSuppression: S.noiseSuppression, autoGainControl: S.noiseSuppression }); }
    catch (e) { console.warn('applyConstraints(noise)', e); }
  }
}

let micMeterTimer = null, micMeterCtx = null, micMeterTrack = null, micMeterAnalyser = null, micMeterBuf = null;
function startMicMeter() {
  if (micMeterTimer) return;
  micMeterTimer = setInterval(() => {
    const fill = $('#mic-meter i');
    if (!fill) return;
    const track = S.local.getAudioTracks()[0];
    if (!track || !S.mic || track.readyState !== 'live') { fill.style.width = '0%'; return; }
    if (track !== micMeterTrack) {
      try {
        micMeterCtx ||= new AudioContext();
        micMeterAnalyser = micMeterCtx.createAnalyser();
        micMeterAnalyser.fftSize = 256;
        micMeterCtx.createMediaStreamSource(new MediaStream([track])).connect(micMeterAnalyser);
        micMeterBuf = new Uint8Array(micMeterAnalyser.fftSize);
        micMeterTrack = track;
      } catch { return; }
    }
    if (micMeterCtx.state === 'suspended') micMeterCtx.resume().catch(() => {});
    micMeterAnalyser.getByteTimeDomainData(micMeterBuf);
    let sum = 0;
    for (const x of micMeterBuf) sum += (x - 128) ** 2;
    const rms = Math.sqrt(sum / micMeterBuf.length);
    fill.style.width = `${Math.min(100, Math.round(rms * 4.5))}%`;
  }, 80);
}

async function populateDevices() {
  if (!navigator.mediaDevices?.enumerateDevices) return;
  let devices = [];
  try { devices = await navigator.mediaDevices.enumerateDevices(); } catch { return; }
  for (const kind of ['video', 'audio']) {
    const sel = $(`#sel-${kind}`);
    const list = devices.filter(d => d.kind === `${kind}input`);
    const current = (kind === 'video' ? S.local.getVideoTracks() : S.local.getAudioTracks())[0]?.getSettings().deviceId;
    sel.innerHTML = '';
    list.forEach((d, i) => {
      const o = document.createElement('option');
      o.value = d.deviceId;
      o.textContent = d.label || `${DEV[kind][1]} ${i + 1}`;
      sel.append(o);
    });
    if (!list.length) sel.innerHTML = `<option value="">No ${DEV[kind][0]} detected</option>`;
    if (current) sel.value = current;
    sel.disabled = !list.length;
  }
  const outRow = $('#output-row'), outSel = $('#sel-output');
  const outputs = devices.filter(d => d.kind === 'audiooutput');
  if (outRow && outSel && 'setSinkId' in HTMLMediaElement.prototype && outputs.length) {
    outRow.classList.remove('hidden');
    outSel.innerHTML = '';
    outputs.forEach((d, i) => {
      const o = document.createElement('option');
      o.value = d.deviceId;
      o.textContent = d.label || `Speaker ${i + 1}`;
      outSel.append(o);
    });
    if (S.outputDevice && outputs.some(d => d.deviceId === S.outputDevice)) outSel.value = S.outputDevice;
  }
}

// Start, restart or switch the camera/mic, and hand the new track to everyone in the call
async function switchDevice(kind, deviceId) {
  let track;
  try { track = await getTrack(kind, deviceId); }
  catch (e) {
    S.mediaErr[kind] = e.name || 'Error';
    showMediaErrors();
    toast(mediaErrorText(kind, S.mediaErr[kind]));
    if (S.joined) sendMediaState();
    render();
    return false;
  }
  S.mediaErr[kind] = null;
  if (deviceId) lsSet(`huddle.${kind}Device`, deviceId);
  const old = (kind === 'video' ? S.local.getVideoTracks() : S.local.getAudioTracks())[0];
  if (old) { S.local.removeTrack(old); old.stop(); }
  S.local.addTrack(track);
  if (kind === 'video') { if (!old) S.cam = true; track.enabled = S.cam; }
  else { if (!old) S.mic = true; track.enabled = S.mic; }

  for (const p of S.peers.values()) {
    const sender = p.localSenders[kind];
    if (sender) await sender.replaceTrack(track).catch(e => console.warn('replaceTrack', e));
    else p.localSenders[kind] = p.pc.addTrack(track, S.local);   // triggers renegotiation
  }
  // Refresh video elements showing our own stream
  for (const v of [$('#preview'), tileEls.get('me:cam')?.querySelector('video')]) {
    if (v) { v.srcObject = null; v.srcObject = S.local; v.play().catch(() => {}); }
  }
  showMediaErrors();
  populateDevices();
  if (S.joined) sendMediaState();
  render();
  return true;
}

async function retryMedia() {
  for (const kind of ['video', 'audio']) {
    const has = (kind === 'video' ? S.local.getVideoTracks() : S.local.getAudioTracks()).length;
    if (!has || S.mediaErr[kind]) await switchDevice(kind);
  }
}

// ---------- Lobby ----------

async function initLobby() {
  S.noiseSuppression = lsGet('huddle.noise') !== '0';
  S.outputDevice = lsGet('huddle.outputDevice') || '';
  if ($('#chk-noise')) $('#chk-noise').checked = S.noiseSuppression;
  document.querySelectorAll('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', svg(el.dataset.icon)));
  try { S.config = await (await fetch('/api/config')).json(); } catch { /* defaults */ }
  $('#code-row').classList.toggle('hidden', !S.config.accessCodeRequired);
  if (S.config.authEnabled) {
    let me = null;
    try {
      const r = await fetch('/api/me');
      if (r.ok) me = await r.json();
    } catch { /* offline */ }
    if (!me?.name) return goToLogin();
    S.myUserId = me.id || me.username || me.name;
    $('#name').value = me.name;
    $('#name-row').classList.add('hidden');
    $('#signed-in strong').textContent = me.name;
    $('#signed-in').classList.remove('hidden');
  }

  const pathRoom = location.pathname.match(/^\/r\/([^/]+)/);
  const queryRoom = new URLSearchParams(location.search).get('room');
  $('#room').value = (pathRoom ? decodeURIComponent(pathRoom[1]) : queryRoom)
    || lsGet('huddle.room') || 'huddle-' + Math.random().toString(36).slice(2, 6);
  if (!S.config.authEnabled) $('#name').value = lsGet('huddle.name') || '';
  $('#code').value = lsGet('huddle.code') || '';
  $('#room').addEventListener('input', e => { e.target.value = e.target.value.toLowerCase().replace(/\s+/g, '-'); });
  $('#name').addEventListener('input', () => { updatePreviewMeta(); sendPresence(); });
  updatePreviewMeta();
  // Connect early so Active Studio Rooms & incoming rings work right from the lobby
  if (!socket.connected) socket.connect();
  fetch('/api/studio').then(r => r.ok ? r.json() : null).then(d => { if (d) applyStudioState(d); }).catch(() => {});
  document.addEventListener('visibilitychange', sendPresence);

  if (!window.isSecureContext || !navigator.mediaDevices) $('#secure-warning').classList.remove('hidden');
  ($('#name').value ? $('#join-btn') : $('#name')).focus();

  // Join waits on this, so clicking Join during the permission prompt still sends camera/mic
  S.mediaReady = acquireMedia().then(stream => {
    S.local = stream;
    S.mic = stream.getAudioTracks().length > 0;
    S.cam = stream.getVideoTracks().length > 0;
    $('#preview').srcObject = stream;
    updateMediaButtons();
    showMediaErrors();
    populateDevices();
    startMicMeter();
  });

  $('#lobby-mic').onclick = toggleMic;
  $('#lobby-cam').onclick = toggleCam;
  $('#media-retry').onclick = retryMedia;
  for (const kind of ['video', 'audio']) {
    $(`#sel-${kind}`).onchange = e => { if (e.target.value) switchDevice(kind, e.target.value); };
  }
  $('#sel-output')?.addEventListener('change', e => applyOutputDevice(e.target.value));
  $('#chk-noise')?.addEventListener('change', e => setNoiseSuppression(e.target.checked));
  navigator.mediaDevices?.addEventListener?.('devicechange', populateDevices);
  $('#join-form').onsubmit = e => { e.preventDefault(); join(); };
}

function goToLogin() {
  location.href = '/auth/login?next=' + encodeURIComponent(location.pathname);
}

function lobbyError(msg) {
  $('#lobby-error').textContent = msg;
  $('#join-btn').disabled = false;
}

async function join() {
  $('#join-btn').disabled = true;
  await S.mediaReady;
  S.name = $('#name').value.trim();
  S.room = $('#room').value.trim().toLowerCase();
  S.code = $('#code').value;
  lsSet('huddle.name', S.name); lsSet('huddle.room', S.room);
  if (S.config.accessCodeRequired) lsSet('huddle.code', S.code);
  $('#lobby-error').textContent = '';
  $('#join-btn').disabled = true;
  S.wantJoin = true;
  if (socket.connected) emitJoin(); else socket.connect();
}

function emitJoin() {
  socket.emit('join', { room: S.room, name: S.name, code: S.code }, res => {
    if (res.error) {
      S.wantJoin = false;
      socket.disconnect();
      if (S.joined) { alert(res.error); location.reload(); } else lobbyError(res.error);
      return;
    }
    for (const id of [...S.peers.keys()]) removePeer(id);   // fresh start on (re)join
    S.me = res.id;
    if (res.userId) S.myUserId = res.userId;
    S.iceServers = res.iceServers || [];
    // Drawings already on screen shares in this room
    boards.clear();
    for (const [b, list] of Object.entries(res.annotations || {})) {
      const m = getBoard(b);
      for (const s of list) { s.done = 1; m.set(s.id, s); }
    }
    if (!S.joined) enterCall();
    S.joined = true;
    S.forge = Array.isArray(res.forge) ? res.forge : [];
    S.stageAsset = res.stageAsset || null;
    renderHistory(res.history || []);
    for (const p of res.peers) createPeer(p.id, p.name, p.media || {});
    sendMediaState();
    render();
  });
}

function enterCall() {
  $('#lobby').classList.add('hidden');
  $('#call').classList.remove('hidden');
  $('#call').classList.toggle('chat-open', S.chatOpen);
  $('#btn-chat').classList.toggle('active', S.chatOpen);
  $('#room-label').textContent = S.room;
  if ($('#compact-room-label')) $('#compact-room-label').textContent = `#${S.room}`;
  history.replaceState(null, '', `/r/${encodeURIComponent(S.room)}`);
  updateTitle();
  if (!navigator.mediaDevices?.getDisplayMedia) $('#btn-screen').classList.add('hidden');
  // The camera/mic pickers move from the lobby into the in-call settings dialog
  $('#settings-slot').append($('#media-msg'), $('#devices'));
  $('#invite-link').value = inviteLink();
  if (S.config.files) {
    $('#btn-files').classList.remove('hidden');
    $('#btn-files').title = S.config.files.label;
  }
  // Call timer in the top-left pill
  const started = Date.now();
  const tick = () => {
    const s = Math.floor((Date.now() - started) / 1000);
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = String(s % 60).padStart(2, '0');
    const txt = h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
    $('#call-timer').textContent = txt;
    if ($('#compact-timer')) $('#compact-timer').textContent = txt;
  };
  tick(); setInterval(tick, 1000);
  setupIdleFade();
  setupMovable();
  setupDrawing();
  startSpeakingMonitor();
  // Safety net: every few seconds, re-check that everything we're sharing is actually going out
  setInterval(() => {
    for (const p of S.peers.values()) {
      ensureSending(p);
      // A connection that never comes up (or drops and doesn't recover) gets a fresh attempt
      const ok = p.pc.connectionState === 'connected';
      if (ok) { p.downSince = 0; continue; }
      p.downSince ||= Date.now();
      if (Date.now() - p.downSince > 10000 && p.pc.signalingState === 'stable' && Date.now() - (p.lastRestart || 0) > 15000) {
        p.lastRestart = Date.now();
        console.info(`Connection to ${p.name} is ${p.pc.connectionState}; restarting it`);
        p.pc.restartIce();
      }
    }
  }, 5000);
}

// ---------- Socket events ----------
socket.on('connect', () => {
  sendPresence();
  if (S.wantJoin) emitJoin();
});
socket.on('studio-state', applyStudioState);
socket.on('incoming-ring', showIncomingRing);
socket.on('stage-asset', asset => {
  S.stageAsset = asset || null;
  if (!asset) boards.delete('asset');
  if (asset && S.pinned) S.pinned = null;
  render();
  if (asset) toast(`${asset.by} opened ${asset.name} on stage`);
});
socket.on('stage-sync', ({ paused, time }) => {
  const v = $('#stage .tile.asset-review video');
  if (!v) return;
  v._syncing = true;
  if (Number.isFinite(time) && Math.abs(v.currentTime - time) > 0.35) v.currentTime = time;
  if (paused && !v.paused) v.pause();
  else if (!paused && v.paused) v.play().catch(() => {});
  setTimeout(() => { v._syncing = false; }, 250);
});
socket.on('connect_error', err => {
  if (err?.message === 'unauthorized') { S.wantJoin = false; socket.disconnect(); return goToLogin(); }
  if (!S.joined && S.wantJoin) { S.wantJoin = false; socket.disconnect(); lobbyError("Can't reach the server"); }
});
socket.on('disconnect', reason => {
  if (S.joined && S.wantJoin && reason !== 'io client disconnect') toast('Connection lost, reconnecting…');
});
socket.on('peer-joined', ({ id, name }) => { createPeer(id, name, {}); render(); toast(`${name} joined`); });
socket.on('peer-left', ({ id }) => {
  const p = S.peers.get(id);
  boards.delete(id);
  for (const b of boards.values()) for (const s of b.values()) if (s.by === id && !s.done) s.done = 1;
  removePeer(id);
  render();
  if (p) toast(`${p.name} left`);
});
socket.on('media-state', ({ id, ...m }) => {
  const p = S.peers.get(id);
  if (!p) return;
  if (m.screenStreamId && m.screenStreamId !== p.media.screenStreamId) {
    p.screenIds.add(m.screenStreamId);
    p.screenSince = Date.now();
  }
  if ((m.screenStreamId || null) !== (p.media.screenStreamId || null)) boards.delete(id);   // new/stopped share: clean board
  p.media = m;
  render();
});
socket.on('signal', ({ from, data }) => {
  const peer = S.peers.get(from) || createPeer(from, 'Guest', {});
  // Process each peer's messages strictly in order
  peer.queue = peer.queue.then(() => handleSignal(peer, data)).catch(e => console.warn('signal', e));
});
socket.on('chat', msg => addMessage(msg, true));
socket.on('forge-people', people => { S.forge = Array.isArray(people) ? people : []; renderForge(); });
socket.on('chat-cleared', ({ by }) => {
  renderHistory([]);
  const box = $('#messages');
  box.querySelector('.empty-chat')?.remove();
  const note = document.createElement('p');
  note.className = 'chat-note';
  note.textContent = `${by === S.name ? 'You' : by} cleared the chat`;
  box.append(note);
  S.unread = 0; updateUnread();
  if (by !== S.name) toast(`${by} cleared the chat`);
});

function sendMediaState() {
  socket.emit('media-state', {
    mic: S.mic, cam: S.cam, screenStreamId: S.screen ? S.screen.id : null,
    camError: S.mediaErr.video ? mediaErrorShort(S.mediaErr.video) : null,
    micError: S.mediaErr.audio ? mediaErrorShort(S.mediaErr.audio) : null,
  });
}

// ---------- WebRTC ----------
function signal(to, data) { socket.emit('signal', { to, data }); }

function createPeer(id, name, media) {
  if (S.peers.has(id)) return S.peers.get(id);
  const pc = new RTCPeerConnection({ iceServers: S.iceServers });
  const peer = {
    id, name, pc, media,
    polite: S.me > id, makingOffer: false, ignoreOffer: false,
    streams: new Map(), screenIds: new Set(), screenSenders: [], screenSince: 0,
    queue: Promise.resolve(), conn: 'new', localSenders: {},
  };
  if (media.screenStreamId) { peer.screenIds.add(media.screenStreamId); peer.screenSince = Date.now(); }
  S.peers.set(id, peer);

  S.local.getTracks().forEach(t => { peer.localSenders[t.kind] = pc.addTrack(t, S.local); });
  if (S.screen) addScreenTo(peer);

  pc.onnegotiationneeded = () => negotiate(peer);
  // After every exchange settles, make sure everything we mean to send is really being sent.
  // If two changes crossed (e.g. both sides started something at once), one can get dropped;
  // this notices and negotiates again.
  pc.onsignalingstatechange = () => {
    if (pc.signalingState === 'stable') {
      clearTimeout(peer.checkTimer);
      peer.checkTimer = setTimeout(() => ensureSending(peer), 400);
    }
  };
  pc.onicecandidate = ({ candidate }) => { if (candidate) signal(id, { candidate: candidate.toJSON() }); };
  pc.ontrack = ({ track, streams }) => {
    const stream = streams[0];
    if (!stream) return;
    if (!peer.streams.has(stream.id)) {
      peer.streams.set(stream.id, stream);
      stream.addEventListener('removetrack', () => {
        if (!stream.getTracks().length) peer.streams.delete(stream.id);
        render();
      });
      stream.addEventListener('addtrack', render);
    }
    track.addEventListener('unmute', render);
    render();
  };
  pc.onconnectionstatechange = () => {
    peer.conn = pc.connectionState;
    if (pc.connectionState === 'failed') pc.restartIce();
    render();
  };
  return peer;
}

async function negotiate(peer) {
  const { pc } = peer;
  if (pc.signalingState === 'closed') return;
  try {
    peer.makingOffer = true;
    await pc.setLocalDescription();
    signal(peer.id, { description: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
  } catch (e) { console.warn('negotiation', e); } finally { peer.makingOffer = false; }
}

function ensureSending(peer) {
  const { pc } = peer;
  if (pc.signalingState !== 'stable' || peer.makingOffer || !S.peers.has(peer.id)) return;
  const stuck = pc.getTransceivers().filter(t =>
    !t.stopped && t.sender.track && t.sender.track.readyState === 'live' &&
    !String(t.currentDirection || '').includes('send'));
  if (!stuck.length) { peer.fixes = 0; return; }
  // Don't loop forever if the other side truly can't receive
  if ((peer.fixes = (peer.fixes || 0) + 1) > 4) return;
  console.info(`Renegotiating with ${peer.name}: ${stuck.length} track(s) not being sent yet`);
  negotiate(peer);
}

async function handleSignal(peer, { description, candidate }) {
  const { pc } = peer;
  if (description) {
    const collision = description.type === 'offer' && (peer.makingOffer || pc.signalingState !== 'stable');
    peer.ignoreOffer = !peer.polite && collision;
    if (peer.ignoreOffer) return;
    await pc.setRemoteDescription(description);
    if (description.type === 'offer') {
      await pc.setLocalDescription();
      signal(peer.id, { description: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
    }
  } else if (candidate) {
    try { await pc.addIceCandidate(candidate); } catch (e) { if (!peer.ignoreOffer) throw e; }
  }
}

function removePeer(id) {
  const p = S.peers.get(id);
  if (!p) return;
  p.pc.close();
  S.peers.delete(id);
  if (S.pinned && S.pinned.startsWith(id + ':')) S.pinned = null;
}

function addScreenTo(peer) {
  peer.screenSenders = S.screen.getTracks().map(t => peer.pc.addTrack(t, S.screen));
}

// ---------- Controls ----------
function toggleMic() {
  const tracks = S.local.getAudioTracks();
  if (!tracks.length) return switchDevice('audio');   // not running: try to start it
  S.mic = !S.mic;
  tracks.forEach(t => { t.enabled = S.mic; });
  if (S.joined) { sendMediaState(); render(); } else updateMediaButtons();
}

function toggleCam() {
  const tracks = S.local.getVideoTracks();
  if (!tracks.length) return switchDevice('video');   // not running: try to start it
  S.cam = !S.cam;
  tracks.forEach(t => { t.enabled = S.cam; });
  if (S.joined) { sendMediaState(); render(); } else updateMediaButtons();
}

async function startScreenShare(preset = 'detail') {
  $('#share-menu')?.classList.add('hidden');
  let stream;
  try {
    if (preset === 'viewport' && window.forgeBridge?.startViewportCapture) {
      stream = await window.forgeBridge.startViewportCapture();
      if (!stream) return;
    } else if (preset === 'motion') {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 60, max: 60 } },
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } else {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30 } }, audio: true });
    }
  } catch (e) {
    if (e.name !== 'NotAllowedError') toast('Screen share failed: ' + e.message);
    return;
  }
  const vt = stream.getVideoTracks()[0];
  if (vt) {
    vt.contentHint = preset === 'motion' ? 'motion' : 'detail';
    vt.addEventListener('ended', stopScreen);
  }
  S.screen = stream;
  S.screenSince = Date.now();
  boards.delete(S.me);
  S.pinned = null;
  sendMediaState();                       // tell peers which stream is the screen first
  for (const p of S.peers.values()) addScreenTo(p);
  render();
}

function toggleScreen(e) {
  if (S.screen) return stopScreen();
  e?.stopPropagation?.();
  const menu = $('#share-menu');
  if (!menu) return startScreenShare('detail');
  const vpBtn = $('#share-viewport');
  if (vpBtn) {
    const hasBridge = !!window.forgeBridge?.startViewportCapture;
    vpBtn.classList.toggle('hidden', !hasBridge);
    if (hasBridge && window.forgeBridge.app) vpBtn.textContent = `Share Active ${window.forgeBridge.app} Viewport`;
  }
  menu.classList.toggle('hidden');
}

function stopScreen() {
  if (!S.screen) return;
  S.screen.getTracks().forEach(t => t.stop());
  for (const p of S.peers.values()) {
    p.screenSenders.forEach(s => { try { p.pc.removeTrack(s); } catch { /* closed */ } });
    p.screenSenders = [];
  }
  S.screen = null;
  boards.delete(S.me);
  if (S.pinned === 'me:screen') S.pinned = null;
  sendMediaState();
  render();
}

async function snapshot() {
  const media = $('#stage .tile video, #stage .tile img');
  const mw = media ? (media.videoWidth || media.naturalWidth || 0) : 0;
  const mh = media ? (media.videoHeight || media.naturalHeight || 0) : 0;
  if (!media || !mw || !mh) return toast('Nothing on the main view to capture');
  const canvas = document.createElement('canvas');
  canvas.width = mw;
  canvas.height = mh;
  const sctx = canvas.getContext('2d');
  sctx.drawImage(media, 0, 0);
  // Include any drawings on this screen share or reviewed asset
  const board = draw.board && media.closest('#stage') && boards.get(draw.board);
  if (board?.size) paintBoard(sctx, board, { x: 0, y: 0, w: canvas.width, h: canvas.height });
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  const tile = media.closest('.tile');
  tile.classList.remove('flash'); void tile.offsetWidth; tile.classList.add('flash');
  await uploadImage(new File([blob], `snapshot-${Date.now()}.png`, { type: 'image/png' }));
}

// ---------- Connection details (for troubleshooting) ----------
async function peerDiag(p) {
  const d = { name: p.name, conn: p.conn, route: 'not connected', rtt: null, recv: {}, sent: {} };
  let stats;
  try { stats = await p.pc.getStats(); } catch { return d; }
  const byId = new Map();
  stats.forEach(s => byId.set(s.id, s));
  stats.forEach(s => {
    if (s.type === 'candidate-pair' && s.state === 'succeeded' && (s.nominated || s.selected)) {
      const l = byId.get(s.localCandidateId)?.candidateType, r = byId.get(s.remoteCandidateId)?.candidateType;
      d.route = `${l === 'relay' || r === 'relay' ? 'relayed' : 'direct'} (${l} → ${r})`;
      if (s.currentRoundTripTime != null) d.rtt = Math.round(s.currentRoundTripTime * 1000);
    }
    if (s.type !== 'inbound-rtp' && s.type !== 'outbound-rtp') return;
    const side = s.type === 'inbound-rtp' ? d.recv : d.sent;
    const kind = s.kind || s.mediaType;
    const e = side[kind] ||= { streams: 0, bytes: 0, frames: 0, codecs: new Set(), sizes: [], limit: '' };
    e.streams++;
    e.bytes += s.bytesReceived ?? s.bytesSent ?? 0;
    e.frames += s.framesDecoded ?? s.framesEncoded ?? 0;
    const codec = byId.get(s.codecId)?.mimeType?.split('/')[1];
    if (codec) e.codecs.add(codec);
    if (s.frameWidth) e.sizes.push(`${s.frameWidth}×${s.frameHeight}`);
    if (s.qualityLimitationReason && s.qualityLimitationReason !== 'none') e.limit = s.qualityLimitationReason;
  });
  return d;
}

const kb = n => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e3)} kB`);
function diagLines(p, d) {
  const m = p.media || {};
  const flow = (e, kind) => {
    if (!e) return [`none`, 'bad'];
    const parts = [`${e.streams} stream${e.streams > 1 ? 's' : ''}`, kb(e.bytes)];
    if (kind === 'video') parts.push(`${e.frames} frames`);
    if (e.codecs.size) parts.push([...e.codecs].join('/'));
    if (e.sizes.length) parts.push(e.sizes.join(', '));
    if (e.limit) parts.push(`limited by ${e.limit}`);
    return [parts.join(' · '), e.bytes > 0 && (kind !== 'video' || e.frames > 0) ? 'good' : 'bad'];
  };
  return [
    ['Connection', `${d.conn} · ${d.route}${d.rtt != null ? ` · ${d.rtt} ms` : ''}`, d.conn === 'connected' ? 'good' : 'bad'],
    ['Their camera', m.camError ? `not working: ${m.camError}` : m.cam === false ? 'turned off' : 'on', m.camError ? 'bad' : ''],
    ['Their mic', m.micError ? `not working: ${m.micError}` : m.mic === false ? 'muted' : 'on', m.micError ? 'bad' : ''],
    ['Their screen', m.screenStreamId ? 'sharing' : 'not sharing', ''],
    ['Receiving video', ...flow(d.recv.video, 'video')],
    ['Receiving audio', ...flow(d.recv.audio, 'audio')],
    ['Sending video', ...flow(d.sent.video, 'video')],
    ['Sending audio', ...flow(d.sent.audio, 'audio')],
  ];
}

async function renderDiag() {
  const box = $('#diag');
  const peers = [...S.peers.values()];
  if (!peers.length) { box.innerHTML = '<p class="dlg-note">Nobody else is in the call.</p>'; return ''; }
  const text = [`Huddle diagnostics · ${new Date().toLocaleString()} · ${navigator.userAgent}`,
    `Me: camera ${S.local.getVideoTracks().length ? (S.cam ? 'on' : 'off') : `not running${S.mediaErr.video ? ` (${S.mediaErr.video})` : ''}`}, ` +
    `mic ${S.local.getAudioTracks().length ? (S.mic ? 'on' : 'muted') : `not running${S.mediaErr.audio ? ` (${S.mediaErr.audio})` : ''}`}, ` +
    `screen ${S.screen ? 'sharing' : 'not sharing'}`];
  box.innerHTML = '';
  for (const p of peers) {
    const lines = diagLines(p, await peerDiag(p));
    const el = document.createElement('div');
    el.className = 'diag-peer';
    const title = document.createElement('strong');
    title.textContent = p.name;
    const table = document.createElement('table');
    for (const [k, v, cls] of lines) {
      const tr = table.insertRow();
      tr.insertCell().textContent = k;
      const td = tr.insertCell();
      td.textContent = v;
      if (cls) td.className = cls;
    }
    el.append(title, table);
    box.append(el);
    text.push(`\n${p.name}`, ...lines.map(([k, v]) => `  ${k}: ${v}`));
  }
  return text.join('\n');
}

let diagTimer = null;
function openSettings() {
  populateDevices();
  showMediaErrors();
  renderDiag();
  clearInterval(diagTimer);
  diagTimer = setInterval(renderDiag, 2000);   // numbers update live while it's open
  $('#settings-dlg').showModal();
}

// ---------- Shared files (Visual Projects Asset Browser) ----------
const IMG_EXT = /\.(png|jpe?g|gif|webp|bmp|avif)$/i;
const VID_EXT = /\.(mp4|webm|mov|m4v)$/i;
const OPEN_EXT = /\.(pdf|mp4|webm|mov|m4v|mp3|wav|ogg|m4a|txt|md|json|csv|log)$/i;
let filesPath = '';
let filesData = { path: '', label: 'Projects', items: [] };
let filesFilter = 'all';
let filesSort = lsGet('huddle.filesSort') || 'name';
let lightboxFromFiles = false;

function forgeAppForFile(name) {
  if (/\.(slate|fountain|fdx|md|txt|pdf)$/i.test(name)) return { id: 'slate', label: 'Slate', cls: 'slate' };
  if (/\.(f3d|forge3d|fbx|obj|gltf|glb|usda?|usdc|blend)$/i.test(name)) return { id: 'forge3d', label: 'Forge3D', cls: 'f3d' };
  if (/\.(fcut|forgecut|mp4|mov|webm|m4v|mkv)$/i.test(name)) return { id: 'forgecut', label: 'ForgeCut', cls: 'fcut' };
  if (/\.(fpaint|forgepaint|psd|kra|png|jpe?g|webp|exr|tga)$/i.test(name)) return { id: 'forgepaint', label: 'ForgePaint', cls: 'fpaint' };
  if (/\.(fvec|forgevector|svg|ai|eps)$/i.test(name)) return { id: 'forgevector', label: 'ForgeVector', cls: 'fvec' };
  if (/\.(fproj|forgeengine|scene|prefab)$/i.test(name)) return { id: 'forgeengine', label: 'ForgeEngine', cls: 'feng' };
  return null;
}

function reviewOnStage(rel) {
  socket.emit('stage-asset', { action: 'open', path: rel }, res => {
    if (!res?.ok) return toast(res?.error || 'Could not open on stage');
    $('#files-dlg').close();
  });
}
function closeStageReview() {
  socket.emit('stage-asset', { action: 'close' });
}

const fmtSize = n => n == null ? '' : n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB`
  : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`;
const fmtDate = ms => new Date(ms).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
const rawUrl = (rel, download) => `/api/files/raw?path=${encodeURIComponent(rel)}${download ? '&download=1' : ''}`;

function openFiles() {
  if (!$('#files-dlg').open) $('#files-dlg').showModal();
  loadFiles(filesPath);
}

async function loadFiles(p) {
  const list = $('#files-list');
  list.innerHTML = '<p class="dlg-note">Loading…</p>';
  let data;
  try {
    const r = await fetch('/api/files?path=' + encodeURIComponent(p));
    data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || `Error ${r.status}`);
  } catch (e) {
    list.innerHTML = '';
    const msg = document.createElement('p');
    msg.className = 'dlg-note';
    msg.textContent = `Couldn't open this folder: ${e.message}`;
    list.append(msg);
    if (p) { filesPath = ''; }
    return;
  }
  filesPath = data.path;
  $('#files-title').textContent = data.label;

  const crumbs = $('#files-crumbs');
  crumbs.innerHTML = '';
  const crumb = (label, to) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    b.onclick = () => loadFiles(to);
    crumbs.append(b);
  };
  const parts = data.path ? data.path.split('/') : [];
  crumb(data.label, '');
  parts.forEach((seg, i) => { crumbs.append(' / '); crumb(seg, parts.slice(0, i + 1).join('/')); });

  filesData = data;
  renderFilesGrid();
}

function renderFilesGrid() {
  const list = $('#files-list');
  const q = ($('#files-search')?.value || '').trim().toLowerCase();
  const all = filesData.items || [];
  const items = all.filter(it => {
    if (q && !it.name.toLowerCase().includes(q)) return false;
    if (filesFilter === 'all') return true;
    if (it.dir) return false;
    return forgeAppForFile(it.name)?.id === filesFilter;
  });
  // Folders first, then by the chosen order
  const by = {
    name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
    newest: (a, b) => (b.mtime || 0) - (a.mtime || 0),
    largest: (a, b) => (b.size || 0) - (a.size || 0),
  }[filesSort] || ((a, b) => a.name.localeCompare(b.name));
  items.sort((a, b) => (b.dir - a.dir) || by(a, b));
  if ($('#files-count')) $('#files-count').textContent = `${items.length} item${items.length === 1 ? '' : 's'}`;
  const totalBytes = items.reduce((acc, it) => acc + (it.size || 0), 0);
  if ($('#files-foot')) {
    $('#files-foot').innerHTML = `<span>${items.length} of ${all.length} items · ${fmtSize(totalBytes) || '0 B'}</span><span>Playtime Studio</span>`;
  }
  list.innerHTML = '';
  if (!items.length) {
    list.innerHTML = `<p class="dlg-note">${all.length ? 'No matching assets in this folder.' : 'This folder is empty.'}</p>`;
    return;
  }
  for (const it of items) {
    const rel = (filesData.path ? filesData.path + '/' : '') + it.name;
    const app = it.dir ? null : forgeAppForFile(it.name);
    const reviewable = !it.dir && (IMG_EXT.test(it.name) || VID_EXT.test(it.name));
    const card = document.createElement('div');
    card.className = 'asset-card';

    const openItem = () => {
      if (it.dir) return loadFiles(rel);
      if (reviewable) return reviewOnStage(rel);
      if (OPEN_EXT.test(it.name)) return window.open(rawUrl(rel), '_blank', 'noopener');
      location.href = rawUrl(rel, true);
    };

    const thumb = document.createElement('button');
    thumb.type = 'button';
    thumb.className = 'asset-thumb' + (it.dir ? ' dir' : '');
    thumb.onclick = openItem;
    if (!it.dir && IMG_EXT.test(it.name)) {
      const img = document.createElement('img');
      img.loading = 'lazy'; img.alt = ''; img.src = rawUrl(rel);
      thumb.append(img);
    } else if (!it.dir && VID_EXT.test(it.name)) {
      // First frame as the thumbnail, with a play badge and the running time
      const v = document.createElement('video');
      v.muted = true; v.preload = 'metadata'; v.playsInline = true;
      v.src = rawUrl(rel) + '#t=0.5';
      const play = document.createElement('span');
      play.className = 'asset-play';
      const dur = document.createElement('span');
      dur.className = 'asset-dur hidden';
      v.addEventListener('loadedmetadata', () => {
        if (!Number.isFinite(v.duration)) return;
        const t = Math.round(v.duration);
        dur.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
        dur.classList.remove('hidden');
      });
      thumb.append(v, play, dur);
    } else {
      thumb.innerHTML = svg(it.dir ? 'folder' : 'file');
    }
    if (app) {
      const badge = document.createElement('span');
      badge.className = `asset-badge ${app.cls}`;
      badge.textContent = app.label;
      thumb.append(badge);
    }

    const body = document.createElement('div');
    body.className = 'asset-body';
    const title = document.createElement('button');
    title.type = 'button'; title.className = 'asset-title';
    title.textContent = it.name; title.title = it.name; title.onclick = openItem;
    const meta = document.createElement('div');
    meta.className = 'asset-meta';
    meta.textContent = it.dir ? `Folder · ${fmtDate(it.mtime)}` : `${fmtSize(it.size)} · ${fmtDate(it.mtime)}`;

    const actions = document.createElement('div');
    actions.className = 'asset-actions';
    if (reviewable) {
      const rev = document.createElement('button');
      rev.type = 'button'; rev.className = 'asset-btn primary'; rev.textContent = 'Review on Stage';
      rev.onclick = () => reviewOnStage(rel);
      actions.append(rev);
    } else if (!it.dir && app && window.forgeBridge?.openAsset) {
      const openF = document.createElement('button');
      openF.type = 'button'; openF.className = 'asset-btn primary'; openF.textContent = `Open in ${app.label}`;
      openF.onclick = () => window.forgeBridge.openAsset(rel, app.id);
      actions.append(openF);
    }
    if (!it.dir) {
      const share = document.createElement('button');
      share.type = 'button'; share.className = 'asset-btn'; share.textContent = 'Chat';
      share.title = 'Post a link in chat';
      share.onclick = () => {
        socket.emit('chat', { text: `📎 ${it.name}\n${location.origin}${rawUrl(rel)}` });
        toast(`Posted ${it.name} in chat`);
      };
      actions.append(share);
    }
    const wrap = document.createElement('div');
    wrap.className = 'menu-wrap';
    const more = document.createElement('button');
    more.type = 'button'; more.className = 'icon-btn'; more.title = 'More actions';
    more.innerHTML = svg('more');
    const pop = document.createElement('div');
    pop.className = 'pop-menu hidden';
    if (!it.dir) {
      const dl = document.createElement('a');
      dl.className = 'pop-item'; dl.style.display = 'block'; dl.style.textDecoration = 'none'; dl.style.color = 'inherit';
      dl.href = rawUrl(rel, true); dl.textContent = 'Download';
      pop.append(dl);
    }
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'pop-item danger-text';
    del.textContent = it.dir ? 'Delete folder…' : 'Delete…';
    del.onclick = () => { pop.classList.add('hidden'); deleteShared(rel, it.name, it.dir); };
    pop.append(del);
    more.onclick = e => {
      e.stopPropagation();
      document.querySelectorAll('.asset-card .pop-menu').forEach(m => { if (m !== pop) m.classList.add('hidden'); });
      pop.classList.toggle('hidden');
    };
    wrap.append(more, pop);
    actions.append(wrap);
    body.append(title, meta, actions);
    card.append(thumb, body);
    list.append(card);
  }
}

async function filesPost(url, body) {
  const r = await fetch(url, {
    method: 'POST', body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', 'x-access-code': S.code },
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `Error ${r.status}`);
  return data;
}

async function deleteShared(rel, name, isDir) {
  if (!confirm(`Delete "${name}"${isDir ? ' and everything inside it' : ''}?\n\nThis removes it from the server for everyone and can't be undone.`)) return;
  try { await filesPost('/api/files/delete', { path: rel }); toast(`Deleted ${name}`); }
  catch (e) { toast(e.message); }
  loadFiles(filesPath);
}

async function newSharedFolder() {
  const name = prompt('New folder name:');
  if (!name || !name.trim()) return;
  try { await filesPost('/api/files/mkdir', { path: filesPath, name: name.trim() }); }
  catch (e) { return toast(e.message); }
  loadFiles(filesPath);
}

// Upload into the folder currently open in the Files panel
async function uploadShared(files) {
  const dir = filesPath;
  const box = $('#files-progress');
  const limit = (S.config.filesMaxMb || 4096) * 1048576;
  for (const file of files) {
    const item = document.createElement('div');
    item.className = 'up-item';
    item.innerHTML = '<span></span><span class="pct">0%</span><div class="up-bar"><i></i></div>';
    item.firstChild.textContent = file.name;
    box.append(item);
    const pct = item.querySelector('.pct'), bar = item.querySelector('i');
    if (file.size > limit) {
      item.classList.add('err');
      pct.textContent = `over the ${S.config.filesMaxMb} MB limit`;
      continue;
    }
    try {
      const r = await uploadInChunks(`/api/files/upload?path=${encodeURIComponent(dir)}&name=${encodeURIComponent(file.name)}`, file, p => {
        pct.textContent = `${Math.round(p * 100)}%`;
        bar.style.width = `${p * 100}%`;
      });
      pct.textContent = r.name !== file.name ? `done (saved as ${r.name})` : 'done';
      bar.style.width = '100%';
      if (filesPath === dir && $('#files-dlg').open) loadFiles(dir);
      setTimeout(() => item.remove(), 4000);
    } catch (e) {
      item.classList.add('err');
      pct.textContent = e.message;
    }
  }
}

// ---------- Drawing on screen shares ----------
// Points are stored as 0..1 fractions of the shared image, so marks line up for everyone
// regardless of window size. A "board" is the id of the person whose screen is shown.
const DRAW_COLORS = ['#ff5c5c', '#ffd23f', '#3ddc84', '#4fc3ff', '#b388ff', '#ffffff'];
const LASER_HOLD = 900, LASER_FADE = 700;   // ms a laser stroke stays, then fades
const boards = new Map();                   // boardId -> Map(strokeId -> stroke)
const draw = {
  on: false, mode: 'pen', size: 4, board: null, current: null, outbox: [], lastFlush: 0, raf: 0,
  color: lsGet('huddle.drawColor') || null,
};

const boardFor = key => (key === 'asset:review' ? 'asset' : key === 'me:screen' ? S.me : key.split(':')[0]);
const getBoard = id => { if (!boards.has(id)) boards.set(id, new Map()); return boards.get(id); };

// Where the shared image actually sits inside the stage (letterboxed with object-fit: contain)
function contentRect() {
  const m = $('#stage .tile video, #stage .tile img');
  const W = $('#annot').clientWidth, H = $('#annot').clientHeight;
  const mw = m ? (m.videoWidth || m.naturalWidth || 0) : 0;
  const mh = m ? (m.videoHeight || m.naturalHeight || 0) : 0;
  if (!m || !mw || !mh) return { x: 0, y: 0, w: W, h: H };
  const s = Math.min(W / mw, H / mh);
  const w = mw * s, h = mh * s;
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

function strokePath(ctx, s, rect) {
  const p = s.pts.map(([x, y]) => [rect.x + x * rect.w, rect.y + y * rect.h]);
  ctx.beginPath();
  ctx.moveTo(p[0][0], p[0][1]);
  if (p.length === 1) ctx.lineTo(p[0][0] + 0.1, p[0][1]);
  for (let i = 1; i < p.length - 1; i++) {
    ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
  }
  if (p.length > 1) ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
}

// Draws a board onto any canvas context (the live overlay, or a snapshot)
function paintBoard(ctx, board, rect, now = performance.now()) {
  let animating = false;
  const unit = rect.w / 1000;   // stroke widths scale with the shared image
  for (const s of board.values()) {
    let alpha = 1;
    if (s.mode === 'laser') {
      const age = now - (s.done || now);
      if (s.done && age > LASER_HOLD + LASER_FADE) { board.delete(s.id); continue; }
      if (s.done && age > LASER_HOLD) alpha = 1 - (age - LASER_HOLD) / LASER_FADE;
      animating = true;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = s.color;
    ctx.lineWidth = Math.max(1.5, s.size * unit * 1.6);
    if (s.mode === 'laser') { ctx.shadowColor = s.color; ctx.shadowBlur = 14 * Math.max(unit, 0.6); }
    else { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 3; }
    strokePath(ctx, s, rect);
    ctx.stroke();
    ctx.restore();
    // Name tag next to someone else's mark while they're drawing it
    if (!s.done && s.by !== S.me && s.name) {
      const [x, y] = s.pts[s.pts.length - 1];
      const px = rect.x + x * rect.w + 10, py = rect.y + y * rect.h - 10;
      ctx.font = '600 12px system-ui, sans-serif';
      const w = ctx.measureText(s.name).width + 14;
      ctx.fillStyle = s.color; ctx.globalAlpha = 0.95;
      ctx.beginPath(); ctx.roundRect(px, py - 16, w, 20, 10); ctx.fill();
      ctx.fillStyle = s.color === '#ffffff' || s.color === '#ffd23f' ? '#111' : '#fff';
      ctx.fillText(s.name, px + 7, py - 2);
      ctx.globalAlpha = 1;
      animating = true;
    }
  }
  return animating;
}

function redrawAnnot() {
  draw.pending = false;
  clearTimeout(draw.laserTimer);
  const c = $('#annot');
  const dpr = window.devicePixelRatio || 1;
  const W = c.clientWidth, H = c.clientHeight;
  if (!W || !H) return;
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const board = draw.board && boards.get(draw.board);
  if (!board || !board.size) return;
  // Keep fading lasers / name tags moving
  if (paintBoard(ctx, board, contentRect())) draw.laserTimer = setTimeout(scheduleRedraw, 33);
}
// Repaint soon. requestAnimationFrame is smoothest, but browsers pause it when the window
// isn't in front (e.g. the presenter is working in Forge3D), so a timer backs it up.
function scheduleRedraw() {
  if (draw.pending) return;
  draw.pending = true;
  const run = () => { if (draw.pending) redrawAnnot(); };
  requestAnimationFrame(run);
  setTimeout(run, 50);
}

function sendAnnot(msg) { socket.emit('annot', { board: draw.board, ...msg }); }

function flushPoints(force) {
  const s = draw.current;
  if (!s || !draw.outbox.length) return;
  if (!force && performance.now() - draw.lastFlush < 40) return;   // ~25 updates/second
  sendAnnot({ op: 'pts', id: s.id, pts: draw.outbox.splice(0) });
  draw.lastFlush = performance.now();
}

function toPoint(e) {
  const c = $('#annot').getBoundingClientRect(), r = contentRect();
  const x = (e.clientX - c.left - r.x) / r.w, y = (e.clientY - c.top - r.y) / r.h;
  return [Math.min(Math.max(x, 0), 1), Math.min(Math.max(y, 0), 1)].map(n => Math.round(n * 10000) / 10000);
}

function setDrawing(on) {
  draw.on = on && !!draw.board;
  $('#call').classList.toggle('drawing', draw.on);
  $('#call').classList.toggle('laser', draw.on && draw.mode === 'laser');
  $('#draw-bar').classList.toggle('hidden', !draw.on);
  $('#btn-draw').classList.toggle('active', draw.on);
  $('#compact-draw')?.classList.toggle('active', draw.on);
  if (draw.on) $('#call').classList.remove('idle');
}

function setupDrawing() {
  // Each person starts with a different colour (based on their name) unless they picked one
  if (!draw.color) {
    let h = 0;
    for (const ch of S.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    draw.color = DRAW_COLORS[h % 5];
  }
  const colors = $('#draw-colors');
  for (const col of DRAW_COLORS) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'swatch' + (col === draw.color ? ' active' : '');
    b.style.background = col; b.title = 'Colour';
    b.onclick = () => {
      draw.color = col; lsSet('huddle.drawColor', col);
      colors.querySelectorAll('.swatch').forEach(x => x.classList.toggle('active', x === b));
    };
    colors.append(b);
  }
  document.querySelectorAll('.dt[data-mode]').forEach(b => {
    b.onclick = () => {
      draw.mode = b.dataset.mode;
      document.querySelectorAll('.dt[data-mode]').forEach(x => x.classList.toggle('active', x === b));
      $('#call').classList.toggle('laser', draw.mode === 'laser');
    };
  });
  $('#btn-draw').onclick = () => setDrawing(!draw.on);
  $('#draw-done').onclick = () => setDrawing(false);
  $('#draw-undo').onclick = undoMine;
  $('#draw-clear').onclick = () => {
    if (!draw.board || !confirm('Clear all drawings on this screen for everyone?')) return;
    boards.delete(draw.board);
    sendAnnot({ op: 'clear' });
    redrawAnnot();
  };

  const c = $('#annot');
  c.addEventListener('pointerdown', e => {
    if (!draw.on || e.button !== 0) return;
    e.preventDefault();
    c.setPointerCapture(e.pointerId);
    const s = {
      id: crypto.randomUUID().slice(0, 12), by: S.me, name: S.name,
      color: draw.color, size: draw.size, mode: draw.mode, pts: [toPoint(e)],
    };
    draw.current = s;
    getBoard(draw.board).set(s.id, s);
    sendAnnot({ op: 'start', id: s.id, color: s.color, size: s.size, mode: s.mode, pt: s.pts[0] });
    scheduleRedraw();
  });
  c.addEventListener('pointermove', e => {
    const s = draw.current;
    if (!s) return;
    const coalesced = e.getCoalescedEvents?.();
    const events = coalesced && coalesced.length ? coalesced : [e];   // some browsers return none
    for (const ev of events) {
      const p = toPoint(ev), last = s.pts[s.pts.length - 1];
      if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 0.0015) continue;   // skip tiny moves
      s.pts.push(p); draw.outbox.push(p);
    }
    flushPoints();
    scheduleRedraw();
  });
  const end = () => {
    const s = draw.current;
    if (!s) return;
    flushPoints(true);
    s.done = performance.now();
    sendAnnot({ op: 'end', id: s.id });
    draw.current = null;
    scheduleRedraw();
  };
  c.addEventListener('pointerup', end);
  c.addEventListener('pointercancel', end);
  window.addEventListener('resize', scheduleRedraw);
  // Repaint whenever the drawing area changes size or the window comes back into view
  new ResizeObserver(scheduleRedraw).observe(c);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) redrawAnnot(); });
  window.addEventListener('focus', () => redrawAnnot());
  // Shared-image size known only once the video loads; repaint then too
  $('#stage').addEventListener('loadedmetadata', scheduleRedraw, true);
  $('#stage').addEventListener('resize', scheduleRedraw, true);
}

function undoMine() {
  const board = draw.board && boards.get(draw.board);
  if (!board) return;
  const mine = [...board.values()].filter(s => s.by === S.me && s.mode === 'pen').pop();
  if (!mine) return;
  board.delete(mine.id);
  sendAnnot({ op: 'undo' });
  redrawAnnot();
}

socket.on('annot', m => {
  if (m.op === 'clear') { boards.delete(m.board); if (m.board === draw.board) redrawAnnot(); return; }
  const board = getBoard(m.board);
  if (m.op === 'start') board.set(m.id, { id: m.id, by: m.from, name: m.name, color: m.color, size: m.size, mode: m.mode, pts: [m.pt] });
  else if (m.op === 'pts') board.get(m.id)?.pts.push(...m.pts);
  else if (m.op === 'end') { const s = board.get(m.id); if (s) s.done = performance.now(); }
  else if (m.op === 'undo') board.delete(m.id);
  if (m.board === draw.board) scheduleRedraw();
});

// ---------- Invites ----------
const inviteLink = () => `${location.origin}/r/${encodeURIComponent(S.room)}`;

async function copyInvite() {
  const link = inviteLink();
  try { await navigator.clipboard.writeText(link); toast('Invite link copied. Paste it to whoever you want to join'); }
  catch {
    const input = $('#invite-link');
    if (!$('#invite-dlg').open) $('#invite-dlg').showModal();
    input.focus(); input.select();
  }
}

function sendPresence() {
  if (!socket.connected) return;
  const name = ($('#name')?.value || S.name || '').trim();
  if (!name && !S.config.authEnabled) return;
  socket.emit('presence-hello', {
    name,
    status: S.joined ? 'in_call' : (document.hidden ? 'away' : 'online'),
    app: window.forgeBridge?.app || null,
  });
}

function applyStudioState(state) {
  if (!state || typeof state !== 'object') return;
  S.studio = {
    rooms: Array.isArray(state.rooms) ? state.rooms : [],
    roster: Array.isArray(state.roster) ? state.roster : [],
  };
  renderActiveRooms();
  if ($('#invite-dlg')?.open) renderInviteRoster();
}

function renderActiveRooms() {
  const box = $('#active-rooms'), countEl = $('#active-rooms-count');
  if (!box || !countEl) return;
  const rooms = S.studio.rooms;
  countEl.textContent = `${rooms.length} live`;
  box.innerHTML = '';
  if (!rooms.length) {
    box.innerHTML = '<p class="rooms-empty">No active rooms right now — start one above.</p>';
    return;
  }
  for (const r of rooms) {
    const row = document.createElement('div');
    row.className = 'active-room-row';
    const meta = document.createElement('div');
    meta.className = 'active-room-meta';
    const title = document.createElement('div');
    title.className = 'active-room-name';
    title.textContent = `#${r.room}`;
    const sub = document.createElement('div');
    sub.className = 'active-room-sub';
    const names = (r.members || []).slice(0, 3).join(', ');
    sub.textContent = r.count ? `${r.count} in call${names ? ' · ' + names : ''}${r.count > 3 ? '…' : ''}` : 'Forge session';
    for (const app of (r.apps || [])) {
      const pill = document.createElement('span');
      pill.className = 'room-app-pill'; pill.textContent = app;
      sub.append(pill);
    }
    meta.append(title, sub);
    const faces = document.createElement('div');
    faces.className = 'room-faces';
    for (const n of (r.members || []).slice(0, 4)) {
      const f = document.createElement('span');
      f.className = 'room-face'; f.textContent = initials(n); f.title = n;
      faces.append(f);
    }
    if (r.count > 4) {
      const more = document.createElement('span');
      more.className = 'room-face more'; more.textContent = `+${r.count - 4}`;
      faces.append(more);
    }
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'primary small'; btn.textContent = 'Join';
    btn.onclick = () => { $('#room').value = r.room; join(); };
    row.append(meta, faces, btn);
    box.append(row);
  }
}

function renderInviteRoster() {
  const list = $('#invite-roster'), countEl = $('#invite-roster-count');
  if (!list || !countEl) return;
  const q = ($('#invite-search')?.value || '').trim().toLowerCase();
  const others = S.studio.roster.filter(u => u.userId !== S.myUserId && u.userId !== socket.id);
  const filtered = q ? others.filter(u => u.name.toLowerCase().includes(q) || (u.app || '').toLowerCase().includes(q)) : others;
  countEl.textContent = `(${others.length})`;
  list.innerHTML = '';
  if (!filtered.length) {
    list.innerHTML = `<p class="rooms-empty">${others.length ? 'No matching teammates.' : 'No other teammates online right now.'}</p>`;
    return;
  }
  for (const u of filtered) {
    const row = document.createElement('div');
    row.className = 'roster-row';
    const inThisRoom = u.status === 'in_call' && u.room === S.room;
    const subParts = [];
    if (u.status === 'away') subParts.push('Away');
    else if (u.status === 'in_call') subParts.push(inThisRoom ? 'In this call' : `In #${u.room}`);
    else subParts.push('Online');
    if (u.app) subParts.push(`Active in ${u.app}`);
    row.innerHTML = '<div class="roster-avatar-wrap"><div class="person-avatar"></div><span class="roster-dot"></span></div>' +
      '<div class="roster-info"><div class="roster-name"></div><div class="roster-sub"></div></div>';
    row.querySelector('.person-avatar').textContent = initials(u.name);
    row.querySelector('.roster-dot').classList.add(u.status || 'online');
    row.querySelector('.roster-name').textContent = u.name;
    row.querySelector('.roster-sub').textContent = subParts.join(' · ');
    if (inThisRoom) {
      const badge = document.createElement('span');
      badge.className = 'roster-badge'; badge.textContent = 'In call';
      row.append(badge);
    } else {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = u.status === 'away' ? 'ghost small' : 'primary small';
      btn.textContent = S.ringing.has(u.userId) ? 'Ringing…' : (u.status === 'away' ? 'Send Ping' : 'Ring');
      btn.disabled = S.ringing.has(u.userId);
      btn.onclick = () => ringTeammate(u, btn);
      row.append(btn);
    }
    list.append(row);
  }
}

function ringTeammate(u, btn) {
  S.ringing.add(u.userId);
  btn.disabled = true; btn.textContent = 'Ringing…';
  socket.emit('ring-user', { targetUserId: u.userId, room: S.room }, res => {
    if (!res?.ok) {
      S.ringing.delete(u.userId);
      toast(res?.error || `Couldn't ring ${u.name}`);
      renderInviteRoster();
      return;
    }
    toast(`Ringing ${u.name}…`);
    setTimeout(() => { S.ringing.delete(u.userId); if ($('#invite-dlg')?.open) renderInviteRoster(); }, 10000);
  });
}

let ringTimer = null, pendingRingRoom = '';
function playRingChime() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.36);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.38);
  } catch { /* autoplay blocked */ }
}

function showIncomingRing({ from, room }) {
  if (!room || (S.joined && S.room === room)) return;
  pendingRingRoom = room;
  window.forgeBridge?.showIncomingRing?.(from, room);
  const b = $('#ring-banner');
  if (!b) return;
  $('#ring-from').textContent = `${from || 'Teammate'} is ringing you`;
  $('#ring-room-text').textContent = `Invite to #${room}`;
  b.classList.remove('hidden');
  playRingChime();
  clearTimeout(ringTimer);
  ringTimer = setTimeout(() => b.classList.add('hidden'), 25000);
}

function openInvite() {
  $('#invite-link').value = inviteLink();
  $('#invite-room').textContent = `#${S.room}`;
  $('#invite-note').textContent = S.config.authEnabled
    ? 'Playtime Studio internal room'
    : S.config.accessCodeRequired
      ? 'Teammates will also need the room access code.'
      : 'Internal studio room link.';
  if ($('#invite-search')) $('#invite-search').value = '';
  renderInviteRoster();
  $('#invite-share').classList.toggle('hidden', !navigator.share);
  $('#invite-dlg').showModal();
}

async function shareInvite() {
  try { await navigator.share({ title: `Join ${S.room} on Huddle`, text: `Join me in Huddle (${S.room})`, url: inviteLink() }); }
  catch { /* cancelled */ }
}

// Paste images anywhere in the call (main window or pop-out) to share them in chat
function onCallPaste(e) {
  if (!S.joined) return;
  if ($('#files-dlg').open) return;   // the Files panel handles its own uploads
  const files = [...(e.clipboardData?.files || [])];
  if (!files.length) return;
  e.preventDefault();
  if (!S.chatOpen) toggleChat(true);
  files.forEach(uploadChatFile);
}

// ---------- Pop-out windows ----------
// Moves the chat or the main view into its own window you can put anywhere on screen.
// Chrome / Edge use an always-on-top Document Picture-in-Picture window; other browsers
// get a normal pop-up. The elements move as they are, so everything keeps working live.
const POP_SIZE = { chat: { width: 400, height: 640 }, main: { width: 960, height: 560 } };

async function openPopout(kind) {
  if (pop.kind === kind) { pop.win?.focus(); return; }
  closePopout();
  const el = kind === 'chat' ? $('#chat') : $('#main');
  if (!el) return;
  let win = null;
  try {
    if (window.documentPictureInPicture?.requestWindow) win = await documentPictureInPicture.requestWindow(POP_SIZE[kind]);
  } catch (e) { console.warn('Picture-in-Picture window refused, using a pop-up', e); }
  if (!win) {
    const { width, height } = POP_SIZE[kind];
    win = window.open('', 'huddle-popout', `popup,width=${width},height=${height}`);
  }
  if (!win) return toast('Your browser blocked the pop-out window');

  const d = win.document;
  d.head.innerHTML = '<meta charset="utf-8">';
  d.title = kind === 'chat' ? `Chat · #${S.room}` : `#${S.room} · Huddle`;
  const css = d.createElement('link');
  css.rel = 'stylesheet'; css.href = new URL('/style.css', location.href).href;
  d.head.append(css);
  d.documentElement.className = document.documentElement.className;
  Object.assign(d.documentElement.dataset, document.documentElement.dataset);
  d.body.innerHTML = '';
  d.body.className = `${document.body.className} huddle-popout popout-${kind}`.trim();

  Object.assign(pop, { win, kind, el, home: el.parentNode, next: el.nextSibling });
  S.popout = kind;
  if (kind === 'chat') { S.chatOpen = false; $('#call').classList.remove('chat-open'); }
  d.body.append(el);

  // Things the main window listens for, forwarded from the pop-out
  d.addEventListener('paste', onCallPaste);
  d.addEventListener('click', e => {
    if (!e.target.closest('.menu-wrap')) d.querySelectorAll('.pop-menu').forEach(m => m.classList.add('hidden'));
  });
  d.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
  d.addEventListener('drop', e => {
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    [...e.dataTransfer.files].forEach(uploadChatFile);
  });
  win.addEventListener('resize', () => { render(); scheduleRedraw(); });
  win.addEventListener('pagehide', () => closePopout(true));
  pop.timer = setInterval(() => { if (pop.win?.closed) closePopout(true); }, 1000);

  afterPopMove(el);
  if (kind === 'chat') {
    S.unread = 0; updateUnread();
    const box = $('#messages'); if (box) box.scrollTop = box.scrollHeight;
  }
}

function closePopout(fromWindow = false) {
  if (!pop.el) return;
  const { el, home, next, win, kind } = pop;
  clearInterval(pop.timer);
  Object.assign(pop, { win: null, kind: null, el: null, home: null, next: null, timer: null });
  S.popout = null;
  home.insertBefore(el, next && next.parentNode === home ? next : null);
  if (!fromWindow && win && !win.closed) win.close();
  afterPopMove(el);
  if (kind === 'chat' && S.joined) toggleChat(true);
}

// Moving a <video> to another document pauses it, and sizes change: catch everything up
function afterPopMove(el) {
  el.querySelectorAll('video').forEach(v => v.play().catch(() => {}));
  updatePopoutUI();
  if (S.joined) render();
  scheduleRedraw();
}

function updatePopoutUI() {
  const kind = S.popout;
  const note = $('#popout-note');
  if (note) {
    note.classList.toggle('hidden', !kind);
    note.classList.toggle('corner', kind === 'chat');
    $('#popout-note-text').textContent = kind === 'chat' ? 'Chat is in its own window' : kind === 'main' ? 'The main view is in its own window' : '';
  }
  $('#call').classList.toggle('popped-main', kind === 'main');
  $('#call').classList.toggle('popped-chat', kind === 'chat');
  const cb = $('#chat-popout');
  if (cb) cb.title = kind === 'chat' ? 'Put chat back in the call window' : 'Pop out chat into its own window';
  const mb = $('#btn-popout');
  if (mb) {
    mb.classList.toggle('active', kind === 'main');
    mb.title = kind === 'main' ? 'Bring the main view back' : 'Pop out the main view into its own window';
  }
  $('#btn-chat')?.classList.toggle('active', S.chatOpen || kind === 'chat');
}

function leave() {
  closePopout();
  S.wantJoin = false;
  for (const id of [...S.peers.keys()]) removePeer(id);
  S.local.getTracks().forEach(t => t.stop());
  if (S.screen) S.screen.getTracks().forEach(t => t.stop());
  socket.disconnect();
  location.reload();
}

// ---------- Movable windows ----------
// Smoothly animate an element from where it was to where it is now (after a layout change)
function flip(el, before) {
  const after = el.getBoundingClientRect();
  const dx = before.left - after.left, dy = before.top - after.top;
  if (!dx && !dy) return;
  el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
    { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

// Drag a floating element; when released it snaps to the nearest corner
function makeSnappable(el, attr, enabled = () => true) {
  const call = $('#call');
  const saved = lsGet(`huddle.${attr}`);
  if (saved) call.dataset[attr] = saved;
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !enabled() || e.target.closest('button')) return;
    const start = el.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY;
    let moved = false;
    const move = ev => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      if (!moved) { moved = true; el.classList.add('dragging'); }
      Object.assign(el.style, {
        left: `${start.left + dx}px`, top: `${start.top + dy}px`, right: 'auto', bottom: 'auto',
      });
    };
    const up = ev => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (!moved) return;
      // A drag shouldn't also count as a click (which would pin the tile)
      el.addEventListener('click', c => { c.stopPropagation(); c.preventDefault(); }, { capture: true, once: true });
      const before = el.getBoundingClientRect();
      const corner = (ev.clientY < innerHeight / 2 ? 't' : 'b') + (ev.clientX < innerWidth / 2 ? 'l' : 'r');
      el.style.left = el.style.top = el.style.right = el.style.bottom = '';
      el.classList.remove('dragging');
      call.dataset[attr] = corner;
      lsSet(`huddle.${attr}`, corner);
      const pipBefore = $('#self-pip').getBoundingClientRect();
      stackPip();
      flip(el, before);
      if (el.id !== 'self-pip') flip($('#self-pip'), pipBefore);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
}

// Chat card: drag by its header anywhere, resize from its corner
const chatGeom = { get: () => { try { return JSON.parse(lsGet('huddle.chatGeom') || 'null'); } catch { return null; } } };
function applyChatGeom() {
  const chat = $('#chat');
  const g = chatGeom.get();
  if (!g || innerWidth <= 760) {
    chat.style.left = chat.style.top = chat.style.width = chat.style.height = '';
    chat.style.right = chat.style.bottom = '';
    return;
  }
  const w = Math.min(Math.max(g.w, 280), innerWidth - 32);
  const h = Math.min(Math.max(g.h, 260), innerHeight - 32);
  Object.assign(chat.style, {
    width: `${w}px`, height: `${h}px`, right: 'auto', bottom: 'auto',
    left: `${Math.min(Math.max(g.x, 16), innerWidth - w - 16)}px`,
    top: `${Math.min(Math.max(g.y, 16), innerHeight - h - 16)}px`,
  });
}
function saveChatGeom() {
  const r = $('#chat').getBoundingClientRect();
  if (!r.width || innerWidth <= 760) return;
  lsSet('huddle.chatGeom', JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }));
}
function setupChatMove() {
  const chat = $('#chat'), head = chat.querySelector('.chat-head');
  head.addEventListener('pointerdown', e => {
    if (e.button !== 0 || innerWidth <= 760 || S.popout === 'chat' || e.target.closest('button')) return;
    e.preventDefault();
    const r = chat.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY;
    chat.classList.add('dragging');
    Object.assign(chat.style, { width: `${r.width}px`, height: `${r.height}px`, right: 'auto', bottom: 'auto' });
    const move = ev => {
      chat.style.left = `${Math.min(Math.max(r.left + ev.clientX - sx, 8), innerWidth - r.width - 8)}px`;
      chat.style.top = `${Math.min(Math.max(r.top + ev.clientY - sy, 8), innerHeight - r.height - 8)}px`;
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      chat.classList.remove('dragging');
      saveChatGeom();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
  // Resizing from the bottom-right corner: pin the top-left first so the card grows naturally,
  // then remember the new size when the mouse is released
  chat.addEventListener('pointerdown', e => {
    if (e.button !== 0 || innerWidth <= 760) return;
    const r = chat.getBoundingClientRect();
    if (e.clientX < r.right - 22 || e.clientY < r.bottom - 22) return;   // not the resize corner
    Object.assign(chat.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, right: 'auto', bottom: 'auto' });
    window.addEventListener('pointerup', () => setTimeout(saveChatGeom, 50), { once: true });
  });
  window.addEventListener('resize', applyChatGeom);
  applyChatGeom();
}

// If your preview and the floating cameras share a corner, stack the preview just past the cameras
function stackPip() {
  const call = $('#call'), pip = $('#self-pip');
  pip.style.top = pip.style.bottom = '';
  const sharing = $('#main').classList.contains('has-stage');
  const pipCorner = call.dataset.pip || 'bl', camCorner = call.dataset.cams || 'tr';
  if (!sharing || pipCorner !== camCorner || !$('#tiles').children.length) return;
  const cams = $('#tiles').getBoundingClientRect();
  if (pipCorner[0] === 't') pip.style.top = `${Math.round(cams.bottom + 12)}px`;
  else pip.style.bottom = `${Math.round(innerHeight - cams.top + 12)}px`;
}

function resetLayout() {
  for (const k of ['huddle.pip', 'huddle.cams', 'huddle.chatGeom']) { try { localStorage.removeItem(k); } catch { /* ignore */ } }
  delete $('#call').dataset.pip;
  delete $('#call').dataset.cams;
  applyChatGeom();
  stackPip();
  toast('Window positions reset');
}

function setupMovable() {
  makeSnappable($('#self-pip'), 'pip');
  makeSnappable($('#tiles'), 'cams', () => $('#main').classList.contains('has-stage'));
  setupChatMove();
}

// While watching a share, fade the pills and dock after a few still seconds; any movement brings them back
function setupIdleFade() {
  const call = $('#call');
  let timer;
  const wake = () => {
    call.classList.remove('idle');
    clearTimeout(timer);
    timer = setTimeout(() => {
      const watching = $('#main').classList.contains('has-stage');
      const busy = S.chatOpen || draw.on || document.querySelector('dialog[open]') || $('#dock').matches(':hover');
      if (watching && !busy) call.classList.add('idle');
    }, 3500);
  };
  for (const ev of ['mousemove', 'keydown', 'wheel']) {
    document.addEventListener(ev, wake, { passive: true });
  }
  // A tap/click while the controls are hidden only brings them back; it doesn't also
  // press whatever is underneath (e.g. pin/unpin the shared screen)
  document.addEventListener('pointerdown', e => {
    if (call.classList.contains('idle') && !e.target.closest('#annot, #chat, dialog')) {
      document.addEventListener('click', c => { c.stopPropagation(); c.preventDefault(); }, { capture: true, once: true });
    }
    wake();
  }, true);
  wake();
}

function toggleChat(open = !S.chatOpen) {
  if (S.popout === 'chat') { if (open) pop.win?.focus(); return; }
  S.chatOpen = open;
  $('#btn-chat').classList.toggle('active', open);
  $('#call').classList.remove('idle');
  $('#call').classList.toggle('chat-open', open);
  if (open) {
    S.unread = 0; updateUnread();
    const box = $('#messages'); box.scrollTop = box.scrollHeight;
    if (window.innerWidth > 760) $('#chat-input').focus();
  }
}

function updateMediaButtons() {
  const hasA = S.local.getAudioTracks().length > 0;
  const hasV = S.local.getVideoTracks().length > 0;
  // With no camera/mic running the buttons stay clickable: clicking tries to start it again
  for (const b of [$('#lobby-mic'), $('#btn-mic'), $('#compact-mic')].filter(Boolean)) {
    b.innerHTML = svg(S.mic && hasA ? 'mic' : 'micOff');
    b.classList.toggle('off', !S.mic || !hasA);
    b.title = hasA ? 'Microphone (Ctrl+D)' : 'Microphone not working. Click to retry';
  }
  for (const b of [$('#lobby-cam'), $('#btn-cam')]) {
    b.innerHTML = svg(S.cam && hasV ? 'cam' : 'camOff');
    b.classList.toggle('off', !S.cam || !hasV);
    b.title = hasV ? 'Camera (Ctrl+E)' : isCamNotFound() ? 'No camera detected. Click to retry' : 'Camera not working. Click to retry';
  }
  $('#btn-settings').classList.toggle('warn', !!((S.mediaErr.video && !isCamNotFound()) || S.mediaErr.audio));
  $('.preview').classList.toggle('off', !S.cam || !hasV);
  $('#btn-screen').classList.toggle('active', !!S.screen);
  $('#btn-screen').title = S.screen ? 'Stop sharing' : 'Share your screen';
}

// ---------- Rendering tiles ----------
const tileEls = new Map();
const initials = name => name.replace(/\(.*?\)/g, '').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';

function connStatus(p) {
  switch (p.conn) {
    case 'connected': return '';
    case 'failed': return "Can't connect (a TURN server may be needed)";
    case 'disconnected': return 'Reconnecting…';
    default: return p.streams.size ? '' : 'Connecting…';
  }
}

function buildTiles() {
  const live = s => !!s && s.getVideoTracks().some(t => t.readyState === 'live');
  const tiles = [{
    key: 'me:cam', stream: S.local, name: `${S.name} (you)`, self: true,
    video: S.cam && live(S.local), mic: S.mic, audio: S.local,
    status: S.mediaErr.video && !isCamNotFound() ? `Camera ${mediaErrorShort(S.mediaErr.video)}. Click ⚙ for help` : '',
  }];
  if (S.screen) tiles.push({ key: 'me:screen', stream: S.screen, name: 'Your screen', self: true, screen: true, video: true, since: S.screenSince });
  if (S.stageAsset) tiles.push({ key: 'asset:review', asset: S.stageAsset, name: S.stageAsset.name, screen: true, video: true, since: S.stageAsset.ts || 0 });
  for (const p of S.peers.values()) {
    const cam = [...p.streams.values()].find(s => !p.screenIds.has(s.id)) || null;
    tiles.push({
      key: `${p.id}:cam`, stream: cam, name: p.name, video: p.media.cam !== false && live(cam),
      mic: p.media.mic !== false, audio: cam,
      status: connStatus(p) || [
        p.media.camError && `Their camera: ${p.media.camError}`,
        p.media.micError && `Their mic: ${p.media.micError}`,
      ].filter(Boolean).join(' · '),
    });
    const scr = p.media.screenStreamId ? p.streams.get(p.media.screenStreamId) : null;
    if (scr) tiles.push({ key: `${p.id}:screen`, stream: scr, name: `${p.name}'s screen`, screen: true, video: true, since: p.screenSince });
  }
  return tiles;
}

function tileEl(t) {
  if (t.asset) {
    let el = tileEls.get(t.key);
    if (!el || el._url !== t.asset.url) {
      el?.remove();
      el = document.createElement('div');
      el.className = 'tile screen asset-review';
      el.dataset.key = t.key;
      el._url = t.asset.url;
      if (t.asset.kind === 'video') {
        const v = document.createElement('video');
        v.src = t.asset.url; v.controls = true; v.playsInline = true;
        v.addEventListener('loadedmetadata', () => {
          if (t.asset.time) v.currentTime = t.asset.time;
          if (!t.asset.paused) v.play().catch(() => {});
          scheduleRedraw();
        });
        const emitSync = () => { if (!v._syncing) socket.emit('stage-asset', { action: 'sync', paused: v.paused, time: v.currentTime }); };
        v.addEventListener('play', emitSync);
        v.addEventListener('pause', emitSync);
        v.addEventListener('seeked', emitSync);
        el.append(v);
      } else {
        const img = document.createElement('img');
        img.src = t.asset.url; img.alt = t.asset.name; img.draggable = false;
        img.onload = scheduleRedraw;
        el.append(img);
      }
      tileEls.set(t.key, el);
    }
    return el;
  }
  let el = tileEls.get(t.key);
  if (!el) {
    el = document.createElement('div');
    el.className = 'tile';
    el.innerHTML = `<video autoplay playsinline></video><div class="avatar"></div>
      <div class="badge"><span class="mic-off">${svg('micOff')}</span><span class="label"></span></div>
      <div class="status"></div>
      <button type="button" class="tile-btn" title="Full screen">${svg('fullscreen')}</button>`;
    el.querySelector('.tile-btn').onclick = e => { e.stopPropagation(); el.requestFullscreen?.(); };
    el.onclick = () => {
      // Click a small tile to pin it to the main view; click the main view to unpin
      S.pinned = el.parentNode === $('#stage') ? null : el.dataset.key;
      render();
    };
    el.dataset.key = t.key;
    tileEls.set(t.key, el);
  }
  const v = el.querySelector('video');
  v.muted = !!t.self;
  // Re-attach when the stream's tracks change (e.g. video arrives after audio);
  // some browsers don't start showing a track added to a stream that's already playing
  const sig = t.stream ? t.stream.getTracks().map(x => x.id).join(',') : '';
  if (v.srcObject !== t.stream || el._sig !== sig) {
    v.srcObject = null;
    v.srcObject = t.stream;
    el._sig = sig;
    if (!v.muted && S.outputDevice && v.setSinkId) v.setSinkId(S.outputDevice).catch(() => {});
    v.play().catch(() => {});
  }
  el.classList.toggle('mirror', t.key === 'me:cam');
  el.classList.toggle('no-video', !t.video);
  el.classList.toggle('screen', !!t.screen);
  el.querySelector('.label').textContent = t.name;
  el.querySelector('.avatar').textContent = initials(t.name);
  el.querySelector('.mic-off').hidden = !!t.screen || t.mic !== false;
  el.querySelector('.status').textContent = t.status || '';
  el.title = 'Click to pin to the main view';
  el._audio = t.audio || null;
  return el;
}

function renderForge() {
  const pill = $('#forge-pill');
  if (!pill) return;
  pill.classList.toggle('hidden', !S.forge.length);
  if (S.forge.length) {
    pill.textContent = S.forge.map(p => {
      const app = p.app || 'Forge3D';
      const parts = [`${app}: ${p.name}${p.host ? ' (host)' : ''}`];
      if (p.activeFile) parts.push(p.activeFile);
      if (p.frame != null) parts.push(`Fr ${p.frame}`);
      return parts.join(' · ');
    }).join('  |  ');
  } else {
    pill.textContent = '';
  }
  renderPeople();
}

function setRailTab(tab) {
  S.railTab = tab === 'people' ? 'people' : 'chat';
  $('#chat').querySelectorAll('.rail-tab').forEach(b => {
    const active = b.dataset.tab === S.railTab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
  $('#tab-chat')?.classList.toggle('hidden', S.railTab !== 'chat');
  $('#tab-people')?.classList.toggle('hidden', S.railTab !== 'people');
  if (S.railTab === 'people') renderPeople();
  else if (S.chatOpen || S.popout === 'chat') { S.unread = 0; updateUnread(); }
}

function renderPeople() {
  const list = $('#people-list');
  const total = S.peers.size + 1;
  if ($('#rail-people-badge')) $('#rail-people-badge').textContent = String(total);
  if ($('#compact-people')) $('#compact-people').textContent = `${total} in call`;
  if (!list) return;
  const forgeByName = new Map(S.forge.map(f => [f.name, f]));
  const rows = [
    { name: `${S.name || 'You'} (you)`, rawName: S.name, mic: S.mic && S.local.getAudioTracks().length > 0, screen: !!S.screen },
    ...[...S.peers.values()].map(p => ({ name: p.name, rawName: p.name, mic: p.media.mic !== false, screen: !!p.media.screenStreamId })),
  ];
  list.innerHTML = '';
  for (const r of rows) {
    const row = document.createElement('div');
    row.className = 'person-row';
    const fg = forgeByName.get(r.rawName);
    const fgApp = fg?.app || 'Forge3D';
    const sub = [r.screen ? 'Sharing screen' : '', fg ? `${fgApp}${fg.host ? ' host' : ''}${fg.activeFile ? ' · ' + fg.activeFile : ''}` : ''].filter(Boolean).join(' · ') || 'In call';
    row.innerHTML = `<div class="person-avatar"></div><div class="person-info"><div class="person-name"></div><div class="person-sub"></div></div><div class="person-icons"></div>`;
    row.querySelector('.person-avatar').textContent = initials(r.name);
    row.querySelector('.person-name').textContent = r.name;
    row.querySelector('.person-sub').textContent = sub;
    const ic = row.querySelector('.person-icons');
    if (fg) {
      const tag = document.createElement('span');
      tag.className = 'person-tag'; tag.textContent = fgApp;
      ic.append(tag);
    }
    const micSpan = document.createElement('span');
    if (!r.mic) micSpan.className = 'muted-ic';
    micSpan.innerHTML = svg(r.mic ? 'mic' : 'micOff');
    ic.append(micSpan);
    list.append(row);
  }
}

function setDockMode(on) {
  S.dockMode = !!on;
  $('#call').classList.toggle('dock-mode', S.dockMode);
  $('#compact-bar')?.classList.toggle('hidden', !S.dockMode);
  $('#btn-compact')?.classList.toggle('active', S.dockMode);
  if ($('#layout-compact')) {
    $('#layout-compact').textContent = S.dockMode ? 'Exit Compact Dock (Ctrl+Shift+H)' : 'Switch to Compact Dock (Ctrl+Shift+H)';
  }
  window.forgeBridge?.setWindowMode?.(S.dockMode ? 'dock' : 'full');
  scheduleRedraw();
}

function render() {
  updateMediaButtons();
  if (!S.joined) return;
  const tiles = buildTiles();

  let featured = tiles.find(t => t.key === S.pinned);
  if (!featured) {
    S.pinned = null;
    // Prefer other people's screens (newest first), then your own
    featured = tiles.filter(t => t.screen)
      .sort((a, b) => (!!a.self - !!b.self) || (b.since - a.since))[0];
  }

  const keys = new Set(tiles.map(t => t.key));
  for (const [k, el] of tileEls) {
    if (!keys.has(k)) { const v = el.querySelector('video'); if (v) v.srcObject = null; el.remove(); tileEls.delete(k); }
  }

  const stage = $('#stage'), grid = $('#tiles'), pip = $('#self-pip');
  $('#main').classList.toggle('has-stage', !!featured);
  // Your own camera becomes a small corner preview once anyone else is here (or something is on stage)
  const selfInPip = S.peers.size > 0 || !!featured;
  for (const t of tiles) {
    const el = tileEl(t);
    const parent = featured && t.key === featured.key ? stage
      : t.key === 'me:cam' && selfInPip ? pip : grid;
    if (el.parentNode !== parent) {
      parent.appendChild(el);
      const v = el.querySelector('video');
      if (v && !t.asset) v.play().catch(() => {});   // moving a <video> pauses it
    }
  }
  // Alone in the room: show a card with the invite link in the grid
  const alone = $('#alone');
  const showAlone = S.peers.size === 0 && !featured;
  if (showAlone && alone.parentNode !== grid) { grid.appendChild(alone); alone.classList.remove('hidden'); }
  if (!showAlone && alone.parentNode === grid) { alone.classList.add('hidden'); document.body.appendChild(alone); }
  if (showAlone) $('#alone-link').textContent = inviteLink().replace(/^https?:\/\//, '');

  const n = grid.children.length;
  const narrow = window.innerWidth <= 760;
  grid.style.setProperty('--cols', n <= 1 ? 1 : narrow ? (n <= 2 ? 1 : 2) : n <= 4 ? 2 : n <= 9 ? 3 : 4);
  grid.classList.toggle('few-tiles', !featured && n <= 2);

  $('#people-count').textContent = `${S.peers.size + 1} in call`;
  renderForge();
  const pres = $('#presenting');
  const isAsset = !!featured?.asset;
  pres.classList.toggle('hidden', !featured?.screen || isAsset);
  if (featured?.screen && !isAsset) pres.textContent = featured.self ? 'You are presenting' : `${featured.name.replace(/'s screen$/, '')} is presenting`;
  const revPill = $('#review-pill');
  if (revPill) {
    revPill.classList.toggle('hidden', !isAsset);
    if (isAsset) {
      const a = featured.asset;
      $('#review-pill-label').textContent = `${a.byId === S.me ? 'You are' : `${a.by || 'Someone'} is`} reviewing ${a.name}`;
    }
  }
  if (!featured) $('#call').classList.remove('idle');
  stackPip();
  // Drawing follows whichever screen share is on the main view
  const nb = featured?.screen ? boardFor(featured.key) : null;
  if (nb !== draw.board) { draw.board = nb; draw.current = null; if (!nb) setDrawing(false); }
  $('#btn-draw').classList.toggle('hidden', !nb);
  $('#compact-draw')?.classList.toggle('hidden', !nb);
  $('#compact-sharing')?.classList.toggle('hidden', !S.screen);
  renderPeople();
  scheduleRedraw();
  $('#btn-snap').disabled = !featured;
}
window.addEventListener('resize', () => render());

// Highlight whoever is talking
function startSpeakingMonitor() {
  let ctx;
  try { ctx = new AudioContext(); } catch { return; }
  const meters = new WeakMap();
  setInterval(() => {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    for (const el of tileEls.values()) {
      const track = el._audio?.getAudioTracks()[0];
      let speaking = false;
      if (track) {
        let m = meters.get(track);   // keyed by track, so a switched mic gets a new meter
        if (!m) {
          try {
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 512;
            ctx.createMediaStreamSource(new MediaStream([track])).connect(analyser);
            m = { analyser, buf: new Uint8Array(analyser.fftSize) };
            meters.set(track, m);
          } catch { continue; }
        }
        m.analyser.getByteTimeDomainData(m.buf);
        let sum = 0;
        for (const x of m.buf) sum += (x - 128) ** 2;
        speaking = Math.sqrt(sum / m.buf.length) > 6;
        if (el.dataset.key === 'me:cam' && !S.mic) speaking = false;
      }
      el.classList.toggle('speaking', speaking);
    }
  }, 200);
}

// ---------- Chat ----------
function fmtTime(ts) {
  const d = new Date(ts);
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${time}`;
}

function linkify(container, text) {
  const re = /\bhttps?:\/\/[^\s<]+/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    container.append(text.slice(last, m.index));
    const a = document.createElement('a');
    a.href = m[0]; a.textContent = m[0]; a.target = '_blank'; a.rel = 'noopener noreferrer';
    container.append(a);
    last = m.index + m[0].length;
  }
  container.append(text.slice(last));
}

function renderHistory(list) {
  const box = $('#messages');
  box.innerHTML = '';
  if (!list.length) box.innerHTML = '<p class="empty-chat">No messages yet. Paste or drop an image to share it.</p>';
  list.forEach(m => addMessage(m, false));
  box.scrollTop = box.scrollHeight;
}

function addMessage(m, isLive) {
  const box = $('#messages');
  box.querySelector('.empty-chat')?.remove();
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  const mine = m.fromId === S.me;
  const prev = box.lastElementChild;
  const grouped = prev && prev.dataset.from === m.from && m.ts - Number(prev.dataset.ts) < 120000;

  const el = document.createElement('div');
  el.className = 'msg' + (mine ? ' mine' : '');
  el.dataset.from = m.from;
  el.dataset.ts = m.ts;
  if (!grouped) {
    const head = document.createElement('div');
    head.className = 'msg-head';
    const who = document.createElement('strong');
    who.textContent = m.from;
    const time = document.createElement('time');
    time.textContent = fmtTime(m.ts);
    head.append(who, time);
    el.append(head);
  }
  if (m.image) {
    const a = document.createElement('a');
    a.className = 'msg-img'; a.href = m.image; a.target = '_blank'; a.rel = 'noopener';
    const img = document.createElement('img');
    img.src = m.image; img.alt = 'Shared image'; img.loading = 'lazy';
    img.onload = () => { if (nearBottom || mine) box.scrollTop = box.scrollHeight; };
    a.append(img);
    a.onclick = e => { if (e.button === 0 && !e.ctrlKey && !e.metaKey) { e.preventDefault(); openLightbox(m.image); } };
    el.append(a);
  }
  if (m.file) {
    const a = document.createElement('a');
    a.className = 'file-card'; a.href = m.file.url; a.download = m.file.name;
    a.title = `Download ${m.file.name}`;
    a.innerHTML = svg('file');
    const t = document.createElement('span');
    t.className = 'fc-text';
    const n = document.createElement('span');
    n.className = 'fc-name'; n.textContent = m.file.name;
    const s = document.createElement('span');
    s.className = 'fc-size'; s.textContent = m.file.size != null ? `${fmtSize(m.file.size)} · click to download` : 'Click to download';
    t.append(n, s);
    a.append(t, (() => { const d = document.createElement('span'); d.innerHTML = svg('download'); return d.firstChild; })());
    el.append(a);
  }
  if (m.text) {
    const p = document.createElement('div');
    p.className = 'msg-text';
    linkify(p, m.text);
    el.append(p);
  }
  box.append(el);
  if (nearBottom || mine) box.scrollTop = box.scrollHeight;
  const chatSeen = S.railTab === 'chat' && (S.popout === 'chat' || (S.chatOpen && !S.dockMode));
  if (isLive && !mine && !chatSeen) { S.unread++; updateUnread(); }
  if (isLive && !mine && S.dockMode) {
    const preview = m.text ? m.text.slice(0, 72) : m.image ? 'Shared an image' : m.file ? `Shared ${m.file.name}` : 'New message';
    toast(`${m.from}: ${preview}`);
  }
}

function updateUnread() {
  const label = S.unread > 9 ? '9+' : S.unread;
  for (const u of [$('#unread'), $('#compact-unread')].filter(Boolean)) {
    u.textContent = label;
    u.classList.toggle('hidden', !S.unread);
  }
  updateTitle();
}
function updateTitle() { document.title = `${S.unread ? `(${S.unread}) ` : ''}${S.room} · Huddle`; }

// ---------- Uploads (sent in 32 MB pieces so large files get through Cloudflare) ----------
const CHUNK = 32 * 1024 * 1024;

function postChunk(url, body, headers, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, String(v));
    xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress?.(e.loaded); };
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status === 401) return reject(new Error('Your sign-in expired. Leave and rejoin to sign in again.'));
      if (xhr.status >= 400) return reject(new Error(data.error || `Upload failed (${xhr.status})`));
      resolve(data);
    };
    xhr.onerror = () => reject(new Error('Upload failed: connection lost'));
    xhr.send(body);
  });
}

async function uploadInChunks(url, file, onProgress) {
  const id = crypto.randomUUID().replace(/-/g, '');
  let offset = 0, result;
  do {
    const piece = file.slice(offset, offset + CHUNK);
    const headers = {
      'content-type': 'application/octet-stream', 'x-upload-id': id,
      'x-chunk-offset': offset, 'x-total-size': file.size, 'x-access-code': S.code,
    };
    let tries = 0;
    for (;;) {
      try {
        result = await postChunk(url, piece, headers, loaded => onProgress?.(Math.min(1, (offset + loaded) / (file.size || 1))));
        break;
      } catch (e) {
        if (++tries >= 3 || /sign-in|limit|allowed|read-only|not found/i.test(e.message)) throw e;
        await new Promise(r => setTimeout(r, 1000 * tries));   // brief network hiccup: retry this piece
      }
    }
    offset += piece.size;
  } while (offset < file.size);
  return result;
}

// Attach a file (any type) to chat. Images show inline; everything else as a download card.
async function uploadChatFile(file) {
  if (file.size > S.config.maxUploadMb * 1048576) return toast(`${file.name} is over the ${S.config.maxUploadMb} MB limit for chat`);
  const status = $('#upload-status');
  const name = file.name || (file.type.startsWith('image/') ? 'image.png' : 'file');
  S.uploading++;
  const show = pct => { status.textContent = `Uploading ${name}… ${Math.round(pct * 100)}%`; };
  show(0);
  try {
    const r = await uploadInChunks(`/api/chat-upload?name=${encodeURIComponent(name)}`, file, show);
    socket.emit('chat', r.image ? { image: r.url } : { file: { url: r.url, name: r.name, size: r.size } });
  } catch (e) {
    toast(`${name}: ${e.message}`);
  } finally {
    S.uploading--;
    if (!S.uploading) status.textContent = '';
  }
}
const uploadImage = uploadChatFile;   // snapshots use this name

function closeLightbox() {
  $('#lightbox').classList.add('hidden');
  if (lightboxFromFiles) { lightboxFromFiles = false; $('#files-dlg').showModal(); }   // back to the folder
}

function openLightbox(src) {
  const lb = $('#lightbox');
  lb.querySelector('img').src = src;
  $('#lightbox-open').href = src;
  lb.classList.remove('hidden');
}

function wireChat() {
  const input = $('#chat-input');
  const autosize = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 140) + 'px'; };
  $('#chat-form').onsubmit = e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    socket.emit('chat', { text });
    input.value = '';
    autosize();
  };
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#chat-form').requestSubmit(); }
  });
  $('#attach').onclick = () => $('#file-input').click();
  $('#file-input').onchange = e => { [...e.target.files].forEach(uploadChatFile); e.target.value = ''; };
  $('#chat-close').onclick = () => toggleChat(false);

  // Paste images anywhere in the call
  document.addEventListener('paste', onCallPaste);

  // Drag & drop images anywhere in the call
  const call = $('#call');
  let depth = 0;
  const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
  call.addEventListener('dragenter', e => { if (!hasFiles(e)) return; depth++; call.classList.add('dragging'); if (!S.chatOpen) toggleChat(true); });
  call.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; call.classList.remove('dragging'); } });
  call.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
  call.addEventListener('drop', e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0; call.classList.remove('dragging');
    [...e.dataTransfer.files].forEach(uploadChatFile);
  });

  $('#lightbox').onclick = e => { if (e.target.id !== 'lightbox-open') closeLightbox(); };
}

// ---------- Install as an app (PWA) ----------
function setupInstall() {
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('/sw.js').catch(e => console.warn('service worker', e));
  }
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone) return;   // already running as the installed app

  let deferred = null;
  const btn = $('#install-btn');
  window.addEventListener('beforeinstallprompt', e => {   // Chrome / Edge
    e.preventDefault();
    deferred = e;
    btn.classList.remove('hidden');
    $('#install-hint').classList.add('hidden');
  });
  btn.onclick = async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    btn.classList.add('hidden');
  };
  window.addEventListener('appinstalled', () => { btn.classList.add('hidden'); toast('Huddle installed'); });

  // Safari on Mac has no install prompt, so explain the menu option instead
  const ua = navigator.userAgent;
  const safariMac = /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua);
  if (safariMac) {
    const hint = $('#install-hint');
    hint.textContent = 'Tip: install Huddle as an app with File → Add to Dock.';
    hint.classList.remove('hidden');
  }
}

// ---------- Wire up ----------
$('#btn-mic').onclick = toggleMic;
$('#btn-cam').onclick = toggleCam;
$('#btn-screen').onclick = toggleScreen;
$('#share-viewport')?.addEventListener('click', () => startScreenShare('viewport'));
document.querySelectorAll('#share-menu [data-preset]').forEach(b => {
  b.onclick = () => startScreenShare(b.dataset.preset);
});
$('#btn-snap').onclick = snapshot;
$('#btn-invite').onclick = openInvite;
$('#btn-settings').onclick = openSettings;
$('#layout-reset').onclick = resetLayout;
$('#btn-files').onclick = openFiles;
$('#files-close').onclick = () => $('#files-dlg').close();
$('#files-upload').onclick = () => $('#files-input').click();
$('#files-input').onchange = e => { uploadShared([...e.target.files]); e.target.value = ''; };
$('#files-mkdir').onclick = newSharedFolder;
$('#files-search')?.addEventListener('input', renderFilesGrid);
if ($('#files-sort')) {
  $('#files-sort').value = filesSort;
  $('#files-sort').onchange = e => { filesSort = e.target.value; lsSet('huddle.filesSort', filesSort); renderFilesGrid(); };
}
document.querySelectorAll('#files-filters .filter-pill').forEach(b => {
  b.onclick = () => {
    filesFilter = b.dataset.filter;
    document.querySelectorAll('#files-filters .filter-pill').forEach(x => x.classList.toggle('active', x === b));
    renderFilesGrid();
  };
});
$('#review-close')?.addEventListener('click', closeStageReview);
{
  const dlg = $('#files-dlg');
  let depth = 0;
  const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
  dlg.addEventListener('dragenter', e => { if (hasFiles(e)) { depth++; dlg.classList.add('dragging'); } });
  dlg.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; dlg.classList.remove('dragging'); } });
  dlg.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
  dlg.addEventListener('drop', e => {
    if (!hasFiles(e)) return;
    e.preventDefault(); depth = 0; dlg.classList.remove('dragging');
    uploadShared([...e.dataTransfer.files]);
  });
  dlg.addEventListener('paste', e => {
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) { e.preventDefault(); uploadShared(files); }
  });
}
$('#chat-more')?.addEventListener('click', e => {
  e.stopPropagation();
  const m = $('#chat-menu');
  const open = m.classList.toggle('hidden') === false;
  $('#chat-more').setAttribute('aria-expanded', String(open));
});
document.addEventListener('click', e => {
  if (!e.target.closest('.menu-wrap')) {
    document.querySelectorAll('.pop-menu').forEach(m => m.classList.add('hidden'));
    $('#chat-more')?.setAttribute('aria-expanded', 'false');
  }
});
document.querySelectorAll('.rail-tab').forEach(b => { b.onclick = () => setRailTab(b.dataset.tab); });
$('#rail-invite')?.addEventListener('click', openInvite);
$('#btn-compact')?.addEventListener('click', () => setDockMode(!S.dockMode));
$('#compact-expand')?.addEventListener('click', () => setDockMode(false));
$('#layout-compact')?.addEventListener('click', () => { $('#settings-dlg').close(); setDockMode(!S.dockMode); });
$('#compact-mic')?.addEventListener('click', toggleMic);
$('#compact-draw')?.addEventListener('click', () => setDrawing(!draw.on));
$('#compact-chat')?.addEventListener('click', () => { setDockMode(false); setRailTab('chat'); toggleChat(true); });
$('#compact-leave')?.addEventListener('click', leave);
$('#chat-clear').onclick = () => { $('#chat-menu')?.classList.add('hidden'); $('#clear-room').textContent = S.room; $('#clear-dlg').showModal(); };
$('#clear-cancel').onclick = () => $('#clear-dlg').close();
$('#clear-confirm').onclick = () => { socket.emit('clear-chat'); $('#clear-dlg').close(); };
$('#settings-dlg').addEventListener('close', () => clearInterval(diagTimer));
$('#diag-copy').onclick = async () => {
  const text = await renderDiag();
  try { await navigator.clipboard.writeText(text); toast('Connection details copied'); }
  catch { prompt('Copy these details:', text); }
};
$('#invite-copy').onclick = async () => {
  try { await navigator.clipboard.writeText(inviteLink()); toast('Invite link copied. Paste it to whoever you want to join'); $('#invite-dlg').close(); }
  catch { $('#invite-link').select(); toast('Press Ctrl+C to copy the selected link'); }
};
$('#invite-close').onclick = () => $('#invite-dlg').close();
$('#invite-x')?.addEventListener('click', () => $('#invite-dlg').close());
$('#invite-search')?.addEventListener('input', renderInviteRoster);
$('#ring-decline')?.addEventListener('click', () => { clearTimeout(ringTimer); $('#ring-banner').classList.add('hidden'); });
$('#ring-accept')?.addEventListener('click', () => {
  clearTimeout(ringTimer);
  $('#ring-banner').classList.add('hidden');
  if (!pendingRingRoom) return;
  if (S.joined) { location.href = `/r/${encodeURIComponent(pendingRingRoom)}`; return; }
  $('#room').value = pendingRingRoom;
  join();
});
$('#settings-done').onclick = () => $('#settings-dlg').close();
$('#invite-share').onclick = shareInvite;
$('#alone-copy').onclick = copyInvite;
$('#alone-invite').onclick = openInvite;
for (const dlg of document.querySelectorAll('dialog')) {
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });   // click outside closes
}
$('#btn-leave').onclick = leave;
$('#btn-popout')?.addEventListener('click', () => (S.popout === 'main' ? closePopout() : openPopout('main')));
$('#chat-popout')?.addEventListener('click', () => (S.popout === 'chat' ? closePopout() : openPopout('chat')));
$('#popout-back')?.addEventListener('click', () => closePopout());
$('#btn-chat').onclick = () => toggleChat();
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#lightbox').classList.contains('hidden')) closeLightbox();
  else if (e.key === 'Escape' && draw.on) setDrawing(false);
  if (!S.joined || !(e.ctrlKey || e.metaKey)) return;
  if (e.key === 'z' && draw.on && !e.target.closest('input, textarea')) { e.preventDefault(); undoMine(); }
  if (e.key === 'd') { e.preventDefault(); toggleMic(); }
  if (e.key === 'e') { e.preventDefault(); toggleCam(); }
  if (e.shiftKey && e.key.toLowerCase() === 'h') { e.preventDefault(); setDockMode(!S.dockMode); }
});
window.addEventListener('beforeunload', () => { closePopout(); if (S.joined) socket.disconnect(); });
wireChat();
setupInstall();
initLobby();
