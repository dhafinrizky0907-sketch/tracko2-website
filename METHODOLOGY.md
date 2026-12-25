# Metodologi TraCkO₂ 2.0

Jalankan `npm ci`, `npm run dev`, lalu buka `/kalkulator.html#ilmiah`. Gunakan `npm test` untuk unit test dan `npm run build` untuk menghasilkan folder `dist/`. Tidak ada dependensi aplikasi tambahan.

## Cakupan estimasi

- **Published reference.** Elsworth et al., bagian 3.1–3.4 dan 4.1–4.2. Untuk N permintaan, gunakan N × (0,24 Wh, 0,03 g CO₂e, 0,26 mL air pendinginan). Energi mencakup fasilitas dan kapasitas menganggur. Faktor karbon menggunakan pendekatan berbasis pasar serta memasukkan komponen Scope 1/3 studi. Air dari pembangkitan listrik dan total lintas jalur tidak tersedia. Penjumlahan nilai median per permintaan adalah skenario.
- **Benchmark.** Regresi GPU dan pendekatan latensi berbasis benchmark dari EcoLogits. P adalah parameter aktif dalam miliar, B = 64, dan T adalah token keluaran. GPU Wh = N_GPU × T × (1,17×10⁻⁶ × exp(−0,0112 B) × P + 4,05×10⁻⁵). Durasi detik = T × (0,000678 P + 0,000312 B + 0,0194). Host Wh = detik / 3600 × 1200 × N_GPU / 8 / B. Profil dense 8B, 32B, 70B merupakan simulasi H100, FP16 dengan bobot dan margin memori 20%, yang jumlah GPU-nya dibulatkan naik ke pangkat dua. Batas mencakup GPU dan alokasi host. Energi produksi model tertutup, pelatihan, jaringan, dan perangkat pengguna berada di luar perhitungan.
- **Wilkins.** Persamaan 6 adalah E_J = α₀ T_input + α₁ T_output + α₂ T_input T_output. Koefisien harus cocok dengan kombinasi model dan sistem pengukuran. Mode ini dinonaktifkan sampai tersedia profil terkalibrasi yang dapat ditelusuri. Konversi J ke Wh adalah pembagian dengan 3600.
- **Lingkungan.** Energi fasilitas = energi TI × PUE. Karbon = kWh fasilitas × g CO₂e/kWh. Air langsung = kWh TI × WUE onsite × 1000, air tidak langsung = kWh fasilitas × WUE offsite × 1000. WUE menyatakan konsumsi dalam L/kWh. Faktor masukan pengguna adalah asumsi simulasi, dengan kolom sumber, lokasi dan tahun. Faktor kosong tetap N/A. Total air memerlukan kedua jalur.
- **Eco Lite.** Aturan lokal menjaga teks sensitif terhadap struktur dan mendeteksi pengulangan instruksi identik. Analisis leksikal membantu meninjau perubahan dan tidak menguji kesetaraan makna. Perkiraan token memakai ceil(byte UTF-8 / 4) sebagai heuristik yang sama pada kedua teks. Jumlah dari penyedia dapat dimasukkan manual. Nilai token keluaran berdasarkan teks tetap estimasi.
- **Perbandingan.** Penghematan sebelum overhead = asli − optimasi. Jika overhead energi fasilitas diisi, kurangi overhead dari selisih. Persentase bersih dibagi energi asli jika lebih besar dari nol. Selisih karbon dan air melaporkan potensi sebelum overhead. Metode benchmark dengan keluaran yang sama serta mode median Gemini tidak dapat mengukur dampak pemendekan input.
- **Riwayat.** Penyimpanan lokal menyimpan metadata dan hasil ketika aktivitas ditandai selesai. Perbandingan tidak masuk riwayat. Akumulasi tiap metrik hanya ditampilkan jika seluruh aktivitas tersimpan memiliki nilai untuk metrik tersebut.

## Kalkulator konsumsi air

Kalkulator memakai keluaran energi CarbsCulator atau simulasi energi per permintaan dalam Wh, kWh, atau joule. Jika energi yang tersedia sudah mencakup fasilitas, energi TI diturunkan dengan membagi PUE. PUE tidak diterapkan dua kali. Konsumsi air listrik dapat dihitung sebagai rata-rata tertimbang intensitas menurut bauran pembangkit. Bobot memakai satuan yang sama, dan intensitas harus berupa konsumsi dalam L/kWh. Simulasi manual tidak ditambahkan ke riwayat. Grafik harian, mingguan, dan bulanan menggunakan catatan yang disimpan melalui konfirmasi aktivitas, dan menandai periode dengan data tidak lengkap sebagai N/A.

