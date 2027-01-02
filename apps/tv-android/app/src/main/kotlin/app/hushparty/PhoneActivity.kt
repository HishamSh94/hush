// The phone screen: the player's page, where you type the room code and play. (The TV screen: MainActivity.kt.)
package app.hushparty

import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Rect
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.FrameLayout
import java.util.Locale

class PhoneActivity : SiteActivity() {
    // With a seat in a party, the website goes straight back to it (apps/controller/src/App.tsx).
    override val page = "https://hushparty.app/join"
    override val agent = "HushPartyPhone"
    override val openingMs = 900L

    private lateinit var root: FrameLayout
    /** The room of the link or QR code that opened the app, until its page is open. */
    private var room: String? = null
    /** Back from Google in the browser: the code that signs this app in, "" when it didn't work out. */
    private var googleCode: String? = null
    private var lyingDown = false
    private var askingPage = false

    override fun onCreate(savedInstanceState: Bundle?) {
        // Only a fresh tap on a link: Android repeats the old one when it brings the app back from the recent apps.
        val again = savedInstanceState != null || intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
        if (!again) read(intent)
        super.onCreate(savedInstanceState)
        // Started on a TV all the same (an app list that shows phone apps): open the TV screen instead.
        if (Look.isTv(this)) {
            startActivity(Intent(this, MainActivity::class.java))
            finish()
        }
    }

