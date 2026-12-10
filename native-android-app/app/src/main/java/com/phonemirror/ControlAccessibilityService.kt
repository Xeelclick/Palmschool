package com.phonemirror

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.view.accessibility.AccessibilityEvent
import okhttp3.*
import org.json.JSONObject
import java.util.concurrent.Executors

/**
 * Accessibility service that injects remote taps / swipes / scrolls coming
 * from the viewer (Phone B) into this device's UI, enabling full control.
 */
class ControlAccessibilityService : AccessibilityService() {

    private val executor = Executors.newSingleThreadExecutor()
    private var ws: WebSocket? = null

    override fun onServiceConnected() {
        super.onServiceConnected()
        connectControlChannel()
    }

    private fun connectControlChannel() {
        val scheme = "ws"
        val host = "10.0.2.2"
        val port = 3000
        // Use the same room the capture is using; this example reuses a constant.
        val room = "ROOM"
        val url = "$scheme://$host:$port/ws/mirror?room=${room}&role=host"
        val request = Request.Builder().url(url).build()
        ws = OkHttpClient().newWebSocket(request, object : WebSocketListener() {
            override fun onMessage(webSocket: WebSocket, text: String) {
                executor.execute { handleControl(text) }
            }
        })
    }

    private fun handleControl(text: String) {
        val msg = JSONObject(text)
        when (msg.optString("type")) {
            "pointer" -> {
                val action = msg.optString("action")
                val x = msg.optDouble("x", 0.5).toFloat() * 1080f
                val y = msg.optDouble("y", 0.5).toFloat() * 2400f
                when (action) {
                    "click" -> injectTap(x, y)
                    "down" -> injectTap(x, y)
                    "move" -> {}
                    "up" -> {}
                }
            }
            "text" -> { /* requires per-view input injection; omitted for brevity */ }
        }
    }

    fun injectTap(x: Float, y: Float) {
        val path = Path().apply { moveTo(x, y) }
        val gesture = GestureDescription.Builder()
            .addStroke(GestureDescription.StrokeDescription(path, 0, 80))
            .build()
        dispatchGesture(gesture, null, null)
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {}

    override fun onInterrupt() {}

    override fun onDestroy() {
        ws?.close(1000, "bye")
        executor.shutdown()
        super.onDestroy()
    }
}
