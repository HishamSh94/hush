// The whole TV app: a full-screen web view showing hushparty.app/tv, behind an opening screen
// (the logo face pops in with the "hello" sound, then fades away once the game page has loaded).
// The games live on the website, so new games and fixes need no app update.
package app.hushparty

import android.annotation.SuppressLint
import android.app.Activity
import android.graphics.Color
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.view.WindowManager
import android.view.animation.OvershootInterpolator
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ImageView
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher

class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var opening: View
    private var openedAt = 0L
    private var hello: MediaPlayer? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // A party game: the TV must not dim or start its screensaver mid-game.
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        web = WebView(this).apply {
            setBackgroundColor(NIGHT)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true // the TV's seat ticket, so it gets its room back
            settings.mediaPlaybackRequiresUserGesture = false // game sounds without pressing a button first
            settings.userAgentString = settings.userAgentString + " HushPartyTV/" + BuildConfigVersion
            webViewClient = Client()
            isFocusable = true
            isFocusableInTouchMode = true
        }

        opening = FrameLayout(this).apply {
            setBackgroundColor(NIGHT)
            val size = (resources.displayMetrics.density * 220).toInt()
            addView(ImageView(context).apply {
                setImageResource(R.drawable.logo_face)
                // Android 12+ has just shown the face at 160dp on its own splash: start from that size, so it
                // looks like one picture that pops; older TVs start small and invisible.
                val fromSystemSplash = Build.VERSION.SDK_INT >= 31
                scaleX = if (fromSystemSplash) 160f / 220f else 0.4f
                scaleY = scaleX
                alpha = if (fromSystemSplash) 1f else 0f
                animate().scaleX(1f).scaleY(1f).alpha(1f).setStartDelay(150).setDuration(650)
                    .setInterpolator(OvershootInterpolator(2.2f)).start()
            }, FrameLayout.LayoutParams(size, size, android.view.Gravity.CENTER))
        }

        setContentView(FrameLayout(this).apply {
            addView(web, FrameLayout.LayoutParams(-1, -1))
            addView(opening, FrameLayout.LayoutParams(-1, -1))
        })

        openedAt = SystemClock.uptimeMillis()
        if (savedInstanceState == null) playHello()
        web.loadUrl(startUrl())
    }

    private val isTestBuild get() = applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE != 0

    /** hushparty.app/tv. Only the test build (never the one on Google Play) may be pointed at the PC's dev server:
     *  adb shell am start -n app.hushparty/.MainActivity --es url http://10.0.2.2:5173/ */
    private fun startUrl(): String =
        intent.getStringExtra("url")?.takeIf { isTestBuild && it.startsWith("http://10.0.2.2:") } ?: START_URL

    private fun playHello() {
        hello = MediaPlayer.create(this, R.raw.hello)?.apply {
            setOnCompletionListener { it.release(); if (hello === it) hello = null }
            start()
        }
    }

    /** Fades the opening screen away: after the page has loaded, and never before the logo has had its moment. */
    private fun pageReady() {
        if (opening.visibility != View.VISIBLE || opening.tag != null) return
        opening.tag = "closing"
        val wait = (openedAt + MIN_OPENING_MS - SystemClock.uptimeMillis()).coerceAtLeast(0)
        opening.animate().alpha(0f).setStartDelay(wait).setDuration(350).withEndAction {
            opening.visibility = View.GONE
            web.requestFocus()
        }.start()
    }

    private inner class Client : WebViewClient() {
        override fun onPageFinished(view: WebView, url: String) = pageReady()

        // Only our own site opens in the app; TV apps must not open a web browser (Google's TV rules).
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
            !(isOurs(request.url) || (isTestBuild && request.url.host == "10.0.2.2"))
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
    }

    override fun onPause() {
        web.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        hello?.release()
        hello = null
        web.destroy()
        super.onDestroy()
    }

    /** Back: a page back inside the site if there is one, otherwise leave the app (Google's TV rules). */
    private fun back() {
        if (web.canGoBack()) web.goBack() else finish()
    }

    // Android 13+ sends Back here; older TVs call onBackPressed.
    private val backCallback by lazy { OnBackInvokedCallback { back() } }

    override fun onStart() {
        super.onStart()
        if (Build.VERSION.SDK_INT >= 33) onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback)
    }

    override fun onStop() {
        if (Build.VERSION.SDK_INT >= 33) onBackInvokedDispatcher.unregisterOnBackInvokedCallback(backCallback)
        super.onStop()
    }

    @Deprecated("Android 12 and older only; newer versions use backCallback")
    @Suppress("GestureBackNavigation")
    override fun onBackPressed() = back()

    companion object {
        const val START_URL = "https://hushparty.app/tv"
        const val MIN_OPENING_MS = 1800L
        const val BuildConfigVersion = "1"
        val NIGHT = Color.parseColor("#1a1238") // --cream in night mode (packages/theme/src/pop.css)

        fun isOurs(url: Uri): Boolean {
            val host = url.host ?: return false
            return url.scheme == "https" && (host == "hushparty.app" || host.endsWith(".hushparty.app"))
        }
    }
}
