# TraCkO₂ Windows 1.1.0 · Pratinjau

1. Ekstrak ZIP ke folder yang akan digunakan seterusnya dan buka EXE.
2. Pilih negara skenario listrik. Klik **Pakai negara ini untuk pemantauan** untuk memberi izin pencatatan lokal.
3. Dari folder hasil ekstraksi, jalankan `powershell -NoProfile -File .\connect-browser.ps1`. Skrip ini mendaftarkan jalur aplikasi untuk akun Windows yang sedang dipakai.
4. Di Chrome `chrome://extensions` atau Edge `edge://extensions`, aktifkan mode developer, klik **Load unpacked**, dan pilih folder `extension`. Muat ulang tab ChatGPT atau Gemini yang sudah terbuka.
5. Kirim satu permintaan melalui antarmuka yang didukung, lalu lihat **Aktivitas browser**. Tanda **!** pada ikon ekstensi menunjukkan pencatatan gagal atau pemantauan belum aktif.

Ekstensi memakai sinyal tombol Kirim atau Enter yang dikenali. Teks prompt, respons, dan lokasi GPS tidak diambil. Pencatatan bersifat estimasi awal, memakai GPT-4o kategori pendek untuk ChatGPT dan median terpublikasi untuk Gemini. Hasil menggunakan CIF negara pilihan pengguna sebagai skenario jaringan listrik.

Klik **Hentikan pemantauan** untuk menghentikan pencatatan. Untuk melepas integrasi, hapus ekstensi dari browser dan jalankan `powershell -NoProfile -File .\connect-browser.ps1 -Disconnect` dari folder yang sama. Ringkasan disimpan lokal di `%LOCALAPPDATA%\TraCkO2\activity.json`.
