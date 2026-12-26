# TraCkO₂ Android 0.7.0

Prototipe Kotlin untuk estimasi dampak permintaan AI. Hasil adalah estimasi ilmiah dan tidak mengukur pusat data secara langsung.

## Menjalankan

Gunakan JDK 17, Android SDK 35 dan Gradle 8.9. Jalankan `gradle -p android-tracker testDebugUnitTest assembleDebug` dari root repository. APK debug berada di `android-tracker/app/build/outputs/apk/debug/app-debug.apk`.

## Cara mencoba

1. Buka CarbsCulator V2, pilih model, kategori, jumlah, negara dan mode CIF. Hitung lalu simpan untuk melihat hasil di dashboard.
2. Di Pengaturan pilih negara secara manual atau izinkan lokasi perkiraan saat membuka aplikasi. Reverse geocoding dapat memerlukan jaringan. Koordinat tidak disimpan.
3. Pemantauan bersifat opsional. Aktifkan di Pengaturan, lalu aktifkan layanan aksesibilitas Android. Pilih model dan kategori referensi. Pengenalan tombol menggunakan label eksplisit atau ID resource yang sudah diverifikasi untuk versi aplikasi. Tanpa sinyal yang cocok, gunakan pencatatan manual.
4. Notifikasi memerlukan izin Android. Riwayat dan pengaturan dapat dihapus dari Pengaturan.

## Metode

Data energi berasal dari database CarbsCulator V2 pada assets. Nilai Jegham sudah mencakup PUE. Profil sumber lain dapat memiliki batas sistem berbeda. Energi total = jumlah × Wh per permintaan. Karbon = Wh / 1000 × CIF (gCO₂e/kWh). Air langsung = Wh / PUE × WUE onsite dan air tidak langsung = Wh × WUE offsite. Faktor air memakai profil infrastruktur referensi apabila tersedia.

Database negara menggunakan baris Total generation untuk negara/ekonomi pada Ember Yearly Electricity Data 2025, dibulatkan satu desimal. Negara pengguna merupakan skenario dan tidak membuktikan lokasi pusat data. Referensi ada di assets/scientific-references.json.

Klasifikasi memilih jarak log absolut terkecil terhadap pasangan token input/output 100/300, 1000/1000, 10000/1500. Ini heuristik TraCkO₂. Pemantauan memakai kategori pilihan pengguna apabila token aktual tidak tersedia.

## Batasan dan pengujian

Pemantauan klik bersifat eksperimental. Klik dapat gagal mengirim, label dapat berubah, dan tombol lain dapat memiliki label serupa. ID yang dikonfigurasi harus diperiksa pada perangkat. Tidak ada integrasi resmi untuk mengetahui model, token aktual, lokasi server, atau keberhasilan pengiriman. Tidak ada penyimpanan isi percakapan. Riwayat lokal dibatasi 1.000 entri.

Unit test mencakup rumus karbon dan air, klasifikasi serta pencocokan tombol. Pengujian aksesibilitas, izin, geocoder dan notifikasi pada perangkat Android tetap diperlukan. Build CI menjalankan unit test sebelum menghasilkan APK.

Sumber utama

- https://arxiv.org/html/2505.09598v5
- https://ember-energy.org/data/yearly-electricity-data/
- https://ghgprotocol.org/scope-2-guidance
- https://arxiv.org/abs/2304.03271
