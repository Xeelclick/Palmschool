package com.phonemirror

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.IBinder
import org.webrtc.*
import org.webrtc.audio.JavaAudioDeviceModule
import java.util.concurrent.Executors

/**
 * Foreground service that captures the whole screen (MediaProjection) and
 * streams it over WebRTC to the signaling server + viewer.
 */
class CaptureService : Service() {

    private var mediaProjection: MediaProjection? = null
    private var peerConnection: PeerConnection? = null
    private var videoSource: VideoSource? = null
    private val executor = Executors.newSingleThreadExecutor()
    private var signaling: WebSocketClient? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        createChannel()
        val notification: Notification = Notification.Builder(this, "capture")
            .setContentTitle("Phone Mirror")
            .setContentText("Streaming your screen…")
            .setSmallIcon(android.R.drawable.ic_menu_camera)
            .build()
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(1, notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
        } else {
            startForeground(1, notification)
        }

        val resultCode = intent?.getIntExtra("resultCode", 0) ?: 0
        val data = intent?.getParcelableExtra<Intent>("resultData")
        val room = intent?.getStringExtra("room") ?: ""
        val mpm = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        mediaProjection = mpm.getMediaProjection(resultCode, data!!)
        startStreaming(room)
        return START_STICKY
    }

    private fun startStreaming(room: String) {
        PeerConnectionFactory.initialize(PeerConnectionFactory.InitializationOptions.builder(this)
            .setEnableInternalTracer(false).build())
        val factory = PeerConnectionFactory.builder()
            .setVideoEncoderFactory(DefaultVideoEncoderFactory(
                EglBase.create().eglBaseContext, true, true))
            .setVideoDecoderFactory(DefaultVideoDecoderFactory(EglBase.create().eglBaseContext))
            .setAudioDeviceModule(JavaAudioDeviceModule.builder(this).createAudioDeviceModule())
            .createPeerConnectionFactory()

        videoSource = factory.createVideoSource(false)
        val surfaceTextureHelper = SurfaceTextureHelper.create("CaptureThread", EglBase.create().eglBaseContext)
        val screenCapturer = ScreenCapturerAndroid(mediaProjection!!)
        screenCapturer.initialize(surfaceTextureHelper, applicationContext, videoSource!!.capturerObserver)
        screenCapturer.startCapture(720, 1280, 15)

        val config = PeerConnection.RTCConfiguration(listOf(
            PeerConnection.IceServer.builder("stun:stun.l.google.com:19302").createIceServer()
        ))
        peerConnection = factory.createPeerConnection(config, object : PeerConnection.Observer {
            override fun onIceCandidate(candidate: IceCandidate) {
                signaling?.sendIceCandidate(candidate)
            }
            override fun onIceGatheringChange(state: PeerConnection.IceGatheringState) {}
            override fun onIceConnectionChange(state: PeerConnection.IceConnectionState) {}
            override fun onRemovedStream(stream: MediaStream) {}
            override fun onRenegotiationNeeded() {}
            override fun onSignalingChange(state: PeerConnection.SignalingState) {}
            override fun onTrack(transceiver: RtpTransceiver) {}
            override fun onAddStream(stream: MediaStream) {}
            override fun onDataChannel(channel: DataChannel) {}
        })

        val videoTrack = factory.createVideoTrack("screen0", videoSource!!)
        val stream = factory.createLocalMediaStream("stream0")
        stream.addTrack(videoTrack)
        peerConnection?.addStream(stream)

        signaling = WebSocketClient(this, room, peerConnection!!, executor)
        signaling?.connect()
    }

    private fun createChannel() {
        val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(NotificationChannel("capture", "Capture", NotificationManager.IMPORTANCE_LOW))
        }
    }

    override fun onDestroy() {
        peerConnection?.close()
        videoSource?.dispose()
        mediaProjection?.stop()
        signaling?.close()
        executor.shutdown()
        super.onDestroy()
    }
}
