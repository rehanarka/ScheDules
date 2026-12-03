# Jadwalin 🗓️

Website manajemen jadwal mingguan: jadwal tetap dikunci, jadwal tambahan digeser otomatis oleh AI supaya tidak bentrok. Kalau AI tidak tersedia, ada mesin penjadwal lokal sebagai fallback sehingga aplikasi tetap jalan.

## Fitur

- Grid mingguan Senin–Minggu × 24 jam dengan tampilan "paper planner" yang tenang: warna kategori lembut, angka tabular, dan hierarki jelas.
- Dua jenis jadwal:
  - **Tetap (fixed)** — tidak ikut disusun rutin, tetapi bisa **digeser saat bentrok** (opsional, bisa dikunci total per jadwal).
  - **Tambahan (flexible)** — punya prioritas + jendela waktu (hari & jam) dan boleh digeser.
- **Resolusi bentrok**: kalau dua jadwal tetap bertabrakan, planner/AI menawarkan pemindahan blok yang paling kecil gangguannya (durasi tetap, hari sama diutamakan) dan menandainya sebagai perubahan jadwal tetap. Kalau semua dikunci, muncul peringatan untuk membuka salah satunya.
- Tambah jadwal dengan klik area kosong di grid, atau tombol **Tambah jadwal**.
- Tambah jadwal memakai **jam mulai – jam selesai** (bukan durasi menit). Tiap slot tambahan punya jam mulai/selesai sendiri, jadi durasi bisa beda per hari.
- **Shift kerja**: saat kategori Kerja dipilih, tersedia preset **Pagi (06–14), Siang (14–22), Malam (22–06), Kantor (09–17)**. Preset otomatis membuat jadwal **tetap dan terkunci** (`allowMove=false`), jadi AI tidak memindahkannya; centang “Boleh digeser saat bentrok” bila ingin bisa digeser saat konflik. Shift kerja juga tidak bisa di-drag di grid—ubah lewat form.
- **Shift malam** didukung: jika jam selesai lebih kecil dari jam mulai (misal 22.00–06.00), jadwal dianggap melewati tengah malam dan tampil sebagai dua segmen—malam di hari mulai, lanjutan (↪) di hari berikutnya. Planner, deteksi bentrok, dan insight menghitung kedua segmen.
- Khusus shift **Minggu malam**, segmen lanjutan muncul di kolom **Senin** dengan label “dari Minggu”. Pada template mingguan berulang, kolom Senin itu mewakili Senin setelah Minggu tersebut; label dipakai agar tidak tertukar dengan Senin di awal grid.
- **Input massal**: di form tambah jadwal ada bagian “Tambah ke hari atau jam lain” dengan preset **Senin–Jumat** / **Setiap hari**, jadi kerja atau kuliah berulang cukup dibuat sekali.
- **Prompt custom ke AI** di panel kanan: tulis permintaan bebas, contoh “Kosongkan jadwal saya hari Kamis di jam 13.00” atau “Tambah jadwal kerja hari Senin jam 9 sampai 16”. Enter mengirim, Shift+Enter membuat baris baru. AI/parser bisa **menggeser, menghapus, atau menambah** jadwal, dan hasilnya selalu ditampilkan sebagai opsi dulu. Arahan cepat (Lebih senggang, Pagi fokus, Bebas malam, Akhir pekan) juga tersedia. Perintah tambah/hapus sederhana diproses parser lokal tanpa memanggil AI; permintaan di luar topik jadwal ditolak tanpa mengubah apa pun. Panel dibatasi setinggi grid jadwal agar tetap rapi.
- **Susun ulang otomatis**: setiap kali kamu menambah jadwal baru (atau menyimpan jadwal tetap), AI langsung menyusun ulang jadwal tambahan dan menampilkan 3 opsi:
  - **Pagi Fokus** — selesaikan lebih awal.
  - **Seimbang** — sebaran rata, isi celah, hindari hari terlalu padat.
  - **Sore Santai** — renggang, ada jeda antar kegiatan.
- Pratinjau perubahan (dari → ke) sebelum memilih: klik **Pakai opsi ini**.
- Deteksi bentrok real-time (cincin merah + badge "bentrok").
- Drag & drop jadwal tambahan antar hari/jam.
- Garis waktu "sekarang" di hari ini, auto-scroll ke kegiatan pertama hari ini.
- **Menu Jadwal / Insight / Pengaturan** lewat navigasi di bawah header.
- **Insight** menghitung status hari ini (kosong, longgar, seimbang, padat), jam terjadwal/kosong, jeda terpanjang, hari tersibuk/paling longgar, bentrok, saran istirahat, dan kalimat penyemangat. Ringkasannya juga muncul sebagai banner di halaman Jadwal.
- **Auth + database**: login email/kata sandi lewat Supabase Auth; jadwal disimpan di Postgres dengan Row Level Security per user. Tanpa kredensial Supabase, aplikasi otomatis memakai `localStorage` (mode lokal) dan tetap bisa dipakai.
- Riwayat rekomendasi disimpan di tabel `plan_runs` (instruksi, model, opsi, opsi yang dipilih) sebagai bahan evaluasi dan pengembangan preferensi.
- Responsif: 7 kolom di desktop, tab harian di mobile.

