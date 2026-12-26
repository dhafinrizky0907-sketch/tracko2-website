package id.tracko2.tracker

import android.os.Bundle
import android.text.InputType
import android.widget.*

class EnergyActivity : UiActivity() {
    private val engine by lazy { CalculationEngine(this) }
    private val repo by lazy { UsageRepository(this) }
    private val cats = listOf("short", "medium", "long", "published")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        startPage()
        label(page, "CarbsCulator V2", 28, forest, true)
        label(page, "Simulasikan dampak permintaan AI. Hasil berupa estimasi.", 15, muted)
        val box = card()
        val providers = engine.models.map { it.optString("provider") }.distinct().sorted()
        label(box, "Penyedia", 16, forest, true)
        val provider = spinner(box, listOf("Semua") + providers)
        label(box, "Model", 16, forest, true)
        val model = Spinner(this)
        box.addView(model)
        var models = engine.models
        fun updateModels() {
            models = engine.models.filter { provider.selectedItemPosition == 0 || it.optString("provider") == providers[provider.selectedItemPosition - 1] }
            model.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_item, models.map { it.optString("name") }).apply {
                setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item)
            }
            val index = models.indexOfFirst { it.optString("id") == "gpt-4o" }
            if (index >= 0) model.setSelection(index)
        }
        updateModels()
        provider.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onItemSelected(p: android.widget.AdapterView<*>?, v: android.view.View?, pos: Int, id: Long) { updateModels() }
            override fun onNothingSelected(p: android.widget.AdapterView<*>?) {}
        }
        label(box, "Kategori permintaan", 16, forest, true)
        val category = spinner(box, listOf("Pendek · 100 / 300 token", "Menengah · 1.000 / 1.000", "Panjang · 10.000 / 1.500", "Median terpublikasi"))
        label(box, "Klasifikasi dari jumlah token (opsional)", 14, muted)
        val input = EditText(this).apply { hint = "Token input"; inputType = InputType.TYPE_CLASS_NUMBER; box.addView(this) }
        val outputTokens = EditText(this).apply { hint = "Token output"; inputType = InputType.TYPE_CLASS_NUMBER; box.addView(this) }
        button(box, "Pilih kategori terdekat") {
            val key = engine.classify(input.text.toString().toIntOrNull() ?: 0, outputTokens.text.toString().toIntOrNull() ?: 0)
            if (key == null) Toast.makeText(this, "Masukkan dua jumlah token positif.", Toast.LENGTH_SHORT).show()
            else category.setSelection(cats.indexOf(key))
        }
        label(box, "Jumlah permintaan", 16, forest, true)
        val count = EditText(this).apply { inputType = InputType.TYPE_CLASS_NUMBER; setText("1"); box.addView(this) }
        label(box, "Negara skenario", 16, forest, true)
        val countries = engine.countries.sortedBy { it.optString("name") }
        val country = spinner(box, countries.map { "${it.optString("name")} · ${it.optDouble("cif")} g/kWh" })
        country.setSelection(countries.indexOfFirst { it.optString("code") == repo.country() }.coerceAtLeast(0))
        label(box, "Faktor karbon", 16, forest, true)
        val mode = spinner(box, listOf("Negara pilihan", "Profil penyedia"))
        val output = card()
        label(output, "Hasil estimasi", 20, forest, true)
        val result = label(output, "Pilih parameter lalu hitung.", 16, muted)
        var last: org.json.JSONObject? = null
        val save = Button(this).apply { text = "Simpan ke riwayat"; isEnabled = false }
        button(box, "Hitung estimasi") {
            try {
                val n = count.text.toString().toLongOrNull() ?: 0L
                val selected = models[model.selectedItemPosition]
                val o = engine.calculate(selected.getString("id"), cats[category.selectedItemPosition], n,
                    countries[country.selectedItemPosition].getString("code"), if (mode.selectedItemPosition == 1) "provider" else "country")
                last = o
                save.isEnabled = true
                result.text = "Per permintaan ${value(o, "perWh", "Wh")}\nTotal energi ${value(o, "totalKwh", "kWh")}\nEmisi ${value(o, "carbonG", "gCO₂e")}\nAir langsung ${value(o, "directMl", "mL")}\nAir tidak langsung ${value(o, "indirectMl", "mL")}\nTotal air ${value(o, "waterMl", "mL")}\n\nC = (${fmt(o.getDouble("totalWh"))} / 1000) × ${value(o, "cif", "gCO₂e/kWh")}"
                result.alpha = 0f
                result.animate().alpha(1f).setDuration(250).start()
            } catch (e: Exception) {
                last = null; save.isEnabled = false
                result.text = e.message ?: "Perhitungan tidak tersedia."
            }
        }
        output.addView(save)
        save.setOnClickListener {
            last?.let { repo.save(it); save.isEnabled = false; Toast.makeText(this, "Disimpan ke riwayat", Toast.LENGTH_SHORT).show() }
        }
        label(output, "C = (E Wh / 1.000) × CIF. Air langsung = E / PUE × WUE onsite. Air tidak langsung = E × WUE offsite. Scientific Estimate — Not a Direct Measurement.", 13, muted)
    }
}

