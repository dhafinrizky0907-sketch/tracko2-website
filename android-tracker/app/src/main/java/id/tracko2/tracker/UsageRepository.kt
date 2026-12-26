package id.tracko2.tracker

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

class UsageRepository(context: Context) {
    private val prefs = context.getSharedPreferences("tracko2-local", Context.MODE_PRIVATE)
    fun history(): JSONArray = try { JSONArray(prefs.getString("history", "[]")) } catch (_: Exception) { JSONArray() }
    @Synchronized fun save(estimate: JSONObject, app: String = "Manual", status: String = "user_reference") {
        val item = JSONObject(estimate.toString()).apply {
            put("id", UUID.randomUUID().toString()); put("timestamp", System.currentTimeMillis())
            put("app", app); put("modelStatus", status)
        }
        val old = history()
        val updated = JSONArray().put(item)
        for (i in 0 until old.length().coerceAtMost(999)) updated.put(old.getJSONObject(i))
        prefs.edit().putString("history", updated.toString()).apply()
    }
    fun clear() { prefs.edit().remove("history").apply() }
    fun country(): String = prefs.getString("country", "IDN") ?: "IDN"
    fun setCountry(code: String) { prefs.edit().putString("country", code).apply() }
    fun monitoring(): Boolean = prefs.getBoolean("monitoring", false)
    fun setMonitoring(value: Boolean) { prefs.edit().putBoolean("monitoring", value).apply() }
    fun notifications(): Boolean = prefs.getBoolean("notifications", false)
    fun setNotifications(value: Boolean) { prefs.edit().putBoolean("notifications", value).apply() }
    fun saveLocation(code: String) { prefs.edit().putString("country", code).putLong("locationUpdated", System.currentTimeMillis()).apply() }
    fun clearAll() { prefs.edit().clear().apply() }
    fun string(key: String): String = prefs.getString(key, "") ?: ""
    fun flagString(key: String, value: String) { prefs.edit().putString(key, value).apply() }
    fun flag(key: String, value: Boolean) { prefs.edit().putBoolean(key, value).apply() }
    fun boolean(key: String): Boolean = prefs.getBoolean(key, false)
    fun number(key: String): Long = prefs.getLong(key, 0)
}
