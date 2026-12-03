# Design System & UI Specification — Jadwalin

Adaptasi dari spesifikasi desain Callione. Referensi: dashboard kalender mingguan dengan sidebar, utility header, toolbar kalender, dan grid acara berwarna.

## 1. Product Overview

Jadwalin adalah dashboard jadwal mingguan personal yang membantu mengatur kegiatan tetap, kegiatan fleksibel, task, dan rekomendasi susunan jadwal. Tujuan visual: jadwal padat tetap mudah dipindai, warna dan ikon kecil membedakan kategori, kontrol kalender selalu terlihat, dan pembuatan acara mudah diakses.

Prinsip:

- Minimal, modern, productivity SaaS.
- Permukaan netral terang dengan pemisah halus.
- Kontrol dan kartu acara membulat; bayangan sangat tipis.
- Tipografi kompak; informasi padat tanpa terasa sesak.

## 2. Information Architecture

Sidebar:

- **Workspace** — Dashboard, Jadwal, Tasks, Insight.
- **Akun** — Pengaturan.

Utility header:

- Pencarian global (`Search anything...`) untuk acara dan task.
- Status AI (aktif/tanpa AI).
- Menu user (email, keluar).

Catatan adaptasi: referensi memiliki Areas, Calendar, dan Others. Pada iterasi ini kategori acara (Kerja, Kuliah, Olahraga, Istirahat, Sosial, Lainnya) berperan sebagai "Area" dan dipakai untuk warna/ikon. Multi-kalender, filter tersimpan, connect account, upgrade, dan install berada di luar cakupan sampai fiturnya tersedia; jangan menampilkan menu yang belum berfungsi.

## 3. Layout

- Kanvas aplikasi: latar `#F3F3F3`, shell putih, radius 16px di desktop.
- Sidebar: 224px, latar `#FAFAFA`, border kanan `#E8E8E8`.
- Utility header: 56px, putih, border bawah.
- Konten: padding 16–20px, max-width 1600px.
- Toolbar kalender: kontrol view/range/timezone dan aksi utama.
- Grid kalender: Senin–Minggu penuh (7 kolom); baris jam 56px; scroll vertikal independen.
- Mobile: sidebar menjadi nav horizontal; grid menjadi satu hari dengan tab hari. Tidak ada overflow horizontal.

## 4. Visual Language

### Token warna

| Token | Nilai | Penggunaan |
|---|---|---|
| `--color-app-bg` | `#F3F3F3` | latar luar |
| `--color-surface` | `#FFFFFF` | shell, panel, kartu |
| `--color-surface-subtle` | `#FAFAFA` | sidebar, hover |
| `--color-border` | `#E8E8E8` | garis, input, grid |
| `--color-text` | `#242424` | teks utama |
| `--color-text-muted` | `#777777` | label sekunder |
| `--color-primary` | `#5B4BE8` | aksen brand, link, state aktif |
| `--color-primary-soft` | `#F3F1FF` | latar state aktif |
| `--color-action` | `#111111` | tombol aksi utama |

Status: sukses/AI aktif memakai teal `#079B83`; konflik/error memakai `#D92D20`.

### Warna area/kategori

| Kategori | Aksen | Tint |
|---|---|---|
| Kerja (Work) | `#E51B72` | `#FFF0F6` |
| Kuliah (Health/Indigo) | `#5A4BE8` | `#F3F1FF` |
| Olahraga (Fitness) | `#079B83` | `#EDFBF7` |
| Istirahat (Personal) | `#E87522` | `#FFF5ED` |
| Sosial (Social) | `#1685D5` | `#EEF7FF` |
| Lainnya (No area) | `#D5A900` | `#FFFAE8` |

Gunakan aksen untuk border kiri acara/ikon; tint untuk latar kartu. Jangan menyampaikan kategori hanya lewat warna.

### Tipografi

- Font: Inter (fallback system UI).
- Nama produk: 14–16px, semibold.
- Label section sidebar: 11–12px, medium, muted.
- Item sidebar: 13–14px.
- Label hari: 13–14px, medium.
- Label jam: 12–13px, muted.
- Judul acara: 13–14px, medium/semibold.
- Waktu acara: 12–13px, regular, muted.

### Bentuk & spacing

- Kontrol sidebar/header: radius 10–14px.
- Kartu acara: radius 9–12px.
- Input/toolbar: pill atau rounded rectangle.
- Skala 4px; padding kontrol 12–16px; gap kontrol 8–12px.
- Kartu: border 1px, radius 12px, shadow `0 1px 2px rgba(16,24,40,.04)`.

## 5. Components

### Sidebar

- Brand row: logo kotak ungu + wordmark.
- Grup nav dengan label kecil.
- Item aktif: latar `#F3F1FF`, teks `#5B4BE8`, ikon senada.
- Ikon navigasi memakai garis 1.8px yang konsisten (grid, kalender, checklist, grafik, slider), bukan emoji campur.
- Footer: email akun; aksi logout ada di menu user. Jangan tampilkan status penyimpanan (cloud/lokal) di UI.

