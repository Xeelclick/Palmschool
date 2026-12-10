# Native Android Source App (Optional — full-phone mirror + control)

This is the **Path B** option: a native Android app you can build in **Android Studio**
that lets phone A mirror its **entire** screen (home screen, any app) to the web viewer
on phone B, with full remote tap control.

> You do **not** need this if the web-based mirror (Path A) covers your needs.
> Use this only if you want true whole-phone mirroring, which a browser cannot do.

## Files
- `app/src/main/java/com/phonemirror/MainActivity.kt` — capture prompt + start service
- `app/src/main/java/com/phonemirror/CaptureService.kt` — MediaProjection capture → WebRTC stream
- `app/src/main/java/com/phonemirror/WebSocketClient.kt` — signaling handshake
- `app/src/main/java/com/phonemirror/ControlAccessibilityService.kt` — inject taps/scrolls from viewer
- `app/src/main/res/` — layout, themes, accessibility config
- `app/build.gradle`, `build.gradle`, `settings.gradle.kts`, `gradle.properties`

## How to build & use
1. Install **Android Studio** on a computer.
2. Open this `native-android-app/` folder in Android Studio.
3. Let Gradle sync (it will download the Android SDK + WebRTC library on first build).
4. Connect phone A via USB (enable Developer Options + USB debugging) or build an APK.
5. Press **Run** to install the app on phone A.
6. On phone A: open the app, enter the room code, tap **Start sharing screen**, and allow
   screen capture permission. Also tap **Enable remote control** and enable the accessibility
   service for "Phone Mirror Control".
7. On phone B: open the web viewer `http://YOUR-SERVER/mirror/view/ROOM` to watch and control.

## Important setup steps before building
- In `WebSocketClient.kt` and `ControlAccessibilityService.kt`, set `host` to your server's
  real address (currently `10.0.2.2:3000` for the Android emulator; on a physical phone use
  your computer's LAN IP, e.g. `192.168.1.50`).
- Use `wss://` in the app if your server is served over HTTPS.
- No credentials are bundled; wire up your signaling server address before shipping.

## Dependencies
The build pulls in `org.webrtc:google-webrtc` (WebRTC) and OkHttp (WebSocket). The WebRTC
library is large; ensure you have a stable internet connection for the first Gradle sync.
