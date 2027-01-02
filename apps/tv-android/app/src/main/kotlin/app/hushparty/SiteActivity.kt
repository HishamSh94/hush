// What the TV screen (MainActivity) and the phone screen (PhoneActivity) share: a web view showing our website,
// behind an opening screen (the logo face pops in, then fades away once the page has loaded), and our own screen
// when there is no internet. The games live on the website, so new games and fixes need no app update.
package app.hushparty

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.View
import android.view.animation.OvershootInterpolator
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ImageView
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher

abstract class SiteActivity : Activity() {
    /** The page this screen opens. */
    protected abstract val page: String
    /** Added to the browser's description of itself, so the website knows it is inside the app. */
    protected abstract val agent: String
    /** The opening screen stays at least this long. */
    protected abstract val openingMs: Long

    protected lateinit var web: WebView
    private lateinit var opening: View
    private var openedAt = 0L

    private lateinit var offline: OfflineScreen
    private val clock = Handler(Looper.getMainLooper())
    private val retry = Runnable { load() }
    private val tooSlow = Runnable { web.stopLoading(); loadFailed() }
    /** This attempt to open the page went wrong. (Android still reports such a page as "finished".) */
    private var failed = false
    /** Opening the page this screen starts with, not a link inside the site. */
    private var starting = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this).apply {
            setBackgroundColor(getColor(R.color.page))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true // the seat ticket, so it gets its room or seat back
            settings.userAgentString = settings.userAgentString + " $agent/$AGENT_VERSION"
            webViewClient = Client()
            isFocusable = true
            isFocusableInTouchMode = true
        }
        prepare(web)

        opening = FrameLayout(this).apply {
            setBackgroundColor(getColor(R.color.page))
            val size = (resources.displayMetrics.density * 220).toInt()
            addView(ImageView(context).apply {
                setImageResource(R.drawable.logo_face)
                // Android 12+ has just shown the face at 160dp on its own splash: start from that size, so it
                // looks like one picture that pops; older devices start small and invisible.
                val fromSystemSplash = Build.VERSION.SDK_INT >= 31
                scaleX = if (fromSystemSplash) 160f / 220f else 0.4f
                scaleY = scaleX
                alpha = if (fromSystemSplash) 1f else 0f
                animate().scaleX(1f).scaleY(1f).alpha(1f).setStartDelay(150).setDuration(650)
                    .setInterpolator(OvershootInterpolator(2.2f)).start()
            }, FrameLayout.LayoutParams(size, size, android.view.Gravity.CENTER))
        }

        offline = OfflineScreen(this) { offline.trying(); load() }

        val root = FrameLayout(this).apply {
            addView(web, FrameLayout.LayoutParams(-1, -1))
            addView(offline, FrameLayout.LayoutParams(-1, -1))
            addView(opening, FrameLayout.LayoutParams(-1, -1))
        }
        setContentView(root)
        arrange(root)

        openedAt = SystemClock.uptimeMillis()
        load()
    }

    /** Settings only one of the two screens needs, before the page is opened. */
    protected open fun prepare(web: WebView) {}

    /** The start page is open. */
    protected open fun started() {}

    /** A page begins to load: what the page before it asked of the app no longer counts. */
    protected open fun newPage() {}

    /** Where to start, on our site or on the PC's test server: both have the same paths. */
    protected open fun address(usual: String): String = usual

    /** The layout is on the screen: make room for the status bar and so on. */
    protected open fun arrange(root: FrameLayout) {}

    protected fun load() {
        clock.removeCallbacksAndMessages(null)
        if (browserVersion() < OLDEST_BROWSER) {
            failed = true
            web.visibility = View.INVISIBLE
            offline.showTooOld { updateBrowser() }
            closeOpening()
            return
        }
        starting = true
        failed = false
        clock.postDelayed(tooSlow, TOO_SLOW_MS)
        web.loadUrl(startUrl())
    }

    /** The test build can pretend, to see the screen: --ei browser 70 */
    private fun browserVersion(): Int {
        if (isTestBuild && intent.hasExtra("browser")) return intent.getIntExtra("browser", 0)
        // Unknown: try the page.
        return WebView.getCurrentWebViewPackage()?.versionName?.substringBefore('.')?.toIntOrNull() ?: OLDEST_BROWSER
    }

    private fun updateBrowser() {
        val part = WebView.getCurrentWebViewPackage()?.packageName ?: "com.google.android.webview"
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$part")))
        } catch (_: ActivityNotFoundException) {
            // No Play Store on this device: the text says what to update.
        }
    }

    /** The page could not be opened: say why, and keep trying every few seconds. */
    private fun loadFailed() {
        failed = true
        web.visibility = View.INVISIBLE // hides Android's own grey error page
        offline.show()
        closeOpening()
        clock.removeCallbacksAndMessages(null)
        clock.postDelayed(retry, RETRY_MS)
    }

    private fun pageLoaded() {
        if (failed) return
        clock.removeCallbacksAndMessages(null)
        if (starting) {
            starting = false
            web.clearHistory() // Back must not return to a failed page, or to an earlier room
            started()
        }
        if (web.visibility != View.VISIBLE) {
            web.visibility = View.VISIBLE
            offline.hide()
            web.requestFocus()
        }
        closeOpening()
    }

    protected val isTestBuild get() = applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE != 0

    /** Only the test build (never the one on Google Play) may be pointed at the PC's own server, see README.md:
     *  adb shell am start -n app.hushparty/.MainActivity --es url http://10.0.2.2:5173/ */
    private fun startUrl(): String =
        address(intent.getStringExtra("url")?.takeIf { isTestBuild && isHome(Uri.parse(it)) } ?: page)

    /** The PC, as seen from a test device on it (localhost: after "adb reverse"). */
    private fun isHome(url: Uri) = url.scheme == "http" && url.host in setOf("10.0.2.2", "localhost")

    /** Our website (or the PC's test server, in the test build). */
    protected fun isSite(url: Uri) = isOurs(url) || (isTestBuild && isHome(url))

    /** Fades the opening screen away: after the page has loaded (or failed), and never before the logo has had its moment. */
    private fun closeOpening() {
        if (opening.visibility != View.VISIBLE || opening.tag != null) return
        opening.tag = "closing"
        val wait = (openedAt + openingMs - SystemClock.uptimeMillis()).coerceAtLeast(0)
        opening.animate().alpha(0f).setStartDelay(wait).setDuration(350).withEndAction {
            opening.visibility = View.GONE
            if (!failed) web.requestFocus()
        }.start()
    }

    private inner class Client : WebViewClient() {
        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) = newPage()

        override fun onPageFinished(view: WebView, url: String) = pageLoaded()

        // Only the page itself counts; a missing picture or sound is the page's own business.
        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) loadFailed()
        }

        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
            if (request.isForMainFrame && response.statusCode >= 500) loadFailed()
        }

        // An unsafe connection (often: the clock is wrong) is never accepted.
        override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
            handler.cancel()
            if (Uri.parse(error.url).path == Uri.parse(startUrl()).path) loadFailed()
        }

        // Only our own site opens in the app.
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (isSite(request.url)) return false
            otherLink(request.url)
            return true
        }

        // Android took the page's memory away, or the page crashed: start it again (the seat is kept) instead of closing the app.
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            recreate()
            return true
        }
    }

    /** A link to somewhere else than our site. */
    protected open fun otherLink(url: Uri) {}

    override fun onResume() {
        super.onResume()
        web.onResume()
    }

    override fun onPause() {
        web.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        clock.removeCallbacksAndMessages(null)
        web.destroy()
        super.onDestroy()
    }

    /** The Back button, or the Back swipe. */
    protected abstract fun back()

    /** The page is on the screen (not the no-internet screen). */
    protected val pageShown get() = web.visibility == View.VISIBLE

    // Android 13+ sends Back here; older ones call onBackPressed.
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
        const val AGENT_VERSION = "1"
        const val RETRY_MS = 5_000L
        const val TOO_SLOW_MS = 30_000L

        /** The TV page is checked with version 91 (2021), the oldest we could test. */
        const val OLDEST_BROWSER = 90

        fun isOurs(url: Uri): Boolean {
            val host = url.host ?: return false
            return url.scheme == "https" && (host == "hushparty.app" || host.endsWith(".hushparty.app"))
        }
    }
}