### Utility Header

- Search field dengan placeholder `Search anything...`; hasil muncul sebagai dropdown (acara dan task).
- Ikon/aksi kanan: status AI dan menu user.
- Fokus keyboard terlihat.

### Toolbar kalender

- Kontrol range/hari dan tombol `Hari ini`.
- Aksi utama `+ Tambah jadwal` berwarna hitam.

### Weekly Grid

- Kolom waktu + hari; header hari menampilkan nama, tanggal, jumlah acara.
- Garis horizontal/vertikal tipis.
- Hari ini ditandai tint primary/teal yang lembut.
- Baris "sekarang" memakai garis teal, bukan merah.
- Scroll untuk jam di luar viewport.

### Event Card

- Border kiri 4px warna area; latar tint area; radius 10px.
- Judul, waktu, ikon kategori.
- Status tetap/terkunci/fleksibel tetap terlihat lewat ikon dan aksesibilitas.
- Konflik: ring merah + badge; jangan mengandalkan warna saja.
- Shift melewati tengah malam: segmen kedua dengan ikon ↪ dan label asal hari.
- Acara pendek tetap menampilkan judul; detail tambahan disembunyikan.

### Dashboard

- Header sapaan + tanggal + jumlah kegiatan/task.
- **Today activity**: timeline hari ini dari jadwal (waktu, kategori, status sekarang/berikutnya).
- Kartu beban minggu, tasks (belum terjadwal/terjadwal), dan insight sebagai ringkasan fitur lain.
- Aksi cepat: buka jadwal, tambah task.

### Aksi jadwal

- `Susun ulang` (sekunder) dan `Tambah jadwal` (utama hitam).
- `Hapus semua jadwal` adalah aksi destruktif, warna bahaya, selalu meminta konfirmasi, dan disabled saat tidak ada jadwal.

### Tasks

Konsep: **task adalah hal yang belum punya slot waktu**, bukan blok kalender. Task bisa dijadwalkan saat siap.

- Form cepat: judul, due date, kategori, prioritas, estimasi.
- Grup: Terlambat, Hari ini, Akan datang, Terjadwal, Selesai.
- Baris: checkbox, judul, due date, kategori, prioritas, estimasi, hapus.
- Aksi `Jadwalkan` membuka dialog hari + jam mulai; durasi mengikuti estimasi.
- Dialog memvalidasi bentrok dan menawarkan `Cari slot` kosong.
- Setelah dijadwalkan, task pindah ke grup **Terjadwal** dan bloknya muncul di kalender. `Batal` menghapus blok dan mengembalikan task ke daftar.
- Menandai selesai atau menghapus task ikut menghapus blok kalender yang tertaut. Menghapus blok dari kalender mengembalikan task menjadi belum terjadwal.
- Task tersimpan di browser pada iterasi ini.

## 6. States

- Loading: skeleton ringan; frame kalender tetap stabil.
- Empty: pesan jelas + aksi membuat acara/task.
- Error: pesan yang bisa dipulihkan + retry.
- Search kosong: jelaskan tidak ada hasil dan tawarkan hapus query.
- Selected nav/hari jelas.
- Hover/focus halus; focus-visible selalu terlihat.
- Konfirmasi untuk aksi destruktif.
- Sembunyikan/disable aksi yang tidak tersedia.

## 7. Accessibility

- Semantic button/nav/landmark.
- Nama aksesibel untuk kontrol ikon.
- Navigasi keyboard untuk sidebar, toolbar, kartu acara, dialog.
- Focus indicator terlihat.
- Kategori tidak hanya warna; sertakan label/teks.
- Kontras cukup.
- Detail acara dapat dibuka tanpa pointer.

## 8. Responsive

- Desktop ≥1200px: sidebar + grid multi-hari.
- Tablet 768–1199px: sidebar ringkas/hilang, grid kompak.
- Mobile <768px: nav horizontal, tab hari, satu kolom grid, input 16px agar iOS tidak zoom.

## 9. Implementation Notes

- Komponen: `AppShell`, `WeekGrid`, `EventModal`, `PlanSheet`, `SidePanel`, `DashboardView`, `TasksView`.
- Warna kategori terpusat di `CATEGORY_META` dan token CSS.
- Waktu memakai model menit + dukungan lewat tengah malam; semua logika (konflik, planner, insight, dashboard) menghitung kedua segmen.
- Jangan hardcode contoh acara/tanggal di komponen; seed hanya untuk mode lokal pertama.
- Simpan event di Supabase saat login, localStorage saat mode lokal. Task/preset di localStorage pada iterasi ini.

## 10. Out of Scope

Autentikasi onboarding lanjutan, integrasi Google Calendar, notifikasi push/email, billing, kolaborasi tim, multi-kalender, dan backend ERP.
