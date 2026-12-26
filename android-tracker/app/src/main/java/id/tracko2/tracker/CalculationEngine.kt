package id.tracko2.tracker

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

class CalculationEngine(private val context: Context) {
    private fun load(name: String): JSONArray = JSONArray(context.assets.open(name).bufferedReader().use { it.readText() })
    val models = load("energy-models.json").let { a -> (0 until a.length()).map { a.getJSONObject(it) } }
    val countries = load("country-cif.json").let { a -> (0 until a.length()).map { a.getJSONObject(it) } }
    val profiles = JSONObject(context.assets.open("environmental-factors.json").bufferedReader().use { it.readText() })
    val scenarios = EstimationMath.scenarios

    // TraCkO₂ heuristic. Log distance gives input and output equal relative weight.
    fun classify(input: Int, output: Int): String? = EstimationMath.classify(input, output)

    fun calculate(modelId: String, category: String, count: Long, countryCode: String, mode: String = "country"): JSONObject {
        require(count in 1..100000000) { "Jumlah permintaan tidak valid." }
        val model = models.find { it.optString("id") == modelId } ?: throw IllegalArgumentException("Model tidak tersedia.")
        val energies = model.getJSONObject("energy")
        require(!energies.isNull(category)) { "Energi untuk kategori ini tidak tersedia." }
        val per = energies.getDouble(category)
        val country = countries.find { it.optString("code") == countryCode }
        val profile = model.optString("profile").let { if (profiles.has(it)) profiles.getJSONObject(it) else null }
        val cif = if (mode == "provider") profile?.optDouble("carbonIntensity") else country?.optDouble("cif")
        val total = per * count
        val direct = profile?.let { EstimationMath.directWater(total, it.getDouble("pue"), it.getDouble("wueOnsite")) }
        val indirect = profile?.let { EstimationMath.indirectWater(total, it.getDouble("wueOffsite")) }
        return JSONObject().apply {
            put("modelId", modelId); put("modelName", model.getString("name")); put("category", category); put("count", count)
            scenarios[category]?.let { put("inputTokens", it.first); put("outputTokens", it.second) }
            put("perWh", per); put("totalWh", total); put("totalKwh", total / 1000)
            put("countryCode", countryCode); put("countryName", country?.optString("name") ?: "Unknown")
            put("year", if (mode == "provider") 2025 else country?.optInt("year") ?: 0)
            put("mode", mode); put("cif", cif ?: JSONObject.NULL)
            put("carbonG", cif?.let { EstimationMath.carbon(total, it) } ?: JSONObject.NULL)
            put("directMl", direct ?: JSONObject.NULL); put("indirectMl", indirect ?: JSONObject.NULL)
            put("waterMl", if (direct != null && indirect != null) direct + indirect else JSONObject.NULL)
            put("source", model.optString("source")); put("status", "scientific_estimate"); put("pueIncluded", model.optString("source") == "jegham")
        }
    }
}
