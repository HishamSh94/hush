// The phone screen: the player's page, where you type the room code and play. (The TV screen: MainActivity.kt.)
package app.hushparty

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.WindowInsets
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.FrameLayout

class PhoneActivity : SiteActivity() {
    // With a seat in a party, the website goes straight back to it (apps/controller/src/App.tsx).
    override val page = "https://hushparty.app/join"
    override val agent = "HushPartyPhone"
    override val openingMs = 900L

    private lateinit var root: FrameLayout

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Started on a TV all the same (an app list that shows phone apps): open the TV screen instead.
        if (Look.isTv(this)) {
            startActivity(Intent(this, MainActivity::class.java))
            finish()
        }
    }

    override fun prepare(web: WebView) = web.addJavascriptInterface(Page(), "HushApp")

    /** What the website can tell the app (apps/controller/src/site.ts). Called on another thread than the screen's. */
    private inner class Page {
        /** The room's night mode: the strips behind the clock and the Back bar take the page's colour. */
        @JavascriptInterface
        fun night(on: Boolean) = runOnUiThread { colourBars(if (on) R.color.page_night else R.color.page) }
    }

    /** Android draws apps behind the clock, the Back bar and the keyboard: keep the page clear of them. */
    override fun arrange(root: FrameLayout) {
        this.root = root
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

    /** Back goes a page back; on the first page (or in a room) the app goes to the background and the seat is kept. */
    override fun back() {
        if (pageShown && web.canGoBack()) web.goBack() else moveTaskToBack(true)
    }

    override fun onPause() {
        CookieManager.getInstance().flush() // stay signed in, also when Android closes the app
        super.onPause()
    }
}
