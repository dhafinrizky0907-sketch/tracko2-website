package id.tracko2.tracker

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import android.os.SystemClock

/** Experimental adapter. Only explicitly configured send resource IDs are accepted. */
object AIRequestDetector {
    fun validId(pkg: String, id: String): Boolean =
        id.startsWith(pkg + ":id/") && Regex("[a-zA-Z0-9_]*(send|submit)[a-zA-Z0-9_]*", RegexOption.IGNORE_CASE)
            .matches(id.substringAfter(":id/"))
    fun matches(pkg: String, id: String?, configured: String): Boolean =
        id != null && configured.isNotEmpty() && validId(pkg, configured) && id == configured
    fun isSendButton(className: String?, description: String?): Boolean {
        if (className !in setOf("android.widget.Button", "android.widget.ImageButton")) return false
        return description?.trim()?.lowercase(java.util.Locale.ROOT) in
            setOf("send message", "send prompt", "kirim pesan", "kirim prompt")
    }
}

class AIMonitorService : AccessibilityService() {
    private val repo by lazy { UsageRepository(this) }
    private val engine by lazy { CalculationEngine(this) }
    private var lastAt = 0L
    private var lastKey = ""
    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null || event.eventType != AccessibilityEvent.TYPE_VIEW_CLICKED || !repo.monitoring()) return
        val pkg = event.packageName?.toString() ?: return
        val allowed = setOf("com.openai.chatgpt", "com.google.android.apps.bard", "com.google.android.googlequicksearchbox")
        if (pkg !in allowed) return
        val source = event.source ?: return
        val id = try { source.viewIdResourceName } finally { @Suppress("DEPRECATION") source.recycle() }
        val configured = repo.string("sendId:$pkg")
        val buttonClass = event.className?.toString()
        val explicitButton = configured.isEmpty() && pkg != "com.google.android.googlequicksearchbox" &&
            buttonClass in setOf("android.widget.Button", "android.widget.ImageButton") &&
            AIRequestDetector.isSendButton(buttonClass, event.contentDescription?.toString())
        if (!AIRequestDetector.matches(pkg, id, configured) && !(configured.isEmpty() && explicitButton)) return
        val now = SystemClock.elapsedRealtime()
        if (lastKey == "$pkg:$id" && now - lastAt < 1500) return
        lastKey = "$pkg:$id"; lastAt = now
        val model = repo.string("referenceModel")
        val app = if (pkg == "com.openai.chatgpt") "ChatGPT" else "Gemini"
        if (model.isEmpty()) {
            repo.save(org.json.JSONObject().apply { put("status", "preliminary"); put("modelName", "Unknown"); put("category", "unknown") }, app, "unknown")
            return
        }
        val category = repo.string("referenceCategory").ifEmpty { "short" }
        val estimate = try { engine.calculate(model, category, 1, repo.country()) } catch (_: Exception) { return }
        estimate.put("status", "preliminary")
        val pair = engine.scenarios[category]
        if (pair != null) { estimate.put("inputTokens", pair.first); estimate.put("outputTokens", pair.second) }
        repo.save(estimate, app, "user_reference")
        if (repo.notifications()) NotificationHelper.show(this, estimate)
    }
    override fun onInterrupt() {}
}

