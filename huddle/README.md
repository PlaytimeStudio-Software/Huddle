# Huddle

Self-hosted video calls for small groups (2–5 people): camera and mic, screen sharing,
and a chat that keeps text and images between sessions.

- **Video, audio and screen share** go directly between participants' browsers (WebRTC).
- **The server** (this Node app) only connects people and stores chat history and images.
- **Snapshot button**: grabs the current main view (for example a shared Forge3D viewport) and posts it to chat.
- **Images**: paste (Ctrl+V), drag and drop, or use the paperclip. Click one to view it full size.
- **Shortcuts**: Ctrl+D mic, Ctrl+E camera. Click any tile to pin it to the main view, and click the main view to unpin.

## Install it as an app (Windows and Mac)

Huddle can be installed as a desktop app. It gets its own window and a Start menu, taskbar or Dock icon, with no browser tabs.
Open your Huddle address (e.g. `https://huddle.yourdomain.com`), then:

- **Windows / Mac, Chrome or Edge**: click **Install Huddle as an app** on the join screen, or the install icon at the right of the address bar.
- **Mac, Safari**: **File → Add to Dock**.

Updates install themselves. When you change the files on the server, everyone gets the new version the next time they open the app.
Installing needs HTTPS. It works through the Cloudflare address and on `localhost`, but not on a plain `http://<ip>` address.
To uninstall in Chrome or Edge, open the app, click **⋮** at the top, then **Uninstall Huddle**. On Mac with Safari, drag it out of the Dock and delete it from `~/Applications`.

## Run it on your PC (for testing)

```bash
npm install
npm start
```

Open http://localhost:3000 in two browser windows and join the same room.
Camera and screen sharing only work on `localhost` or over HTTPS. Opening `http://<lan-ip>:3000`
from another computer gives chat only.

## Deploy on TrueNAS SCALE 25.10

This is the setup running at `https://huddle.playtime.studio` (pool `NasPool`, TrueNAS at `192.168.12.133`).

### 1. Create a dataset
**Datasets → NasPool → Add Dataset**: name `huddle`, preset **SMB**, with **Create SMB Share** ticked.
Open `\\truenas\huddle` in File Explorer and create two folders: `app` and `data`.

### 2. Copy the app files
Copy these into `\\truenas\huddle\app`:

```
server.js
auth.js
package.json
package-lock.json
public/          (the whole folder, including icons/, sw.js and manifest.webmanifest)
```

Don't copy `node_modules` or `data`. Then, in **System → Shell**, give the `apps` user (568) the folders:
`sudo chown -R 568:568 /mnt/NasPool/huddle`

**Why the YAML copies the app into the container:** an SMB-preset dataset refuses the file-permission changes
npm makes while installing (`EPERM: operation not permitted, chmod`). So the share is mounted read-only at `/src`.
On every start, the container copies the app into its own `/tmp/app` and installs dependencies there.
Only `data/` (chat history and images) is written to the share.

### 3. Install the app
**Apps → Discover Apps → ⋮ (next to Custom App) → Install via YAML**. Name it `huddle` (lowercase), then paste in
[`truenas/huddle.yaml`](truenas/huddle.yaml) with the authentik values filled in. Set up authentik first, using step 5.

The first start takes about a minute while it installs dependencies. To check it's running, open `http://192.168.12.133:3480/healthz`. It should return `ok`.
If it keeps restarting, run `sudo docker logs huddle --tail 40` in **System → Shell** to see why.

### 4. Put it on the internet with your existing cloudflared app
Cloudflare dashboard → **Networking → Tunnels → TrueNAS Tunnel → Add route → Published application**:

| Field | Value |
|---|---|
| Subdomain | `huddle` |
| Domain | `playtime.studio` |
| Service URL | `http://192.168.12.133:3480` |

DNS is created automatically, and WebSockets work through the tunnel by default.

### 5. Sign in with authentik

Huddle signs people in directly with authentik over OpenID Connect. Each person's name in calls and chat comes
from their authentik account, and anyone not signed in can't open a room, join a call or see shared images.

**Before you start:** people sign in on authentik's own page, so authentik needs a public address too, e.g.
`https://auth.yourdomain.com`. If it's only on your LAN now, add another public hostname in your cloudflared tunnel that points to
authentik's web port, and Jason will be able to reach it from his state.

In the authentik admin interface:

1. **Applications → Applications → Create with provider**
   - Application: name `Huddle`, slug `huddle`
   - Provider type: **OAuth2/OpenID Connect**
   - Authorization flow: `default-provider-authorization-implicit-consent`, so there's no extra "allow access" screen
   - Client type: **Confidential**
   - Redirect URI: **Strict**, `https://huddle.yourdomain.com/auth/callback`
   - Scopes: leave the defaults (`openid`, `email`, `profile`)
2. Open the new provider and copy the **Client ID**, the **Client Secret** and the **OpenID Configuration Issuer**
   (it looks like `https://auth.yourdomain.com/application/o/huddle/`) into the Huddle YAML.
