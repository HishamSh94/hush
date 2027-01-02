// The TV screen: hushparty.app/tv, full screen, with the "hello" sound. (The phone screen: PhoneActivity.kt.)
package app.hushparty

import android.media.MediaPlayer
import android.os.Bundle
import android.view.WindowManager
import android.webkit.WebView

class MainActivity : SiteActivity() {
    override val page = "https://hushparty.app/tv"
    override val agent = "HushPartyTV"
    override val openingMs = 1800L

    private var hello: MediaPlayer? = null
    private var leaveQuestion: LeaveQuestion? = null
    private var askingPage = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // A party game: the TV must not dim or start its screensaver mid-game.
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (savedInstanceState == null) playHello()
    }

    override fun prepare(web: WebView) {
        web.settings.mediaPlaybackRequiresUserGesture = false // game sounds without pressing a button first
    }

    // Links to other sites do nothing (otherLink): TV apps must not open a web browser (Google's TV rules).

    private fun playHello() {
        hello = MediaPlayer.create(this, R.raw.hello)?.apply {
            setOnCompletionListener { it.release(); if (hello === it) hello = null }
            start()
        }
    }

    override fun onDestroy() {
        leaveQuestion?.dismiss()
        hello?.release()
        hello = null
        super.onDestroy()
    }

    /**
     * Back: while players are in the room, first asks "Leave the game?". Otherwise a page back inside the site if
     * there is one, or leaves the app straight away (Google's TV rules: Back is not always held up by a question).
     */
    override fun back() {
        if (!pageShown) return finish()
        if (askingPage) return
        askingPage = true
        var answered = false
        fun answer(ask: Boolean, language: String) {
            if (answered) return
            answered = true
            askingPage = false
            if (isFinishing || isDestroyed) return
            if (ask) askToLeave(language) else if (web.canGoBack()) web.goBack() else finish()
        }
        // The page says if anyone would be disturbed, and the room's language (apps/host/src/leaving.ts).
        web.evaluateJavascript("(document.documentElement.dataset.askLeave || 'no') + ' ' + document.documentElement.lang") {
            val (ask, language) = (it.trim('"') + " ").split(" ")
            answer(ask == "yes", language)
        }
        // A frozen page never answers; Back must still work.
        web.postDelayed({ answer(true, resources.configuration.locales[0].language) }, PAGE_ANSWER_MS)
    }

    private fun askToLeave(language: String) {
        if (leaveQuestion?.isShowing == true) return
        leaveQuestion = LeaveQuestion(this, language) { finish() }.also { it.show() }
    }

    private companion object {
        const val PAGE_ANSWER_MS = 500L
    }
}
