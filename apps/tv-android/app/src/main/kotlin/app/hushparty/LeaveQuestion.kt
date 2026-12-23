// "Leave the game?", asked when Back is pressed while players are in the room.
package app.hushparty

import android.app.Activity
import android.app.Dialog
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.os.Build
import android.view.KeyEvent
import android.widget.LinearLayout
import android.window.OnBackInvokedDispatcher
import java.util.Locale

/** `language` is the room's language, which may differ from the TV's own. */
class LeaveQuestion(activity: Activity, language: String, private val onLeave: () -> Unit) :
    Dialog(activity, android.R.style.Theme_Material_Dialog_NoActionBar) {

    init {
        val words = activity.createConfigurationContext(Configuration(activity.resources.configuration).apply {
            setLocale(Locale.forLanguageTag(if (language == "ar") "ar" else "en"))
        })
        val gap = Look.dp(context, 12)
        val stay = Look.button(context) { dismiss() }.apply { text = words.getString(R.string.leave_stay) }
        val go = Look.button(context) { leave() }.apply { text = words.getString(R.string.leave_go) }
        setContentView(Look.card(context).apply {
            layoutDirection = words.resources.configuration.layoutDirection
            clipToPadding = false
            clipChildren = false // the highlighted button is a little bigger than its place
            addView(Look.title(context).apply { text = words.getString(R.string.leave_title) })
            addView(Look.text(context).apply { text = words.getString(R.string.leave_hint) })
            addView(LinearLayout(context).apply {
                clipChildren = false
                addView(stay, LinearLayout.LayoutParams(-2, -2).apply { setMargins(gap, 0, gap, 0) })
                addView(go, LinearLayout.LayoutParams(-2, -2).apply { setMargins(gap, 0, gap, 0) })
            }, LinearLayout.LayoutParams(-2, -2).apply { topMargin = Look.dp(context, 26); bottomMargin = Look.dp(context, 8) })
            addView(Look.text(context).apply { textSize = 16f; text = words.getString(R.string.leave_back) })
        })
        window?.apply {
            setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
            setLayout(Look.dp(context, 600), -2)
            setDimAmount(0.7f)
        }
        setCanceledOnTouchOutside(false)
        stay.requestFocus() // OK pressed by accident keeps the game going

        // Pressing Back again leaves: on a TV, Back must always lead out in the end (Google's TV rules).
        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { leave() }
        }
    }

    // Older TVs. A held-down Back button repeats; only a new press counts.
    override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean =
        if (keyCode == KeyEvent.KEYCODE_BACK && event.repeatCount > 0) true else super.onKeyDown(keyCode, event)

    @Deprecated("Android 12 and older only")
    @Suppress("GestureBackNavigation")
    override fun onBackPressed() = leave()

    private fun leave() {
        dismiss()
        onLeave()
    }
}
