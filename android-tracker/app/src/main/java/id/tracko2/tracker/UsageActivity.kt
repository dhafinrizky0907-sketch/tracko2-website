package id.tracko2.tracker

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.provider.Settings

/** Optional legacy foreground-session summary. This does not count AI requests. */
class UsageActivity : UiActivity() {
    private val providers = mapOf(
        "com.openai.chatgpt" to "ChatGPT",
        "com.google.android.apps.bard" to "Gemini",
        "com.google.android.googlequicksearchbox" to "Google / Gemini",
        "com.anthropic.claude" to "Claude",
        "com.microsoft.copilot" to "Copilot",
        "ai.perplexity.app.android" to "Perplexity"
    )
    override fun onResume() { super.onResume(); draw() }
    private fun draw() {
        startPage()
        label(page, "Penggunaan aplikasi", 28, forest, true)
        val ops = getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        @Suppress("DEPRECATION")
        val allowed = ops.checkOpNoThrow("android:get_usage_stats", android.os.Process.myUid(), packageName) == AppOpsManager.MODE_ALLOWED
        if (!allowed) {
            label(page, "Akses opsional untuk ringkasan durasi aplikasi selama 24 jam.", 15, muted)
            button(page, "Buka akses penggunaan") { startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) }
            return
        }
        val end = System.currentTimeMillis()
        val start = end - 86400000L
        val events = (getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager).queryEvents(start, end)
        val event = UsageEvents.Event()
        val open = mutableMapOf<String, Long>()
        val duration = mutableMapOf<String, Long>()
        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            val pkg = event.packageName ?: continue
            if (pkg !in providers) continue
            when (event.eventType) {
                UsageEvents.Event.ACTIVITY_RESUMED -> open.putIfAbsent(pkg, event.timeStamp)
                UsageEvents.Event.ACTIVITY_PAUSED -> open.remove(pkg)?.let { duration[pkg] = (duration[pkg] ?: 0) + (event.timeStamp - it).coerceAtLeast(0) }
            }
        }
        open.forEach { (pkg, began) -> duration[pkg] = (duration[pkg] ?: 0) + (end - began).coerceAtLeast(0) }
        label(page, "Durasi foreground 24 jam terakhir. Durasi tidak menentukan jumlah permintaan.", 15, muted)
        duration.entries.sortedByDescending { it.value }.forEach { (pkg, ms) ->
            val c = card()
            label(c, providers[pkg] ?: pkg, 18, forest, true)
            label(c, "${ms / 60000} menit", 15, muted)
        }
    }
}
