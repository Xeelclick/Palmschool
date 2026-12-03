# 📱 Phone Mirroring (Screen Sharing + Remote Control)

This adds **web-based phone mirroring** to your app: phone A shares its screen and phone B
watches it live, with remote tap/scroll/keyboard control.

## How to use it

1. **Start the server** (as usual): `npm run dev`
2. **Phone A (the source):** open a browser and go to `http://YOUR-SERVER/mirror`.
   Tap **"I'm phone A — share my screen (Host)"**. A room code (e.g. `AB12`) is created.
   Allow the screen-sharing permission when prompted.
3. **Phone B (the viewer):** open the same URL on phone B and type in the room code
   (or open `http://YOUR-SERVER/mirror/view/AB12`).
4. Phone B sees phone A's shared screen live. **Tap the video to control phone A**
   (click, drag, scroll), and use the text field to type into phone A.

## What this does (and its honest limits)

| Capability | Status |
|---|---|
| Live video mirror of phone A → phone B | ✅ Works (WebRTC, low latency) |
| Remote tap / clicks / drag / keyboard | ✅ Works — *inside the mirrored web app* |
| Works across internet (not just same Wi-Fi) | ⚠️ Works if your server is publicly reachable; add a TURN server for the most reliable NAT traversal |
| Mirror the **entire** phone screen (home screen, other apps) | ❌ Not possible from a browser — Android only exposes full-screen capture to a native app (see `native-android-app/`) |

### Why "full control" is limited here
A browser page can only capture/share **its own tab** — not the whole phone.
So our remote control taps are forwarded to the host page and dispatched to the element
at those coordinates. That means control works for the web app running *inside* the host
page (same origin), not for unrelated Android apps.

### Want true whole-phone mirror + control?
That needs a small native Android app. We've scaffolded one in **`native-android-app/`**
(MediaProjection for capture + accessibility service for input injection). Open that
folder in **Android Studio**, build it, install it on phone A, and then phone A can mirror
its *entire* screen to the web viewer on phone B with full control.

## Architecture

```
Phone A (host, browser)          Signaling server (ws)          Phone B (viewer, browser)
 ┌───────────────────────┐        ┌─────────────────────┐        ┌───────────────────────┐
 │ getDisplayMedia()     │        │  /ws/mirror?room=  │        │  RTCPeerConnection    │
 │ RTCPeerConnection ◄──┼─WebRTC─┼─ offer/answer/ICE ─┼─WebRTC─┼──► <video> plays stream │
 │ data channel «control»│        │  relays handshakes │        │  data channel «control»│
 └───────────────────────┘        └─────────────────────┘        └───────────────────────┘
```

- **Signaling server:** `mirror-server.ts` (room-based WebSocket relay, attached to your Express server).
- **Host page:** `src/pages/MirrorHost.tsx`
- **Viewer page:** `src/pages/MirrorViewer.tsx`
- **Client helpers:** `src/lib/mirror.ts`
- **Routes:** `/mirror`, `/mirror/host/:room`, `/mirror/view/:room` (in `src/App.tsx`)

## Production notes

- Put your public URL in the signaling connection (it currently derives from `location.host`).
- For reliable internet use across NATs, configure a **TURN server**. Look for `iceServers()` in `src/lib/mirror.ts` and add your TURN credentials there.
- The server uses the `ws` package (already a dependency). If `ws` isn't in your lockfile, run `npm install ws`.