## Menjalankan

```bash
npm install
npm run dev
```

Buka http://localhost:3000.

### Mengaktifkan AI

Aplikasi memanggil API yang kompatibel dengan OpenAI Chat Completions. Buat `.env.local`:

```bash
AI_API_KEY=sk-...
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```

Contoh provider lain:

```bash
# Google Gemini (OpenAI-compatible)
AI_API_KEY=AIza...
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
AI_MODEL=gemini-3.8-flash          # cek nama model terbaru di Google AI Studio
AI_REASONING_EFFORT=low            # opsional: percepat model "thinking"

# OpenRouter
AI_API_KEY=sk-or-...
AI_BASE_URL=https://openrouter.ai/api/v1
AI_MODEL=google/gemini-2.5-flash

# Groq
AI_API_KEY=gsk_...
AI_BASE_URL=https://api.groq.com/openai/v1
AI_MODEL=llama-3.1-70b-versatile

# Ollama lokal (tanpa key, isi dummy)
AI_API_KEY=ollama
AI_BASE_URL=http://localhost:11434/v1
AI_MODEL=llama3.1
```

Timeout request AI default 90 detik dan bisa diubah lewat `AI_TIMEOUT_MS`. Kalau modelnya reasoning-heavy (Gemini 2.5+, o-series), set `AI_REASONING_EFFORT=low` supaya lebih cepat. Kalau AI tetap gagal/timeout, sheet tetap terisi 3 opsi dari planner lokal beserta pesan errornya.

Tanpa `AI_API_KEY`, badge header menampilkan **mode lokal** dan rekomendasi dibuat oleh mesin heuristik di `lib/planner.ts`.

### Mengaktifkan database & auth (Supabase)

1. Buat project gratis di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, tempel seluruh isi `supabase/schema.sql`, lalu Run.
3. Buka **Authentication → Providers → Email**, aktifkan. Untuk development, matikan “Confirm email” agar langsung dapat sesi; kalau dibiarkan aktif, cek inbox setelah daftar.
4. Salin **Project URL** dan **anon key** (Settings → API) ke `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
```

5. Restart `npm run dev`. Halaman `/login` akan muncul; daftar/masuk, lalu jadwal tersimpan per akun.

Catatan keamanan: anon key memang publik di browser. Perlindungan data bergantung pada RLS di `schema.sql` (semua policy memakai `auth.uid() = user_id`). **Jangan** memakai service role key di client. Tanpa env Supabase, app tetap berjalan di mode lokal dan `/login` menampilkan petunjuk setup.

Data yang sudah ada di mode lokal bisa diimpor dari empty state setelah login (“Impor N jadwal lokal”).

#### Troubleshooting Supabase

- **`Could not find the table 'public.schedule_events' in the schema cache`** → schema belum dijalankan. Buka Supabase → SQL Editor, jalankan seluruh `supabase/schema.sql` (file berisi `notify pgrst, 'reload schema';`), lalu refresh halaman.
- **`permission denied` / error RLS** → pastikan sudah login dan policy dari schema.sql ada.
- **Tabel berubah tapi belum terbaca** → jalankan `notify pgrst, 'reload schema';` di SQL Editor, atau restart project Supabase.
- Login berhasil tapi data kosong dan banner “Sinkronisasi gagal” muncul → cek pesan di banner atau halaman **Pengaturan → Database**.

## Cara kerja

