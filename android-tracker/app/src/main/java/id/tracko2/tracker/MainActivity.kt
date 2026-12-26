package id.tracko2.tracker

import android.content.Intent
import android.os.Bundle
import java.text.DateFormat
import java.util.Date
import java.util.Calendar
import org.json.JSONObject
import android.view.View
import android.graphics.drawable.GradientDrawable
import android.widget.LinearLayout

class MainActivity : UiActivity() {
    private val repo by lazy { UsageRepository(this) }
    private val engine by lazy { CalculationEngine(this) }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        draw()
        if (repo.boolean("autoLocation")) CountryLocationManager.refresh(this) { code ->
            if (repo.boolean("autoLocation") && code != null && engine.countries.any { it.optString("code") == code }) {
                repo.saveLocation(code)
                if (!isFinishing && !isDestroyed) draw()
            }
        }
    }
    override fun onResume() { super.onResume(); draw() }
    private fun draw() {
        startPage()
        label(page, "TraCkO₂", 32, forest, true)
        label(page, "Dampak penggunaan AI", 16, muted)
        val history = repo.history()
        val entries = (0 until history.length()).map { history.getJSONObject(it) }
        val midnight = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
        }.timeInMillis
        val today = entries.filter { it.optLong("timestamp") >= midnight }
        val summary = card()
        label(summary, "Hari ini", 22, forest, true)
        fun sum(key: String) = today.filterNot { it.isNull(key) }.sumOf { it.optDouble(key) }
        fun metric(key: String, unit: String) = if (today.isNotEmpty() && today.any { it.isNull(key) }) "${fmt(sum(key))} $unit + N/A" else "${fmt(sum(key))} $unit"
        label(summary, "Karbon · ${metric("carbonG", "gCO₂e")}", 19, ink, true)
        label(summary, "Energi · ${metric("totalWh", "Wh")}")
        label(summary, "Air · ${metric("waterMl", "mL")}")
        label(summary, "Permintaan tercatat · ${today.sumOf { it.optLong("count", 1) }}")
        val country = engine.countries.find { it.optString("code") == repo.country() }
        label(summary, "Skenario negara · ${country?.optString("name") ?: "N/A"}", 15, forest, true)
        label(summary, "CIF · ${country?.optDouble("cif") ?: "N/A"} gCO₂e/kWh · ${country?.optInt("year") ?: ""}", 13, muted)
        label(summary, "Monitoring · ${if (repo.monitoring()) "Diizinkan, perlu layanan dan ID tombol" else "Nonaktif"}", 13, muted)
        button(page, "Buka CarbsCulator V2") { startActivity(Intent(this, EnergyActivity::class.java)) }
        button(page, "Pengaturan") { startActivity(Intent(this, SettingsActivity::class.java)) }
        button(page, "Ringkasan durasi aplikasi") { startActivity(Intent(this, UsageActivity::class.java)) }
        val analytics = card()
        label(analytics, "Ringkasan riwayat", 20, forest, true)
        if (entries.isEmpty()) label(analytics, "Belum ada estimasi tersimpan.", 14, muted)
        val days = entries.groupBy { java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(Date(it.optLong("timestamp"))) }
        val chartDays = days.toSortedMap(reverseOrder()).entries.take(7).reversed()
        listOf("totalWh" to "Energi · Wh", "carbonG" to "Karbon · gCO₂e", "waterMl" to "Air · mL").forEach { (key, title) ->
            if (chartDays.isNotEmpty()) {
                label(analytics, title, 15, forest, true)
                val values = chartDays.map { (_, rows) ->
                    if (rows.any { it.isNull(key) }) null else rows.sumOf { it.optDouble(key, 0.0) }
                }
                val max = values.filterNotNull().maxOrNull() ?: 0.0
                chartDays.forEachIndexed { i, row ->
                    val n = values[i]
                    label(analytics, "${row.key} · ${n?.let { fmt(it) } ?: "N/A"}", 12, muted)
                    val track = LinearLayout(this).apply {
                        background = GradientDrawable().apply { setColor(0xffe3eee5.toInt()); cornerRadius = dp(4).toFloat() }
                        weightSum = 1f
                    }
                    analytics.addView(track, LinearLayout.LayoutParams(-1, dp(7)))
                    if (n != null && max > 0 && n > 0) track.addView(View(this).apply {
                        background = GradientDrawable().apply { setColor(0xff168569.toInt()); cornerRadius = dp(4).toFloat() }
                    }, LinearLayout.LayoutParams(0, -1, (n / max).toFloat()))
                }
            }
        }
        days.toSortedMap(reverseOrder()).entries.take(7).forEach { (day, rows) ->
            val wh = rows.sumOf { it.optDouble("totalWh", 0.0) }
            val carbon = rows.sumOf { it.optDouble("carbonG", 0.0) }
            val water = rows.sumOf { it.optDouble("waterMl", 0.0) }
            label(analytics, "$day · ${rows.sumOf { it.optLong("count", 1) }} permintaan", 15, forest, true)
            label(analytics, "${fmt(wh)} Wh · ${fmt(carbon)} gCO₂e · ${fmt(water)} mL", 13, muted)
        }
        val groups = entries.groupBy { it.optString("modelName", "Unknown") }
        groups.entries.sortedByDescending { it.value.size }.take(5).forEach { (name, rows) ->
            label(analytics, "$name · ${rows.sumOf { it.optLong("count", 1) }} permintaan", 13, muted)
        }
        val distribution = entries.groupBy { it.optString("category", "unknown") }
        distribution.forEach { (category, rows) -> label(analytics, "$category · ${rows.sumOf { it.optLong("count", 1) }}", 13, muted) }
        label(page, "Aktivitas terakhir", 22, forest, true)
        entries.take(100).forEach { showEntry(it) }
        label(page, "Scientific Estimate — Not a Direct Measurement", 13, muted)
    }
    private fun showEntry(o: JSONObject) {
        val box = card()
        label(box, "${o.optString("app")} · ${o.optString("modelName", "Unknown")}", 17, forest, true)
        label(box, DateFormat.getDateTimeInstance().format(Date(o.optLong("timestamp"))), 13, muted)
        label(box, "${o.optString("category")} · ${o.optLong("count", 1)} permintaan · ${o.optString("status")}", 14)
        label(box, "${value(o, "totalWh", "Wh")} · ${value(o, "carbonG", "gCO₂e")} · ${value(o, "waterMl", "mL")}", 14)
        label(box, "${o.optString("countryName", "N/A")} · CIF ${value(o, "cif", "g/kWh")} · ${o.optString("modelStatus")}", 13, muted)
    }
}

