// The look of the app's own two screens. TV: the night colours; phone: the website's (packages/theme/src/pop.css).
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
    private val PAPER = Color.parseColor("#2b2160")
    private val INK = Color.parseColor("#0b061d")
    private val YELLOW = Color.parseColor("#ffc93c")
    private val ON_TONE = Color.parseColor("#2a1b5c")
    private val TOY_YELLOW = Color.parseColor("#ffd23f")
    private val TOY_YELLOW_EDGE = Color.parseColor("#d39a00")
    private val TOY_INK = Color.parseColor("#10214f")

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

    /** TV: the highlighted button is yellow and a little bigger, so it is clear from the sofa what OK will press. */
    fun button(context: Context, onPress: () -> Unit) = Button(context, null, 0).apply {
        textSize = 22f
        typeface = Typeface.create("sans-serif-black", Typeface.NORMAL)
        isAllCaps = false
        isSingleLine = true
        gravity = Gravity.CENTER
        isClickable = true
        setPadding(dp(context, 32), dp(context, 12), dp(context, 36), dp(context, 16)) // + 4 for the shadow
        setOnClickListener { onPress() }
        if (!isTv(context)) {
            background = toy(context)
            setTextColor(TOY_INK)
            return@apply
        }
        isFocusable = true
        isFocusableInTouchMode = true
        fun paint(focused: Boolean) {
            background = sticker(context, if (focused) YELLOW else PAPER, 99)
            setTextColor(if (focused) ON_TONE else Color.WHITE)
            animate().scaleX(if (focused) 1.06f else 1f).scaleY(if (focused) 1.06f else 1f).setDuration(120).start()
        }
        paint(false)
        setOnFocusChangeListener { _, focused -> paint(focused) }
    }

    fun card(context: Context) = column(context).apply {
        background = sticker(context, PAPER, 28)
        setPadding(dp(context, 44), dp(context, 32), dp(context, 44), dp(context, 32))
    }

    /** The phone's button: a yellow toy on its darker edge. */
    private fun toy(context: Context): LayerDrawable {
        fun shape(colour: Int) = GradientDrawable().apply {
            cornerRadius = dp(context, 18).toFloat()
            setColor(colour)
        }
        return LayerDrawable(arrayOf(shape(TOY_YELLOW_EDGE), shape(TOY_YELLOW))).apply {
            setLayerInset(0, 0, dp(context, 6), 0, 0)
            setLayerInset(1, 0, 0, 0, dp(context, 6))
        }
    }

    /** A filled shape with a dark outline and a hard shadow, like .sticker in pop.css. */
    private fun sticker(context: Context, fill: Int, corner: Int): LayerDrawable {
        val lift = dp(context, 4)
        fun shape(colour: Int) = GradientDrawable().apply {
            cornerRadius = dp(context, corner).toFloat()
            setColor(colour)
            setStroke(dp(context, 3), INK)
        }
        return LayerDrawable(arrayOf(shape(INK), shape(fill))).apply {
            setLayerInset(0, lift, lift, 0, 0)
            setLayerInset(1, 0, 0, lift, lift)
        }
    }
}