    /** A party link, or back from Google, while the app is already open. */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (read(intent)) load()
    }

    /** Is there somewhere to go in this intent? */
    private fun read(intent: Intent): Boolean {
        room = roomIn(intent)
        googleCode = codeIn(intent)
        return room != null || googleCode != null
    }

    /**
     * hushparty://signed-in?code=… from our page in the browser (apps/edge/src/backToApp.ts). Any app can send us this:
     * the server only takes a code that belongs to the trip this app started.
     */
    private fun codeIn(intent: Intent): String? {
        val link = intent.data?.takeIf { intent.action == Intent.ACTION_VIEW && it.scheme == "hushparty" && it.host == "signed-in" } ?: return null
        return link.getQueryParameter("code")?.takeIf { Regex("[A-Za-z0-9_-]{43}").matches(it) } ?: ""
    }

    /** The code in https://hushparty.app/j/ABCD. Any app can send us a link, so nothing else of it is used. */
    private fun roomIn(intent: Intent): String? {
        val link = intent.data?.takeIf { intent.action == Intent.ACTION_VIEW && isOurs(it) } ?: return null
        return Regex("/j/([A-Za-z]{4})/?").matchEntire(link.path ?: "")?.groupValues?.get(1)?.uppercase(Locale.ROOT)
    }

    override fun address(usual: String): String {
        val site = usual.removeSuffix("/join")
        googleCode?.let { return "$site/auth/google/app?code=$it" }
        return room?.let { "$site/j/$it" } ?: usual
    }

    override fun started() {
        room = null
        googleCode = null
    }

    override fun prepare(web: WebView) = web.addJavascriptInterface(Page(), "HushApp")

    /** What the website can ask of the app (packages/sdk/src/phoneApp.ts). Called on another thread than the screen's. */
    private inner class Page {
        /** The room's night mode: the strips behind the clock and the Back bar take the page's colour. */
        @JavascriptInterface
        fun night(on: Boolean) = runOnUiThread { colourBars(if (on) R.color.page_night else R.color.page) }

        /** In a room: a locked phone loses its connection. */
        @JavascriptInterface
        fun awake(on: Boolean) = runOnUiThread { keepAwake(on) }

        /** Goal Rush: the phone is a game pad, held sideways. */
        @JavascriptInterface
        fun sideways(on: Boolean) = runOnUiThread { lieDown(on) }

        /** "Continue with Google": Google refuses its sign-in inside an app. Nothing but our own sign-in link opens here. */
        @JavascriptInterface
        fun google(url: String): Boolean {
            val link = Uri.parse(url)
            if (link.path != "/auth/google" || !isSite(link)) return false
            // The browser's page lies over the app (a "custom tab") and is gone when we come back.
            // A browser that doesn't know these opens it as a normal page.
            val tab = Bundle().apply { putBinder("android.support.customtabs.extra.SESSION", null) }
            return try {
                startActivity(Intent(Intent.ACTION_VIEW, link).putExtras(tab))
                true
            } catch (_: ActivityNotFoundException) {
                false
            }
        }
    }

    override fun newPage() {
        colourBars(R.color.page)
        keepAwake(false)
        lieDown(false)
    }

    private fun keepAwake(on: Boolean) {
        val flag = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        if (on) window.addFlags(flag) else window.clearFlags(flag)
    }

    private fun lieDown(on: Boolean) {
        if (lyingDown == on) return
        lyingDown = on
        requestedOrientation = if (on) ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE else ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        if (Build.VERSION.SDK_INT >= 30) {
            window.insetsController?.apply {
                // A swipe from the edge shows the bars for a moment; the next one is Back.
                systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                if (on) hide(WindowInsets.Type.systemBars()) else show(WindowInsets.Type.systemBars())
            }
        }
        keepThumbs()
    }

    /** Sideways, thumbs slide at the edges of the screen: that must not count as the Back swipe. */
    private fun keepThumbs() {
        if (Build.VERSION.SDK_INT < 29) return
        root.systemGestureExclusionRects = if (lyingDown) listOf(Rect(0, 0, root.width, root.height)) else emptyList()
    }

    /** Android draws apps behind the clock, the Back bar and the keyboard: keep the page clear of them. */
    override fun arrange(root: FrameLayout) {
        this.root = root
        root.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> keepThumbs() }
        colourBars(R.color.page)
        if (Build.VERSION.SDK_INT >= 29) window.isNavigationBarContrastEnforced = false
        if (Build.VERSION.SDK_INT < 30) return // these still keep apps clear by themselves
        window.setDecorFitsSystemWindows(false)
        root.setOnApplyWindowInsetsListener { view, insets ->
            val taken = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
            view.setPadding(taken.left, taken.top, taken.right, taken.bottom)
            WindowInsets.CONSUMED
        }
    }

    @Suppress("DEPRECATION") // Android 14 and older; newer ones show the root's colour
    private fun colourBars(colour: Int) {
        root.setBackgroundColor(getColor(colour))
        window.statusBarColor = getColor(colour)
        window.navigationBarColor = getColor(colour)
    }

    /** Email and other websites open in the phone's own apps. */
    override fun otherLink(url: Uri) {
        val action = when (url.scheme) {
            "mailto" -> Intent.ACTION_SENDTO
            "https" -> Intent.ACTION_VIEW
            else -> return
        }
        try {
            startActivity(Intent(action, url))
        } catch (_: ActivityNotFoundException) {
            // No email app on this phone.
        }
    }

    /**
     * Back: the page may use it itself (close a window, or ask "Leave the room?": apps/controller/src/appBack.ts).
     * Otherwise a page back, and from the first page the app goes to the background.
     */
    override fun back() {
        if (!pageShown) {
            moveTaskToBack(true)
            return
        }
        if (askingPage) return
        askingPage = true
        var answered = false
        fun answer(used: Boolean, frozen: Boolean = false) {
            if (answered) return
            answered = true
            askingPage = false
            if (used || isFinishing || isDestroyed) return
            if (!frozen && web.canGoBack()) web.goBack() else moveTaskToBack(true)
        }
        web.evaluateJavascript("!!(window.hushBack && window.hushBack())") { answer(it == "true") }
        // A frozen page never answers; Back must still work.
        web.postDelayed({ answer(used = false, frozen = true) }, PAGE_ANSWER_MS)
    }

    override fun onPause() {
        CookieManager.getInstance().flush() // stay signed in, also when Android closes the app
        super.onPause()
    }

    private companion object {
        const val PAGE_ANSWER_MS = 700L
    }
}
