# Huddle ↔ Forge Suite Integration Contract (`v1`)

This document defines the bridge between **Huddle** and Playtime Studio's native apps (**Forge3D**, **ForgeCut**, **ForgeVector**, **ForgePaint**, **ForgeEngine**, and **Slate**).

## 1. Embedded WebView Bridge (`window.forgeBridge`)

When a Forge app hosts Huddle inside an embedded WebView (WebView2 on Windows, WKWebView on macOS), inject `window.forgeBridge` before `/app.js` executes. Every method is optional—Huddle feature-detects each capability and degrades gracefully in standalone browsers.

```ts
type ForgeAppName = 'Forge3D' | 'ForgeCut' | 'ForgeVector' | 'ForgePaint' | 'ForgeEngine' | 'Slate';

interface ForgeHostBridge {
  /** Protocol version */
  version: 1;

  /** Identifies the host app in Studio Presence, Active Rooms, and Share menus */
  app: ForgeAppName;

  /**
   * Called whenever the user toggles Full Huddle <-> Compact Dock Mode (Ctrl+Shift+H).
   * In 'dock' mode, resize/reposition the WebView to a top-center pill (~540x64px)
   * or enable transparent click-through outside #compact-bar.
   */
  setWindowMode?(mode: 'full' | 'dock'): void;

  /**
   * Called when an employee clicks "Open in Forge3D / ForgeCut / ..." on an asset
   * in the Projects browser. `relPath` is relative to FILES_DIR.
   */
  openAsset?(relPath: string, targetApp: string): Promise<void> | void;

  /**
   * Optional direct viewport capture (bypasses the OS screen picker).
   * Return a MediaStream backed by the active 3D/canvas/timeline viewport.
   */
  startViewportCapture?(): Promise<MediaStream | null>;

  /**
   * Called when another employee clicks "Ring" on this user from Huddle.
   * Show a native toast/overlay inside the Forge app with Accept / Decline.
   */
  showIncomingRing?(fromUser: string, roomSlug: string): void;
}
```

## 2. Socket.IO `/forge` Namespace (Native Clients)

Native Forge apps authenticating with a device Bearer token (`devices.js`) connect to `/forge` with `{ auth: { token, code } }`.

### `forge-hello` (Client → Server)
```json
{
  "room": "rigging-review",
  "name": "James Stout",
  "app": "Forge3D",
  "want": "host",
  "activeFile": "hero_rig_v4.f3d",
  "frame": 142,
  "fps": 24
}
```
- `app` accepts `Forge3D`, `ForgeCut`, `ForgeVector`, `ForgePaint`, `ForgeEngine`, or `Slate` (defaults to `Forge3D` for backwards compatibility).

### `forge-meta` (Client → Server)
Push lightweight state changes (active file switch, playhead frame/fps scrub) to update the Huddle top HUD pill (`#forge-pill`) and People sidebar:
```json
{
  "activeFile": "scene04_cut.fcut",
  "frame": 240,
  "fps": 24
}
```

### `incoming-ring` (Server → Client)
Emitted to both main `/` sockets and `/forge` sockets when a teammate clicks **Ring** in Huddle:
```json
{
  "from": "Alex M.",
  "fromUserId": "sub-or-username",
  "room": "rigging-review",
  "ts": 1765560000000
}
```

## 3. Screen-Share Presets

Huddle's dock share button (`#btn-screen`) provides three modes:
1. **Share Active Forge Viewport** — appears automatically when `window.forgeBridge.startViewportCapture` is defined.
2. **Crisp UI / 3D Viewport** — `30 fps`, `contentHint = 'detail'` (ideal for Forge3D wireframes, ForgeVector, ForgePaint).
3. **Film / Animation** — `60 fps`, `contentHint = 'motion'`, with `echoCancellation: false`, `noiseSuppression: false`, `autoGainControl: false` on the shared audio track for clean ForgeCut playback.
