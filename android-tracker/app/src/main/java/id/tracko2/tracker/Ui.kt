package id.tracko2.tracker

import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.View
import android.widget.*
import java.util.Locale

open class UiActivity : Activity() {
    val forest = Color.rgb(12, 68, 55)
    val ink = Color.rgb(27, 49, 40)
    val muted = Color.rgb(76, 96, 84)
    val paper = Color.rgb(244, 247, 239)
    lateinit var page: LinearLayout
    fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()
    fun startPage() {
        page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(24), dp(20), dp(32))
            setBackgroundColor(paper)
        }
        setContentView(ScrollView(this).apply { addView(page) })
    }
    fun label(parent: LinearLayout, value: String, size: Int = 15, color: Int = ink, bold: Boolean = false): TextView =
        TextView(this).apply {
            text = value; textSize = size.toFloat(); setTextColor(color)
            if (bold) typeface = Typeface.DEFAULT_BOLD
            setPadding(0, dp(5), 0, dp(5)); parent.addView(this)
        }
    fun card(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(16), dp(14), dp(16), dp(14))
        background = GradientDrawable().apply { setColor(Color.WHITE); cornerRadius = dp(16).toFloat() }
        page.addView(this, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(12) })
    }
    fun button(parent: LinearLayout, title: String, action: () -> Unit) {
        parent.addView(Button(this).apply { text = title; isAllCaps = false; setOnClickListener { action() } })
    }
    fun spinner(parent: LinearLayout, values: List<String>): Spinner = Spinner(this).apply {
        adapter = ArrayAdapter(this@UiActivity, android.R.layout.simple_spinner_item, values).apply {
            setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item)
        }
        parent.addView(this)
    }
    fun fmt(n: Double) = String.format(Locale.US, "%.6f", n).trimEnd('0').trimEnd('.')
    fun value(o: org.json.JSONObject, key: String, unit: String): String =
        if (o.isNull(key)) "N/A" else "${fmt(o.optDouble(key))} $unit"
}

