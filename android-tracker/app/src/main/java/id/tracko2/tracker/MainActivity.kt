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
private data class ActivityKind(val key: String, val title: String, val description: String, val grams: Double)

class MainActivity : Activity() {
    private val activityKinds = listOf(
        ActivityKind("chat", "Tanya jawab singkat", "Pertanyaan atau jawaban pendek", 0.1),
        ActivityKind("summary", "Merangkum teks", "Ringkasan dari bacaan", 0.4),
        ActivityKind("long", "Teks panjang · esai / KTI", "Draf tulisan panjang", 2.0),
        ActivityKind("image", "Membuat gambar", "Satu hasil gambar AI", 4.5)
    )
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

    private fun dayKey() = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    private fun count(kind: ActivityKind): Int = getPreferences(Context.MODE_PRIVATE).getInt("${dayKey()}_${kind.key}", 0)
    private fun setCount(kind: ActivityKind, value: Int) {
        getPreferences(Context.MODE_PRIVATE).edit().putInt("${dayKey()}_${kind.key}", value.coerceAtLeast(0)).apply()
        render()
    }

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
            addView(text("TraCkO₂ mengenali aplikasi AI yang dibuka. Untuk menghitung emisi, catat jenis aktivitas pada bagian kategori; akses penggunaan tidak dapat membaca isi atau jenis prompt. Data penggunaan diproses di perangkat.", 15, muted).apply { setPadding(0, dp(10), 0, dp(16)) })
            addView(Button(this@MainActivity).apply {
                text = "Buka pengaturan akses"
                setOnClickListener { startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) }
            })
        }
    }

    private fun showDashboard() {
        val sessions = readSessions()
        val activityCounts = activityKinds.associateWith { count(it) }
        val estimatedGrams = activityKinds.sumOf { (activityCounts[it] ?: 0) * it.grams }
        val totalMinutes = sessions.sumOf { it.minutes }
        val byProvider = sessions.groupBy { it.app.title }
        card().apply {
            addView(text("${fmt(estimatedGrams)} g", 34, Color.rgb(42, 111, 72), true))
            addView(text("ESTIMASI CO₂e · AKTIVITAS HARI INI", 11, muted, true))
            addView(text("${sessions.size} sesi aplikasi terdeteksi · $totalMinutes menit. Sesi tidak otomatis dihitung sebagai prompt.", 14, ink).apply { setPadding(0, dp(12), 0, 0) })
        }
        page.addView(text("Catat aktivitas AI", 21, ink, true).apply { setPadding(0, dp(18), 0, dp(4)) })
        page.addView(text("Pilih kategori untuk setiap aktivitas. Jumlah tersimpan di perangkat dan direset otomatis setiap hari.", 13, muted).apply { setPadding(0, 0, 0, dp(10)) })
        activityKinds.forEach { kind ->
            val qty = activityCounts[kind] ?: 0
            card().apply {
                addView(LinearLayout(this@MainActivity).apply {
                    orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
                    val labels = LinearLayout(this@MainActivity).apply { orientation = LinearLayout.VERTICAL }
                    labels.addView(text(kind.title, 16, ink, true))
                    labels.addView(text("${kind.description} · ${fmt(kind.grams)} g CO₂e", 12, muted))
                    addView(labels, LinearLayout.LayoutParams(0, -2, 1f))
                    addView(Button(this@MainActivity).apply { text = "−"; contentDescription = "Kurangi ${kind.title}"; setOnClickListener { setCount(kind, qty - 1) } })
                    addView(text(qty.toString(), 16, ink, true).apply { gravity = Gravity.CENTER; setPadding(dp(12), 0, dp(12), 0) })
                    addView(Button(this@MainActivity).apply { text = "+"; contentDescription = "Tambah ${kind.title}"; setOnClickListener { setCount(kind, qty + 1) } })
                })
                addView(text("Subtotal ${fmt(qty * kind.grams)} g CO₂e", 12, Color.rgb(42, 111, 72), true).apply { setPadding(0, dp(8), 0, 0) })
            }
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
                addView(text("${appSessions.sumOf { it.minutes }} menit digunakan · emisi dihitung dari kategori aktivitas di atas", 13, muted).apply { setPadding(dp(22), dp(10), 0, 0) })
            }
        }
        page.addView(text("Tentang estimasi", 18, ink, true).apply { setPadding(0, dp(20), 0, dp(7)) })
        page.addView(text("Faktor prototipe: tanya jawab singkat 0,1 g; merangkum teks 0,4 g; teks panjang (esai/KTI) 2,0 g; membuat gambar 4,5 g CO₂e per aktivitas. Kategori dicatat oleh pengguna karena Android hanya melaporkan aplikasi dan durasi, bukan isi prompt. Angka merupakan estimasi pembelajaran, bukan pengukuran emisi aktual.", 12, muted))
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
