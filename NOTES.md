# Huddle: project notes

Huddle is a self-hosted video-call app for the Playtime Studio team (James and Jason), built as a
Google Meet replacement for Forge3D collaboration. These notes explain how it's set up, how to change
it, and what was learned along the way. Read them before working on it. **No secrets are kept in this
file.** The authentik client secret and session secret live only in `huddle/truenas/huddle.yaml` and in
the TrueNAS app config.

## Where things are

| What | Where |
|---|---|
| Source code (edit here) | `Documents\Huddle\huddle\` (`server.js`, `auth.js`, `public/`) |
| Deploy guide + env var reference | `huddle\README.md` |
| TrueNAS app definition | `huddle\truenas\huddle.yaml` (pasted into TrueNAS "Install via YAML" / Edit) |
| Live site | `https://huddle.playtime.studio` |
| Running copy on TrueNAS | `\\truenas\huddle\app` = `/mnt/NasPool/huddle/app` |
| Chat history + chat uploads | `\\truenas\huddle\data` (`history/<room>.jsonl`, `uploads/`) |
| Shared "Projects" folder (Files button) | `\\truenas\huddle\files` |
| Forge3D installers / `latest.json` | `\\truenas\huddle\updates`, served publicly at `/updates` (added separately; read-only mount) |
| Design mockups and screenshots | `Documents\Huddle\design-mockups\`, `Documents\Huddle\screenshots\` |

## Infrastructure

- **TrueNAS SCALE 25.10 (Goldeye)**, pool `NasPool`, LAN IP `192.168.12.133`. Huddle runs as a Custom
  App named `huddle` (image `node:22-alpine`, runs as user 568), port **3480 → 3000**.
- **Cloudflare Tunnel** ("TrueNAS Tunnel", managed in Cloudflare dashboard → Networking → Tunnels):
  route `huddle.playtime.studio` → `http://192.168.12.133:3480`. DNS for `playtime.studio` is on Cloudflare.