3. **Choose who can use it**: on the Huddle application, open **Policy / Group / User Bindings** and bind
   a group (e.g. create `huddle-users` and add yourself and Jason). With no bindings, every authentik user can get in.
4. **Give Jason an account**: go to **Directory → Users → Create**, then use **Create recovery link** so he sets his own password.
5. For `SESSION_SECRET`, paste any long random string. For example, run this in PowerShell:
   `[Convert]::ToBase64String((1..32 | % { Get-Random -Max 256 }))`

Restart the Huddle app after editing its YAML. People who open Huddle are sent to authentik, then come back signed in.
They stay signed in for 14 days (`SESSION_DAYS`), and the installed app keeps the session too.
**Sign out** on the join screen also signs them out of authentik.

### Updating
Copy the changed files over the old ones in `\\truenas\huddle\app`, then click the restart icon (↻) on the huddle app row.
Every start copies in the current files, and installed apps pick up the new version the next time they open.

## Forge3D live sessions

Forge3D's Live Session can connect through Huddle instead of a Cloudflare tunnel, a pasted address and a six-digit code. In Forge3D, open Windows > Editors > Live Session, type this server's address and the room name under **Through Huddle**, and press **Connect**. The first person to connect to a room hosts their scene; the next one joins it.

- Forge3D uses the same sign-in as the web page: a small Huddle sign-in window opens in Forge3D the first time, and the session lasts `SESSION_DAYS`. With `ACCESS_CODE` set, Forge3D asks for the code instead.
- Forge3D connects on its own socket.io namespace, `/forge`, so it never shows up as a video tile. Huddle only forwards Forge3D's messages between members of the same room, and only to that room's Forge3D host. Nothing about the scene is stored on the server.
- Scenes are sent in pieces of at most 130,000 characters, so the default 1 MB socket.io message limit is enough even for large scenes.
- The call page shows an "In Forge3D: …" pill listing who is connected from Forge3D and who is hosting.
- If Huddle restarts, Forge3D reconnects by itself and both sides catch up, as long as it is back within about two minutes.

To update a running server, copy `server.js`, `public/app.js` and `public/index.html` (see Updating). No new settings are needed.

## Calls won't connect? (TURN)

Video connects directly between participants. Most home networks allow this. If a tile stays on
*"Can't connect"*, one side's router is blocking it, and you need a TURN relay:

1. **DNS**: add `turn.yourdomain.com` as an **A record set to DNS only (grey cloud)**, pointing at your
   home IP. Cloudflare's proxy can't carry the UDP that video uses. If your home IP changes, run a DDNS updater
   such as the `cloudflare-ddns` container.
2. **Router**: forward **UDP+TCP 3478** and **UDP 49160–49200** to the TrueNAS IP.
3. **TrueNAS**: Install via YAML using [`truenas/coturn.yaml`](truenas/coturn.yaml). Set a long random
   `static-auth-secret` and change `realm` to your TURN hostname.
4. **Huddle**: uncomment `TURN_URLS` and `TURN_SECRET` in the huddle app (same secret), then restart it.

The coturn config blocks relaying into private and Tailscale address ranges, so the relay can't be used to reach your LAN.

## Configuration (environment variables)

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port inside the container |
| `DATA_DIR` | `./data` | Chat history (`history/*.jsonl`) and images (`uploads/`) |
| `PUBLIC_URL` | *(empty)* | Public address of Huddle; required with sign-in |
| `OIDC_ISSUER` | *(empty)* | authentik provider issuer URL. Setting it turns sign-in on |
| `OIDC_CLIENT_ID` / `OIDC_CLIENT_SECRET` | *(empty)* | From the authentik provider |
| `SESSION_SECRET` | *(random per start)* | Signs session cookies; set it so restarts don't sign everyone out |
| `SESSION_DAYS` | `14` | How long a sign-in lasts |
| `OIDC_ALLOWED_GROUPS` | *(empty)* | Optional comma-separated authentik groups allowed in |
| `ACCESS_CODE` | *(empty)* | Shared code to join and upload (an alternative to sign-in) |
| `UPDATES_DIR` | *(empty)* | A folder served publicly, without sign-in, at `/updates` (no folder listings). Forge3D puts its installers and `latest.json` here so its update check needs no account |
| `MAX_UPLOAD_MB` | `25` | Largest image allowed |
| `HISTORY_LIMIT` | `300` | Messages loaded when someone joins |
| `STUN_URLS` | Google and Cloudflare STUN | Comma-separated |
| `TURN_URLS` | *(empty)* | Comma-separated `turn:` URLs |
| `TURN_SECRET` | *(empty)* | coturn `static-auth-secret` (time-limited credentials) |
| `TURN_USERNAME` / `TURN_CREDENTIAL` | *(empty)* | Static TURN login instead of a secret (e.g. a hosted TURN service) |

## Limits
- Every participant sends video to every other participant. That's fine for 2–5 people, but beyond that you'd want an SFU such as LiveKit.
- Room history is kept forever. To clear a room, delete `data/history/<room>.jsonl`. Images are in `data/uploads/`.
