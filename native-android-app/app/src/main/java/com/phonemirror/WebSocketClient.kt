package com.phonemirror

import android.content.Context
import okhttp3.*
import org.json.JSONObject
import org.webrtc.IceCandidate
import org.webrtc.PeerConnection
import org.webrtc.SessionDescription
import java.util.concurrent.Executor

/**
 * Minimal WebSocket signaling client. Connects to the same signaling server
 * used by the web pages (/ws/mirror?room=ROOM&role=host) and relays the
 * WebRTC handshake (offer / answer / ICE).
 */
class WebSocketClient(
    private val context: Context,
    private val room: String,
    private val peerConnection: PeerConnection,
    private val executor: Executor
) {
    private var ws: WebSocket? = null
    private val client = OkHttpClient()

    fun connect() {
        val scheme = "ws" // use "wss" for https deployments
        val host = "10.0.2.2" // Android emulator → host machine; change to your server host on a real device
        val port = 3000
        val url = "$scheme://$host:$port/ws/mirror?room=${room}&role=host"

        val request = Request.Builder().url(url).build()
        ws = client.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                // Host waits for the viewer's offer; no offer needed here.
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                executor.execute { handleMessage(text) }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                t.printStackTrace()
            }
        })
    }

    private fun handleMessage(text: String) {
        val msg = JSONObject(text)
        when (msg.optString("type")) {
            "peer-ready" -> {
                // Viewer will send an offer; nothing to do until it arrives.
            }
            "offer" -> {
                val sdp = msg.getJSONObject("sdp").getString("sdp")
                val desc = SessionDescription(SessionDescription.Type.OFFER, sdp)
                peerConnection.setRemoteDescription(object : SdpObserver {
                    override fun onCreateSuccess(sdp: SessionDescription?) {}
                    override fun onSetSuccess() {
                        peerConnection.createAnswer(object : SdpObserver {
                            override fun onCreateSuccess(answer: SessionDescription?) {
                                peerConnection.setLocalDescription(this, answer)
                            }
                            override fun onSetSuccess() {
                                val a = peerConnection.localDescription
                                send("""{"type":"answer","sdp":{"sdp":"${a?.description}","type":"answer"}}""")
                            }
                            override fun onCreateFailure(error: String?) {}
                            override fun onSetFailure(error: String?) {}
                        }, null)
                    }
                    override fun onCreateFailure(error: String?) {}
                    override fun onSetFailure(error: String?) {}
                }, desc)
            }
            "ice" -> {
                val cand = msg.getJSONObject("candidate")
                val ice = IceCandidate(
                    cand.optString("sdpMid"),
                    cand.optInt("sdpMLineIndex"),
                    cand.optString("candidate")
                )
                peerConnection.addIceCandidate(ice)
            }
        }
    }

    fun sendIceCandidate(candidate: IceCandidate) {
        val json = """{"type":"ice","candidate":{"candidate":"${candidate.sdp}","sdpMid":"${candidate.sdpMid}","sdpMLineIndex":${candidate.sdpMLineIndex}}}"""
        send(json)
    }

    private fun send(text: String) {
        ws?.send(text)
    }

    fun close() {
        ws?.close(1000, "bye")
        client.dispatcher.executorService.shutdown()
    }
}
