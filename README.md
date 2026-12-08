# Keuangan Pribadi — Tahap 1

Starter aplikasi web responsif/PWA. Tahap ini mencakup:
- Form masuk dan pendaftaran akun Supabase Auth
- Pencatatan pemasukan dan pengeluaran
- Ringkasan bulanan
- Anggaran kategori yang dapat diubah
- Sinkronisasi transaksi melalui database Supabase
- RLS agar setiap akun hanya dapat mengakses datanya sendiri

## A. Buat project Supabase BARU
Gunakan project terpisah dari project aplikasi lain.
1. Buka https://supabase.com/dashboard
2. Pilih New project.
3. Nama project: `keuangan-pribadi`
4. Buat database password yang kuat dan simpan sendiri.
5. Pilih region terdekat yang tersedia.
6. Setelah project aktif, buka SQL Editor > New query.
7. Salin seluruh isi `supabase-schema.sql`, lalu tekan Run.

## B. Ambil konfigurasi frontend
1. Buka Project Settings > API (atau Data API / API Keys, sesuai tampilan dashboard).
2. Salin Project URL.
3. Salin publishable/anon public key.
4. Buka `app.js`.
5. Ganti:
   - `ISI_SUPABASE_PROJECT_URL` dengan Project URL.
   - `ISI_SUPABASE_PUBLISHABLE_KEY` dengan publishable/anon public key.

Jangan pernah menaruh `service_role` atau secret key di `app.js`, GitHub, atau browser.

## C. Pengaturan Auth
1. Buka Authentication > URL Configuration.
2. Untuk pengembangan lokal, tambahkan URL lokal yang digunakan.
3. Setelah GitHub Pages aktif, set Site URL dan Redirect URLs ke alamat GitHub Pages Anda.
4. Untuk pengujian awal, email confirmation dapat diatur sesuai kebutuhan; lebih aman tetap aktif untuk penggunaan sebenarnya.

## D. Jalankan dan deploy
Aplikasi ini berupa file statis. Untuk uji lokal, gunakan server lokal (misalnya VS Code Live Server), bukan membuka file HTML langsung.
Untuk publikasi, buat repository GitHub baru, unggah seluruh file, lalu aktifkan Settings > Pages > Deploy from a branch > main > /(root).

## E. Uji minimum sebelum dipakai
1. Daftar akun dengan email Anda.
2. Konfirmasi email bila diminta, lalu masuk.
3. Tambahkan satu transaksi uji.
4. Muat ulang halaman dan pastikan transaksi tetap ada.
5. Buka dari perangkat kedua dan masuk dengan akun yang sama.
6. Pastikan transaksi yang sama terlihat.
7. Buat akun uji lain dan pastikan tidak dapat melihat transaksi akun pertama.

## Catatan tahap
Fitur target berikutnya: pengelolaan kewajiban fleksibel, tujuan tabungan, dana darurat, laporan grafik, ekspor CSV/Excel, dan pengaturan profil. Data awal anggaran disediakan sebagai nilai default dan dapat diubah.
