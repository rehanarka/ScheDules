import { rmSync } from "node:fs";

// Next dev dan next build sama-sama memakai folder .next. Sisa output build
// bisa membuat dev server 404/500, jadi folder dibersihkan sebelum start.
try {
  rmSync(".next", { recursive: true, force: true });
} catch {
  // Folder mungkin sedang dipakai proses lain; biarkan Next yang menangani.
}
