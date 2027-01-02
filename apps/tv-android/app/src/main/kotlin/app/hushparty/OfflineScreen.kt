// Shown instead of a blank page when hushparty.app can't be opened, or when the device's browser part is too old for it.
package app.hushparty

import android.annotation.SuppressLint
import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.view.Gravity
import android.view.View
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout

@SuppressLint("ViewConstructor") // only made in code
class OfflineScreen(context: Context, private val onRetry: () -> Unit) : FrameLayout(context) {
    private val title = Look.title(context)
    private val hint = Look.text(context)
    private val again = Look.button(context) { press() }
    private var press = onRetry

    init {
        setBackgroundColor(context.getColor(R.color.page))
        visibility = View.GONE
        layoutDirection = resources.configuration.layoutDirection
        val face = Look.dp(context, 130)
        addView(Look.column(context).apply {
            clipChildren = false
            addView(ImageView(context).apply { setImageResource(R.drawable.logo_face) }, LinearLayout.LayoutParams(face, face))
            val side = Look.dp(context, if (Look.isTv(context)) 72 else 24)
            setPadding(side, 0, side, 0)
            addView(title)
            addView(hint)
            addView(again, LinearLayout.LayoutParams(-2, -2).apply { topMargin = Look.dp(context, 28) })
        }, LayoutParams(-1, -1, Gravity.CENTER))
    }

    fun show() {
        press = onRetry
        val noInternet = !hasInternet()
        title.setText(if (noInternet) R.string.offline_title else R.string.unreachable_title)
        hint.setText(if (noInternet) R.string.offline_hint else R.string.unreachable_hint)
        again.setText(R.string.try_again)
        appear()
    }

    /** "Android System WebView", the part of Android that shows our pages, is from before the site's oldest browser. */
    fun showTooOld(onUpdate: () -> Unit) {
        press = onUpdate
        title.setText(R.string.old_title)
        hint.setText(R.string.old_hint)
        again.setText(R.string.old_update)
        appear()
    }

    private fun appear() {
        if (visibility == View.VISIBLE) return
        visibility = View.VISIBLE
        again.requestFocus()
    }

    fun trying() = again.setText(R.string.trying)

    fun hide() {
        visibility = View.GONE
    }

    private fun hasInternet(): Boolean {
        val manager = context.getSystemService(ConnectivityManager::class.java)
        val network = manager.getNetworkCapabilities(manager.activeNetwork) ?: return false
        return network.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
    }
}
