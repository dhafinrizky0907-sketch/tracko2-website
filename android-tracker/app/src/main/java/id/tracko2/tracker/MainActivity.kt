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
            addView(text("TraCkO₂ mengenali aplikasi AI yang dibuka untuk mengelompokkan penggunaan dan menghitung estimasi sesi secara otomatis. Data penggunaan diproses di perangkat.", 15, muted).apply { setPadding(0, dp(10), 0, dp(16)) })
            addView(Button(this@MainActivity).apply {
                text = "Buka pengaturan akses"
                setOnClickListener { startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) }
            })
        }
    }

    private fun showDashboard() {
        val sessions = readSessions()
        // Temporary learning proxy: 0.1 g CO₂e per detected session from the project proposal.
        // A foreground session is not proof that a prompt was sent.
        val estimatedGrams = sessions.size * 0.1
        val totalMinutes = sessions.sumOf { it.minutes }
        val byProvider = sessions.groupBy { it.app.title }
        card().apply {
            addView(text("${fmt(estimatedGrams)} g", 34, Color.rgb(42, 111, 72), true))
            addView(text("ESTIMASI CO₂e · PROXY SESI", 11, muted, true))
            addView(text("${sessions.size} sesi terdeteksi  ·  $totalMinutes menit penggunaan", 14, ink).apply { setPadding(0, dp(12), 0, 0) })
        }
        page.addView(text("Aplikasi yang dikenali", 21, ink, true).apply { setPadding(0, dp(22), 0, dp(8)) })
        if (byProvider.isEmpty()) {
            card().addView(text("Belum ada penggunaan aplikasi AI yang tercatat hari ini. Ringkasan akan diperbarui otomatis saat aplikasi dibuka kembali.", 15, muted))
        }
        providers.forEach { provider ->
            val appSessions = byProvider[provider.title].orEmpty()
            if (appSessions.isNotEmpty()) card().apply {
                addView(LinearLayout(this@MainActivity).apply {
                    orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
                    val dot = View(this@MainActivity).apply { background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(provider.color) } }
                    addView(dot, LinearLayout.LayoutParams(dp(12), dp(12)))
                    val names = LinearLayout(this@MainActivity).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(10), 0, 0, 0) }
                    names.addView(text(provider.title, 18, ink, true))
                    names.addView(text(provider.category, 13, muted))
                    addView(names, LinearLayout.LayoutParams(0, -2, 1f))
                    addView(text("${appSessions.size} sesi", 14, provider.color, true))
                })
                addView(text("${appSessions.sumOf { it.minutes }} menit  ·  estimasi ${fmt(appSessions.size * 0.1)} g CO₂e", 14, muted).apply { setPadding(dp(22), dp(10), 0, 0) })
            }
        }
        page.addView(text("Tentang estimasi", 18, ink, true).apply { setPadding(0, dp(20), 0, dp(7)) })
        page.addView(text("Kategori ditentukan dari nama aplikasi, bukan isi atau tujuan prompt. Estimasi memakai proxy 0,1 g CO₂e per sesi dari faktor prototipe TraCkO₂; sesi aplikasi tidak selalu berarti prompt dikirim. Angka ini bukan pengukuran emisi aktual. Tidak ada konfirmasi per sesi.", 12, muted))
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
