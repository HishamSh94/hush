// Shown instead of a blank page when hushparty.app can't be opened.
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
class OfflineScreen(context: Context, onRetry: () -> Unit) : FrameLayout(context) {
    private val title = Look.title(context)
    private val hint = Look.text(context)
    private val again = Look.button(context, onRetry)

    init {
        setBackgroundColor(context.getColor(R.color.page))
        visibility = View.GONE
        layoutDirection = resources.configuration.layoutDirection
        val face = Look.dp(context, 130)
        addView(Look.column(context).apply {
            clipChildren = false
            addView(ImageView(context).apply { setImageResource(R.drawable.logo_face) }, LinearLayout.LayoutParams(face, face))
            if (!Look.isTv(context)) setPadding(Look.dp(context, 24), 0, Look.dp(context, 24), 0)
            addView(title)
            addView(hint)
            addView(again, LinearLayout.LayoutParams(-2, -2).apply { topMargin = Look.dp(context, 28) })
        }, LayoutParams(-1, -1, Gravity.CENTER))
    }

    fun show() {
        val noInternet = !hasInternet()
        title.setText(if (noInternet) R.string.offline_title else R.string.unreachable_title)
        hint.setText(if (noInternet) R.string.offline_hint else R.string.unreachable_hint)
        again.setText(R.string.try_again)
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
