package io.github.ivorisnoob.smoothmotion.sample

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import io.github.ivorisnoob.smoothmotion.media3.FrameInterpolationStatus
import io.github.ivorisnoob.smoothmotion.media3.SmoothMotion
import io.github.ivorisnoob.smoothmotion.media3.describe
import io.github.ivorisnoob.smoothmotion.ui.bindSmoothMotion
import io.github.ivorisnoob.smoothmotion.ui.unbindSmoothMotion

@OptIn(UnstableApi::class)
class SampleActivity : Activity() {
    private lateinit var player: ExoPlayer
    private lateinit var smoothMotion: SmoothMotion
    private lateinit var playerView: PlayerView
    private lateinit var statusLine: TextView
    private lateinit var diagnosticLine: TextView
    private lateinit var toggle: Switch
    private lateinit var targetLine: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        player = ExoPlayer.Builder(this).build()
        smoothMotion = SmoothMotion.install(player, this)
        playerView = PlayerView(this).apply {
            player = this@SampleActivity.player
            bindSmoothMotion(smoothMotion)
        }

        statusLine = TextView(this).apply {
            setTextColor(Color.WHITE)
            textSize = 16f
            text = "Smooth motion: waiting for video"
        }
        diagnosticLine = TextView(this).apply {
            setTextColor(Color.LTGRAY)
            textSize = 12f
            text = "Diagnostics have not been run"
        }
        targetLine = TextView(this).apply {
            setTextColor(Color.WHITE)
            textSize = 14f
        }

        smoothMotion.addListener(object : SmoothMotion.Listener {
            override fun onStatusChanged(status: FrameInterpolationStatus) {
                statusLine.text = "Smooth motion: ${status.describe()}"
            }
        })

        setContentView(layout())
        intent?.data?.let(::play)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        intent.data?.let(::play)
    }

    @Deprecated("Activity result API kept simple for the sample")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == PICK_VIDEO && resultCode == RESULT_OK) data?.data?.let(::play)
    }

    override fun onDestroy() {
        playerView.unbindSmoothMotion()
        playerView.player = null
        smoothMotion.release()
        player.release()
        super.onDestroy()
    }

    private fun play(uri: Uri) {
        player.setMediaItem(MediaItem.fromUri(uri))
        player.prepare()
        player.play()
    }

    private fun layout(): ScrollView {
        toggle = Switch(this).apply {
            text = "Smooth motion (ON/OFF)"
            setTextColor(Color.WHITE)
            isChecked = smoothMotion.enabled
            isEnabled = smoothMotion.isSupported
            setOnCheckedChangeListener { _, on ->
                smoothMotion.enabled = on
                statusLine.text = if (on) "Smooth motion: enabled; waiting for playback" else "Smooth motion: OFF"
            }
        }

        val pick = Button(this).apply {
            text = "Pick a video"
            setOnClickListener {
                @Suppress("DEPRECATION")
                startActivityForResult(
                    Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/*"),
                    PICK_VIDEO
                )
            }
        }
        val diagnose = Button(this).apply {
            text = "Diagnose"
            setOnClickListener {
                diagnosticLine.text = SmoothMotion.diagnose(this@SampleActivity)
            }
        }
        val fps60 = Button(this).apply {
            text = "Output 60"
            setOnClickListener { setTargetFps(60) }
        }
        val fps120 = Button(this).apply {
            text = "Output 120"
            setOnClickListener { setTargetFps(120) }
        }
        val controls = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            addView(toggle)
            addView(pick)
            addView(diagnose)
        }
        val targets = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            addView(fps60)
            addView(fps120)
        }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.BLACK)
            setPadding(24, 24, 24, 24)
            addView(playerView, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
            addView(statusLine, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
            addView(targetLine, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
            addView(diagnosticLine, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
            addView(controls, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
            addView(targets, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        }
        setTargetFps(120)
        return ScrollView(this).apply { addView(content) }
    }

    private fun setTargetFps(fps: Int) {
        smoothMotion.maxFps = fps
        targetLine.text = "Target output cap: ${fps} fps (choose 60 or 120)"
    }

    private companion object {
        const val PICK_VIDEO = 1
    }
}