- **authentik** at `https://auth.playtime.studio` (also on TrueNAS, LAN `https://192.168.12.133:30141`).
  Application "Huddle", slug `huddle`, OAuth2/OIDC provider, Confidential, Authorization Code only,
  redirect URI (strict) `https://huddle.playtime.studio/auth/callback`. Users are bound directly
  (James = `jstout`, plus Jason's account). Issuer: `https://auth.playtime.studio/application/o/huddle/`.
- **No TURN relay** is set up. Calls connect directly and have worked so far. `truenas/coturn.yaml` and the
  README describe how to add one if a "Can't connect" status ever appears.

## How to deploy a change

1. Edit files in `Documents\Huddle\huddle\`.
2. Copy only the changed files into `\\truenas\huddle\app\` (same subfolders). **Before overwriting,
   diff against the TrueNAS copy**: other edits have been made there, e.g. the `/updates` feature.
3. TrueNAS → **Apps → huddle → ↻ restart**. On every start the container copies `/src` (the app folder,
   mounted read-only) into `/tmp/app` and runs `npm ci`, so a restart picks up all file changes.
4. Users do a normal reload. Script and style links are stamped with a content hash (`?v=…`), so no
   hard refresh is needed.
5. Bump `CACHE` in `public/sw.js` when changing `public/` files (currently `huddle-v10`).

If the app won't start: `sudo docker logs huddle --tail 40` in TrueNAS System → Shell.

## Features (all live)

- **Video/audio calls**, mesh WebRTC (fine for 2–5 people), "perfect negotiation" signalling via Socket.IO.
- **Screen sharing** fills the window ("Immersive" layout). Other people's cameras float top-right and your
  own preview sits bottom-left. Pills top-left show room, timer, people count and "X is presenting".
- **Floating glass dock** (mic, cam, share, snapshot, draw | chat, files, invite, settings | leave). The dock
  and pills fade after 3.5 s of no mouse movement while a share is on screen.
- **Movable windows**: preview and camera column snap to corners; chat can be dragged and resized; saved per
  computer; ⚙ → Reset window positions.
- **Drawing on screen shares** (pen, laser, 6 colours, undo, clear). Live for everyone, points stored
  relative to the shared image, kept in server memory per share (board id = sharer's socket id), cleared
  when the share stops. Snapshots include drawings.
- **Chat**: text, any file type (chunked uploads, 500 MB limit), images inline, files as download cards,
  history saved per room, 🗑 Clear chat (deletes messages and their uploads for that room).
- **Shared Projects folder** (Files button): browse, preview images, download, upload (chunked, 4 GB),
  new folder, delete (with confirmation), post file link to chat. Path-escape protected.
- **Sign-in via authentik** (OIDC, PKCE, encrypted `state`; works when login finishes in another window).
  14-day session cookie. The display name comes from authentik.
- **Camera/mic diagnostics**: clear error messages, Retry, device pickers, remote "their camera: in use by
  another app" tile status, ⚙ Connection details with Copy.
- **Invites**: invite panel + "You're the only one here" card.
- **Installable PWA** (Chrome/Edge "Install", Safari "Add to Dock"), offline page.
- **Look**: "Slate" theme (steel blue `#8fb1d4` on `#0d1116`). All colours are CSS variables in the
  `:root` block at the top of `public/style.css`, so changing theme means editing that block plus
  `theme-color` (index.html), `manifest.webmanifest`, `offline.html`, the inline colours in `auth.js`, and the
  icons (generated with a PowerShell System.Drawing script; regenerate if the accent changes).
  Faint Playtime Studio watermark bottom-right (`public/brand/playtime-logo.png`, 20% opacity).
  Other palettes tried (Forge, Lagoon, Arcade, Volt) are in `design-mockups/themes.html`.

## Gotchas learned the hard way

- **SMB dataset + npm**: the `huddle` dataset uses the SMB preset, which refuses `chmod`, so `npm ci` fails with
  `EPERM`. That's why the container copies the app to `/tmp/app` and installs there. Don't mount the app
  folder read-write and run npm in it.
- **Cloudflare browser cache**: Cloudflare sends `max-age=14400` (4 h) on JS/CSS. The server stamps asset URLs
  with a hash so updates show immediately; keep that in place.
- **Background windows throttle `requestAnimationFrame`**: the presenter is usually in Forge3D with Huddle behind
  it. Anything that must update while hidden (the drawing overlay) uses a timer fallback plus redraw on
  `visibilitychange` and `focus`.
- **Renegotiation collisions** dropped video/screen tracks between remote users (not on one machine).
  `ensureSending()` re-checks after every settle and every 5 s; stuck connections get `restartIce()` after 10 s.
- **A video track added later to a playing stream** didn't render until the `srcObject` was re-attached.
  Tiles re-attach when the stream's track list changes.
- **`getCoalescedEvents()`** can return an empty list, so drawing falls back to the event itself.
- **When the dock is faded**, a tap only wakes the controls (it doesn't click through to the stage).
- **Presenter's limitation**: the sharer sees drawings only inside Huddle's window, not over Forge3D itself
  (browsers can't draw over other apps).
- **Testing in the Claude browser pane**: background tabs are frozen (no timers, rAF or canvas capture) and it has
  no camera/mic, so two-tab tests used fake canvas streams or injected mock streams. A real two-computer
  test is the true check.

## Ideas not done yet

- Theme picker in ⚙ Settings (all five palettes; each person picks their own).
- TURN relay (Cloudflare TURN preferred) if a connection ever fails between networks.
- Deeper Forge3D integration (plugin pushing viewport/`.f3d` into Huddle, shared 3D viewer). Needs a look at
  the Forge3D codebase (`Documents\Forge3D`).
- Unrelated but discussed: cloud.playtime.studio (Filebrowser Quantum) shows its OIDC login page for ~5 s.
  Fix options are to confirm `auth.methods.password.enabled: false`, or switch to authentik proxy/header auth
  (`auth.methods.proxy`, header e.g. `X-authentik-username`). Header auth trusts the header blindly, so lock
  direct access to Filebrowser first.
