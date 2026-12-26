package id.tracko2.tracker

import android.Manifest
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.*

class SettingsActivity : UiActivity() {
    private val repo by lazy { UsageRepository(this) }
    private val engine by lazy { CalculationEngine(this) }
    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); draw() }
    private fun draw() {
        startPage()
        label(page, "Pengaturan", 28, forest, true)
        val location = card()
        label(location, "Lokasi skenario", 20, forest, true)
        label(location, "Negara perangkat digunakan sebagai skenario listrik. Lokasi pusat data sebenarnya dapat berbeda.", 14, muted)
        val countries = engine.countries.sortedBy { it.optString("name") }
        val country = spinner(location, countries.map { it.optString("name") })
        country.setSelection(countries.indexOfFirst { it.optString("code") == repo.country() }.coerceAtLeast(0))
        button(location, "Simpan negara manual") {
            repo.setCountry(countries[country.selectedItemPosition].getString("code"))
            repo.flag("autoLocation", false)
            Toast.makeText(this, "Negara disimpan", Toast.LENGTH_SHORT).show()
        }
        button(location, "Perbarui dari lokasi perkiraan") {
            if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED)
                requestPermissions(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION), 1)
            else refreshLocation()
        }
        label(location, "Terakhir diperbarui: ${repo.number("locationUpdated").takeIf { it > 0 }?.let { java.util.Date(it).toString() } ?: "Belum tersedia"}", 13, muted)
        val monitor = card()
        label(monitor, "Pemantauan eksperimental", 20, forest, true)
        label(monitor, "Deteksi eksperimental mengenali label tombol kirim tertentu pada ChatGPT dan Gemini. ID resource terverifikasi dapat diisi jika label tidak tersedia. Jika antarmuka tidak dikenali, gunakan kalkulator manual.", 14, muted)
        val enabled = Switch(this).apply { text = "Izinkan pencatatan klik terkonfigurasi"; isChecked = repo.monitoring()
            setOnCheckedChangeListener { _, checked -> repo.setMonitoring(checked) }
        }
        monitor.addView(enabled)
        val models = listOf("Tidak diketahui") + engine.models.map { it.optString("name") }
        label(monitor, "Model referensi manual", 15, forest, true)
        val model = spinner(monitor, models)
        model.setSelection(engine.models.indexOfFirst { it.optString("id") == repo.string("referenceModel") } + 1)
        label(monitor, "Kategori perkiraan", 15, forest, true)
        val category = spinner(monitor, listOf("Pendek", "Menengah", "Panjang"))
        category.setSelection(listOf("short","medium","long").indexOf(repo.string("referenceCategory")).coerceAtLeast(0))
        val ids = listOf("com.openai.chatgpt", "com.google.android.apps.bard", "com.google.android.googlequicksearchbox")
        val fields = ids.map { pkg ->
            label(monitor, "ID tombol kirim · $pkg", 13, muted)
            EditText(this).apply { hint = "$pkg:id/..."; setSingleLine(); setText(repo.string("sendId:$pkg")); monitor.addView(this) }
        }
        button(monitor, "Simpan konfigurasi monitor") {
            val values = fields.map { it.text.toString().trim() }
            if (values.indices.any { values[it].isNotEmpty() && !AIRequestDetector.validId(ids[it], values[it]) }) {
                Toast.makeText(this, "Gunakan ID resource tombol kirim yang valid.", Toast.LENGTH_LONG).show()
            } else {
                ids.forEachIndexed { i, pkg -> repo.flagString("sendId:$pkg", values[i]) }
                repo.flagString("referenceModel", engine.models.getOrNull(model.selectedItemPosition - 1)?.optString("id") ?: "")
                repo.flagString("referenceCategory", listOf("short","medium","long")[category.selectedItemPosition])
                Toast.makeText(this, "Konfigurasi disimpan", Toast.LENGTH_SHORT).show()
            }
        }
        button(monitor, "Buka aksesibilitas Android") {
            startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        }
        val options = card()
        label(options, "Data dan notifikasi", 20, forest, true)
        options.addView(Switch(this).apply {
            text = "Notifikasi estimasi"; isChecked = repo.notifications()
            setOnCheckedChangeListener { _, checked ->
                repo.setNotifications(checked)
                if (checked && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                    requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 2)
            }
        })
        button(options, "Metodologi dan privasi") {
            startActivity(Intent(this, MethodActivity::class.java))
        }
        button(options, "Hapus seluruh data lokal") {
            AlertDialog.Builder(this).setMessage("Riwayat dan pengaturan lokal akan dihapus.")
                .setNegativeButton("Batal", null).setPositiveButton("Hapus") { _, _ -> repo.clearAll(); draw() }.show()
        }
    }
    private fun refreshLocation() {
        CountryLocationManager.refresh(this) { code ->
            if (code != null && engine.countries.any { it.optString("code") == code }) {
                repo.saveLocation(code)
                repo.flag("autoLocation", true)
                message("Negara diperbarui.")
                draw()
            } else message("Negara tidak ditemukan. Pilih secara manual.")
        }
    }
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 1 && grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) refreshLocation()
        if (requestCode == 2 && grantResults.firstOrNull() != PackageManager.PERMISSION_GRANTED) { repo.setNotifications(false); draw() }
    }
    private fun message(s: String) { Toast.makeText(this, s, Toast.LENGTH_LONG).show() }
}

