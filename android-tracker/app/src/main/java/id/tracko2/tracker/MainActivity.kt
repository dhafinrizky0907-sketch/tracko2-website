package id.tracko2.tracker

import android.app.Activity
import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** An app is classified by provider; Android does not expose which kind of prompt was sent. */
private data class AiProvider(val title: String, val category: String, val packages: Set<String>, val color: Int)
private data class Session(val app: AiProvider, val minutes: Long, val startedAt: Long)

class MainActivity : Activity() {
    private val providers = listOf(
        AiProvider("ChatGPT", "Asisten AI · teks dan multimodal", setOf("com.openai.chatgpt"), Color.rgb(28, 111, 83)),
        AiProvider("Gemini", "Asisten AI · teks dan multimodal", setOf("com.google.android.googlequicksearchbox", "com.google.android.apps.bard"), Color.rgb(70, 99, 170)),
        AiProvider("Claude", "Asisten AI · teks", setOf("com.anthropic.claude"), Color.rgb(178, 105, 62)),
        AiProvider("Copilot", "Asisten AI · teks dan multimodal", setOf("com.microsoft.copilot"), Color.rgb(113, 85, 172)),
        AiProvider("Perplexity", "Pencarian berbantuan AI", setOf("ai.perplexity.app.android"), Color.rgb(26, 126, 133))
    )
    private val ink = Color.rgb(31, 49, 40)
    private val muted = Color.rgb(105, 117, 105)
    private val paper = Color.rgb(247, 246, 238)
    private lateinit var page: LinearLayout


    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); render() }
    override fun onResume() { super.onResume(); if (::page.isInitialized) render() }

    private fun hasUsageAccess(): Boolean {
        val ops = getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        @Suppress("DEPRECATION")
        return ops.checkOpNoThrow("android:get_usage_stats", android.os.Process.myUid(), packageName) == AppOpsManager.MODE_ALLOWED
    }

    /** Foreground sessions are deduplicated and clipped to the latest 24 hours. */
    private fun readSessions(): List<Session> {
        val end = System.currentTimeMillis()
        val start = end - 24 * 60 * 60 * 1000L
        val events = (getSystemService(USAGE_STATS_SERVICE) as UsageStatsManager).queryEvents(start, end)
        val event = UsageEvents.Event()
        val open = mutableMapOf<String, Long>()
        val sessions = mutableListOf<Session>()
        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            val provider = providers.firstOrNull { event.packageName in it.packages } ?: continue
            when (event.eventType) {
                UsageEvents.Event.ACTIVITY_RESUMED, UsageEvents.Event.MOVE_TO_FOREGROUND -> open.putIfAbsent(event.packageName, event.timeStamp)
                UsageEvents.Event.ACTIVITY_PAUSED, UsageEvents.Event.MOVE_TO_BACKGROUND -> {
                    val began = open.remove(event.packageName) ?: continue
                    val mins = ((event.timeStamp - began).coerceAtLeast(0L) / 60_000L).coerceAtLeast(1L)
                    sessions += Session(provider, mins, began)
                }
            }
        }
        open.forEach { (pkg, began) -> providers.firstOrNull { pkg in it.packages }?.let {
            sessions += Session(it, ((end - began).coerceAtLeast(0L) / 60_000L).coerceAtLeast(1L), began)
        } }
        return sessions.sortedByDescending { it.startedAt }
    }

    private fun render() {
        page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(22), dp(28), dp(22), dp(28))
            setBackgroundColor(paper)
        }
        page.addView(text("TraCkO₂", 30, ink, true))
        page.addView(text("JEJAK DIGITAL · 24 JAM TERAKHIR", 11, muted, true).apply { setPadding(0, dp(5), 0, dp(18)) })
        if (!hasUsageAccess()) showPermissionCard() else showDashboard()
        setContentView(ScrollView(this).apply { isFillViewport = true; addView(page) })
    }

    private fun showPermissionCard() {
        card().apply {
            addView(text("Aktifkan deteksi penggunaan", 20, ink, true))
            addView(text("TraCkO₂ mengenali aplikasi AI yang dibuka. Akses penggunaan tidak membaca isi atau jenis permintaan. Data penggunaan diproses di perangkat.", 15, muted).apply { setPadding(0, dp(10), 0, dp(16)) })
            addView(Button(this@MainActivity).apply {
                text = "Buka pengaturan akses"
                setOnClickListener { startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) }
            })
        }
        page.addView(Button(this).apply {
            text = "Buka CarbsCulator V2"
            setOnClickListener { startActivity(Intent(this@MainActivity, EnergyActivity::class.java)) }
        })
    }

    private fun showDashboard() {
        val sessions = readSessions()
        card().apply {
            addView(text("Riwayat penggunaan AI", 20, ink, true))
            addView(text("${sessions.size} sesi terdeteksi dalam 24 jam terakhir.", 14, muted))
        }
        sessions.groupBy { it.app.title }.forEach { (name, entries) ->
            card().apply {
                addView(text(name, 18, ink, true))
                addView(text("${entries.size} sesi · ${entries.sumOf { it.minutes }} menit", 14, muted))
            }
        }
        card().apply {
            addView(text("CarbsCulator V2", 22, ink, true))
            addView(text("Estimasi energi dan emisi berdasarkan model, jumlah permintaan, serta negara pusat data.", 15, muted).apply { setPadding(0, dp(8), 0, dp(12)) })
            addView(Button(this@MainActivity).apply {
                text = "Buka kalkulator"
                setOnClickListener { startActivity(Intent(this@MainActivity, EnergyActivity::class.java)) }
            })
        }
        page.addView(text("Android mendeteksi aplikasi dan durasi penggunaan. Jumlah dan panjang permintaan diisi di kalkulator karena Android tidak menyediakan isi prompt.", 13, muted))
    }
    private fun card(): LinearLayout {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; setPadding(dp(17), dp(16), dp(17), dp(16))
            background = GradientDrawable().apply { setColor(Color.WHITE); cornerRadius = dp(18).toFloat() }
        }
        val params = LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(11) }
        page.addView(box, params)
        return box
    }

    private fun text(value: String, size: Int, color: Int, bold: Boolean = false) = TextView(this).apply {
        text = value; textSize = size.toFloat(); setTextColor(color); if (bold) typeface = Typeface.DEFAULT_BOLD
    }
    private fun fmt(value: Double) = String.format(Locale("id", "ID"), "%.1f", value)
    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
}
