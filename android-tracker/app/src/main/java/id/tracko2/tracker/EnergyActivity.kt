package id.tracko2.tracker

import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.text.InputType
import android.view.View
import android.widget.*
import org.json.JSONArray
import java.text.NumberFormat
import java.util.Locale

class EnergyActivity : Activity() {
    private lateinit var page: LinearLayout
    private lateinit var model: Spinner
    private lateinit var country: Spinner
    private lateinit var category: Spinner
    private lateinit var count: EditText
    private lateinit var result: TextView
    private lateinit var formula: TextView
    private val models by lazy { readArray("energy-models.json") }
    private val countries by lazy { readArray("country-cif.json").sortedBy { it.optString("name") } }
    private val categories = listOf("short", "medium", "long", "published")
    private val forest = Color.rgb(16, 63, 53)
    private val muted = Color.rgb(74, 96, 83)

    private fun readArray(name: String): List<org.json.JSONObject> {
        val array = JSONArray(assets.open(name).bufferedReader().use { it.readText() })
        return (0 until array.length()).map { array.getJSONObject(it) }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(24), dp(20), dp(32))
            setBackgroundColor(Color.rgb(245, 248, 242))
        }
        setContentView(ScrollView(this).apply { addView(page) })
        label("CarbsCulator V2", 28, forest, true)
        label("Estimasi energi dan emisi karbon berdasarkan model dan negara.", 15, muted)
        label("Model AI", 16, forest, true)
        model = spinner(models.map { "${it.optString("provider")} · ${it.optString("name")}" })
        model.setSelection(models.indexOfFirst { it.optString("id") == "gpt-4o" }.coerceAtLeast(0))
        label("Panjang permintaan", 16, forest, true)
        category = spinner(listOf("Pendek · 100 / 300 token", "Menengah · 1.000 / 1.000 token", "Panjang · 10.000 / 1.500 token", "Median Gemini Apps"))
        label("Jumlah permintaan", 16, forest, true)
        count = EditText(this).apply { inputType = InputType.TYPE_CLASS_NUMBER; setText("1"); setSelectAllOnFocus(true) }
        page.addView(count)
        label("Negara lokasi pusat data", 16, forest, true)
        country = spinner(countries.map { "${it.optString("name")} · ${it.optDouble("cif")} g CO₂e/kWh (${it.optInt("year")})" })
        country.setSelection(countries.indexOfFirst { it.optString("code") == "IDN" }.coerceAtLeast(0))
        page.addView(Button(this).apply { text = "Hitung energi dan emisi"; setOnClickListener { calculate() } })
        result = label("Pilih parameter lalu hitung.", 19, forest, true)
        formula = label("", 15, muted)
        label("Sumber CIF: BizStats Dashboard · Ember. Energi: Jegham dkk. (2025), Stanford AI Index (2026), Google (2025). Estimasi berdasarkan skenario penelitian.", 13, muted)
    }

    private fun calculate() {
        val n = count.text.toString().toLongOrNull()
        val selected = models[model.selectedItemPosition]
        val key = categories[category.selectedItemPosition]
        val energy = selected.getJSONObject("energy")
        if (n == null || n < 1 || n > 100000000) { result.text = "Masukkan jumlah 1–100.000.000."; formula.text = ""; return }
        if (energy.isNull(key)) { result.text = "Data energi kategori ini tidak tersedia untuk model tersebut (N/A)."; formula.text = ""; return }
        val per = energy.getDouble(key)
        val cif = countries[country.selectedItemPosition].getDouble("cif")
        val totalWh = per * n
        val totalG = totalWh / 1000 * cif
        result.text = "${fmt(totalWh)} Wh · ${fmt(totalG)} g CO₂e"
        formula.text = "Energi per permintaan: ${fmt(per)} Wh\nTotal: ${fmt(totalWh / 1000)} kWh\nCIF: ${fmt(cif)} g CO₂e/kWh\nEmisi = ${fmt(totalWh)} ÷ 1.000 × ${fmt(cif)} = ${fmt(totalG)} g CO₂e"
    }

    private fun fmt(n: Double) = NumberFormat.getNumberInstance(Locale.US).apply { maximumFractionDigits = 8 }.format(n)
    private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()
    private fun label(s: String, size: Int, color: Int, bold: Boolean = false): TextView = TextView(this).apply {
        text = s; textSize = size.toFloat(); setTextColor(color)
        if (bold) typeface = Typeface.DEFAULT_BOLD
        setPadding(0, dp(12), 0, dp(5)); page.addView(this)
    }
    private fun spinner(values: List<String>): Spinner = Spinner(this).apply {
        adapter = ArrayAdapter(this@EnergyActivity, android.R.layout.simple_spinner_item, values).also {
            it.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item)
        }
        page.addView(this, LinearLayout.LayoutParams(-1, -2))
    }
}
