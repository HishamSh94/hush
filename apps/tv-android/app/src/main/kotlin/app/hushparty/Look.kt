// The look of the app's own screens: the website's "Toy box" (packages/theme/src/pop.css), on the TV and on the phone.
package app.hushparty

import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

object Look {
    private val YELLOW = Color.parseColor("#ffd23f")
    private val YELLOW_EDGE = Color.parseColor("#d39a00")
    private val PAPER = Color.parseColor("#ffffff")
    private val PAPER_EDGE = Color.parseColor("#c3cfee")
    private val SHELF = Color.parseColor("#1d43b8")
    private val INK = Color.parseColor("#10214f")

    fun isTv(context: Context) =
        context.resources.configuration.uiMode and Configuration.UI_MODE_TYPE_MASK == Configuration.UI_MODE_TYPE_TELEVISION

    fun dp(context: Context, value: Int) = (context.resources.displayMetrics.density * value).toInt()

    fun column(context: Context) = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
    }

    fun title(context: Context) = TextView(context).apply {
        textSize = if (isTv(context)) 32f else 26f
        setTextColor(Color.WHITE)
        typeface = Typeface.create("sans-serif-black", Typeface.NORMAL)
        gravity = Gravity.CENTER
    }

    fun text(context: Context) = TextView(context).apply {
        textSize = if (isTv(context)) 20f else 17f
        setTextColor(context.getColor(R.color.text_soft))
        gravity = Gravity.CENTER
        maxWidth = dp(context, 560)
        setPadding(0, dp(context, 10), 0, 0)
    }

    /** TV: the highlighted button is yellow and a little bigger, the other one white, so it is clear from the sofa what OK will press. */
    fun button(context: Context, onPress: () -> Unit) = Button(context, null, 0).apply {
        textSize = 22f
        typeface = Typeface.create("sans-serif-black", Typeface.NORMAL)
        isAllCaps = false
        isSingleLine = true
        gravity = Gravity.CENTER
        isClickable = true
        setPadding(dp(context, 32), dp(context, 12), dp(context, 32), dp(context, 18)) // + 6 for the edge
        setTextColor(INK)
        setOnClickListener { onPress() }
        if (!isTv(context)) {
            background = toy(context, YELLOW, YELLOW_EDGE, 18)
            return@apply
        }
        isFocusable = true
        isFocusableInTouchMode = true
        fun paint(focused: Boolean) {
            background = if (focused) toy(context, YELLOW, YELLOW_EDGE, 18) else toy(context, PAPER, PAPER_EDGE, 18)
            animate().scaleX(if (focused) 1.1f else 1f).scaleY(if (focused) 1.1f else 1f).setDuration(120).start()
        }
        paint(false)
        setOnFocusChangeListener { _, focused -> paint(focused) }
    }

    fun card(context: Context) = column(context).apply {
        background = toy(context, SHELF, INK, 28)
        setPadding(dp(context, 44), dp(context, 32), dp(context, 44), dp(context, 38))
    }

    /** A rounded shape standing on its darker edge. */
    private fun toy(context: Context, fill: Int, edge: Int, corner: Int): LayerDrawable {
        fun shape(colour: Int) = GradientDrawable().apply {
            cornerRadius = dp(context, corner).toFloat()
            setColor(colour)
        }
        return LayerDrawable(arrayOf(shape(edge), shape(fill))).apply {
            setLayerInset(0, 0, dp(context, 6), 0, 0)
            setLayerInset(1, 0, 0, 0, dp(context, 6))
        }
    }
}
