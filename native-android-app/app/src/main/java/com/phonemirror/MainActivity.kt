package com.phonemirror

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast

/**
 * Phone Mirror — native source app (Phone A).
 *
 * Captures the ENTIRE phone screen via MediaProjection and streams it
 * over WebRTC to the web viewer on Phone B. Also exposes an accessibility
 * service so Phone B can tap/control Phone A.
 *
 * Build with Android Studio, install on Phone A, then pair with the web
 * viewer at {SERVER}/mirror/view/ROOM.
 */
class MainActivity : Activity() {

    companion object {
        const val CAPTURE_REQUEST_CODE = 1001
    }

    private var room = ""

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        val roomInput = findViewById<EditText>(R.id.roomInput)
        val startBtn = findViewById<Button>(R.id.startBtn)
        val openAccessibilityBtn = findViewById<Button>(R.id.accessibilityBtn)
        val status = findViewById<TextView>(R.id.status)

        startBtn.setOnClickListener {
            room = roomInput.text.toString().trim()
            if (room.length < 4) {
                Toast.makeText(this, "Enter a room code (4+ characters)", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            startActivityForResult(mpm.createScreenCaptureIntent(), CAPTURE_REQUEST_CODE)
        }

        openAccessibilityBtn.setOnClickListener {
            startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == CAPTURE_REQUEST_CODE && resultCode == RESULT_OK && data != null) {
            val intent = Intent(this, CaptureService::class.java)
            intent.putExtra("resultCode", resultCode)
            intent.putExtra("resultData", data)
            intent.putExtra("room", room)
            startForegroundService(intent)
        }
    }
}
