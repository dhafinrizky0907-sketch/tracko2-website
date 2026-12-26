package id.tracko2.tracker

import android.os.Bundle
import android.content.Intent
import android.net.Uri

class MethodActivity : UiActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        startPage()
        label(page, "Metodologi ilmiah", 28, forest, true)
        label(page, "Scientific Estimate — Not a Direct Measurement", 15, muted)
        val sections = listOf(
            "Energi" to "Nilai Wh per permintaan berasal dari profil benchmark yang disalin dari CarbsCulator V2. Untuk Jegham, energi fasilitas sudah mencakup PUE. Sumber lain dapat memiliki batas sistem berbeda. Total energi = jumlah × Wh per permintaan.",
            "Klasifikasi" to "Skenario referensi memakai input/output 100/300, 1.000/1.000 dan 10.000/1.500 token. TraCkO₂ memilih jarak log absolut terkecil pada kedua jumlah token. Ini heuristik TraCkO₂, bukan batas kategori dari peneliti. Pemantauan memakai kategori referensi pilihan pengguna.",
            "Karbon" to "C = (E dalam Wh / 1.000) × CIF dalam gCO₂e/kWh. CIF negara menggunakan intensitas pembangkitan listrik Ember 2025 yang dibulatkan satu desimal. Negara perangkat adalah skenario, lokasi pusat data sebenarnya dapat berbeda. Profil penyedia menggunakan faktor benchmark jika tersedia.",
            "Air" to "Air langsung = E / PUE × WUE onsite. Air tidak langsung = E × WUE offsite. Faktor mengikuti profil infrastruktur referensi, bukan lokasi GPS. N/A berarti faktor tidak tersedia.",
            "Privasi" to "Riwayat disimpan di perangkat. Layanan aksesibilitas memeriksa ID resource klik atau label tombol kirim tertentu pada aplikasi yang didukung. Isi percakapan, kata sandi dan koordinat tidak disimpan. Geocoder perangkat dapat menggunakan layanan jaringan untuk menentukan negara.",
            "Keterbatasan" to "ID tombol kirim dapat berubah dan klik tidak menjamin permintaan berhasil dikirim. Model dan token tidak tersedia melalui integrasi otomatis ini. Estimasi awal memakai model dan kategori referensi yang dipilih pengguna. Data center yang sebenarnya belum diketahui."
        )
        sections.forEach { (title, body) -> val c = card(); label(c, title, 19, forest, true); label(c, body, 15, muted) }
        val links = card()
        label(links, "Referensi", 20, forest, true)
        listOf(
            "Jegham dkk. · How Hungry is AI? (2025)" to "https://arxiv.org/html/2505.09598v5",
            "Ember · Yearly Electricity Data" to "https://ember-energy.org/data/yearly-electricity-data/",
            "GHG Protocol · Scope 2" to "https://ghgprotocol.org/scope-2-guidance",
            "Li dkk. · Making AI Less Thirsty" to "https://arxiv.org/abs/2304.03271"
        ).forEach { (title, url) -> button(links, title) {
            try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (_: Exception) {}
        } }
    }
}

