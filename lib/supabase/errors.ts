export function friendlySyncError(message: string): string {
  if (
    message.includes("Could not find the table") ||
    message.includes("PGRST205")
  ) {
    return "Tabel database belum dibuat. Jalankan supabase/schema.sql di Supabase SQL Editor, lalu refresh halaman.";
  }
  if (
    message.includes("permission denied") ||
    message.includes("row-level security")
  ) {
    return "Akses ditolak oleh Row Level Security. Pastikan policy di supabase/schema.sql sudah dijalankan dan kamu login.";
  }
  if (message.includes("JWT") || message.includes("Invalid API key")) {
    return "Kredensial Supabase tidak valid. Cek NEXT_PUBLIC_SUPABASE_URL dan anon key, lalu restart server.";
  }
  return message;
}