```
lib/types.ts     Model data: ScheduleEvent, Placement, PlanOption
lib/time.ts      Helper jam (fmtTime, parseTime, snap, dll)
lib/planner.ts   Mesin lokal: occupancy, scoring slot, 3 gaya plan,
                 validasi + repair placement, resolusi bentrok
lib/instruction.ts Parser perintah tambah/hapus + guard di luar topik
lib/insights.ts  Hitung status hari ini, beban mingguan, jeda, fakta, saran
lib/seed.ts      Jadwal contoh
lib/store.tsx    State client; localStorage (lokal) atau Supabase (cloud)
lib/supabase/    Client browser/server, mapping events, pencatatan plan_runs
app/(app)/       Layout ber-auth + route /, /insight, /settings
app/login/       Halaman masuk/daftar
middleware.ts    Refresh session Supabase + proteksi route
supabase/schema.sql  Tabel schedule_events, plan_runs, RLS, trigger

app/api/recommend/route.ts   Endpoint AI:
  1. validasi event dari client
  2. bangun prompt (jadwal tetap + fleksibel + jendela)
  3. panggil LLM, minta JSON 3 opsi
  4. setiap placement dicek: id valid, durasi tetap, di dalam jendela,
     tidak menimpa jadwal lain → yang invalid dibuang; hanya perubahan
     yang dikirim balik (hemat token)
  5. jadwal tetap hanya dipindah bila bentrok dan diizinkan
  6. kalau AI gagal / key kosong → kirim opsi dari planner lokal

components/WeekGrid.tsx  Grid 24 jam, sticky header, lane untuk event bentrok,
                         drag & drop, klik-untuk-tambah
components/AppHeader.tsx Header + navigasi + user menu
components/InsightView.tsx  Halaman insight mingguan
components/SettingsView.tsx Halaman akun, AI, database
components/TodayInsight.tsx Banner insight di halaman jadwal
components/EventModal.tsx Form tambah/ubah jadwal
components/PlanSheet.tsx  Bottom sheet 3 opsi + diff + instruksi tambahan
components/SidePanel.tsx  Tab arahan cepat untuk AI + peringatan bentrok
```

Aturan yang dipatuhi planner maupun AI:

1. Jadwal tetap tidak ikut disusun rutin; hanya dipindah saat bentrok jika diizinkan.
2. Durasi tidak berubah.
3. Jadwal fleksibel hanya ditaruh di hari/jam pada jendela gesernya.
4. Tidak menaruh kegiatan 23.00–06.00 kecuali jendelanya membolehkan.
5. Prioritas lebih tinggi ditempatkan lebih dulu; hindari hari >9 jam;
   hindari pecahan celah <20 menit.

## Prompt yang didukung

Parser lokal (tanpa AI, hasil deterministik):
- `tambah jadwal kerja Senin jam 09.00 sampai 16.00`
- `tambah shift malam Senin jam 22.00 sampai 06.00` (melewati tengah malam)
- `kosongkan jadwal saya hari Kamis jam 13.00`
- `hapus olahraga hari Senin` — hanya kegiatan berkategori/nama olahraga, bukan seluruh hari
- `hapus kelas hari Selasa`
- `hapus semua jadwal`

Lewat AI (butuh key; hasil bisa bervariasi karena model):
- `senggangkan jadwal Senin pagi`
- `geser olahraga ke pagi`
- aturan preferensi seperti “jangan taruh rapat setelah jam 17.00”

Belum didukung: rentang tanggal/libur (jadwal ini template mingguan), kata relatif seperti “besok/lusa”, dan hapus tanpa menyebut hari atau jenis kegiatan.

## Efisiensi token & penanganan batas

- Prompt ke AI memakai format baris ringkas (`id|judul|kategori|jenis|hari|jam|durasi|jendela`) dan hanya meminta **placement yang berubah**, bukan seluruh jadwal.
- Perintah hapus dan permintaan di luar topik jadwal **tidak memanggil AI** sama sekali.
- Instruksi dibatasi 300 karakter; output bisa dibatasi lewat `AI_MAX_TOKENS` (opsional).
- `AI_REASONING_EFFORT=low` mempercepat model thinking; `AI_TIMEOUT_MS` mengatur batas tunggu.

Kasus batas yang sudah ditangani:

| Kondisi | Perilaku |
|---|---|
| Seminggu penuh, tidak ada slot | Plan menampilkan “Jadwal penuh: N jadwal tidak dapat slot”, tombol apply nonaktif, jadwal lama tidak dirusak. |
| AI mengembalikan posisi invalid | Placement ditolak; slot asli tetap dihitung terisi sehingga tidak ada jadwal yang tertimpa diam-diam. |
| AI kena 503 (model sibuk) | Dicoba ulang sekali setelah jeda; kalau tetap gagal, fallback lokal dengan pesan yang jelas. |
| Prompt “tambah jadwal …” | Parser lokal membuat jadwal baru (Senin jam 9–16 → 09.00–16.00), menampilkan badge “Baru”, dan memperingatkan jika bentrok. |
| Dua jadwal tetap bentrok | Planner memindahkan blok dengan ganggu gugat terkecil; kalau semua terkunci, muncul peringatan. |
| Klik “Susun ulang” berkali-kali | Respons lama diabaikan, hanya hasil permintaan terbaru yang dipakai. |
| AI mati / kuota habis | Otomatis memakai planner lokal atau parser hapus, dengan pesan yang jelas. |
| Perintah hapus tanpa hari/jam cocok | Kartu “Tidak ada yang cocok” dengan saran format, tanpa perubahan. |

## Scripts

```bash
npm run dev      # development
npm run build    # production build + typecheck
npm run start    # jalankan hasil build
```

## Deploy

Cocok untuk Vercel: set `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` di environment variables. Tidak butuh database.