Profil contoh Google memakai PUE armada tahun 2024 dan WUE konsumsi air tawar pusat data yang mendukung inferensi. Kedua angka adalah agregat dengan cakupan masing-masing. WUE listrik tidak tersedia pada profil ini. Dasar pemisahan jalur air juga dibahas dalam [Ren (2023), OECD.AI](https://oecd.ai/en/wonk/how-much-water-does-ai-consume) dan [laporan PUE Google](https://www.datacenters.google/efficiency/).

Modul pembanding dapat menghitung selisih air untuk skenario dengan metode yang peka terhadap perubahan keluaran. Biaya optimasi diterapkan hanya jika tersedia. Panel EcoPrompt tetap di luar website sesuai perubahan sebelumnya.

## Referensi

- Wilkins et al. (2024). [Offline Energy-Optimal LLM Serving](https://arxiv.org/abs/2407.04014). HotCarbon · prosiding. Regresi energi terhadap token dan perangkat.
- Luccioni et al. (2024). [Power Hungry Processing](https://doi.org/10.1145/3630106.3658542). ACM FAccT · prosiding. Perbandingan energi lintas tugas AI.
- Berthelot et al. (2024). [Estimating the Environmental Impact of Generative-AI Services Using an LCA-Based Methodology](https://doi.org/10.1016/j.procir.2024.01.098). Procedia CIRP · prosiding. Batas penilaian daur hidup.
- Luccioni et al. (2023). [Estimating the Carbon Footprint of BLOOM](https://www.jmlr.org/beta/papers/v24/23-0069.html). JMLR · jurnal. Emisi pelatihan dan inferensi.
- Poddar et al. (2025). [Towards Sustainable NLP](https://aclanthology.org/2025.naacl-long.632/). NAACL · prosiding. Benchmark energi inferensi.
- Li et al. (2025). [Making AI Less Thirsty](https://doi.org/10.1145/3724499). ACM · jurnal. Air langsung dan air pembangkitan listrik.
- Lei et al. (2025). [The Water Use of Data Center Workloads](https://doi.org/10.1016/j.resconrec.2025.108310). Resources, Conservation and Recycling · jurnal. Faktor konsumsi air pusat data.
- Chung et al. (2025). [The ML.ENERGY Benchmark](https://arxiv.org/abs/2505.06371). NeurIPS Datasets and Benchmarks · prosiding. Sumber benchmark energi untuk EcoLogits.
- Tschand et al. (2025). [MLPerf Power](https://doi.org/10.1109/HPCA61900.2025.00092). IEEE HPCA · prosiding. Pengukuran daya untuk benchmark ML.
- Jiang et al. (2023). [LLMLingua](https://aclanthology.org/2023.emnlp-main.825/). EMNLP · prosiding. Kompresi prompt.
- Pan et al. (2024). [LLMLingua-2](https://aclanthology.org/2024.findings-acl.57/). Findings of ACL · prosiding. Retensi informasi saat kompresi.
- Jiang et al. (2024). [LongLLMLingua](https://aclanthology.org/2024.acl-long.91/). ACL · prosiding. Kompresi konteks panjang.
- Li et al. (2023). [Compressing Context to Enhance Inference Efficiency of Large Language Models](https://aclanthology.org/2023.emnlp-main.391/). EMNLP · prosiding. Deteksi redundansi konteks.
- Feng et al. (2022). [Language-agnostic BERT Sentence Embedding](https://aclanthology.org/2022.acl-long.62/). ACL · prosiding. Embedding multibahasa untuk kajian lanjutan.
- Verdecchia et al. (2023). [A Systematic Review of Green AI](https://doi.org/10.1002/widm.1507). WIREs Data Mining and Knowledge Discovery · jurnal. Konteks riset Green AI.
- Sánchez-Mompó et al. (2025). [Green MLOps to Green GenOps](https://doi.org/10.3390/info16040281). Information · jurnal. Studi konsumsi energi operasi ML.
- Elsworth et al. (2025). [Measuring the Environmental Impact of Delivering AI at Google Scale](https://arxiv.org/html/2508.15734v1). arXiv · preprint v1. Median permintaan teks Gemini Apps.
- EcoLogits. [LLM Inference Methodology](https://ecologits.ai/latest/methodology/llm_inference/). Dokumentasi teknis. Model benchmark GPU, host, batas operasional.
